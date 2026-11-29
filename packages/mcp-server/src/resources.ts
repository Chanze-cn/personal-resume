import { readFile } from 'node:fs/promises';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ClientError, ResumeClient } from './client.js';

export function registerResources(server: McpServer, client: ResumeClient) {
  const resource = (uri: URL, data: unknown) => ({
    contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(data) }],
  });
  server.registerResource('workspace', 'resume://workspace/info', {}, async (uri) => {
    const userId = client.userId;
    const [health, users, resumes] = await Promise.all([
      client.request('/health', { scoped: false }),
      client.request('/users', { scoped: false }) as Promise<{ id: string }[]>,
      client.request('/resumes'),
    ]);
    return resource(uri, { health, user: users.find(({ id }) => id === userId), resumes });
  });
  for (const [name, uri, path] of [
    ['profile-index', 'resume://profile/index', '/ai/profile/index'],
    ['templates', 'resume://templates', '/templates'],
  ] as const) {
    server.registerResource(name, uri, {}, async (url) =>
      resource(url, await client.request(path)),
    );
  }
  for (const [name, uri, path] of [
    ['profile-section', 'resume://profile/section/{key}', '/ai/profile/sections/'],
    ['resume', 'resume://resumes/{key}', '/resumes/'],
    ['template', 'resume://templates/{key}', '/templates/'],
    ['version', 'resume://versions/{key}', '/versions/'],
  ] as const) {
    server.registerResource(
      name,
      new ResourceTemplate(uri, { list: undefined }),
      {},
      async (url, { key }) => {
        if (typeof key !== 'string' || key === '.' || key === '..')
          throw new ClientError('INVALID_RESOURCE_ID');
        return resource(url, await client.request(path + encodeURIComponent(key)));
      },
    );
  }
  server.registerResource(
    'schema',
    new ResourceTemplate('resume://schemas/{name}', { list: undefined }),
    {},
    async (uri, { name }) => {
      if (name !== 'resume-data.v1.schema.json' && name !== 'template-protocol.v1.schema.json')
        throw new ClientError('SCHEMA_NOT_FOUND');
      const text = await readFile(new URL('../../../schemas/' + name, import.meta.url), 'utf8');
      return { contents: [{ uri: uri.href, mimeType: 'application/json', text }] };
    },
  );
}
