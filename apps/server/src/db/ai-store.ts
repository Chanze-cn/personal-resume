import { randomUUID } from 'node:crypto';
import { patchProfileItem, patchResumeSection, tweakTemplateCowAction } from '../ai-actions.js';
import type { DiffEntry } from './diff.js';
import { getProfile, getTemplate, readJson, required } from './resources.js';
import { draftDetail, draftRow } from './resumes.js';
import { ApiError, hash, json, now, type Db } from './store.js';

export type TargetType = 'profile' | 'resume' | 'template';
export interface TargetJdParsed {
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  implicitPainPoints: string[];
  skillClusters: string[];
}

export interface AiProposalRecord {
  id: string;
  targetType: TargetType;
  targetId: string;
  baseHash: string;
  patch: Record<string, unknown>;
  diff: DiffEntry[];
  rationale: string;
  status: 'pending' | 'applied' | 'rejected';
  createdAt: string;
  resolvedAt: string | null;
}
type ProposalRow = Omit<AiProposalRecord, 'patch' | 'diff'> & {
  patchJson: string;
  diffJson: string;
};
const proposalFields =
  'id, target_type AS targetType, target_id AS targetId, base_hash AS baseHash, patch_json AS patchJson, diff_json AS diffJson, rationale, status, created_at AS createdAt, resolved_at AS resolvedAt';
const proposalRecord = ({ patchJson, diffJson, ...row }: ProposalRow): AiProposalRecord => ({
  ...row,
  patch: readJson(patchJson),
  diff: readJson(diffJson),
});

function currentTarget(system: Db, db: Db, type: TargetType, id: string) {
  switch (type) {
    case 'profile':
      return getProfile(db).data;
    case 'resume': {
      const { data, template, locale, title, targetRole, includePageNumbers } = draftDetail(
        system,
        db,
        draftRow(db, id),
      );
      return { data, template, locale, title, targetRole, includePageNumbers };
    }
    case 'template':
      return getTemplate(system, db, id).definition;
  }
}

function runPatch(
  system: Db,
  db: Db,
  type: TargetType,
  id: string,
  patch: Record<string, unknown>,
  dryRun: boolean,
) {
  const input = { ...patch, dryRun };
  switch (type) {
    case 'profile':
      return patchProfileItem(db, input);
    case 'resume':
      return patchResumeSection(system, db, id, input);
    case 'template':
      return tweakTemplateCowAction(system, db, id, input);
  }
}

export function listProposals(
  db: Db,
  filter: { targetType?: TargetType; targetId?: string; status?: AiProposalRecord['status'] },
) {
  return (
    db
      .prepare(
        `SELECT ${proposalFields} FROM ai_proposals
      WHERE (? IS NULL OR target_type=?) AND (? IS NULL OR target_id=?) AND (? IS NULL OR status=?)
      ORDER BY created_at DESC,rowid DESC`,
      )
      .all(
        filter.targetType ?? null,
        filter.targetType ?? null,
        filter.targetId ?? null,
        filter.targetId ?? null,
        filter.status ?? null,
        filter.status ?? null,
      ) as ProposalRow[]
  ).map(proposalRecord);
}

function getProposal(db: Db, id: string) {
  return proposalRecord(
    required<ProposalRow>(
      db.prepare(`SELECT ${proposalFields} FROM ai_proposals WHERE id=?`).get(id),
      'PROPOSAL_NOT_FOUND',
    ),
  );
}

export function createProposal(
  system: Db,
  db: Db,
  input: Pick<AiProposalRecord, 'targetType' | 'targetId' | 'patch' | 'rationale'>,
) {
  const { targetType, targetId, patch, rationale } = input;
  if (targetType === 'profile' && targetId !== 'primary')
    throw new ApiError(400, 'VALIDATION_ERROR');
  return db
    .transaction(() => {
      const { diff } = runPatch(system, db, targetType, targetId, patch, true);
      const baseHash = hash(json(currentTarget(system, db, targetType, targetId)));
      const id = randomUUID();
      db.prepare(
        `INSERT INTO ai_proposals
      (id,target_type,target_id,base_hash,patch_json,diff_json,rationale,created_at) VALUES (?,?,?,?,?,?,?,?)`,
      ).run(id, targetType, targetId, baseHash, json(patch), json(diff), rationale, now());
      return getProposal(db, id);
    })
    .immediate();
}

