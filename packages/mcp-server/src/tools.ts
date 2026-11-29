import { randomUUID } from 'node:crypto';
import { lstat, mkdir, open, writeFile } from 'node:fs/promises';
import { basename, isAbsolute, relative, resolve, sep } from 'node:path';
import { constants } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ClientError, ResumeClient } from './client.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]+$/)
  .max(100);
const locale = z.enum(['zh-CN', 'en-US']);
const dryRun = z.boolean().default(true);
const patch = {
  section: z.string().min(1).max(200),
  op: z.enum(['patch', 'upsert', 'remove', 'reorder', 'set-meta']),
  itemId: z.string().max(200).optional(),
  value: z.unknown().optional(),
  order: z.array(z.string()).optional(),
  dryRun,
};

async function exportDirectory(userId: string) {
  const data = resolve(root, process.env.DATA_DIR ?? 'data');
  const defaultData = resolve(root, 'data');
  const relData = relative(root, data);
  if (
    data !== defaultData &&
    relData !== '..' &&
    !relData.startsWith('..' + sep) &&
    !isAbsolute(relData)
  )
    throw new ClientError('INVALID_EXPORT_PATH');
  const base = resolve(data, 'users', userId, 'exports');
  const target = process.env.PERSONAL_RESUME_EXPORT_DIR
    ? resolve(base, process.env.PERSONAL_RESUME_EXPORT_DIR)
    : base;
  const rel = relative(base, target);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))
    throw new ClientError('INVALID_EXPORT_PATH');
  const chain: string[] = [];
  for (let path = target; resolve(path, '..') !== path; path = resolve(path, '..'))
    chain.unshift(path);
  for (const path of chain) {
    let stat = await lstat(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error;
      return undefined;
    });
    if (!stat) {
      await mkdir(path, { mode: 0o700 }).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'EEXIST') throw error;
      });
      stat = await lstat(path);
    }
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new ClientError('INVALID_EXPORT_PATH');
  }
  return target;
}

