import { prepareCopilot, quickActions, type ChatInput, type CopilotEvent } from './ai/copilot.js';
import { aiConfig, aiStatus, createAiProvider, type AiProvider } from './ai/provider.js';
import { parseDocument } from './doc-ingest.js';
import {
  applyProposal,
  createEvidenceNote,
  createProposal,
  deleteEvidenceNote,
  deleteTargetJd,
  getTargetJd,
  listEvidenceNotes,
  listProposals,
  rejectProposal,
  upsertTargetJd,
} from './db/ai-store.js';
import { inspectLayoutMetrics } from './layout-telemetry.js';
import {
  getProfileIndex,
  getProfileSection,
  patchProfileItem,
  patchResumeSection,
  syncDraftFromProfileAction,
  recommendTemplatesAction,
  tweakTemplateCowAction,
} from './ai-actions.js';
import { validateRenderableTemplate } from '@personal-resume/renderer';
import Fastify, { type FastifyRequest } from 'fastify';
import multipart from '@fastify/multipart';
import cors from '@fastify/cors';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  builtInSections,
  TagCategorySchema,
  TagSchema,
  type Locale,
  type ResumeData,
} from '@personal-resume/protocol';
import {
  ApiError,
  createStore,
  emptyProfile,
  json,
  now,
  root,
  userIdValid,
  type Db,
} from './db/store.js';
import {
  getOriginal,
  getProfile,
  getTemplate,
  listTemplates,
  readJson,
  required,
  resumeData,
  saveProfile,
  saveTemplate,
} from './db/resources.js';
import {
  createDraft,
  draftDetail,
  draftRow,
  draftSummary,
  publish,
  updateDraft,
  versionDetail,
  versionDiff,
  versionSummary,
  type DraftRow,
} from './db/resumes.js';
import { assetData, inlineAvatar, localFonts, pdfService } from './pdf.js';
import { serveWeb } from './web.js';

const ok = <T>(data: T) => ({ ok: true, data });
const values = (value: unknown) => {
  if (value === undefined || value === null) return {} as Record<string, unknown>;
  if (typeof value !== 'object' || Array.isArray(value))
    throw new ApiError(400, 'VALIDATION_ERROR');
  return value as Record<string, unknown>;
};
const params = (req: FastifyRequest) => req.params as Record<string, string>;
const query = (req: FastifyRequest) => values(req.query);
const body = (req: FastifyRequest) => values(req.body);
function text(value: unknown, fallback?: string, max = 200): string {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== 'string' || value.length > max) throw new ApiError(400, 'VALIDATION_ERROR');
  return value;
}
function requiredText(value: unknown, max?: number) {
  const result = text(value, undefined, max).trim();
  if (!result) throw new ApiError(400, 'VALIDATION_ERROR');
  return result;
}
const optionalText = (value: unknown, max?: number) =>
  value === undefined ? undefined : text(value, undefined, max);
function locale(value: unknown, fallback?: Locale): Locale {
  if (value === undefined && fallback) return fallback;
  if (value !== 'zh-CN' && value !== 'en-US') throw new ApiError(400, 'VALIDATION_ERROR');
  return value;
}
function optionalPageNumbers(value: unknown) {
  if (value === undefined || value === null || typeof value === 'boolean') return value;
  throw new ApiError(400, 'VALIDATION_ERROR');
}
function stringList(value: unknown) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string'))
    throw new ApiError(400, 'VALIDATION_ERROR');
  return value as string[];
}

type User = {
  id: string;
  display_name: string;
  preferred_locale: Locale;
  avatar_color: string;
  created_at: string;
  last_active_at: string;
};
const userSummary = (user: User) => ({
  id: user.id,
  displayName: user.display_name,
  preferredLocale: user.preferred_locale,
  avatarColor: user.avatar_color,
  createdAt: user.created_at,
  lastActiveAt: user.last_active_at,
});

