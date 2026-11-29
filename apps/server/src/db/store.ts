import { validateRenderableTemplate } from '@personal-resume/renderer';
import Database from 'better-sqlite3';
import { mkdirSync, readFileSync, existsSync, lstatSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import {
  builtInSections,
  ResumeDataSchema,
  TagSchema,
  TemplateProtocolSchema,
  type Locale,
  type ResumeData,
} from '@personal-resume/protocol';

export const root = new URL('../../../../', import.meta.url);
export const now = () => new Date().toISOString();
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export const json = JSON.stringify;
export const userIdValid = (id: unknown): id is string =>
  typeof id === 'string' &&
  /^[a-z0-9][a-z0-9_-]{1,38}[a-z0-9]$/.test(id) &&
  !['system', 'registry', 'default', 'shared'].includes(id);

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    public details?: unknown,
  ) {
    super(code);
  }
}

export function read<T>(url: URL): T {
  return JSON.parse(readFileSync(url, 'utf8')) as T;
}

export function emptyProfile(locale: Locale): ResumeData {
  return {
    schemaVersion: '1.0',
    locale,
    sectionOrder: [...builtInSections],
    sectionMeta: {},
    basics: { name: locale === 'zh-CN' ? '姓名' : 'Your name' },
    summary: { content: '' },
    work: [],
    projects: [],
    education: [],
    skills: [],
    certifications: [],
    awards: [],
    languages: [],
    publications: [],
    customSections: [],
  };
}

const migration = (type: string, file = '001-init.sql') =>
  readFileSync(new URL(`apps/server/src/db/migrations/${type}/${file}`, root), 'utf8');
function open(file: string, readonly = false) {
  const db = new Database(file, { readonly, fileMustExist: readonly });
  if (!readonly) db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  return db;
}

function ensurePlainPath(path: string) {
  if (existsSync(path) && lstatSync(path).isSymbolicLink())
    throw new ApiError(403, 'INVALID_USER_PATH');
}

export type Db = Database.Database;
export interface Store {
  system: Db;
  registry: Db;
  userDb(id: string, initial?: ResumeData): Db;
  closeUser(id: string): void;
  userPath(id: string): string;
  assetPath(id: string, name: string): string;
  seedVersion: string;
  demo(locale: Locale): ResumeData;
  close(): void;
}