export function registerTools(server: McpServer, client: ResumeClient) {
  function tool<T extends z.ZodRawShape>(
    name: string,
    description: string,
    shape: T,
    run: (input: z.infer<z.ZodObject<T>>) => Promise<unknown>,
  ) {
    server.registerTool(
      name,
      { description, inputSchema: z.object(shape).strict() },
      async (args) => {
        try {
          const data = await run(z.object(shape).strict().parse(args));
          return { content: [{ type: 'text', text: JSON.stringify(data) }] };
        } catch (error) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  code: error instanceof ClientError ? error.code : 'TOOL_FAILED',
                }),
              },
            ],
          };
        }
      },
    );
  }
  const post = (path: string, body: unknown) => client.request(path, { body });
  tool('list_users', 'List local workspaces', {}, () =>
    client.request('/users', { scoped: false }),
  );
  tool(
    'switch_user_workspace',
    'Switch the active workspace explicitly',
    { userId: z.string() },
    ({ userId }) => client.switchUser(userId),
  );
  tool(
    'get_profile_section',
    'Read a single profile section',
    { sectionKey: z.string() },
    ({ sectionKey }) => client.request('/ai/profile/sections/' + encodeURIComponent(sectionKey)),
  );
  tool(
    'patch_profile_item',
    'Preview a profile edit, then persist with an archive if dryRun is false',
    { ...patch, archiveNote: z.string().max(1000).optional() },
    (body) => post('/ai/profile/patch', body),
  );
  tool(
    'create_tailored_draft',
    'Derive a draft from the master profile',
    {
      title: z.string().min(1).max(200),
      targetRole: z.string().max(200).optional(),
      templateId: id,
      locale: locale.optional(),
    },
    (body) => post('/resumes', body),
  );
  tool(
    'patch_resume_section',
    'Preview an incremental draft edit',
    {
      ...patch,
      resumeId: id,
      sectionOrder: z.array(z.string()).optional(),
      locale: locale.optional(),
      rationale: z.string().optional(),
    },
    ({ resumeId, ...body }) => post('/ai/resumes/' + resumeId + '/patch', body),
  );
  tool(
    'sync_draft_from_profile',
    'Preview syncing a draft with the profile',
    {
      resumeId: id,
      mode: z.enum(['merge-sections', 'overwrite-all']),
      sections: z.array(z.string()).optional(),
      dryRun,
    },
    ({ resumeId, ...body }) => post('/ai/resumes/' + resumeId + '/sync-profile', body),
  );
  tool(
    'inspect_layout_metrics',
    'Measure pagination and literal keyword coverage offline',
    {
      resumeId: id,
      targetPages: z.number().int().min(1).max(5).optional(),
      jdKeywords: z.array(z.string().min(1)).max(100).optional(),
    },
    ({ resumeId, ...body }) => post('/resumes/' + resumeId + '/inspect-layout', body),
  );
  tool(
    'recommend_templates',
    'Rank templates by tags and ATS suitability',
    {
      tagIds: z.array(z.string()).optional(),
      locale: locale.optional(),
      atsFriendlyOnly: z.boolean().optional(),
      mode: z.enum(['declarative', 'custom-html']).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    (body) =>
      client.request(
        '/ai/templates/recommend?' +
          new URLSearchParams(
            Object.entries(body).map(([key, value]): [string, string] => [key, String(value)]),
          ),
      ),
  );
  tool(
    'tweak_template_cow',
    'Preview template tuning with copy-on-write',
    {
      templateId: id,
      patch: z
        .object({
          page: z.record(z.unknown()).optional(),
          tokens: z.record(z.unknown()).optional(),
          declarative: z.record(z.unknown()).optional(),
          customCss: z.string().optional(),
        })
        .strict(),
      dryRun,
    },
    ({ templateId, ...body }) => post('/ai/templates/' + templateId + '/tweak-cow', body),
  );
  tool(
    'publish_resume_version',
    'Publish immutable data and template snapshots',
    {
      resumeId: id,
      versionLabel: z.string().max(200).optional(),
      note: z.string().max(1000).optional(),
      includePageNumbers: z.boolean().optional(),
    },
    ({ resumeId, ...body }) => post('/resumes/' + resumeId + '/versions', body),
  );
  tool('diff_resume_versions', 'Compare two immutable versions', { from: id, to: id }, (body) =>
    client.request('/versions/diff?' + new URLSearchParams(body)),
  );
  tool(
    'rollback_resume_version',
    'Restore a version to a draft',
    {
      versionId: id,
      mode: z.enum(['overwrite-draft', 'create-new-draft']),
      title: z.string().max(200).optional(),
    },
    ({ versionId, ...body }) => post('/versions/' + versionId + '/restore', body),
  );
  tool(
    'save_target_jd',
    'Save a target job description for a draft',
    {
      resumeId: id,
      companyName: z.string().max(200).optional(),
      roleTitle: z.string().max(200).optional(),
      rawText: z.string().min(1).max(100_000),
      parsedJson: z
        .object({
          mustHaveSkills: z.array(z.string()).optional(),
          niceToHaveSkills: z.array(z.string()).optional(),
          implicitPainPoints: z.array(z.string()).optional(),
          skillClusters: z.array(z.string()).optional(),
        })
        .strict()
        .optional(),
    },
    ({ resumeId, ...body }) =>
      client.request('/resumes/' + resumeId + '/jd', { body, method: 'PUT' }),
  );
  tool(
    'propose_resume_patch',
    'Create a pending patch for user review',
    {
      targetType: z.enum(['profile', 'resume', 'template']),
      targetId: id,
      patch: z.record(z.unknown()),
      rationale: z.string().max(5000).default(''),
    },
    (body) => post('/proposals', body),
  );
  for (const action of ['apply', 'reject'] as const) {
    tool(
      action + '_proposal',
      action === 'apply'
        ? 'Apply a proposal after explicit user approval'
        : 'Reject a pending proposal',
      { proposalId: id },
      ({ proposalId }) => post('/proposals/' + proposalId + '/' + action, {}),
    );
  }
  tool(
    'save_evidence_note',
    'Save an explicitly verified fact',
    {
      relatedSection: z.string().min(1).max(200),
      relatedItemId: z.string().max(200).optional(),
      factSummary: z.string().min(1).max(5000),
      metricSource: z.string().max(5000).optional(),
    },
    (body) => post('/evidence-notes', body),
  );
  tool(
    'parse_local_document',
    'Parse a document from a path explicitly specified by the user',
    {
      path: z.string().min(1).max(4096),
    },
    async ({ path }) => {
      const userId = client.userId;
      const filename = basename(path);
      if (!/\.(pdf|docx|md|txt)$/i.test(filename)) throw new ClientError('UNSUPPORTED_MEDIA_TYPE');
      const file = await open(
        path,
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
      const maxSize = 5 * 1024 * 1024;
      try {
        const stat = await file.stat();
        if (!stat.isFile()) throw new ClientError('UNSUPPORTED_MEDIA_TYPE');
        if (stat.size > maxSize) throw new ClientError('PAYLOAD_TOO_LARGE');
        const bytes = new Uint8Array(maxSize + 1);
        let length = 0;
        while (length < bytes.length) {
          const { bytesRead } = await file.read(bytes, length, bytes.length - length, null);
          if (!bytesRead) break;
          length += bytesRead;
        }
        if (length > maxSize) throw new ClientError('PAYLOAD_TOO_LARGE');
        const body = new FormData();
        body.set('file', new Blob([bytes.subarray(0, length)]), filename);
        if (client.userId !== userId) throw new ClientError('MCP_USER_CONTEXT_CHANGED');
        return await post('/profile/parse-document', body);
      } finally {
        await file.close();
      }
    },
  );
  tool(
    'export_resume_pdf',
    'Export a PDF into the active workspace exports directory',
    {
      resumeId: id.optional(),
      versionId: id.optional(),
      scale: z.number().min(0.1).max(2).optional(),
      includePageNumbers: z.boolean().optional(),
    },
    async ({ resumeId, versionId, ...body }) => {
      if (Boolean(resumeId) === Boolean(versionId)) throw new ClientError('VALIDATION_ERROR');
      const userId = client.userId;
      const endpoint = versionId ? '/versions/' + versionId : '/resumes/' + resumeId;
      const pdf = (await client.request(endpoint + '/export/pdf', {
        body,
        binary: true,
      })) as Buffer;
      const directory = await exportDirectory(userId);
      const path = resolve(directory, `${versionId ?? resumeId}-${randomUUID()}.pdf`);
      await writeFile(path, pdf, { flag: 'wx', mode: 0o600 });
      return { path };
    },
  );
}
