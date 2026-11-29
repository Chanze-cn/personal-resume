import { createApp } from './app.js';

import { fileURLToPath } from 'node:url';

const serveWeb = process.argv.includes('--web');
const app = await createApp({
  logger: true,
  webRoot: serveWeb ? fileURLToPath(new URL('../../web/dist/', import.meta.url)) : undefined,
});
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => {
    void app.close();
  });
await app.listen({ host: '127.0.0.1', port: Number(process.env.PORT ?? (serveWeb ? 5173 : 3001)) });
