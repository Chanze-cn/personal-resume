import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { FastifyInstance } from 'fastify';

const types = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
} as const;

export function serveWeb(app: FastifyInstance, directory: string) {
  const index = join(directory, 'index.html');
  if (!existsSync(index)) throw new Error('Web build missing. Run pnpm build before pnpm start.');

  // Register only files emitted by the build and routes understood by the SPA.
  const assetsDir = join(directory, 'assets');
  for (const file of readdirSync(assetsDir, { withFileTypes: true })) {
    const type = types[extname(file.name) as keyof typeof types];
    if (!file.isFile() || !type || !/^[\w.-]+$/.test(file.name)) continue;
    app.get('/assets/' + file.name, (_req, reply) =>
      reply
        .type(type)
        .header('cache-control', 'public, max-age=31536000, immutable')
        .send(createReadStream(join(assetsDir, file.name))),
    );
  }
  for (const route of [
    '/',
    '/onboarding',
    '/profile',
    '/templates',
    '/templates/:id/edit',
    '/resumes',
    '/resumes/:id/studio',
    '/resumes/:id/versions',
  ]) {
    app.get(route, (_req, reply) =>
      reply
        .type('text/html; charset=utf-8')
        .header('cache-control', 'no-cache')
        .send(createReadStream(index)),
    );
  }
}
