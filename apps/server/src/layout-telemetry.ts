import {
  builtInSections,
  labels,
  type Locale,
  type ResumeData,
  type TemplateProtocol,
} from '@personal-resume/protocol';
import { renderResumeHtml, type RenderFont } from '@personal-resume/renderer';
import { ApiError } from './db/store.js';
import type { pdfService } from './pdf.js';

export interface LayoutTelemetryInput {
  data: ResumeData;
  template: TemplateProtocol;
  locale: Locale;
  includePageNumbers?: boolean;
  targetPages?: number;
  jdKeywords?: string[];
}

export async function inspectLayoutMetrics(
  pool: ReturnType<typeof pdfService>,
  fonts: RenderFont[],
  input: LayoutTelemetryInput,
) {
  const { data, template, locale, includePageNumbers, targetPages = 1, jdKeywords } = input;
  if (
    !Number.isInteger(targetPages) ||
    targetPages < 1 ||
    targetPages > 5 ||
    (jdKeywords !== undefined &&
      (!Array.isArray(jdKeywords) ||
        jdKeywords.length > 100 ||
        jdKeywords.some((key) => typeof key !== 'string' || !key.trim())))
  )
    throw new ApiError(400, 'VALIDATION_ERROR');
  const pageSize = template.page.size;
  const pageHeightPx = pageSize === 'A4' ? 1122.5 : 1056;
  const usablePageHeightPx = Math.max(
    200,
    pageHeightPx - ((template.page.marginMm.top + template.page.marginMm.bottom) * 96) / 25.4,
  );
  const { html } = renderResumeHtml(data, template, { locale, fonts, includePageNumbers });
  const measured = await pool.withIsolatedPage('LAYOUT_TELEMETRY_UNAVAILABLE', async (page) => {
    await page.setViewportSize({
      width: Math.round(
        (pageSize === 'A4' ? 794 : 816) -
          ((template.page.marginMm.left + template.page.marginMm.right) * 96) / 25.4,
      ),
      height: Math.round(pageHeightPx),
    });
    await page.emulateMedia({ media: 'print' });
    await page.setContent(html, { waitUntil: 'load' });
    return page.evaluate(async (height) => {
      await document.fonts.ready;
      const root = document.querySelector<HTMLElement>('.resume-root')!;
      const top = root.getBoundingClientRect().top;
      const contentHeight = root.getBoundingClientRect().height;
      const keyOf = (el: HTMLElement) =>
        el.closest<HTMLElement>('[data-section]')?.dataset.section ?? '';
      const sections = [...root.querySelectorAll<HTMLElement>('[data-section]')].map((el) => ({
        key: el.dataset.section!,
        heightPx: el.getBoundingClientRect().height,
      }));
      const headings = [
        ...root.querySelectorAll<HTMLElement>('.resume-section-heading, section > h2'),
      ];
      const orphanHeadings = headings.flatMap((el) => {
        const y = el.getBoundingClientRect().top - top;
        const pageIndex = Math.floor(y / height) + 1;
        const distanceToPageBottomPx = pageIndex * height - y;
        const next = el.nextElementSibling;
        return distanceToPageBottomPx < 48 &&
          next &&
          next.getBoundingClientRect().top - top >= pageIndex * height
          ? [
              {
                section: keyOf(el),
                headingText: el.innerText.trim(),
                pageIndex,
                distanceToPageBottomPx,
              },
            ]
          : [];
      });
      const longBulletWarnings = [...root.querySelectorAll<HTMLElement>('li')].flatMap((el) => {
        const style = getComputedStyle(el);
        const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4;
        const renderedLines = Math.round(el.getBoundingClientRect().height / lineHeight);
        return renderedLines >= 4
          ? [
              {
                section: keyOf(el),
                renderedLines,
                textPreview: [...el.innerText.trim()].slice(0, 40).join(''),
              },
            ]
          : [];
      });
      return {
        contentHeight,
        sections,
        headings: headings.map((el) => el.innerText.trim().toLowerCase()),
        text: root.innerText.trim(),
        orphanHeadings,
        longBulletWarnings,
      };
    }, usablePageHeightPx);
  });
  const totalContentHeightPx = measured.contentHeight;
  const pageCount = Math.max(1, Math.ceil(totalContentHeightPx / usablePageHeightPx));
  const lastPageFillRatio = Number(
    Math.min(
      1,
      Math.max(
        0,
        (totalContentHeightPx - (pageCount - 1) * usablePageHeightPx) / usablePageHeightPx,
      ),
    ).toFixed(2),
  );
  const standard = new Set<string>(
    Object.values(labels).flatMap((dict) => builtInSections.map((key) => dict[key].toLowerCase())),
  );
  const keywordText = measured.text.toLowerCase();
  const matched =
    jdKeywords?.filter((keyword) => keywordText.includes(keyword.trim().toLowerCase())) ?? [];
  return {
    pageSize,
    pageHeightPx,
    usablePageHeightPx,
    totalContentHeightPx,
    pageCount,
    lastPageFillRatio,
    overflowPxFromTargetPage: {
      targetPages,
      overflowPx: Number(
        Math.max(0, totalContentHeightPx - targetPages * usablePageHeightPx).toFixed(1),
      ),
    },
    orphanHeadings: measured.orphanHeadings,
    sectionMetrics: measured.sections.map((section) => ({
      ...section,
      share: Math.min(1, section.heightPx / (totalContentHeightPx || 1)),
    })),
    atsHardChecks: {
      singleColumnLayout: template.declarative
        ? template.declarative.layout.type === 'single-column'
        : !template.meta.capabilities.supportsTwoColumn,
      atsFriendlyTemplate: template.meta.capabilities.atsFriendly,
      standardHeadingMatchRate:
        measured.headings.filter((heading) => standard.has(heading)).length /
        (measured.headings.length || 1),
      extractableTextLength: measured.text.length,
      jdKeywordLiteralMatch: jdKeywords && {
        matched,
        missing: jdKeywords.filter((keyword) => !matched.includes(keyword)),
        matchRate: matched.length / (jdKeywords.length || 1),
      },
      longBulletWarnings: measured.longBulletWarnings,
    },
    warnings: measured.sections.length || template.declarative ? [] : ['NO_SECTION_ANCHORS'],
  };
}