export async function createApp(
  config: {
    dataDir?: string;
    logger?: boolean;
    logStream?: { write(message: string): void };
    webRoot?: string;
    ai?: { env?: NodeJS.ProcessEnv; provider?: AiProvider };
  } = {},
) {
  const store = createStore(
    config.dataDir ?? process.env.DATA_DIR ?? fileURLToPath(new URL('data/', root)),
  );
  const { system, registry } = store;
  const fonts = localFonts();
  const pdf = pdfService(fonts);
  const ai = aiConfig(config.ai?.env);
  const app = Fastify({
    logger: config.logger
      ? { level: process.env.LOG_LEVEL ?? 'info', stream: config.logStream }
      : false,
    logController: new Fastify.LogController({ disableRequestLogging: true }),
    bodyLimit: 10_000_000,
  });
  if (config.webRoot) serveWeb(app, config.webRoot);
  app.addHook('onClose', async () => {
    await pdf.close();
    store.close();
  });
  await app.register(cors, {
    origin: /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/,
  });
  await app.register(multipart, { limits: { files: 1, fileSize: 5 * 1024 * 1024 } });
  const user = (id: unknown) => {
    if (!userIdValid(id)) throw new ApiError(400, 'INVALID_USER_ID');
    return required<User>(
      registry.prepare('SELECT * FROM users WHERE id=?').get(id),
      'USER_NOT_FOUND',
    );
  };
  const contexts = new WeakMap<FastifyRequest, string>();
  const db = (req: FastifyRequest): Db => store.userDb(user(contexts.get(req)).id);
  const errorCodes = new WeakMap<FastifyRequest, string>();
  app.addHook('onResponse', async (request, reply) => {
    const fields = {
      requestId: request.id,
      method: request.method,
      url: request.routeOptions.url ?? '<unmatched>',
      statusCode: reply.statusCode,
      durationMs: reply.elapsedTime,
      userId: contexts.get(request),
      errorCode: errorCodes.get(request),
    };
    if (reply.statusCode >= 500) request.log.error(fields, 'Request failed');
    else request.log.info(fields, 'Request completed');
  });
  app.setErrorHandler((error, req, reply) => {
    const e = error as Error & { statusCode?: number; code?: string };
    const status = e.statusCode ?? 500;
    const code =
      status === 413
        ? 'PAYLOAD_TOO_LARGE'
        : status >= 500 && !(error instanceof ApiError)
          ? 'INTERNAL_SERVER_ERROR'
          : (e.code ?? 'VALIDATION_ERROR');
    errorCodes.set(req, code);
    return reply.code(status).send({
      ok: false,
      error: {
        code,
        message: status >= 500 && !(error instanceof ApiError) ? 'Internal error' : e.message,
        ...(error instanceof ApiError && error.details !== undefined
          ? { details: error.details }
          : {}),
      },
    });
  });
  app.setNotFoundHandler((req, reply) => {
    errorCodes.set(req, 'NOT_FOUND');
    return reply.code(404).send({ ok: false, error: { code: 'NOT_FOUND', message: 'Not found' } });
  });

  await app.register(
    async (api) => {
      api.get('/health', () =>
        ok({ status: 'ok', seedVersion: store.seedVersion, playwrightReady: pdf.ready() }),
      );
      api.get('/users', () =>
        ok(
          (
            registry.prepare('SELECT * FROM users ORDER BY last_active_at DESC').all() as User[]
          ).map(userSummary),
        ),
      );
      api.post('/users', (req, reply) => {
        const b = body(req);
        const id = b.id ?? `u_${randomUUID().slice(0, 8)}`;
        if (!userIdValid(id)) throw new ApiError(400, 'INVALID_USER_ID');
        const display = requiredText(b.displayName, 80);
        const lang = locale(b.preferredLocale, 'zh-CN');
        if (registry.prepare('SELECT 1 FROM users WHERE id=?').get(id))
          throw new ApiError(409, 'USER_ALREADY_EXISTS');
        registry.transaction(() => {
          registry
            .prepare('INSERT INTO users VALUES (?,?,?,?,?,?)')
            .run(id, display, '#2563EB', lang, now(), now());
          store.userDb(id, b.seedDemoProfile === true ? store.demo(lang) : emptyProfile(lang));
        })();
        return reply.code(201).send(ok(userSummary(user(id))));
      });
      api.patch('/users/:userId', (req) => {
        const previous = user(params(req).userId);
        const b = body(req);
        const color = text(b.avatarColor, previous.avatar_color);
        if (!/^#[0-9a-f]{6}$/i.test(color)) throw new ApiError(400, 'VALIDATION_ERROR');
        registry
          .prepare('UPDATE users SET display_name=?,preferred_locale=?,avatar_color=? WHERE id=?')
          .run(
            b.displayName === undefined ? previous.display_name : requiredText(b.displayName, 80),
            locale(b.preferredLocale, previous.preferred_locale),
            color,
            previous.id,
          );
        return ok(userSummary(user(previous.id)));
      });
      api.delete('/users/:userId', (req) => {
        const { id } = user(params(req).userId);
        if (query(req).confirm !== 'true') throw new ApiError(400, 'CONFIRMATION_REQUIRED');
        store.closeUser(id);
        rmSync(store.userPath(id), { recursive: true, force: true });
        registry.prepare('DELETE FROM users WHERE id=?').run(id);
        return ok({ deletedUserId: id });
      });

      await api.register(async (scoped) => {
        scoped.addHook('preHandler', async (request) => {
          const id = request.headers['x-user-id'];
          if (id === undefined) throw new ApiError(401, 'USER_CONTEXT_REQUIRED');
          const current = user(id);
          contexts.set(request, current.id);
          registry.prepare('UPDATE users SET last_active_at=? WHERE id=?').run(now(), current.id);
        });
        scoped.get('/ai/status', () => ok(aiStatus(ai)));
        scoped.post('/ai/chat', async (req, reply) => {
          const { contextType, resumeId, messages, quickAction } = body(req);
          if (
            (contextType !== 'profile' && contextType !== 'resume') ||
            (contextType === 'resume' && typeof resumeId !== 'string') ||
            (contextType === 'profile' && resumeId !== undefined) ||
            (quickAction !== undefined && !quickActions.some((action) => action === quickAction)) ||
            !Array.isArray(messages) ||
            messages.length > 40 ||
            (!messages.length && quickAction === undefined)
          )
            throw new ApiError(400, 'VALIDATION_ERROR');
          const input: ChatInput = {
            contextType,
            resumeId: resumeId === undefined ? undefined : requiredText(resumeId, 100),
            quickAction: quickAction as ChatInput['quickAction'],
            messages: messages.map((entry) => {
              const { role, content } = values(entry);
              if (role !== 'user' && role !== 'assistant')
                throw new ApiError(400, 'VALIDATION_ERROR');
              return { role, content: requiredText(content, 100_000) };
            }),
          };
          if (input.messages.reduce((length, entry) => length + entry.content.length, 0) > 250_000)
            throw new ApiError(400, 'VALIDATION_ERROR');
          const abort = new AbortController();
          const database = () => db(req);
          const userId = contexts.get(req)!;
          const emit = ({ event, data }: CopilotEvent) => {
            if (abort.signal.aborted || reply.raw.destroyed) return;
            if (reply.raw.writableLength > 500_000) {
              abort.abort();
              reply.raw.destroy();
              return;
            }
            reply.raw.write('event: ' + event + '\ndata: ' + json(data) + '\n\n');
          };
          const run = prepareCopilot({
            system,
            database,
            config: ai,
            provider: config.ai?.provider ?? createAiProvider(ai),
            input,
            signal: abort.signal,
            emit,
            inspect: (input) =>
              inspectLayoutMetrics(pdf, fonts, {
                ...input,
                data: inlineAvatar(store, database(), userId, input.data),
              }),
          });
          const cancel = () => abort.abort();
          reply.raw.once('close', cancel);
          req.raw.once('aborted', cancel);
          reply.hijack();
          for (const [header, value] of Object.entries(reply.getHeaders())) {
            if (typeof value === 'string' || typeof value === 'number' || Array.isArray(value))
              reply.raw.setHeader(header, value);
          }
          reply.raw.writeHead(200, {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-cache, no-transform',
            connection: 'keep-alive',
          });
          try {
            await run();
          } catch (error) {
            const code = error instanceof ApiError ? error.code : 'AI_CHAT_FAILED';
            emit({ event: 'error', data: { code, message: code } });
          } finally {
            req.raw.off('aborted', cancel);
            if (!reply.raw.destroyed) reply.raw.end();
          }
        });
        scoped.get('/ai/profile/index', (req) => ok(getProfileIndex(db(req))));
        scoped.get('/ai/profile/sections/:sectionKey', (req) =>
          ok(getProfileSection(db(req), params(req).sectionKey!)),
        );
        scoped.post('/ai/profile/patch', (req) => ok(patchProfileItem(db(req), body(req))));
        scoped.post('/ai/resumes/:id/patch', (req) =>
          ok(patchResumeSection(system, db(req), params(req).id!, body(req))),
        );
        scoped.post('/ai/resumes/:id/sync-profile', (req) =>
          ok(syncDraftFromProfileAction(system, db(req), params(req).id!, body(req))),
        );
        scoped.get('/ai/templates/recommend', (req) => {
          const q = query(req);
          if (
            q.atsFriendlyOnly !== undefined &&
            q.atsFriendlyOnly !== 'true' &&
            q.atsFriendlyOnly !== 'false'
          )
            throw new ApiError(400, 'VALIDATION_ERROR');
          if (q.locale !== undefined) locale(q.locale);
          if (q.mode !== undefined && q.mode !== 'declarative' && q.mode !== 'custom-html')
            throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(
            recommendTemplatesAction(system, db(req), {
              ...q,
              tagIds: typeof q.tagIds === 'string' ? q.tagIds.split(',').filter(Boolean) : q.tagIds,
              atsFriendlyOnly: q.atsFriendlyOnly === 'true',
            }),
          );
        });
        scoped.post('/ai/templates/:id/tweak-cow', (req) =>
          ok(tweakTemplateCowAction(system, db(req), params(req).id!, body(req))),
        );
        scoped.post('/resumes/:id/inspect-layout', async (req) => {
          const database = db(req);
          const draft = draftDetail(system, database, draftRow(database, params(req).id!));
          const { targetPages, jdKeywords } = body(req);
          if (targetPages !== undefined && typeof targetPages !== 'number')
            throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(
            await inspectLayoutMetrics(pdf, fonts, {
              data: inlineAvatar(store, database, contexts.get(req)!, draft.data),
              template: draft.template,
              locale: draft.locale,
              includePageNumbers: draft.includePageNumbers ?? undefined,
              targetPages,
              jdKeywords: stringList(jdKeywords),
            }),
          );
        });
        scoped.get('/resumes/:id/jd', (req) => ok(getTargetJd(db(req), params(req).id!)));
        scoped.put('/resumes/:id/jd', (req) => {
          const { companyName, roleTitle, rawText, parsedJson } = body(req);
          const parsed = values(parsedJson);
          const keys = [
            'mustHaveSkills',
            'niceToHaveSkills',
            'implicitPainPoints',
            'skillClusters',
          ] as const;
          if (Object.keys(parsed).some((key) => !keys.some((supported) => supported === key)))
            throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(
            upsertTargetJd(db(req), params(req).id!, {
              companyName: text(companyName, ''),
              roleTitle: text(roleTitle, ''),
              rawText: requiredText(rawText, 100_000),
              parsedJson: Object.fromEntries(
                keys.flatMap((key) =>
                  parsed[key] === undefined ? [] : [[key, stringList(parsed[key])]],
                ),
              ),
            }),
          );
        });
        scoped.delete('/resumes/:id/jd', (req) => ok(deleteTargetJd(db(req), params(req).id!)));
        scoped.get('/proposals', (req) => {
          const { targetType, targetId, status } = query(req);
          if (
            targetType !== undefined &&
            targetType !== 'profile' &&
            targetType !== 'resume' &&
            targetType !== 'template'
          )
            throw new ApiError(400, 'VALIDATION_ERROR');
          if (
            status !== undefined &&
            status !== 'pending' &&
            status !== 'applied' &&
            status !== 'rejected'
          )
            throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(
            listProposals(db(req), { targetType, targetId: optionalText(targetId), status }),
          );
        });
        scoped.post('/proposals', (req, reply) => {
          const { targetType, targetId, patch, rationale } = body(req);
          if (targetType !== 'profile' && targetType !== 'resume' && targetType !== 'template')
            throw new ApiError(400, 'VALIDATION_ERROR');
          return reply.code(201).send(
            ok(
              createProposal(system, db(req), {
                targetType,
                targetId: requiredText(targetId),
                patch: values(patch),
                rationale: text(rationale, '', 5000),
              }),
            ),
          );
        });
        scoped.post('/proposals/:proposalId/apply', (req) =>
          ok(applyProposal(system, db(req), params(req).proposalId!)),
        );
        scoped.post('/proposals/:proposalId/reject', (req) =>
          ok(rejectProposal(db(req), params(req).proposalId!)),
        );
        scoped.get('/evidence-notes', (req) => ok(listEvidenceNotes(db(req))));
        scoped.post('/evidence-notes', (req, reply) => {
          const { relatedSection, relatedItemId, factSummary, metricSource } = body(req);
          return reply.code(201).send(
            ok(
              createEvidenceNote(db(req), {
                relatedSection: requiredText(relatedSection),
                relatedItemId: optionalText(relatedItemId),
                factSummary: requiredText(factSummary, 5000),
                metricSource: text(metricSource, '', 5000),
              }),
            ),
          );
        });
        scoped.delete('/evidence-notes/:noteId', (req) =>
          ok(deleteEvidenceNote(db(req), params(req).noteId!)),
        );
        scoped.post('/profile/parse-document', async (req) => {
          if (!req.isMultipart()) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
          const file = await req.file();
          if (!file) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
          return ok(await parseDocument(file.filename, await file.toBuffer()));
        });
        scoped.get('/fonts', () => ok(fonts));
        scoped.get('/profile', (req) => ok(getProfile(db(req))));
        scoped.put('/profile', (req) => {
          const b = body(req);
          return ok(
            saveProfile(
              db(req),
              resumeData(b.data),
              b.createArchive === true,
              text(b.archiveNote, '', 1000),
            ),
          );
        });
        scoped.get('/profile/demo', (req) => ok(store.demo(locale(query(req).locale, 'zh-CN'))));
        scoped.post('/profile/import-demo', (req) =>
          ok(saveProfile(db(req), store.demo(locale(body(req).locale)), true, 'Demo import')),
        );
        scoped.post('/profile/import-json', (req) =>
          ok(saveProfile(db(req), resumeData(body(req).data), true, 'JSON import')),
        );
        scoped.get('/profile/archives', (req) =>
          ok(
            db(req)
              .prepare(
                'SELECT id,profile_revision AS profileRevision,note,created_at AS createdAt FROM profile_archives ORDER BY created_at DESC,rowid DESC',
              )
              .all(),
          ),
        );
        scoped.post('/profile/archives/:archiveId/restore', (req) => {
          const database = db(req);
          const archive = required<{ data_json: string }>(
            database
              .prepare('SELECT data_json FROM profile_archives WHERE id=?')
              .get(params(req).archiveId),
            'ARCHIVE_NOT_FOUND',
          );
          return ok(saveProfile(database, readJson(archive.data_json), true, 'Archive restore'));
        });

        const tagColumns = 'id,category,name_zh AS nameZh,name_en AS nameEn,color';
        scoped.get('/tags', (req) => {
          const category = query(req).category;
          if (category && !TagCategorySchema.safeParse(category).success)
            throw new ApiError(400, 'VALIDATION_ERROR');
          const tags = [
            ...system
              .prepare(
                `SELECT ${tagColumns},'system' AS source FROM system_tags ORDER BY sort_order`,
              )
              .all(),
            ...db(req)
              .prepare(`SELECT ${tagColumns},'user' AS source FROM user_tags ORDER BY created_at`)
              .all(),
          ] as { category: string }[];
          return ok(tags.filter((tag) => !category || tag.category === category));
        });
        scoped.post('/tags', (req) => {
          const { category, nameZh, nameEn, color = '#64748B' } = body(req);
          const parsed = TagSchema.safeParse({
            id: `user:${randomUUID()}`,
            category,
            nameZh,
            nameEn,
            color,
          });
          if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', parsed.error.issues);
          const t = parsed.data;
          db(req)
            .prepare('INSERT INTO user_tags VALUES (?,?,?,?,?,?)')
            .run(t.id, t.category, t.nameZh, t.nameEn, t.color, now());
          return ok({ ...t, source: 'user' });
        });
        scoped.delete('/tags/:tagId', (req) => {
          const id = params(req).tagId!;
          if (system.prepare('SELECT 1 FROM system_tags WHERE id=?').get(id))
            throw new ApiError(403, 'SYSTEM_RESOURCE_READONLY');
          const database = db(req);
          database.transaction(() => {
            if (!database.prepare('DELETE FROM user_tags WHERE id=?').run(id).changes)
              throw new ApiError(404, 'TAG_NOT_FOUND');
            for (const tpl of listTemplates(system, database)) {
              if (tpl.source === 'system' || !tpl.tagIds.includes(id)) continue;
              const tags = tpl.tagIds.filter((tag) => tag !== id);
              const definition = {
                ...tpl.definition,
                meta: { ...tpl.definition.meta, recommendedTags: tags },
              };
              database
                .prepare(
                  'UPDATE user_templates SET tags_json=?,definition_json=?,updated_at=? WHERE id=?',
                )
                .run(json(tags), json(definition), now(), tpl.id);
            }
          })();
          return ok({ deletedTagId: id });
        });

        scoped.get('/templates', (req) => {
          const q = query(req);
          const tags = text(q.tags, '').split(',').filter(Boolean);
          const term = text(q.q, '').toLowerCase();
          return ok(
            listTemplates(system, db(req)).filter(
              (t) =>
                (!tags.length ||
                  (q.match === 'all'
                    ? tags.every((tag) => t.tagIds.includes(tag))
                    : tags.some((tag) => t.tagIds.includes(tag)))) &&
                (!q.mode || t.mode === q.mode) &&
                (!q.source ||
                  q.source === 'all' ||
                  (q.source === 'system'
                    ? t.source === 'system'
                    : q.source === 'user' && t.source !== 'system')) &&
                (!term ||
                  [t.nameZh, t.nameEn, t.descriptionZh, t.descriptionEn].some((value) =>
                    value.toLowerCase().includes(term),
                  )),
            ),
          );
        });
        scoped.get('/templates/:id', (req) => {
          const id = params(req).id!;
          const detail = getTemplate(system, db(req), id);
          return ok({
            ...detail,
            ...(query(req).includeOriginal === 'true'
              ? { original: getOriginal(system, id) ?? null }
              : {}),
          });
        });
        scoped.post('/templates/validate', (req) =>
          ok(validateRenderableTemplate(body(req).definition)),
        );
        scoped.post('/templates', (req) => {
          const b = body(req);
          return ok(
            saveTemplate(
              system,
              db(req),
              randomUUID(),
              b.definition,
              stringList(b.tagIds),
              'custom',
              null,
            ),
          );
        });
        scoped.put('/templates/:id', (req) => {
          const database = db(req);
          const id = params(req).id!;
          const current = getTemplate(system, database, id);
          const b = body(req);
          const preset = current.source !== 'user-custom';
          return ok(
            saveTemplate(
              system,
              database,
              id,
              b.definition,
              stringList(b.tagIds) ?? current.tagIds,
              preset ? 'override' : 'custom',
              preset ? id : null,
            ),
          );
        });
        scoped.post('/templates/:id/fork', (req) => {
          const database = db(req);
          const source = getTemplate(system, database, params(req).id!);
          const b = body(req);
          const definition = {
            ...source.definition,
            meta: {
              ...source.definition.meta,
              nameZh: text(b.nameZh, `${source.nameZh}（副本）`.slice(0, 80), 80),
              nameEn: text(b.nameEn, `${source.nameEn} (copy)`.slice(0, 80), 80),
            },
          };
          return ok(
            saveTemplate(
              system,
              database,
              randomUUID(),
              definition,
              source.tagIds,
              'fork',
              source.source === 'system' ? source.id : source.originTemplateId,
            ),
          );
        });
        scoped.post('/templates/:id/reset', (req) => {
          const id = params(req).id!;
          const original = required<NonNullable<ReturnType<typeof getOriginal>>>(
            getOriginal(system, id),
            'TEMPLATE_NOT_FOUND',
          );
          db(req)
            .prepare(
              "DELETE FROM user_templates WHERE origin_template_id=? AND override_mode='override'",
            )
            .run(id);
          return ok(original);
        });
        scoped.delete('/templates/:id', (req) => {
          const database = db(req);
          const id = params(req).id!;
          const template = getTemplate(system, database, id);
          if (!template.canDelete) throw new ApiError(403, 'SYSTEM_RESOURCE_READONLY');
          if (
            database
              .prepare(
                `SELECT 1 FROM resume_documents d LEFT JOIN draft_templates s ON s.resume_id=d.id WHERE d.template_id=? AND s.resume_id IS NULL`,
              )
              .get(id)
          ) {
            throw new ApiError(409, 'TEMPLATE_IN_USE');
          }
          database.prepare('DELETE FROM user_templates WHERE id=?').run(id);
          return ok({ deletedId: id });
        });

        scoped.get('/resumes', (req) => {
          const database = db(req);
          return ok(
            (
              database
                .prepare('SELECT * FROM resume_documents ORDER BY updated_at DESC')
                .all() as DraftRow[]
            ).map((row) => draftSummary(system, database, row)),
          );
        });
        scoped.post('/resumes', (req) => {
          const b = body(req);
          const database = db(req);
          if (b.fromVersionId !== undefined && b.fromDraftId !== undefined)
            throw new ApiError(400, 'VALIDATION_ERROR');
          const source =
            b.fromDraftId === undefined
              ? undefined
              : draftDetail(system, database, draftRow(database, text(b.fromDraftId)));
          const snapshot = source
            ? {
                dataSnapshot: source.data,
                templateSnapshot: source.template,
                templateId: source.templateId,
                locale: source.locale,
                profileRevision: source.baseProfileRevision,
                includePageNumbers: source.includePageNumbers,
              }
            : b.fromVersionId === undefined
              ? undefined
              : versionDetail(database, text(b.fromVersionId));
          return ok(
            createDraft(
              system,
              database,
              {
                title: requiredText(b.title),
                targetRole: optionalText(b.targetRole),
                templateId: snapshot ? snapshot.templateId : requiredText(b.templateId),
                locale: b.locale === undefined ? undefined : locale(b.locale),
              },
              snapshot,
            ),
          );
        });
        scoped.get('/resumes/:id', (req) => {
          const database = db(req);
          return ok(draftDetail(system, database, draftRow(database, params(req).id!)));
        });
        scoped.put('/resumes/:id', (req) => {
          const b = body(req);
          const database = db(req);
          return ok(
            updateDraft(system, database, draftRow(database, params(req).id!), {
              title: b.title === undefined ? undefined : requiredText(b.title),
              targetRole: optionalText(b.targetRole),
              templateId: b.templateId === undefined ? undefined : requiredText(b.templateId),
              locale: b.locale === undefined ? undefined : locale(b.locale),
              data: b.data === undefined ? undefined : resumeData(b.data),
              includePageNumbers: optionalPageNumbers(b.includePageNumbers),
            }),
          );
        });
        scoped.delete('/resumes/:id', (req) => {
          const id = params(req).id!;
          if (!db(req).prepare('DELETE FROM resume_documents WHERE id=?').run(id).changes)
            throw new ApiError(404, 'RESUME_NOT_FOUND');
          return ok({ deletedId: id });
        });
        scoped.post('/resumes/:id/sync-profile', (req) => {
          const database = db(req);
          const row = draftRow(database, params(req).id!);
          const b = body(req);
          const profile = getProfile(database);
          let data = profile.data;
          let revision = profile.revision;
          if (b.strategy === 'merge-sections') {
            const sections = stringList(b.sections) ?? [];
            if (!sections.length) throw new ApiError(400, 'NO_SECTIONS_SELECTED');
            data = readJson<ResumeData>(row.data_json);
            const profileKeys = [
              'basics',
              ...builtInSections,
              ...[...data.customSections, ...profile.data.customSections].map(
                (section) => `custom:${section.id}`,
              ),
            ];
            if (!profileKeys.every((key) => sections.includes(key)))
              revision = row.base_profile_revision;
            for (const key of sections) {
              if (key === 'basics') data.basics = profile.data.basics;
              else if (builtInSections.some((section) => section === key))
                Object.assign(data, { [key]: profile.data[key as keyof ResumeData] });
              else if (key.startsWith('custom:')) {
                const id = key.slice(7);
                const custom = profile.data.customSections.find((item) => item.id === id);
                if (custom) {
                  const index = data.customSections.findIndex((item) => item.id === id);
                  if (index < 0) data.customSections.push(custom);
                  else data.customSections[index] = custom;
                } else data.customSections = data.customSections.filter((item) => item.id !== id);
              } else throw new ApiError(400, 'UNKNOWN_SECTION');
              if (Object.hasOwn(profile.data.sectionMeta, key))
                data.sectionMeta[key] = profile.data.sectionMeta[key]!;
              else delete data.sectionMeta[key];
            }
          } else if (b.strategy !== 'overwrite-all') throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(updateDraft(system, database, row, { data, profileRevision: revision }));
        });

        scoped.get('/resumes/:id/versions', (req) => {
          const database = db(req);
          const row = draftRow(database, params(req).id!);
          return ok(
            (
              database
                .prepare(
                  'SELECT * FROM resume_versions WHERE resume_id=? ORDER BY version_number DESC',
                )
                .all(row.id) as Parameters<typeof versionSummary>[0][]
            ).map(versionSummary),
          );
        });
        scoped.post('/resumes/:id/versions', (req) => {
          const { versionLabel, note, includePageNumbers } = body(req);
          if (includePageNumbers !== undefined && typeof includePageNumbers !== 'boolean')
            throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(
            publish(
              system,
              db(req),
              params(req).id!,
              optionalText(versionLabel),
              optionalText(note, 1000),
              includePageNumbers,
            ),
          );
        });
        scoped.get('/versions/diff', (req) =>
          ok(versionDiff(db(req), requiredText(query(req).from), requiredText(query(req).to))),
        );
        scoped.get('/versions/:versionId', (req) =>
          ok(versionDetail(db(req), params(req).versionId!)),
        );
        scoped.post('/versions/:versionId/restore', (req) => {
          const database = db(req);
          const snapshot = versionDetail(database, params(req).versionId!);
          const draft = draftRow(database, snapshot.resumeId);
          const b = body(req);
          if (b.mode === 'overwrite-draft')
            return ok(
              updateDraft(
                system,
                database,
                draft,
                {
                  data: snapshot.dataSnapshot,
                  templateId: snapshot.templateId,
                  locale: snapshot.locale,
                  includePageNumbers: null,
                  profileRevision: 0,
                },
                snapshot.templateSnapshot,
              ),
            );
          if (b.mode !== 'create-new-draft') throw new ApiError(400, 'VALIDATION_ERROR');
          return ok(
            createDraft(
              system,
              database,
              {
                title: text(b.newTitle, `${draft.title} (${snapshot.versionLabel})`.slice(0, 200)),
                templateId: snapshot.templateId,
              },
              snapshot,
            ),
          );
        });
        scoped.delete('/versions/:versionId', (req) => {
          const id = params(req).versionId!;
          if (!db(req).prepare('DELETE FROM resume_versions WHERE id=?').run(id).changes)
            throw new ApiError(404, 'VERSION_NOT_FOUND');
          return ok({ deletedVersionId: id });
        });
        scoped.get('/versions/:versionId/export/json', (req, reply) => {
          const v = versionDetail(db(req), params(req).versionId!);
          return reply.header('content-disposition', `attachment; filename="${v.id}.json"`).send(v);
        });
        scoped.post('/resumes/:id/export/pdf', async (req, reply) => {
          const database = db(req);
          const draft = draftDetail(system, database, draftRow(database, params(req).id!));
          const { scale, includePageNumbers } = body(req);
          if (
            (scale !== undefined && (typeof scale !== 'number' || scale < 0.1 || scale > 2)) ||
            (includePageNumbers !== undefined && typeof includePageNumbers !== 'boolean')
          )
            throw new ApiError(400, 'VALIDATION_ERROR');
          const result = await pdf.export(
            inlineAvatar(store, database, contexts.get(req)!, draft.data),
            draft.template,
            draft.locale,
            {
              scale,
              includePageNumbers: includePageNumbers ?? draft.includePageNumbers ?? undefined,
            },
          );
          return reply
            .type('application/pdf')
            .header('content-disposition', `attachment; filename="${draft.id}.pdf"`)
            .send(result);
        });
        scoped.post('/versions/:versionId/export/pdf', async (req, reply) => {
          const database = db(req);
          const v = versionDetail(database, params(req).versionId!);
          const result = await pdf.export(
            inlineAvatar(store, database, contexts.get(req)!, v.dataSnapshot),
            v.templateSnapshot,
            v.locale,
          );
          return reply
            .type('application/pdf')
            .header('content-disposition', `attachment; filename="${v.id}.pdf"`)
            .send(result);
        });

        scoped.post('/assets/avatar', async (req) => {
          const upload = await req.file();
          if (!upload) throw new ApiError(400, 'FILE_REQUIRED');
          const data = await upload.toBuffer();
          const format = data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
            ? ['image/png', 'png']
            : data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
              ? ['image/jpeg', 'jpg']
              : data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
                ? ['image/webp', 'webp']
                : null;
          if (!format || format[0] !== upload.mimetype)
            throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
          const userId = contexts.get(req)!;
          const database = db(req);
          const assetId = randomUUID();
          const filename = `${assetId}.${format[1]}`;
          const path = store.assetPath(userId, filename);
          writeFileSync(path, data, { flag: 'wx', mode: 0o600 });
          try {
            database
              .prepare('INSERT INTO user_assets VALUES (?,?,?,?,?)')
              .run(assetId, filename, format[0], data.length, now());
          } catch (error) {
            rmSync(path, { force: true });
            throw error;
          }
          return ok({ assetId, url: `/api/v1/assets/${userId}/${assetId}` });
        });
        scoped.get('/assets/:userId/:assetId', (req, reply) => {
          const { userId, assetId } = params(req);
          if (!userIdValid(userId) || userId !== contexts.get(req))
            throw new ApiError(403, 'FORBIDDEN_ASSET_ACCESS');
          const { body: content, mime } = assetData(store, db(req), userId, assetId!);
          return reply
            .type(mime)
            .header('cache-control', 'private, max-age=86400')
            .header('vary', 'X-User-Id, Origin')
            .header('x-content-type-options', 'nosniff')
            .send(content);
        });
      });
    },
    { prefix: '/api/v1' },
  );
  return app;
}
