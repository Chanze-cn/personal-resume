import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ResumeDataSchema, TemplateProtocolSchema, validateTemplate } from './index.js';

function examples(doc: string): unknown[] {
  const source = readFileSync(new URL(`../../../docs/${doc}.md`, import.meta.url), 'utf8');
  return [...source.matchAll(/```json\n(\{[\s\S]*?\n\})\n```/g)].map((match) =>
    JSON.parse(match[1]!),
  );
}

describe('v1 protocol examples', () => {
  it('accepts the documented resume and rejects unknown fields and invalid names', () => {
    const value = ResumeDataSchema.parse(examples('02-resume-data-protocol')[0]);
    expect(ResumeDataSchema.safeParse({ ...value, unknown: true }).success).toBe(false);
    expect(ResumeDataSchema.safeParse({ ...value, basics: { name: '' } }).success).toBe(false);
  });

  it('validates both modes and requires the active configuration', () => {
    const [declarative, html] = examples('03-template-protocol-standard').map((value) =>
      TemplateProtocolSchema.parse(value),
    );
    expect(validateTemplate(declarative)).toEqual({ valid: true });
    expect(validateTemplate(html)).toEqual({ valid: true });
    expect(validateTemplate({ ...html, customHtml: undefined }).valid).toBe(false);
  });

  it('rejects unsafe template content', () => {
    const html = TemplateProtocolSchema.parse(examples('03-template-protocol-standard')[1]);
    expect(validateTemplate({ ...html, customCss: "@import 'remote.css';" }).valid).toBe(false);
    expect(
      validateTemplate({
        ...html,
        customHtml: { ...html.customHtml, htmlTemplate: '<script>bad</script>' },
      }).valid,
    ).toBe(false);
  });
});