function resolveProposal(
  db: Db,
  id: string,
  status: 'applied' | 'rejected',
  apply?: (proposal: AiProposalRecord) => void,
) {
  return db
    .transaction(() => {
      const proposal = getProposal(db, id);
      if (proposal.status !== 'pending') throw new ApiError(409, 'PROPOSAL_ALREADY_RESOLVED');
      apply?.(proposal);
      db.prepare('UPDATE ai_proposals SET status=?, resolved_at=? WHERE id=?').run(
        status,
        now(),
        id,
      );
      return getProposal(db, id);
    })
    .immediate();
}

export function applyProposal(system: Db, db: Db, id: string) {
  return resolveProposal(db, id, 'applied', (proposal) => {
    const { targetId, targetType, baseHash, patch } = proposal;
    let current: unknown;
    try {
      current = currentTarget(system, db, targetType, targetId);
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 404)
        throw new ApiError(409, 'PROPOSAL_STALE');
      throw error;
    }
    if (hash(json(current)) !== baseHash) throw new ApiError(409, 'PROPOSAL_STALE');
    runPatch(system, db, targetType, targetId, patch, false);
  });
}

export function rejectProposal(db: Db, id: string) {
  return resolveProposal(db, id, 'rejected');
}

interface JdInput {
  companyName: string;
  roleTitle: string;
  rawText: string;
  parsedJson: Partial<TargetJdParsed>;
}
type JdRow = Omit<JdInput, 'parsedJson'> & {
  id: string;
  resumeId: string;
  parsedJson: string;
  createdAt: string;
  updatedAt: string;
};

export function getTargetJd(db: Db, resumeId: string) {
  draftRow(db, resumeId);
  const row = db
    .prepare(
      `SELECT id, resume_id AS resumeId, company_name AS companyName, role_title AS roleTitle, raw_text AS rawText,
    parsed_json AS parsedJson, created_at AS createdAt, updated_at AS updatedAt FROM target_jds WHERE resume_id=?`,
    )
    .get(resumeId) as JdRow | undefined;
  return row ? { ...row, parsedJson: readJson<Partial<TargetJdParsed>>(row.parsedJson) } : null;
}

export function upsertTargetJd(db: Db, resumeId: string, input: JdInput) {
  return db
    .transaction(() => {
      draftRow(db, resumeId);
      const time = now();
      db.prepare(
        `INSERT INTO target_jds VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(resume_id) DO UPDATE SET company_name=excluded.company_name, role_title=excluded.role_title,
      raw_text=excluded.raw_text, parsed_json=excluded.parsed_json, updated_at=excluded.updated_at`,
      ).run(
        randomUUID(),
        resumeId,
        input.companyName,
        input.roleTitle,
        input.rawText,
        json(input.parsedJson),
        time,
        time,
      );
      return getTargetJd(db, resumeId)!;
    })
    .immediate();
}

export function deleteTargetJd(db: Db, resumeId: string) {
  draftRow(db, resumeId);
  return {
    deleted: db.prepare('DELETE FROM target_jds WHERE resume_id=?').run(resumeId).changes > 0,
  };
}

type EvidenceInput = {
  relatedSection: string;
  relatedItemId?: string;
  factSummary: string;
  metricSource: string;
};
const evidenceFields =
  'id,related_section AS relatedSection,related_item_id AS relatedItemId,fact_summary AS factSummary,metric_source AS metricSource,verified_by_user AS verifiedByUser,created_at AS createdAt';
type EvidenceRow = EvidenceInput & { id: string; createdAt: string; verifiedByUser: number };
const noteRecord = (row: EvidenceRow) => ({ ...row, verifiedByUser: !!row.verifiedByUser });

export function createEvidenceNote(db: Db, input: EvidenceInput) {
  const id = randomUUID();
  db.prepare('INSERT INTO evidence_notes VALUES (?,?,?,?,?,1,?)').run(
    id,
    input.relatedSection,
    input.relatedItemId ?? null,
    input.factSummary,
    input.metricSource,
    now(),
  );
  return noteRecord(
    db.prepare(`SELECT ${evidenceFields} FROM evidence_notes WHERE id=?`).get(id) as EvidenceRow,
  );
}

export function listEvidenceNotes(db: Db) {
  return (
    db
      .prepare(`SELECT ${evidenceFields} FROM evidence_notes ORDER BY created_at DESC,rowid DESC`)
      .all() as EvidenceRow[]
  ).map(noteRecord);
}

export function deleteEvidenceNote(db: Db, id: string) {
  return { deleted: db.prepare('DELETE FROM evidence_notes WHERE id=?').run(id).changes > 0 };
}
