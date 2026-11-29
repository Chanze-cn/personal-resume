import { randomUUID } from 'node:crypto';
import type { Locale, ResumeData, TemplateProtocol } from '@personal-resume/protocol';
import { ApiError, hash, json, now, type Db } from './store.js';
import { getProfile, getTemplate, readJson, required } from './resources.js';

export type DraftRow = {
  id: string;
  title: string;
  target_role: string;
  locale: Locale;
  template_id: string;
  data_json: string;
  base_profile_revision: number;
  latest_version_number: number;
  created_at: string;
  updated_at: string;
  include_page_numbers: 0 | 1 | null;
};
type VersionRow = {
  id: string;
  resume_id: string;
  version_number: number;
  version_label: string;
  note: string;
  locale: Locale;
  template_id: string;
  template_name_snapshot: string;
  template_snapshot_json: string;
  data_snapshot_json: string;
  content_hash: string;
  created_at: string;
};
export const draftRow = (db: Db, id: string) =>
  required<DraftRow>(
    db.prepare('SELECT * FROM resume_documents WHERE id=?').get(id),
    'RESUME_NOT_FOUND',
  );
function draftTemplate(system: Db, db: Db, row: DraftRow) {
  const frozen = db
    .prepare('SELECT definition_json FROM draft_templates WHERE resume_id=?')
    .get(row.id) as { definition_json: string } | undefined;
  return frozen
    ? readJson<TemplateProtocol>(frozen.definition_json)
    : getTemplate(system, db, row.template_id).definition;
}
export const draftSummary = (system: Db, db: Db, row: DraftRow) => {
  const template = draftTemplate(system, db, row);
  const count = db
    .prepare('SELECT count(*) AS count FROM resume_versions WHERE resume_id=?')
    .get(row.id) as { count: number };
  return {
    id: row.id,
    title: row.title,
    targetRole: row.target_role,
    locale: row.locale,
    templateId: row.template_id,
    templateName: row.locale === 'zh-CN' ? template.meta.nameZh : template.meta.nameEn,
    includePageNumbers: row.include_page_numbers === null ? null : row.include_page_numbers === 1,
    baseProfileRevision: row.base_profile_revision,
    latestVersionNumber: row.latest_version_number,
    versionCount: count.count,
    isProfileOutdated: getProfile(db).revision !== row.base_profile_revision,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};
export const draftDetail = (system: Db, db: Db, row: DraftRow) => ({
  ...draftSummary(system, db, row),
  data: readJson<ResumeData>(row.data_json),
  template: draftTemplate(system, db, row),
});
export function createDraft(
  system: Db,
  db: Db,
  options: { title: string; targetRole?: string; templateId: string; locale?: Locale },
  snapshot?: Pick<
    ReturnType<typeof versionDetail>,
    'locale' | 'dataSnapshot' | 'templateId' | 'templateSnapshot'
  > & { profileRevision?: number; includePageNumbers?: boolean | null },
) {
  const profile = getProfile(db);
  const locale = options.locale ?? snapshot?.locale ?? profile.data.locale;
  const data = { ...(snapshot?.dataSnapshot ?? profile.data), locale };
  const id = randomUUID();
  const templateId = snapshot?.templateId ?? options.templateId;
  if (!snapshot) getTemplate(system, db, templateId);
  return db.transaction(() => {
    db.prepare(
      `INSERT INTO resume_documents
      (id,title,target_role,locale,template_id,data_json,base_profile_revision,created_at,updated_at,include_page_numbers)
      VALUES (?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      options.title,
      options.targetRole ?? '',
      locale,
      templateId,
      json(data),
      snapshot ? (snapshot.profileRevision ?? 0) : profile.revision,
      now(),
      now(),
      snapshot?.includePageNumbers == null ? null : Number(snapshot.includePageNumbers),
    );
    if (snapshot)
      db.prepare('INSERT INTO draft_templates VALUES (?,?)').run(
        id,
        json(snapshot.templateSnapshot),
      );
    return draftDetail(system, db, draftRow(db, id));
  })();
}

export function updateDraft(
  system: Db,
  db: Db,
  row: DraftRow,
  changes: {
    title?: string;
    targetRole?: string;
    locale?: Locale;
    templateId?: string;
    data?: ResumeData;
    profileRevision?: number;
    includePageNumbers?: boolean | null;
  },
  frozen?: TemplateProtocol,
) {
  const locale = changes.locale ?? row.locale;
  const data = { ...(changes.data ?? readJson<ResumeData>(row.data_json)), locale };
  const pageNumbers =
    changes.includePageNumbers === undefined
      ? row.include_page_numbers
      : changes.includePageNumbers === null
        ? null
        : Number(changes.includePageNumbers);
  if (changes.templateId && !frozen) getTemplate(system, db, changes.templateId);
  return db.transaction(() => {
    db.prepare(
      `UPDATE resume_documents SET title=?,target_role=?,locale=?,template_id=?,data_json=?,
      base_profile_revision=?, updated_at=?, include_page_numbers=? WHERE id=?`,
    ).run(
      changes.title ?? row.title,
      changes.targetRole ?? row.target_role,
      locale,
      changes.templateId ?? row.template_id,
      json(data),
      changes.profileRevision ?? row.base_profile_revision,
      now(),
      pageNumbers,
      row.id,
    );
    if (frozen)
      db.prepare('INSERT OR REPLACE INTO draft_templates VALUES (?,?)').run(row.id, json(frozen));
    else if (changes.templateId)
      db.prepare('DELETE FROM draft_templates WHERE resume_id=?').run(row.id);
    return draftDetail(system, db, draftRow(db, row.id));
  })();
}

export const versionSummary = (row: VersionRow) => ({
  id: row.id,
  resumeId: row.resume_id,
  versionNumber: row.version_number,
  versionLabel: row.version_label,
  note: row.note,
  locale: row.locale,
  templateId: row.template_id,
  templateNameSnapshot: row.template_name_snapshot,
  contentHash: row.content_hash,
  createdAt: row.created_at,
});
export function versionDetail(db: Db, id: string) {
  const row = required<VersionRow>(
    db.prepare('SELECT * FROM resume_versions WHERE id=?').get(id),
    'VERSION_NOT_FOUND',
  );
  return {
    ...versionSummary(row),
    dataSnapshot: readJson<ResumeData>(row.data_snapshot_json),
    templateSnapshot: readJson<TemplateProtocol>(row.template_snapshot_json),
  };
}
export function publish(
  system: Db,
  db: Db,
  id: string,
  label?: string,
  note?: string,
  includePageNumbers?: boolean,
) {
  return db.transaction(() => {
    const row = draftRow(db, id);
    const effective = draftTemplate(system, db, row);
    const pageNumbers =
      includePageNumbers ??
      (row.include_page_numbers === null ? undefined : row.include_page_numbers === 1);
    const template =
      pageNumbers === undefined
        ? effective
        : {
            ...effective,
            page: {
              ...effective.page,
              pagination: { ...effective.page.pagination, showPageNumbers: pageNumbers },
            },
          };
    const versionId = randomUUID();
    const number = row.latest_version_number + 1;
    const definition = json(template);
    db.prepare('INSERT INTO resume_versions VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(
      versionId,
      id,
      number,
      label || `v${number}`,
      note ?? '',
      row.locale,
      row.template_id,
      row.locale === 'zh-CN' ? template.meta.nameZh : template.meta.nameEn,
      definition,
      row.data_json,
      hash(json([row.data_json, definition, row.locale])),
      now(),
    );
    db.prepare('UPDATE resume_documents SET latest_version_number=? WHERE id=?').run(number, id);
    return versionDetail(db, versionId);
  })();
}

export function versionDiff(db: Db, from: string, to: string) {
  const left = versionDetail(db, from);
  const right = versionDetail(db, to);
  if (left.resumeId !== right.resumeId) throw new ApiError(400, 'VERSION_RESUME_MISMATCH');
  const changes: {
    path: string;
    kind: 'added' | 'removed' | 'changed';
    before?: unknown;
    after?: unknown;
  }[] = [];
  function walk(path: string, before: unknown, after: unknown) {
    if (Object.is(before, after)) return;
    if (before && after && typeof before === 'object' && typeof after === 'object') {
      const index = (values: unknown[]) =>
        values.every((item) => item && typeof item === 'object' && 'id' in item)
          ? Object.fromEntries(values.map((item) => [(item as { id: string }).id, item]))
          : values;
      const a = (Array.isArray(before) ? index(before) : before) as Record<string, unknown>;
      const b = (Array.isArray(after) ? index(after) : after) as Record<string, unknown>;
      if (
        Array.isArray(before) &&
        Array.isArray(after) &&
        !Array.isArray(a) &&
        !Array.isArray(b) &&
        json(Object.keys(a)) !== json(Object.keys(b))
      )
        walk(path + '.$order', json(Object.keys(a)), json(Object.keys(b)));
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
        walk(
          path + '.' + key,
          Object.hasOwn(a, key) ? a[key] : undefined,
          Object.hasOwn(b, key) ? b[key] : undefined,
        );
      return;
    }
    changes.push({
      path,
      kind: before === undefined ? 'added' : after === undefined ? 'removed' : 'changed',
      before,
      after,
    });
  }
  walk('data', left.dataSnapshot, right.dataSnapshot);
  walk('template', left.templateSnapshot, right.templateSnapshot);
  walk('locale', left.locale, right.locale);
  return { from, to, changes };
}
