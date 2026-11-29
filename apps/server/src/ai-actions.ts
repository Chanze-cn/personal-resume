import { builtInSections, TemplateProtocolSchema } from '@personal-resume/protocol';
import { validateRenderableTemplate } from '@personal-resume/renderer';
import { structDiff } from './db/diff.js';
import {
  getProfile,
  getTemplate,
  listTemplates,
  readJson,
  resumeData,
  saveProfile,
  saveTemplate,
} from './db/resources.js';
import { draftRow, updateDraft } from './db/resumes.js';
import { ApiError, json, type Db } from './db/store.js';
import type { ResumeData } from '@personal-resume/protocol';

type Input = Record<string, unknown>;
const invalid = () => new ApiError(400, 'INVALID_PATCH_OPERATION');

function object(value: unknown): Input {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
  return value as Input;
}
function preview(input: Input) {
  if (input.dryRun !== undefined && typeof input.dryRun !== 'boolean') throw invalid();
  return input.dryRun !== false;
}
function strings(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((entry) => typeof entry === 'string')) throw invalid();
  return value;
}
function sectionKey(value: unknown) {
  if (
    typeof value !== 'string' ||
    (!['basics', ...builtInSections].includes(value) && !/^custom:[a-zA-Z0-9_-]{1,40}$/.test(value))
  )
    throw new ApiError(400, 'INVALID_SECTION_KEY');
  return value;
}
function section(data: ResumeData, key: string): unknown {
  if (key.startsWith('custom:')) {
    const match = data.customSections.find(({ id }) => id === key.slice(7));
    if (!match) throw new ApiError(404, 'ITEM_NOT_FOUND');
    return match;
  }
  return data[key as keyof ResumeData];
}

const customItemFields = {
  timeline: 'timelineItems',
  list: 'listItems',
  tags: 'tagGroups',
  richtext: undefined,
} as const;
type Item = Record<string, unknown> & { id: string };

function patchItems(current: Item[], input: Input): Item[] {
  if (input.op === 'reorder') {
    const order = strings(input.order);
    const entries = new Map(current.map((entry) => [entry.id, entry]));
    if (
      order.length !== current.length ||
      new Set(order).size !== order.length ||
      order.some((id) => !entries.has(id))
    )
      throw invalid();
    return order.map((id) => entries.get(id)!);
  }
  if (input.op !== 'upsert' && input.op !== 'patch' && input.op !== 'remove') throw invalid();
  const value = input.op === 'remove' ? undefined : object(input.value);
  const id = input.itemId ?? (input.op === 'upsert' ? value?.id : undefined);
  if (typeof id !== 'string' || (value?.id !== undefined && value.id !== id)) throw invalid();
  const index = current.findIndex((entry) => entry.id === id);
  if (index < 0 && input.op !== 'upsert') throw new ApiError(404, 'ITEM_NOT_FOUND');
  if (!value) current.splice(index, 1);
  else {
    const item = { ...current[index], ...value, id };
    if (index < 0) current.push(item);
    else current[index] = item;
  }
  return current;
}

export function getProfileSection(db: Db, key: string) {
  return section(getProfile(db).data, sectionKey(key));
}

export function getProfileIndex(db: Db) {
  const { data, ...index } = getProfile(db);
  const { avatar: _avatar, ...basics } = data.basics;
  return {
    ...index,
    locale: data.locale,
    sectionOrder: data.sectionOrder,
    basics,
    sections: [...builtInSections, ...data.customSections.map(({ id }) => 'custom:' + id)].map(
      (key) => {
        const value = section(data, key);
        const custom = data.customSections.find(({ id }) => key === 'custom:' + id);
        const field = custom && customItemFields[custom.type];
        const items = (
          Array.isArray(value) ? value : custom && field ? (custom[field] ?? []) : []
        ) as Item[];
        return {
          key,
          count: items.length,
          items: items.map((item) => ({
            id: item.id,
            title:
              item.title ??
              item.name ??
              item.label ??
              item.groupName ??
              item.company ??
              item.category ??
              '',
          })),
        };
      },
    ),
  };
}

function candidate(previous: ResumeData, input: Input) {
  const next = structuredClone(previous);
  const key = sectionKey(input.section);
  if (input.op === 'set-meta') {
    Object.assign(next.sectionMeta, {
      [key]: { ...next.sectionMeta[key], ...object(input.value) },
    });
  } else if (key.startsWith('custom:')) {
    const index = next.customSections.findIndex(({ id }) => id === key.slice(7));
    const current = next.customSections[index];
    const itemOperation =
      input.itemId !== undefined ||
      input.op === 'remove' ||
      input.op === 'reorder' ||
      (input.op === 'upsert' && current !== undefined);
    if (itemOperation) {
      if (!current) throw new ApiError(404, 'ITEM_NOT_FOUND');
      const field = customItemFields[current.type];
      if (!field) throw invalid();
      Object.assign(current, { [field]: patchItems(current[field] ?? [], input) });
    } else {
      if (input.op !== 'patch' && input.op !== 'upsert') throw invalid();
      if (!current && input.op === 'patch') throw new ApiError(404, 'ITEM_NOT_FOUND');
      const value = object(input.value);
      const id = key.slice(7);
      if (value.id !== undefined && value.id !== id) throw invalid();
      const updated = { ...current, ...value, id };
      const definition = updated as ResumeData['customSections'][number];
      if (current) next.customSections[index] = definition;
      else next.customSections.push(definition);
    }
  } else {
    const current = section(next, key);
    if (Array.isArray(current)) Object.assign(next, { [key]: patchItems(current, input) });
    else {
      if (input.itemId !== undefined || (input.op !== 'patch' && input.op !== 'upsert'))
        throw invalid();
      Object.assign(next, { [key]: { ...object(current), ...object(input.value) } });
    }
  }
  return resumeData({
    ...next,
    locale: input.locale ?? next.locale,
    sectionOrder: input.sectionOrder ?? next.sectionOrder,
  });
}

