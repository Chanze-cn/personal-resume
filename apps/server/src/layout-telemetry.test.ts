import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createStore } from './db/store.js';
import { getTemplate } from './db/resources.js';
import { inspectLayoutMetrics } from './layout-telemetry.js';
import { pdfService } from './pdf.js';

it('TC-AI-004 measures the shared offline print layout and handles custom templates', async () => {
  const root = mkdtempSync(join(tmpdir(), 'resume-layout-'));
  const store = createStore(root);
  const pool = pdfService([]);
  try {
    const data = store.demo('en-US');
    const db = store.userDb('layout-test', data);
    const { definition: template } = getTemplate(store.system, db, 'tech-modern-clean');
    const result = await inspectLayoutMetrics(pool, [], { data, template, locale: 'en-US' });
    expect(result.pageCount).toBeGreaterThanOrEqual(1);
    expect(result.lastPageFillRatio).toBeGreaterThan(0);
    expect(result.sectionMetrics.some(({ key }) => key === 'work')).toBe(true);
    expect(result.atsHardChecks.extractableTextLength).toBeGreaterThan(0);
    const long = structuredClone(data);
    long.work = Array.from({ length: 15 }, (_, index) => ({
      ...data.work[0]!,
      id: 'long-' + index,
      highlights: ['Long description with several words. '.repeat(20)],
    }));
    const overflow = await inspectLayoutMetrics(pool, [], {
      data: long,
      template,
      locale: 'en-US',
    });
    expect(overflow.overflowPxFromTargetPage.overflowPx).toBeGreaterThan(0);
    expect(overflow.pageCount).toBeGreaterThanOrEqual(2);
    expect(overflow.atsHardChecks.longBulletWarnings.length).toBeGreaterThan(0);
    const custom = {
      ...template,
      mode: 'custom-html' as const,
      declarative: undefined,
      customHtml: {
        engine: 'handlebars' as const,
        htmlTemplate: '<h1>{{resume.basics.name}}</h1>',
        css: '',
        fallbackToGenericCustomSections: false,
      },
    };
    const customMetrics = await inspectLayoutMetrics(pool, [], {
      data,
      template: custom,
      locale: 'en-US',
    });
    expect(customMetrics.warnings).toContain('NO_SECTION_ANCHORS');
    await pool.withIsolatedPage('LAYOUT_TELEMETRY_UNAVAILABLE', async (page) => {
      await page.setContent(
        '<script>document.body.dataset.executed = "yes"</script><p>Fixture</p>',
      );
      expect(await page.locator('body').getAttribute('data-executed')).toBeNull();
      await expect(page.goto('https://example.invalid')).rejects.toThrow();
    });
  } finally {
    await pool.close();
    store.close();
    rmSync(root, { recursive: true, force: true });
  }
}, 30_000);
