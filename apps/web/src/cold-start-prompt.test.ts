import { expect, it } from 'vitest';
import { coldStartPrompt, extractColdStartPrompt } from './cold-start-prompt';

it('extracts both zh-CN and en-US universal cold-start prompts cleanly', () => {
  const zh = coldStartPrompt('zh-CN');
  const en = coldStartPrompt('en-US');

  expect(zh.length).toBeGreaterThan(200);
  expect(en.length).toBeGreaterThan(200);

  expect(zh).toContain('核心难点与约束条件');
  expect(zh).toContain('关键解决方案与权衡');
  expect(zh).toContain('[待核实:');

  expect(en).toContain('Core Challenges & Constraints');
  expect(en).toContain('Key Solutions & Trade-Offs');
  expect(en).toContain('[VERIFY:');
});

it('keeps the cold-start prompts completely tool-agnostic', () => {
  for (const locale of ['zh-CN', 'en-US'] as const) {
    const prompt = coldStartPrompt(locale);
    expect(prompt).not.toMatch(/personal-resume/i);
    expect(prompt).not.toMatch(/Master Profile/i);
    expect(prompt).not.toMatch(/ResumeData/i);
  }
});

it('returns empty string when markers are missing', () => {
  expect(extractColdStartPrompt('plain markdown without markers', 'zh-CN')).toBe('');
});
