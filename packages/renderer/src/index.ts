import type { Locale, ResumeData, TemplateProtocol } from '@personal-resume/protocol';
import { escape, resolveSections } from './content.js';
import { renderDeclarative, renderSection } from './declarative.js';
import { renderCustom, scopeCss } from './custom-html.js';
import { documentCss } from './styles.js';

export { validateRenderableTemplate } from './validation.js';

export interface RenderFont {
  family: string;
  data: string;
}

export interface RenderOptions {
  locale: Locale;
  assetBaseUrl?: string;
  showPageBreakGuides?: boolean;
  includePageNumbers?: boolean;
  fonts?: RenderFont[];
}

export interface RenderResult {
  html: string;
  warnings: string[];
}

export function renderResumeHtml(
  resume: ResumeData,
  template: TemplateProtocol,
  options: RenderOptions,
): RenderResult {
  const warnings: string[] = [];
  const { locale } = options;
  const sections = resolveSections(resume, locale);
  let body = '';
  if (template.mode === 'declarative') {
    body = renderDeclarative(resume, template, locale, sections);
  } else {
    try {
      body = renderCustom(resume, template, locale, sections);
    } catch {
      warnings.push('Invalid Handlebars template');
    }
    if (template.customHtml?.fallbackToGenericCustomSections) {
      body += sections
        .filter((section) => section.isCustom)
        .map((section) => renderSection(section, resume, locale))
        .join('');
    }
  }
  const custom = [
    template.mode === 'custom-html' ? template.customHtml?.css : undefined,
    template.customCss,
  ]
    .filter((css): css is string => !!css && !!css.trim())
    .map((css) => {
      const scoped = scopeCss(css);
      if (!scoped) warnings.push('Invalid or unsafe stylesheet');
      return scoped;
    })
    .join('\n');
  const html = `<!DOCTYPE html><html lang="${locale}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; font-src data:">
<title>${escape(resume.basics.name)}</title><style>${documentCss(template, options)}\n${custom}</style></head>
<body><div class="resume-root ${template.declarative?.layout.type ?? ''}">${body}</div></body></html>`;
  return { html, warnings };
}
