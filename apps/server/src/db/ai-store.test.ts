import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createStore } from './store.js';
import { createDraft, draftRow, updateDraft } from './resumes.js';
import {
  applyProposal,
  createProposal,
  getTargetJd,
  listProposals,
  rejectProposal,
  upsertTargetJd,
} from './ai-store.js';

it('TC-AI-009/010 migrates legacy databases and applies proposals transactionally', () => {
  const dir = mkdtempSync(join(tmpdir(), 'proposal-test-'));
  const store = createStore(dir);
  try {
    const id = 'test-user';
    const original = store.userDb(id);
    original.exec(
      'DROP TABLE evidence_notes; DROP TABLE ai_proposals; DROP TABLE target_jds; DELETE FROM schema_migrations WHERE version=3',
    );
    store.closeUser(id);
    const db = store.userDb(id);
    expect(db.prepare('SELECT version FROM schema_migrations ORDER BY version').all()).toEqual([
      { version: 1 },
      { version: 2 },
      { version: 3 },
    ]);
    expect(store.userDb(id)).toBe(db);
    const { system } = store;
    const draft = createDraft(system, db, { title: 'Fixture', templateId: 'tech-modern-clean' });
    const propose = (name: string) =>
      createProposal(system, db, {
        targetType: 'resume',
        targetId: draft.id,
        rationale: 'Fixture',
        patch: { section: 'basics', op: 'patch', dryRun: false, value: { name } },
      });
    const pending = propose('Approved');
    expect(pending.status).toBe('pending');
    expect(JSON.parse(draftRow(db, draft.id).data_json)).toEqual(draft.data);
    expect(applyProposal(system, db, pending.id).status).toBe('applied');
    expect(JSON.parse(draftRow(db, draft.id).data_json).basics.name).toBe('Approved');
    expect(() => applyProposal(system, db, pending.id)).toThrow('PROPOSAL_ALREADY_RESOLVED');
    const stale = propose('Stale');
    updateDraft(system, db, draftRow(db, draft.id), { title: 'Manual edit' });
    expect(() => applyProposal(system, db, stale.id)).toThrow('PROPOSAL_STALE');
    expect(draftRow(db, draft.id).title).toBe('Manual edit');
    expect(listProposals(db, { status: 'pending' }).map(({ id }) => id)).toEqual([stale.id]);
    expect(rejectProposal(db, stale.id).status).toBe('rejected');
    expect(() => rejectProposal(db, stale.id)).toThrow('PROPOSAL_ALREADY_RESOLVED');
    expect(
      upsertTargetJd(db, draft.id, {
        companyName: '',
        roleTitle: '',
        rawText: 'JD',
        parsedJson: {},
      }),
    ).toMatchObject({ rawText: 'JD' });
    expect(getTargetJd(db, draft.id)?.resumeId).toBe(draft.id);
    db.prepare('DELETE FROM resume_documents WHERE id = ?').run(draft.id);
    expect(db.prepare('SELECT * FROM target_jds').all()).toEqual([]);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
