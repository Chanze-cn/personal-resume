import Handlebars from 'handlebars';
import {
  TemplateProtocolSchema,
  validateTemplate,
  type ValidationIssue,
} from '@personal-resume/protocol';
import { scopeCss } from './custom-html.js';

export function validateRenderableTemplate(input: unknown) {
  const result = validateTemplate(input);
  if (!result.valid) return result;

  const template = TemplateProtocolSchema.parse(input);
  const errors: ValidationIssue[] = [];
  const config = template.mode === 'custom-html' ? template.customHtml : undefined;
  if (config) {
    try {
      Handlebars.precompile(config.htmlTemplate);
    } catch (error) {
      errors.push({ path: ['customHtml', 'htmlTemplate'], message: String(error) });
    }
    if (config.css.trim() && !scopeCss(config.css)) {
      errors.push({ path: ['customHtml', 'css'], message: 'Expected scoped selector blocks' });
    }
  }
  if (template.customCss?.trim() && !scopeCss(template.customCss)) {
    errors.push({ path: ['customCss'], message: 'Expected scoped selector blocks' });
  }
  return errors.length ? { valid: false, errors } : { valid: true };
}