export function createStore(dataDir: string): Store {
  const usersRoot = resolve(dataDir, 'users');
  const systemRoot = resolve(dataDir, 'system');
  mkdirSync(usersRoot, { recursive: true });
  mkdirSync(systemRoot, { recursive: true });
  ensurePlainPath(usersRoot);
  ensurePlainPath(systemRoot);
  const seeds = new URL('seeds/', root);
  const manifest = read<{
    seedVersion: string;
    tagsFile: string;
    templates: string[];
    demoProfiles: Record<Locale, string>;
  }>(new URL('manifest.json', seeds));
  const tags = TagSchema.array().parse(read(new URL(manifest.tagsFile, seeds)));
  const templates = manifest.templates.map((file) => {
    const raw = read(new URL(file, seeds));
    if (!validateRenderableTemplate(raw).valid) throw new Error(`Invalid seed template: ${file}`);
    return TemplateProtocolSchema.parse(raw);
  });
  const demos = {
    'zh-CN': ResumeDataSchema.parse(read(new URL(manifest.demoProfiles['zh-CN'], seeds))),
    'en-US': ResumeDataSchema.parse(read(new URL(manifest.demoProfiles['en-US'], seeds))),
  };
  const systemFile = join(systemRoot, 'system.db');
  const writable = open(systemFile);
  try {
    writable.exec(migration('system'));
    writable.exec(
      'CREATE TABLE IF NOT EXISTS demo_profiles (locale TEXT PRIMARY KEY, data_json TEXT NOT NULL)',
    );
    writable.transaction(() => {
      writable.exec('DELETE FROM system_template_tags');
      writable
        .prepare('DELETE FROM system_templates WHERE id NOT IN (SELECT value FROM json_each(?))')
        .run(json(templates.map((t) => t.id)));
      writable
        .prepare('DELETE FROM system_tags WHERE id NOT IN (SELECT value FROM json_each(?))')
        .run(json(tags.map((t) => t.id)));
      const saveTag =
        writable.prepare(`INSERT INTO system_tags VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET
        category=excluded.category,name_zh=excluded.name_zh,name_en=excluded.name_en,color=excluded.color,sort_order=excluded.sort_order`);
      tags.forEach((tag, index) =>
        saveTag.run(tag.id, tag.category, tag.nameZh, tag.nameEn, tag.color, index),
      );
      const saveTemplate =
        writable.prepare(`INSERT INTO system_templates VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET protocol_version=excluded.protocol_version,mode=excluded.mode,name_zh=excluded.name_zh,
        name_en=excluded.name_en,description_zh=excluded.description_zh,description_en=excluded.description_en,
        definition_json=excluded.definition_json,sort_order=excluded.sort_order,seed_hash=excluded.seed_hash,updated_at=excluded.updated_at
        WHERE system_templates.seed_hash<>excluded.seed_hash OR system_templates.sort_order<>excluded.sort_order`);
      const assign = writable.prepare('INSERT INTO system_template_tags VALUES (?, ?)');
      templates.forEach((t, index) => {
        const definition = json(t);
        const m = t.meta;
        saveTemplate.run(
          t.id,
          t.protocolVersion,
          t.mode,
          m.nameZh,
          m.nameEn,
          m.descriptionZh,
          m.descriptionEn,
          definition,
          index,
          hash(definition),
          now(),
        );
        t.meta.recommendedTags.forEach((tag) => assign.run(t.id, tag));
      });
      for (const [locale, demo] of Object.entries(demos))
        writable
          .prepare('INSERT OR REPLACE INTO demo_profiles VALUES (?, ?)')
          .run(locale, json(demo));
      writable
        .prepare("INSERT OR REPLACE INTO system_meta VALUES ('seedVersion', ?, ?)")
        .run(manifest.seedVersion, now());
    })();
  } finally {
    writable.close();
  }
  const system = open(systemFile, true);
  const registry = open(join(usersRoot, 'registry.db'));
  registry.exec(migration('registry'));
  const pool = new Map<string, Database.Database>();

  function userPath(id: string) {
    if (!userIdValid(id)) throw new ApiError(400, 'INVALID_USER_ID');
    const path = resolve(usersRoot, id);
    if (!path.startsWith(usersRoot + sep)) throw new ApiError(403, 'INVALID_USER_PATH');
    ensurePlainPath(path);
    return path;
  }

  function closeUser(id: string) {
    pool.get(id)?.close();
    pool.delete(id);
  }

  function userDb(id: string, initial?: ResumeData) {
    const path = userPath(id);
    const cached = pool.get(id);
    if (cached) {
      pool.delete(id);
      pool.set(id, cached);
      return cached;
    }
    const assets = join(path, 'assets');
    const dbFile = join(path, 'user.db');
    ensurePlainPath(assets);
    ensurePlainPath(dbFile);
    mkdirSync(assets, { recursive: true });
    const db = open(dbFile);
    try {
      db.exec(migration('user'));
      db.exec(
        'CREATE TABLE IF NOT EXISTS draft_templates (resume_id TEXT PRIMARY KEY REFERENCES resume_documents(id) ON DELETE CASCADE, definition_json TEXT NOT NULL)',
      );
      db.transaction(() => {
        db.prepare('INSERT OR IGNORE INTO schema_migrations VALUES (1, ?)').run(now());
        if (!db.prepare('SELECT 1 FROM schema_migrations WHERE version=2').get()) {
          db.exec(migration('user', '002-resume-page-options.sql'));
          db.prepare('INSERT INTO schema_migrations VALUES (2, ?)').run(now());
        }
        if (!db.prepare('SELECT 1 FROM schema_migrations WHERE version=3').get()) {
          db.exec(migration('user', '003-ai-native.sql'));
          db.prepare('INSERT INTO schema_migrations VALUES (3, ?)').run(now());
        }
      }).immediate();
      db.prepare(
        "INSERT OR IGNORE INTO master_profiles (id,data_json,updated_at) VALUES ('primary',?,?)",
      ).run(json(initial ?? emptyProfile('zh-CN')), now());
    } catch (error) {
      db.close();
      throw error;
    }
    pool.set(id, db);
    if (pool.size > 32) closeUser(pool.keys().next().value!);
    return db;
  }

  function assetPath(id: string, name: string) {
    if (!/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(name)) throw new ApiError(404, 'ASSET_NOT_FOUND');
    const assets = join(userPath(id), 'assets');
    ensurePlainPath(assets);
    const file = join(assets, name);
    ensurePlainPath(file);
    return file;
  }

  return {
    system,
    registry,
    userDb,
    closeUser,
    userPath,
    assetPath,
    seedVersion: manifest.seedVersion,
    demo: (locale: Locale) =>
      JSON.parse(
        (
          system.prepare('SELECT data_json FROM demo_profiles WHERE locale=?').get(locale) as {
            data_json: string;
          }
        ).data_json,
      ) as ResumeData,
    close() {
      for (const id of pool.keys()) closeUser(id);
      system.close();
      registry.close();
    },
  };
}
