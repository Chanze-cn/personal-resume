import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ResumeDataSchema, TemplateProtocolSchema } from '@personal-resume/protocol';
import { renderResumeHtml } from './index.js';

function examples(file: string) {
  const document = readFileSync(new URL(`../../../docs/${file}.md`, import.meta.url), 'utf8');
  return [...document.matchAll(/```json\n(\{[\s\S]*?\n\})\n```/g)].map((match) =>
    JSON.parse(match[1]!),
  );
}
const resume = ResumeDataSchema.parse(examples('02-resume-data-protocol')[0]);
const [declarative, custom] = examples('03-template-protocol-standard').map((value) =>
  TemplateProtocolSchema.parse(value),
);

it('renders a self-contained printable resume with localized dates', () => {
  const { html } = renderResumeHtml(resume, declarative!, { locale: 'en-US' });
  expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
  expect(html).toContain('@page');
  expect(html).toContain('data-section="work"');
  expect(html).toContain('data-section="custom:oss"');
  expect(html).toContain('Present');
  expect(html).not.toContain('<script');
  expect(html).not.toContain('Certifications</h2>');
});

it('strips active content from custom HTML and scopes its CSS', () => {
  const template = {
    ...custom!,
    customHtml: {
      ...custom!.customHtml!,
      htmlTemplate:
        '<script>bad</script><h1>{{resume.basics.name}}</h1><img src="x" onerror="bad()">',
    },
  };
  const { html } = renderResumeHtml(resume, template, { locale: 'zh-CN' });
  expect(html).toContain('<h1>林知远</h1>');
  expect(html).toContain('.resume-root .swiss-header');
  expect(html).not.toMatch(/<script|onerror/);
});

it('validates Handlebars syntax and the stylesheet format used by the renderer', async () => {
  const { validateRenderableTemplate } = await import('./index.js');
  expect(validateRenderableTemplate(custom).valid).toBe(true);
  const invalid = {
    ...custom!,
    customHtml: {
      ...custom!.customHtml!,
      htmlTemplate: '{{#if resume.basics.name}}',
      css: '.resume-root {color:red',
    },
  };
  expect(validateRenderableTemplate(invalid).errors?.map((error) => error.path.join('.'))).toEqual([
    'customHtml.htmlTemplate',
    'customHtml.css',
  ]);
});