export function patchProfileItem(db: Db, input: Input) {
  return db.transaction(() => {
    const previous = getProfile(db);
    const dryRun = preview(input);
    const data = candidate(previous.data, input);
    const diff = structDiff('data', previous.data, data);
    if (input.archiveNote !== undefined && typeof input.archiveNote !== 'string') throw invalid();
    const result = dryRun ? previous : saveProfile(db, data, true, input.archiveNote || 'AI patch');
    return { dryRun, data, diff, revision: result.revision };
  })();
}

export function patchResumeSection(system: Db, db: Db, id: string, input: Input) {
  return db.transaction(() => {
    const row = draftRow(db, id);
    const previous = readJson<ResumeData>(row.data_json);
    const dryRun = preview(input);
    const data = candidate(previous, input);
    const diff = structDiff('data', previous, data);
    const charDelta = json(data).length - json(previous).length;
    if (!dryRun) updateDraft(system, db, row, { data, locale: data.locale });
    return {
      dryRun,
      data,
      diff,
      estimatedLayoutDelta: { charDelta, recommendLayoutCheck: charDelta !== 0 },
    };
  })();
}

export function syncDraftFromProfileAction(system: Db, db: Db, id: string, input: Input) {
  return db.transaction(() => {
    const row = draftRow(db, id);
    const profile = getProfile(db);
    const previous = readJson<ResumeData>(row.data_json);
    const dryRun = preview(input);
    let data = { ...profile.data, locale: row.locale };
    let revision = profile.revision;
    if (input.mode === 'merge-sections') {
      const keys = new Set(strings(input.sections).map(sectionKey));
      if (!keys.size) throw new ApiError(400, 'NO_SECTIONS_SELECTED');
      data = structuredClone(previous);
      const profileKeys = [
        'basics',
        ...builtInSections,
        ...[...previous.customSections, ...profile.data.customSections].map(
          ({ id }) => 'custom:' + id,
        ),
      ];
      if (!profileKeys.every((key) => keys.has(key))) revision = row.base_profile_revision;
      for (const key of keys) {
        if (key.startsWith('custom:')) {
          const id = key.slice(7);
          const index = data.customSections.findIndex((entry) => entry.id === id);
          const item = profile.data.customSections.find((entry) => entry.id === id);
          if (index < 0 && item) data.customSections.push(item);
          else if (index >= 0 && item) data.customSections[index] = item;
          else if (index >= 0) data.customSections.splice(index, 1);
        } else Object.assign(data, { [key]: section(profile.data, key) });
        const meta = profile.data.sectionMeta[key];
        if (meta) data.sectionMeta[key] = meta;
        else delete data.sectionMeta[key];
      }
    } else if (input.mode !== 'overwrite-all') throw invalid();
    data = resumeData(data);
    if (!dryRun) updateDraft(system, db, row, { data, profileRevision: revision });
    return {
      dryRun,
      data,
      diff: structDiff('data', previous, data),
      baseProfileRevision: revision,
    };
  })();
}

export function recommendTemplatesAction(system: Db, db: Db, input: Input) {
  const tags = [...new Set(strings(input.tagIds ?? []))];
  const limit = Number(input.limit ?? 5);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw invalid();
  return listTemplates(system, db)
    .filter(
      (item) =>
        (!input.mode || item.mode === input.mode) &&
        (input.locale === undefined ||
          item.supportedLocales.some((locale) => locale === input.locale)) &&
        (!input.atsFriendlyOnly || item.capabilities.atsFriendly),
    )
    .map(({ definition: _definition, ...item }) => ({
      ...item,
      name: input.locale === 'en-US' ? item.nameEn : item.nameZh,
      matchedTags: tags.filter((tag) => item.tagIds.includes(tag)),
    }))
    .sort(
      (a, b) =>
        b.matchedTags.length - a.matchedTags.length ||
        Number(b.capabilities.atsFriendly) - Number(a.capabilities.atsFriendly),
    )
    .slice(0, limit);
}

function merge(before: Input, patch: Input): Input {
  return Object.fromEntries([
    ...Object.entries(before),
    ...Object.entries(patch).map(([key, value]) => {
      const prior = Object.hasOwn(before, key) ? before[key] : undefined;
      if (
        prior &&
        value &&
        typeof prior === 'object' &&
        typeof value === 'object' &&
        !Array.isArray(prior) &&
        !Array.isArray(value)
      )
        return [key, merge(object(prior), object(value))];
      return [key, value];
    }),
  ]);
}

export function tweakTemplateCowAction(system: Db, db: Db, id: string, input: Input) {
  return db.transaction(() => {
    const dryRun = preview(input);
    const template = getTemplate(system, db, id);
    const patch = object(input.patch);
    if (
      Object.keys(patch).some(
        (key) => !['page', 'tokens', 'declarative', 'customCss'].includes(key),
      )
    )
      throw invalid();
    const candidate = merge(object(template.definition), patch);
    const result = validateRenderableTemplate(candidate);
    if (!result.valid) throw new ApiError(400, 'VALIDATION_ERROR', result.errors);
    const definition = TemplateProtocolSchema.parse(candidate);
    const diff = structDiff('template', template.definition, definition);
    if (!dryRun) {
      const mode =
        template.source !== 'user-custom'
          ? 'override'
          : template.originTemplateId
            ? 'fork'
            : 'custom';
      saveTemplate(
        system,
        db,
        id,
        definition,
        template.tagIds,
        mode,
        mode === 'override' ? id : template.originTemplateId,
      );
    }
    return { dryRun, definition, diff };
  })();
}
