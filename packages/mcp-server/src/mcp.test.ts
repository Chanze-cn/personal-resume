import { existsSync, readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, expect, it, vi } from 'vitest';
import { ResumeClient } from './client.js';
import { createMcpServer } from './index.js';

afterEach(() => vi.unstubAllGlobals());

it('TC-AI-005 binds calls to the active workspace and requires explicit switching', async () => {
  const requests: { path: string; user: string | null; body?: string }[] = [];
  const reply = (data: unknown) => Response.json({ ok: true, data });
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    const path = new URL(url).pathname;
    const user = new Headers(options.headers).get('x-user-id');
    requests.push({ path, user, body: options.body as string | undefined });
    if (path === '/api/v1/users') return reply([{ id: 'alice' }, { id: 'bobby' }]);
    if (path === '/api/v1/resumes/private-draft' && user !== 'bobby')
      return Response.json({ ok: false, error: { code: 'RESUME_NOT_FOUND' } }, { status: 404 });
    return reply({ user });
  });
  const server = createMcpServer(new ResumeClient('http://127.0.0.1:5173', 'alice'));
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    expect((await client.listTools()).tools).toHaveLength(20);
    expect((await client.listResources()).resources).toHaveLength(3);
    expect((await client.listResourceTemplates()).resourceTemplates).toHaveLength(5);
    await expect(client.readResource({ uri: 'resume://resumes/private-draft' })).rejects.toThrow(
      'RESUME_NOT_FOUND',
    );
    await client.callTool({
      name: 'patch_profile_item',
      arguments: { section: 'basics', op: 'patch', value: { name: 'Fixture' } },
    });
    expect(requests.at(-1)).toMatchObject({
      user: 'alice',
      body: expect.stringContaining('"dryRun":true'),
    });
    for (const userId of ['../bobby', 'system']) {
      const result = await client.callTool({
        name: 'switch_user_workspace',
        arguments: { userId },
      });
      expect(result.isError).toBe(true);
    }
    await client.callTool({ name: 'switch_user_workspace', arguments: { userId: 'bobby' } });
    const { contents } = await client.readResource({ uri: 'resume://resumes/private-draft' });
    expect(contents[0]).toMatchObject({ text: '{"user":"bobby"}' });
  } finally {
    await client.close();
    await server.close();
  }
});

it('TC-AI-008 validates the seven skill names and their relative reference links', () => {
  const directory = new URL('../../../.agents/skills/', import.meta.url);
  const names = [
    'analyze-jd-gap',
    'audit-ats-and-6sec',
    'craft-xyz-bullets',
    'elicit-quantified-impact',
    'generate-star-interview-prep',
    'ingest-career-materials',
    'optimize-a4-layout',
  ];
  let references = 0;
  for (const name of names) {
    const skill = new URL(name + '/SKILL.md', directory);
    const content = readFileSync(skill, 'utf8');
    const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content)?.[1];
    expect(frontmatter?.match(/^name:\s*(\S+)$/m)?.[1]).toBe(name);
    for (const link of content.matchAll(/\]\((\.?\/?references\/[^)]+)\)/g)) {
      expect(existsSync(new URL(link[1]!, skill))).toBe(true);
      references++;
    }
  }
  expect(references).toBe(5);
});

it('TC-AI-007 rejects an export directory outside the workspace', async () => {
  vi.stubEnv('PERSONAL_RESUME_EXPORT_DIR', '../../../../seeds');
  vi.stubGlobal('fetch', async () => new Response('%PDF-fixture'));
  const server = createMcpServer(new ResumeClient('http://127.0.0.1:5173', 'alice'));
  const client = new Client({ name: 'test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    const result = await client.callTool({
      name: 'export_resume_pdf',
      arguments: { versionId: 'snapshot' },
    });
    expect(result).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: '{"code":"INVALID_EXPORT_PATH"}' }],
    });
  } finally {
    vi.unstubAllEnvs();
    await client.close();
    await server.close();
  }
});

