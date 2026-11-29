import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { createApp } from './app.js';

const dir = mkdtempSync(join(tmpdir(), 'resume-api-'));
const log: string[] = [];
const app = await createApp({
  dataDir: dir,
  logger: true,
  logStream: {
    write: (message) => {
      log.push(message);
    },
  },
});
afterAll(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

it('isolates users and assets and preserves snapshots across template and profile edits', async () => {
  const call = async (
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    id?: string,
    payload?: object,
    status = 200,
  ) => {
    const response = await app.inject({
      method,
      url: '/api/v1' + path,
      headers: id ? { 'x-user-id': id } : {},
      payload,
    });
    expect(response.statusCode, response.body).toBe(status);
    return response.json().data;
  };
  await call(
    'POST',
    '/users',
    undefined,
    { id: 'alice', displayName: 'Alice', seedDemoProfile: true },
    201,
  );
  await call('POST', '/users', undefined, { id: 'bobby', displayName: 'Bob' }, 201);
  await call('GET', '/profile', undefined, undefined, 401);
  await call('GET', '/profile', '../alice', undefined, 400);
  await call('GET', '/assets/alice/image', 'bobby', undefined, 403);
  expect(existsSync(join(dir, 'users/alice/user.db'))).toBe(true);
  expect(existsSync(join(dir, 'users/bobby/user.db'))).toBe(true);
  const profile = await call('GET', '/profile', 'alice');
  const url = '/templates/tech-modern-clean';
  const { definition } = await call('GET', url, 'alice');
  const edited = { ...definition, meta: { ...definition.meta, nameZh: '自己的模板' } };
  expect((await call('PUT', url, 'alice', { definition: edited })).source).toBe('user-override');
  expect((await call('GET', url, 'bobby')).definition).toEqual(definition);
  const draft = await call('POST', '/resumes', 'alice', {
    title: 'Backend',
    templateId: definition.id,
  });
  await call('GET', `/resumes/${draft.id}`, 'bobby', undefined, 404);
  const version = await call('POST', `/resumes/${draft.id}/versions`, 'alice', {});
  await call('PUT', '/profile', 'alice', {
    data: { ...profile.data, basics: { name: 'Updated' } },
  });
  expect((await call('POST', url + '/reset', 'alice')).definition).toEqual(definition);
  expect((await call('GET', '/profile', 'bobby')).data.basics.name).toBe('姓名');
  const saved = await call('GET', `/versions/${version.id}`, 'alice');
  expect(saved.dataSnapshot).toEqual(profile.data);
  expect(saved.templateSnapshot).toEqual(edited);
  const exported = await app.inject({
    url: `/api/v1/versions/${version.id}/export/json`,
    headers: { 'x-user-id': 'alice' },
  });
  expect(exported.json()).toEqual(saved);
  const restored = await call('POST', `/versions/${version.id}/restore`, 'alice', {
    mode: 'overwrite-draft',
  });
  expect(restored.template).toEqual(edited);
});

it('serves an uploaded avatar only to its workspace', async () => {
  const create = async (id: string) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/users',
      payload: { id, displayName: id },
    });
  expect((await create('avatar-owner')).statusCode).toBe(201);
  expect((await create('avatar-guest')).statusCode).toBe(201);
  const image = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
    'base64',
  );
  const boundary = 'resume-test-boundary';
  const upload = await app.inject({
    method: 'POST',
    url: '/api/v1/assets/avatar',
    headers: {
      'x-user-id': 'avatar-owner',
      'content-type': `multipart/form-data; boundary=${boundary}`,
    },
    payload: Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="avatar.png"\r\nContent-Type: image/png\r\n\r\n`,
      ),
      image,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
  });
  expect(upload.statusCode, upload.body).toBe(200);
  const path = upload.json().data.url;
  const request = (id: string) => app.inject({ url: path, headers: { 'x-user-id': id } });
  expect((await request('avatar-guest')).statusCode).toBe(403);
  const result = await request('avatar-owner');
  expect(result.statusCode).toBe(200);
  expect(result.headers['content-type']).toBe('image/png');
  expect(result.rawPayload).toEqual(image);
});

it('persists draft page numbers and preserves the update reminder after a partial sync', async () => {
  const user = 'page-options-test';
  await app.inject({
    method: 'POST',
    url: '/api/v1/users',
    payload: { id: user, displayName: user },
  });
  const call = async (method: 'GET' | 'POST' | 'PUT', path: string, payload?: object) => {
    const response = await app.inject({
      method,
      url: '/api/v1' + path,
      headers: { 'x-user-id': user },
      payload,
    });
    expect(response.statusCode, response.body).toBe(200);
    return response.json().data;
  };
  const draft = await call('POST', '/resumes', {
    title: 'Page options',
    templateId: 'tech-modern-clean',
  });
  const path = `/resumes/${draft.id}`;
  expect(draft.includePageNumbers).toBeNull();
  await call('PUT', path, { includePageNumbers: true });
  expect((await call('GET', path)).includePageNumbers).toBe(true);
  const version = await call('POST', path + '/versions', {});
  expect(version.templateSnapshot.page.pagination.showPageNumbers).toBe(true);

  const profile = await call('GET', '/profile');
  await call('PUT', '/profile', { data: { ...profile.data, summary: { content: 'Updated' } } });
  const partial = await call('POST', path + '/sync-profile', {
    strategy: 'merge-sections',
    sections: ['basics'],
  });
  expect(partial.data.summary.content).toBe('');
  expect(partial.isProfileOutdated).toBe(true);
  const full = await call('POST', path + '/sync-profile', { strategy: 'overwrite-all' });
  expect(full.data.summary.content).toBe('Updated');
  expect(full.isProfileOutdated).toBe(false);
  expect(full.includePageNumbers).toBe(true);

  await call('PUT', path, { includePageNumbers: false });
  const restored = await call('POST', `/versions/${version.id}/restore`, {
    mode: 'overwrite-draft',
  });
  expect(restored.includePageNumbers).toBeNull();
  expect(restored.template.page.pagination.showPageNumbers).toBe(true);
});

it('TC-AI-001/002/003/005/007 previews, commits and isolates AI edits', async () => {
  const call = async (url: string, id?: string, payload?: object, status = 200) => {
    const res = await app.inject({
      method: payload ? 'POST' : 'GET',
      url: '/api/v1' + url,
      headers: id ? { 'x-user-id': id } : {},
      payload,
    });
    expect(res.statusCode, res.body).toBe(status);
    return res.json().data;
  };
  await call('/users', undefined, { id: 'test-ai', displayName: 'Test' }, 201);
  await call('/users', undefined, { id: 'guest-ai', displayName: 'Guest' }, 201);
  const actor = 'test-ai';
  const profile = await call('/profile', actor);
  const patch = { section: 'basics', op: 'patch', value: { name: 'AI Fixture' } };
  expect((await call('/ai/profile/patch', actor, patch)).diff).toEqual([
    {
      path: 'data.basics.name',
      kind: 'changed',
      before: profile.data.basics.name,
      after: 'AI Fixture',
    },
  ]);
  expect(await call('/profile', actor)).toEqual(profile);
  await call('/ai/profile/patch', actor, { ...patch, dryRun: false });
  expect((await call('/profile', actor)).revision).toBe(profile.revision + 1);
  expect(await call('/profile/archives', actor)).toMatchObject([
    { profileRevision: profile.revision },
  ]);
  expect((await call('/ai/profile/index', actor)).basics.name).toBe('AI Fixture');
  expect((await call('/ai/profile/sections/basics', actor)).name).toBe('AI Fixture');
  await call('/ai/profile/index', undefined, undefined, 401);
  await call('/ai/profile/index', 'system', undefined, 400);
  for (const id of ['first', 'second']) {
    await call('/ai/profile/patch', actor, {
      section: 'work',
      op: 'upsert',
      dryRun: false,
      value: {
        id,
        visible: true,
        company: 'Fixture',
        position: 'Tester',
        startDate: '2020',
        isCurrent: true,
        highlights: [],
      },
    });
  }
  const beforeReorder = await call('/profile', actor);
  const moved = await call('/ai/profile/patch', actor, {
    section: 'work',
    op: 'reorder',
    order: ['second', 'first'],
  });
  expect(moved.diff).toEqual([
    {
      path: 'data.work.$order',
      kind: 'changed',
      before: '["first","second"]',
      after: '["second","first"]',
    },
  ]);
  expect(await call('/profile', actor)).toEqual(beforeReorder);
  const templateId = 'tech-modern-clean';
  const original = await call('/templates/' + templateId, actor);
  expect(await call('/ai/templates/recommend', actor)).not.toHaveLength(0);
  const draft = await call('/resumes', actor, { title: 'Fixture', templateId });
  const version = await call('/resumes/' + draft.id + '/versions', actor, {});
  const patchPath = '/ai/resumes/' + draft.id + '/patch';
  const draftPatch = { section: 'basics', op: 'patch', value: { name: 'Draft Fixture' } };
  const beforePatch = await call('/resumes/' + draft.id, actor);
  expect((await call(patchPath, actor, draftPatch)).dryRun).toBe(true);
  expect(await call('/resumes/' + draft.id, actor)).toEqual(beforePatch);
  await call(patchPath, actor, { ...draftPatch, value: { unknownField: true } }, 400);
  await call(patchPath, 'guest-ai', { ...draftPatch, dryRun: false }, 404);
  await call(patchPath, actor, { ...draftPatch, dryRun: false });
  await call('/ai/resumes/' + draft.id + '/sync-profile', actor, { mode: 'overwrite-all' });
  const tweak = '/ai/templates/' + templateId + '/tweak-cow';
  for (const customCss of ['@import "x";', '.a { background: url(http://example.invalid); }'])
    await call(tweak, actor, { patch: { customCss } }, 400);
  await call(tweak, actor, { patch: { page: { marginMm: { top: 5 } } }, dryRun: false });
  expect((await call('/templates/' + templateId, actor)).source).toBe('user-override');
  expect(await call('/templates/' + templateId, 'guest-ai')).toEqual(original);
  expect(await call('/templates/' + templateId + '/reset', actor, {})).toEqual(original);
  expect((await call('/versions/' + version.id, actor)).dataSnapshot.basics.name).toBe(
    'AI Fixture',
  );
  await call('/versions/' + version.id, 'guest-ai', undefined, 404);
});

it('TC-AI-006 excludes profile PII and content from logs for all AI endpoints', async () => {
  const actor = 'private-ai';
  const sentinels = [
    'Private Fixture',
    '12345678901',
    'fixture@example.test',
    'Private work fixture',
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
  ];
  const [name, phone, email, company, avatar] = sentinels;
  const call = async (
    method: 'GET' | 'POST' | 'PUT',
    url: string,
    payload?: object,
    status = 200,
  ) => {
    const result = await app.inject({
      method,
      url: '/api/v1' + url,
      headers: { 'x-user-id': actor },
      payload,
    });
    expect(result.statusCode, result.body).toBe(status);
    return result.json().data;
  };
  await call('POST', '/users', { id: actor, displayName: 'Test' }, 201);
  const { data } = await call('GET', '/profile');
  await call('PUT', '/profile', {
    data: {
      ...data,
      basics: { name, phone, email, avatar: 'data:image/png;base64,' + avatar },
      work: [
        {
          id: 'work-fixture',
          visible: true,
          company,
          position: 'Tester',
          startDate: '2020',
          isCurrent: true,
          highlights: [],
        },
      ],
    },
  });
  const templateId = 'tech-modern-clean';
  const { id } = await call('POST', '/resumes', { title: 'Fixture', templateId });
  await call('GET', '/ai/profile/index');
  await call('GET', '/ai/profile/sections/work');
  await call('POST', '/ai/profile/patch', { section: 'basics', op: 'patch', value: { name } });
  await call('POST', '/ai/resumes/' + id + '/patch', {
    section: 'basics',
    op: 'patch',
    value: { name },
  });
  await call('POST', '/ai/resumes/' + id + '/sync-profile', { mode: 'overwrite-all' });
  await call('GET', '/ai/templates/recommend');
  await call('POST', '/ai/templates/' + templateId + '/tweak-cow', { patch: {} });
  await call('POST', '/resumes/' + id + '/inspect-layout', {});
  const output = log.join('');
  expect(output).toContain('/api/v1/resumes/:id/inspect-layout');
  for (const value of sentinels) expect(output).not.toContain(value);
}, 30_000);

it('TC-AI-009/010/011 isolates proposal, JD, evidence and document APIs', async () => {
  const user = 'review-ai';
  const call = async (
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    status: number,
    payload?: object,
    actor = user,
  ) => {
    const result = await app.inject({
      method,
      url: '/api/v1' + url,
      headers: { 'x-user-id': actor },
      payload,
    });
    expect(result.statusCode, result.body).toBe(status);
    return result.json().data;
  };
  await call('POST', '/users', 201, { id: user, displayName: 'Reviewer' });
  await call('POST', '/users', 201, { id: 'review-guest', displayName: 'Guest' });
  const draft = await call('POST', '/resumes', 200, {
    title: 'Fixture',
    templateId: 'tech-modern-clean',
  });
  const jdPath = '/resumes/' + draft.id + '/jd';
  expect(await call('GET', jdPath, 200)).toBeNull();
  const jd = await call('PUT', jdPath, 200, {
    rawText: 'Private job description',
    parsedJson: { mustHaveSkills: ['TypeScript'] },
  });
  expect(await call('GET', jdPath, 200)).toEqual(jd);
  await call('GET', jdPath, 404, undefined, 'review-guest');
  expect(await call('DELETE', jdPath, 200)).toEqual({ deleted: true });
  const note = await call('POST', '/evidence-notes', 201, {
    relatedSection: 'work',
    factSummary: 'Private evidence',
  });
  expect(await call('GET', '/evidence-notes', 200)).toEqual([note]);
  expect(await call('GET', '/evidence-notes', 200, undefined, 'review-guest')).toEqual([]);
  expect(await call('DELETE', '/evidence-notes/' + note.id, 200)).toEqual({ deleted: true });
  const proposal = await call('POST', '/proposals', 201, {
    targetType: 'resume',
    targetId: draft.id,
    patch: { section: 'basics', op: 'patch', value: { name: 'Proposal candidate' } },
  });
  expect(await call('GET', '/proposals?targetType=resume&status=pending', 200)).toEqual([proposal]);
  await call('POST', '/proposals/' + proposal.id + '/apply', 404, {}, 'review-guest');
  await call('POST', '/proposals/' + proposal.id + '/reject', 200);
  await call('POST', '/proposals/' + proposal.id + '/apply', 409);
  const path = '/api/v1/profile/parse-document';
  const upload = (name: string, content: Buffer) => {
    const boundary = 'parse-document-fixture';
    return app.inject({
      method: 'POST',
      url: path,
      headers: { 'x-user-id': user, 'content-type': 'multipart/form-data; boundary=' + boundary },
      payload: Buffer.concat([
        Buffer.from(
          '--' +
            boundary +
            '\r\nContent-Disposition: form-data; name="file"; filename="' +
            name +
            '"\r\n\r\n',
        ),
        content,
        Buffer.from('\r\n--' + boundary + '--\r\n'),
      ]),
    });
  };
  const accepted = await upload('fixture.md', Buffer.from('Private document fixture'));
  expect(accepted.statusCode, accepted.body).toBe(200);
  expect(accepted.json().data.paragraphs).toEqual(['Private document fixture']);
  expect((await upload('fixture.docx', Buffer.from('wrong format'))).statusCode).toBe(415);
  expect((await upload('fixture.md', Buffer.alloc(5 * 1024 * 1024 + 1, 65))).statusCode).toBe(413);
  for (const value of [
    'Private job description',
    'Private evidence',
    'Private document fixture',
    'Proposal candidate',
  ])
    expect(log.join('')).not.toContain(value);
});
