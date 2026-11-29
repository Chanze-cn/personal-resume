import { validateRenderableTemplate } from '@personal-resume/renderer';
import { randomUUID } from 'node:crypto';
import {
  ResumeDataSchema,
  TemplateProtocolSchema,
  type ResumeData,
  type TemplateProtocol,
} from '@personal-resume/protocol';
import { ApiError, json, now, type Db } from './store.js';

export function required<T>(row: unknown, code: string): T {
  if (!row) throw new ApiError(404, code);
  return row as T;
}

export const readJson = <T>(value: string): T => JSON.parse(value) as T;
export const resumeData = (input: unknown) => {
  const result = ResumeDataSchema.safeParse(input);
  if (!result.success) throw new ApiError(400, 'VALIDATION_ERROR', result.error.issues);
  return result.data;
};

type ProfileRow = { revision: number; updated_at: string; data_json: string };
export function getProfile(db: Db) {
  const row = db
    .prepare("SELECT revision, updated_at, data_json FROM master_profiles WHERE id='primary'")
    .get() as ProfileRow;
  return {
    revision: row.revision,
    updatedAt: row.updated_at,
    data: readJson<ResumeData>(row.data_json),
  };
}
export function saveProfile(db: Db, data: ResumeData, archive = false, note = '') {
  return db.transaction(() => {
    const previous = getProfile(db);
    if (archive) {
      db.prepare('INSERT INTO profile_archives VALUES (?, ?, ?, ?, ?)').run(
        randomUUID(),
        previous.revision,
        note,
        json(previous.data),
        now(),
      );
      db.exec(
        'DELETE FROM profile_archives WHERE id NOT IN (SELECT id FROM profile_archives ORDER BY created_at DESC,rowid DESC LIMIT 20)',
      );
    }
    db.prepare(
      "UPDATE master_profiles SET data_json=?,revision=revision+1,updated_at=? WHERE id='primary'",
    ).run(json(data), now());
    return getProfile(db);
  })();
}

type TemplateRow = {
  id: string;
  definition_json: string;
  origin_template_id?: string | null;
  override_mode?: 'override' | 'fork' | 'custom';
  tags_json?: string;
};
function templateDetail(row: TemplateRow) {
  const definition = readJson<TemplateProtocol>(row.definition_json);
  return {
    id: row.id,
    effectiveId: row.id,
    definition,
    mode: definition.mode,
    ...definition.meta,
    tagIds: row.tags_json ? readJson<string[]>(row.tags_json) : definition.meta.recommendedTags,
    source:
      row.override_mode === 'override'
        ? 'user-override'
        : row.override_mode
          ? 'user-custom'
          : 'system',
    originTemplateId: row.origin_template_id ?? null,
    canEdit: true,
    canDelete: !!row.override_mode && row.override_mode !== 'override',
    canResetToPreset: row.override_mode === 'override',
  };
}
export function getOriginal(system: Db, id: string) {
  const row = system.prepare('SELECT * FROM system_templates WHERE id=?').get(id) as
    TemplateRow | undefined;
  return row && templateDetail(row);
}
export function listTemplates(system: Db, db: Db) {
  const presets = system
    .prepare('SELECT * FROM system_templates ORDER BY sort_order')
    .all() as TemplateRow[];
  const custom = db
    .prepare('SELECT * FROM user_templates ORDER BY created_at')
    .all() as TemplateRow[];
  const overrides = new Map(
    custom
      .filter((row) => row.override_mode === 'override')
      .map((row) => [row.origin_template_id, row]),
  );
  return [
    ...presets.map((row) => templateDetail(overrides.get(row.id) ?? row)),
    ...custom.filter((row) => row.override_mode !== 'override').map(templateDetail),
  ];
}
export function getTemplate(system: Db, db: Db, id: string) {
  const original = getOriginal(system, id);
  const row = db.prepare('SELECT * FROM user_templates WHERE id=?').get(id) as
    TemplateRow | undefined;
  return required<ReturnType<typeof templateDetail>>(
    row ? templateDetail(row) : original,
    'TEMPLATE_NOT_FOUND',
  );
}
export function saveTemplate(
  system: Db,
  db: Db,
  id: string,
  input: unknown,
  tagIds: string[] | undefined,
  mode: NonNullable<TemplateRow['override_mode']>,
  origin: string | null,
) {
  const result = validateRenderableTemplate(input);
  if (!result.valid) throw new ApiError(400, 'VALIDATION_ERROR', result.errors);
  const definition = { ...TemplateProtocolSchema.parse(input), id };
  const tags = [...new Set(tagIds ?? definition.meta.recommendedTags)];
  const tagExists = system.prepare('SELECT 1 FROM system_tags WHERE id=?');
  const userTagExists = db.prepare('SELECT 1 FROM user_tags WHERE id=?');
  if (tags.some((tag) => !tagExists.get(tag) && !userTagExists.get(tag)))
    throw new ApiError(400, 'UNKNOWN_TAG');
  definition.meta = { ...definition.meta, recommendedTags: tags };
  const m = definition.meta;
  db.prepare(
    `INSERT INTO user_templates VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET protocol_version=excluded.protocol_version,mode=excluded.mode,name_zh=excluded.name_zh,
      name_en=excluded.name_en,description_zh=excluded.description_zh,description_en=excluded.description_en,
      definition_json=excluded.definition_json,tags_json=excluded.tags_json,updated_at=excluded.updated_at`,
  ).run(
    id,
    origin,
    mode,
    definition.protocolVersion,
    definition.mode,
    m.nameZh,
    m.nameEn,
    m.descriptionZh,
    m.descriptionEn,
    json(definition),
    json(tags),
    now(),
    now(),
  );
  return getTemplate(system, db, id);
}
