import Handlebars from 'handlebars';
import {
  labels,
  isSafeCss,
  type Locale,
  type ResumeData,
  type TemplateProtocol,
} from '@personal-resume/protocol';
import {
  dateRange,
  formatDate,
  markdown,
  sanitize,
  skillPercent,
  visibleItems,
  type ResolvedSection,
} from './content.js';

export function renderCustom(
  resume: ResumeData,
  template: TemplateProtocol,
  locale: Locale,
  orderedSections: ResolvedSection[],
) {
  const config = template.customHtml!;
  const engine = Handlebars.create();
  engine.registerHelper({
    formatDate,
    dateRange: (start, end, current, format) => dateRange(start, end, current, format, locale),
    md: (value: unknown) => new Handlebars.SafeString(markdown(value)),
    join: (values: unknown, separator: unknown) =>
      Array.isArray(values) ? values.join(typeof separator === 'string' ? separator : ', ') : '',
    eq: (left: unknown, right: unknown) => left === right,
    ne: (left: unknown, right: unknown) => left !== right,
    and: (...args: unknown[]) => args.slice(0, -1).every(Boolean),
    or: (...args: unknown[]) => args.slice(0, -1).some(Boolean),
    hasVisible: (items: unknown) => Array.isArray(items) && visibleItems(items).length > 0,
    visibleItems: (items: unknown) => (Array.isArray(items) ? visibleItems(items) : []),
    skillPercent,
  });
  const output = engine.compile(config.htmlTemplate)(
    {
      resume,
      orderedSections,
      locale,
      t: labels[locale],
      tokens: template.tokens,
      page: template.page,
    },
    { allowProtoPropertiesByDefault: false, allowProtoMethodsByDefault: false },
  );
  return sanitize(output, resume.basics.avatar);
}

export function scopeCss(css: string): string {
  if (!isSafeCss(css)) return '';
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  let remaining = source;
  const rules: string[] = [];
  while (remaining) {
    const match = /^([^{]+)\{([^{}]*)\}\s*/.exec(remaining);
    if (!match) return '';
    const selectors = match[1]!.split(',').map((selector) => selector.trim());
    if (selectors.some((selector) => !selector || /[:][a-z-]+\s*\(|[<>]/i.test(selector)))
      return '';
    const scoped = selectors.map((selector) => {
      // Scope the entire selector, including compound selectors that already name the root.
      const root = /^\.resume-root(?=$|[\s.#:[>+~])/.exec(selector);
      if (!root) return `.resume-root ${selector}`;
      const tail = selector.slice(root[0].length);
      if (/^[^\s>]*[+~]|^\s*[+~]/.test(tail)) return `.resume-root ${selector}`;
      return selector;
    });
    rules.push(`${scoped.join(',')}{${match[2]}}`);
    remaining = remaining.slice(match[0].length);
  }
  return rules.join('\n');
}
