import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

export const test = base.extend<{
  workspaceUrl: string;
  aiEnv: Record<string, string> | undefined;
}>({
  aiEnv: undefined,
  workspaceUrl: async ({ aiEnv }, use) => {
    const dataDir = await mkdtemp(join(tmpdir(), 'pr-e2e-'));
    try {
      const { createApp } = await import('../../apps/server/dist/app.js');
      const app = await createApp({
        dataDir,
        webRoot: resolve('apps/web/dist'),
        ai: aiEnv ? { env: aiEnv } : undefined,
      });
      try {
        await use(await app.listen({ host: '127.0.0.1', port: 0 }));
      } finally {
        const closing = app.close();
        app.server.closeAllConnections();
        await closing;
      }
    } finally {
      await rm(dataDir, { recursive: true, force: true });
    }
  },
});
