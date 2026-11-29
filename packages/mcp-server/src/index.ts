import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ClientError, ResumeClient } from './client.js';
import { registerResources } from './resources.js';
import { registerTools } from './tools.js';

export function createMcpServer(client: ResumeClient) {
  const server = new McpServer({ name: 'personal-resume', version: '0.1.0' });
  registerResources(server, client);
  registerTools(server, client);
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const client = new ResumeClient(
      process.env.PERSONAL_RESUME_API_URL ?? 'http://127.0.0.1:5173',
      process.env.PERSONAL_RESUME_USER_ID,
    );
    await client.request('/health', { scoped: false });
    await createMcpServer(client).connect(new StdioServerTransport());
  } catch (error) {
    process.stderr.write((error instanceof ClientError ? error.code : 'MCP_START_FAILED') + '\n');
    process.exitCode = 1;
  }
}
