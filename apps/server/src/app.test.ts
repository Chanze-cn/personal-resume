import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import { createApp } from './app.js';

const dir = mkdtempSync(join(tmpdir(), 'resume-api-'));
const app = await createApp({ dataDir: dir });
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
