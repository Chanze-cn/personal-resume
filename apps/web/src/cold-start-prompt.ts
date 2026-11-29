import type { Locale } from '@personal-resume/protocol';
import promptDoc from '../../../docs/08-cold-start-material-prompt.md?raw';

export function extractColdStartPrompt(source: string, locale: Locale): string {
  const pattern = new RegExp(
    `^<!--\\s*prompt:${locale}:start\\s*-->\\r?\\n([\\s\\S]*?)\\r?\\n<!--\\s*prompt:${locale}:end\\s*-->$`,
    'm',
  );
  return source.match(pattern)?.[1]?.trim() ?? '';
}

export function coldStartPrompt(locale: Locale): string {
  return extractColdStartPrompt(promptDoc, locale);
}
