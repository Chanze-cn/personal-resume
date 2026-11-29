import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { renderResumeHtml, type RenderFont } from '@personal-resume/renderer';
import type { Locale, ResumeData, TemplateProtocol } from '@personal-resume/protocol';
import { ApiError, type Db, type Store } from './db/store.js';

export function assetData(store: Store, db: Db, userId: string, assetId: string) {
  const row = db.prepare('SELECT filename,mime_type FROM user_assets WHERE id=?').get(assetId) as
    { filename: string; mime_type: string } | undefined;
  if (!row) throw new ApiError(404, 'ASSET_NOT_FOUND');
  const file = store.assetPath(userId, row.filename);
  if (!existsSync(file)) throw new ApiError(404, 'ASSET_NOT_FOUND');
  return { body: readFileSync(file), mime: row.mime_type };
}

export function inlineAvatar(store: Store, db: Db, id: string, data: ResumeData): ResumeData {
  const avatar = data.basics.avatar;
  const prefix = `/api/v1/assets/${id}/`;
  if (!avatar?.startsWith('/api/v1/assets/')) return data;
  const basics = { ...data.basics, avatar: undefined as string | undefined };
  if (avatar.startsWith(prefix)) {
    try {
      const { body, mime } = assetData(store, db, id, avatar.slice(prefix.length));
      basics.avatar = `data:${mime};base64,${body.toString('base64')}`;
    } catch (error) {
      if (!(error instanceof ApiError) || error.statusCode !== 404) throw error;
    }
  }
  return { ...data, basics };
}

export function localFonts(): RenderFont[] {
  const directory = new URL('../public/fonts/', import.meta.url);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const match = /^([\p{L}\p{N} _-]{1,80})\.woff2$/u.exec(entry.name);
    if (!entry.isFile() || !match) return [];
    const content = readFileSync(new URL(encodeURIComponent(entry.name), directory));
    if (content.toString('ascii', 0, 4) !== 'wOF2') return [];
    return [{ family: match[1]!, data: content.toString('base64') }];
  });
}

function positiveInteger(value: string | undefined, fallback: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= max ? parsed : fallback;
}

export function pdfService(fonts: RenderFont[]) {
  const limit = positiveInteger(process.env.PLAYWRIGHT_MAX_CONCURRENCY, 2, 16);
  const idleTimeout = positiveInteger(
    process.env.PLAYWRIGHT_IDLE_TIMEOUT_MS,
    600_000,
    2_147_483_647,
  );
  let browser: Promise<Browser> | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let concurrent = 0;
  const waiting: (() => void)[] = [];
  async function close() {
    clearTimeout(idle);
    const active = browser;
    browser = undefined;
    if (active) await (await active.catch(() => undefined))?.close();
  }

  async function withIsolatedPage<T>(code: string, run: (page: Page) => Promise<T>) {
    if (concurrent >= limit) await new Promise<void>((resolve) => waiting.push(resolve));
    else concurrent++;
    clearTimeout(idle);
    try {
      browser ??= chromium.launch({ channel: 'chromium' }).catch(() => {
        browser = undefined;
        throw new ApiError(503, code);
      });
      const context = await (await browser).newContext({ javaScriptEnabled: false, offline: true });
      try {
        await context.route('**/*', (route) => route.abort());
        const page = await context.newPage();
        return await run(page);
      } finally {
        await context.close();
      }
    } finally {
      const next = waiting.shift();
      if (next) next();
      else concurrent--;
      if (!concurrent) {
        idle = setTimeout(() => {
          void close().catch(() => {});
        }, idleTimeout);
        idle.unref();
      }
    }
  }
  return {
    ready: () => existsSync(chromium.executablePath()),
    close,
    withIsolatedPage,
    async export(
      data: ResumeData,
      template: TemplateProtocol,
      locale: Locale,
      options: { scale?: number; includePageNumbers?: boolean } = {},
    ) {
      return withIsolatedPage('PDF_ENGINE_UNAVAILABLE', async (page) => {
        const { html } = renderResumeHtml(data, template, {
          locale,
          includePageNumbers: options.includePageNumbers,
          fonts,
        });
        await page.setContent(html, { waitUntil: 'load' });
        return await page.pdf({
          format: template.page.size,
          printBackground: true,
          preferCSSPageSize: true,
          scale: options.scale,
        });
      });
    },
  };
}
