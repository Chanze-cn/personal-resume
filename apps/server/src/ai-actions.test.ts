import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { getProfileIndex, patchProfileItem } from './ai-actions.js';
import { getProfile } from './db/resources.js';
import { createStore } from './db/store.js';

it('keeps custom section item previews isolated and archives confirmed profile updates', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ai-actions-'));
  const store = createStore(dir);
  try {
    const db = store.userDb('fixture');
    patchProfileItem(db, {
      section: 'custom:pair',
      op: 'upsert',
      dryRun: false,
      value: {
        visible: true,
        title: 'Pair',
        type: 'list',
        listItems: [
          { id: 'first', visible: true, label: 'First' },
          { id: 'last', visible: true, label: 'Last' },
        ],
      },
    });
    const previous = getProfile(db);
    const input = { section: 'custom:pair', op: 'reorder', order: ['last', 'first'] };
    expect(getProfileIndex(db).sections.find(({ key }) => key === input.section)?.count).toBe(2);
    expect(patchProfileItem(db, input).diff[0]).toMatchObject({
      path: 'data.customSections.pair.listItems.$order',
    });
    expect(getProfile(db)).toEqual(previous);
    expect(patchProfileItem(db, { ...input, dryRun: false }).revision).toBe(previous.revision + 1);
    expect(
      db
        .prepare('SELECT profile_revision FROM profile_archives WHERE profile_revision=?')
        .get(previous.revision),
    ).toEqual({ profile_revision: previous.revision });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
