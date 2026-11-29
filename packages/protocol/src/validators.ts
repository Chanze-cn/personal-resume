import { ResumeDataSchema } from './resume-schema.js';
import { TemplateProtocolSchema } from './template-schema.js';

export interface ValidationIssue {
  path: (string | number)[];
  message: string;
}

export function isSafeCss(css: string): boolean {
  // Reject escapes and at-rules before the renderer scopes selectors.
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const withoutImages = source.replace(
    /\burl\(\s*(["']?)(data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+)\1\s*\)/gi,
    '',
  );
  return (
    !/[<>\\@\x00-\x08\x0b\x0c\x0e-\x1f]/.test(withoutImages) &&
    !/\b(?:url|expression|image-set|image|src)\s*\(|\b(?:behavior|-moz-binding)\s*:/i.test(
      withoutImages,
    )
  );
}

export function isSafeHtmlTemplate(html: string): boolean {
  return (
    !/<\s*\/?\s*(?:script|iframe|object|embed|form|style|link|meta|base|svg|math)\b/i.test(html) &&
    !/\s(?:on[\w:-]+|srcdoc|style)\s*=|\bjavascript\s*:/i.test(html)
  );
}

export const validateResumeData = (input: unknown) => ResumeDataSchema.safeParse(input);

export function validateTemplate(input: unknown): { valid: boolean; errors?: ValidationIssue[] } {
  const parsed = TemplateProtocolSchema.safeParse(input);
  if (!parsed.success) return { valid: false, errors: parsed.error.issues };
  const { customCss, customHtml } = parsed.data;
  const errors: ValidationIssue[] = [];
  if (customCss && !isSafeCss(customCss))
    errors.push({ path: ['customCss'], message: 'Unsafe CSS' });
  if (customHtml && !isSafeCss(customHtml.css))
    errors.push({ path: ['customHtml', 'css'], message: 'Unsafe CSS' });
  if (customHtml && !isSafeHtmlTemplate(customHtml.htmlTemplate)) {
    errors.push({ path: ['customHtml', 'htmlTemplate'], message: 'Unsafe HTML' });
  }
  return errors.length ? { valid: false, errors } : { valid: true };
}
