import DOMPurify from 'isomorphic-dompurify';
import { marked } from 'marked';
import { builtInSections, labels, type Locale, type ResumeData } from '@personal-resume/protocol';

export const escape = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );

export const inlineImage = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
const assetPath = /^\/api\/v1\/assets\/[a-z0-9_-]+\/[a-z0-9_.-]+$/;

export function sanitize(html: string, avatar = ''): string {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      'div',
      'span',
      'main',
      'header',
      'footer',
      'aside',
      'section',
      'article',
      'h1',
      'h2',
      'h3',
      'h4',
      'p',
      'a',
      'img',
      'strong',
      'b',
      'em',
      'i',
      'code',
      'pre',
      'ul',
      'ol',
      'li',
      'blockquote',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'dl',
      'dt',
      'dd',
      'br',
      'hr',
      'small',
      'time',
    ],
    ALLOWED_ATTR: [
      'class',
      'id',
      'title',
      'href',
      'src',
      'alt',
      'width',
      'height',
      'colspan',
      'rowspan',
      'lang',
    ],
    RETURN_DOM_FRAGMENT: true,
  });
  const holder = clean.ownerDocument!.createElement('div');
  holder.append(clean);
  for (const image of holder.querySelectorAll('img')) {
    const src = image.getAttribute('src') ?? '';
    if (!inlineImage.test(src) && !(src === avatar && assetPath.test(src))) image.remove();
  }
  return holder.innerHTML;
}

export function markdown(value: unknown, block = false): string {
  const source = typeof value === 'string' ? value : '';
  return sanitize(
    block ? marked.parse(source, { async: false }) : marked.parseInline(source, { async: false }),
  );
}

export function formatDate(value: unknown, format: unknown): string {
  if (typeof value !== 'string') return '';
  const date = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  if (!date) return value;
  const [, year, month] = date;
  switch (format) {
    case 'YYYY.MM':
      return `${year}.${month}`;
    case 'YYYY/MM':
      return `${year}/${month}`;
    case 'YYYY年M月':
      return `${year}年${Number(month)}月`;
    case 'MMM YYYY':
      return `${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(month) - 1]} ${year}`;
    default:
      return value;
  }
}

export function dateRange(
  start: unknown,
  end: unknown,
  current: unknown,
  format: unknown,
  locale: Locale,
) {
  return [
    formatDate(start, format),
    current === true ? labels[locale].present : formatDate(end, format),
  ]
    .filter(Boolean)
    .join(' – ');
}

export function visibleItems<T>(items: T[]): T[] {
  return items.filter(
    (item) =>
      typeof item === 'object' && item !== null && 'visible' in item && item.visible === true,
  );
}

export function skillPercent(level: unknown, score: unknown): number {
  if (typeof score === 'number' && Number.isFinite(score)) return Math.min(100, Math.max(0, score));
  switch (level) {
    case 'expert':
      return 95;
    case 'proficient':
      return 80;
    case 'familiar':
      return 60;
    case 'beginner':
      return 35;
    default:
      return 0;
  }
}

export function resolveSections(resume: ResumeData, locale: Locale) {
  const keys = new Set([
    ...resume.sectionOrder,
    ...builtInSections,
    ...resume.customSections.map((section) => `custom:${section.id}`),
  ]);
  return [...keys].flatMap((key) => {
    const meta = Object.hasOwn(resume.sectionMeta, key) ? resume.sectionMeta[key] : undefined;
    if (meta?.visible === false) return [];
    const custom = resume.customSections.find((section) => `custom:${section.id}` === key);
    if (custom) {
      const content = {
        timeline: custom.timelineItems,
        list: custom.listItems,
        tags: custom.tagGroups,
        richtext: custom.markdownContent,
      }[custom.type];
      if (
        !custom.visible ||
        !(Array.isArray(content)
          ? visibleItems(content as { visible: boolean }[]).length
          : content?.trim())
      )
        return [];
      return [
        {
          key,
          title: meta?.title || custom.title,
          isCustom: true,
          customType: custom.type,
          data: custom,
        },
      ] as ResolvedSection[];
    }
    const builtin = builtInSections.find((section) => section === key);
    if (!builtin) return [];
    const raw = resume[builtin];
    const data = Array.isArray(raw)
      ? visibleItems<{ visible: boolean }>(raw).filter(
          (item) => !('items' in item) || !Array.isArray(item.items) || item.items.length > 0,
        )
      : raw;
    if (!(Array.isArray(data) ? data.length : data.content.trim() || data.highlights?.length))
      return [];
    return [
      { key, title: meta?.title || labels[locale][builtin], isCustom: false, data },
    ] as ResolvedSection[];
  });
}

export interface ResolvedSection {
  key: string;
  title: string;
  isCustom: boolean;
  customType?: ResumeData['customSections'][number]['type'];
  data: ResumeData[(typeof builtInSections)[number]] | ResumeData['customSections'][number];
}

export function link(text: string, url = '') {
  return /^(?:https?:\/\/|mailto:|tel:)/i.test(url)
    ? `<a href="${escape(url)}">${escape(text)}</a>`
    : escape(text);
}