it('TC-AI-001/002/004/005/007 runs MCP tools against a temporary Fastify workspace', async () => {
  const { mkdtemp, realpath, rm, readFile, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const source = fileURLToPath(new URL('../../../apps/server/src/app.ts', import.meta.url));
  // Load the API fixture only at test time, without a workspace dependency.
  const { createApp } = await import(source);
  const dir = await realpath(await mkdtemp(join(tmpdir(), 'resume-mcp-')));
  const app = await createApp({ dataDir: dir });
  const serverTransport = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'api-fixture', version: '1.0.0' });
  const server = createMcpServer(
    new ResumeClient(await app.listen({ host: '127.0.0.1', port: 0 }), 'alice'),
  );
  vi.stubEnv('DATA_DIR', dir);
  await server.connect(serverTransport[1]);
  await client.connect(serverTransport[0]);
  try {
    for (const id of ['alice', 'bobby']) {
      const result = await app.inject({
        method: 'POST',
        url: '/api/v1/users',
        payload: { id, displayName: 'Fixture' },
      });
      expect(result.statusCode).toBe(201);
    }
    const call = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool({ name, arguments: args });
      const entries = result.content as { text: string }[];
      expect(result.isError, entries[0]?.text).not.toBe(true);
      return JSON.parse(entries[0]!.text);
    };
    const read = async (uri: string) => {
      const result = await client.readResource({ uri });
      const item = result.contents[0];
      if (!item || !('text' in item)) throw new Error('Expected a JSON resource');
      return JSON.parse(item.text);
    };
    const before = await read('resume://profile/index');
    const patch = { section: 'basics', op: 'patch', value: { name: 'Fixture Candidate' } };
    expect((await call('patch_profile_item', patch)).dryRun).toBe(true);
    expect(await read('resume://profile/index')).toEqual(before);
    await call('patch_profile_item', { ...patch, dryRun: false });
    expect((await read('resume://profile/index')).revision).toBe(before.revision + 1);
    const draft = await call('create_tailored_draft', {
      templateId: 'tech-modern-clean',
      title: 'Fixture',
    });
    const targetJd = await call('save_target_jd', { resumeId: draft.id, rawText: 'JD fixture' });
    expect(targetJd.rawText).toBe('JD fixture');
    const note = await call('save_evidence_note', {
      relatedSection: 'work',
      factSummary: 'Evidence fixture',
    });
    expect(note.verifiedByUser).toBe(true);
    const file = join(dir, 'fixture.md');
    await writeFile(file, 'Fixture paragraph');
    expect(await call('parse_local_document', { path: file })).toMatchObject({
      format: 'md',
      rawText: 'Fixture paragraph',
    });
    const propose = (name: string) =>
      call('propose_resume_patch', {
        targetType: 'resume',
        targetId: draft.id,
        patch: { section: 'basics', op: 'patch', value: { name } },
      });
    const proposal = await propose('Approved Resume');
    expect(proposal.status).toBe('pending');
    expect((await read('resume://resumes/' + draft.id)).data.basics.name).toBe('Fixture Candidate');
    expect((await call('apply_proposal', { proposalId: proposal.id })).status).toBe('applied');
    expect((await read('resume://resumes/' + draft.id)).data.basics.name).toBe('Approved Resume');
    const rejected = await propose('Rejected Resume');
    expect((await call('reject_proposal', { proposalId: rejected.id })).status).toBe('rejected');
    const layout = await call('inspect_layout_metrics', { resumeId: draft.id });
    expect(layout.pageCount).toBe(1);
    const version = await call('publish_resume_version', { resumeId: draft.id });
    const exported = await call('export_resume_pdf', { versionId: version.id });
    expect(exported.path.startsWith(join(dir, 'users', 'alice', 'exports') + '/')).toBe(true);
    expect((await readFile(exported.path)).subarray(0, 5).toString()).toBe('%PDF-');
    await call('switch_user_workspace', { userId: 'bobby' });
    await expect(read('resume://resumes/' + draft.id)).rejects.toThrow('RESUME_NOT_FOUND');
    await expect(read('resume://versions/' + version.id)).rejects.toThrow('VERSION_NOT_FOUND');
  } finally {
    vi.unstubAllEnvs();
    await client.close();
    await server.close();
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 30_000);
