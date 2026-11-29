import type { ResumeData } from '@personal-resume/protocol';

export interface PiiRedactionSession {
  redact(input: string): string;
  createRestoreStream(): { push(chunk: string): string; flush(): string };
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function createPiiRedactionSession(basics: ResumeData['basics']): PiiRedactionSession {
  const fields: [string | undefined, string][] = [
    [basics.name, '[CANDIDATE_NAME]'],
    [basics.phone, '[PHONE_1]'],
    [basics.email, '[EMAIL_1]'],
    [basics.location, '[LOCATION_1]'],
    [basics.website, '[WEBSITE_1]'],
    [basics.birthDate, '[BIRTH_DATE]'],
    ...(basics.links ?? []).map(({ url }, index): [string, string] => [
      url,
      '[LINK_' + (index + 1) + ']',
    ]),
  ];
  const replacements = new Map<string, string>();
  for (const [value, token] of fields) {
    if (value?.trim() && !replacements.has(value)) replacements.set(value, token);
  }
  const originals = [...replacements.keys()].sort((a, b) => b.length - a.length);
  const redactPattern = originals.length
    ? new RegExp(originals.map(escapeRegex).join('|'), 'g')
    : undefined;
  const restored = new Map([...replacements].map(([value, token]) => [token, value]));
  const tokens = [...restored.keys()];
  const restorePattern = tokens.length
    ? new RegExp(tokens.map(escapeRegex).join('|'), 'g')
    : undefined;
  const restore = (text: string) =>
    restorePattern ? text.replace(restorePattern, (match) => restored.get(match)!) : text;
  return {
    redact: (text) =>
      redactPattern ? text.replace(redactPattern, (match) => replacements.get(match)!) : text,
    createRestoreStream() {
      let tail = '';
      return {
        push(chunk) {
          const text = tail + chunk;
          const opening = text.lastIndexOf('[');
          const remaining = opening < 0 ? '' : text.slice(opening);
          if (
            remaining &&
            !remaining.includes(']') &&
            tokens.some((token) => token.startsWith(remaining))
          ) {
            tail = remaining;
            return restore(text.slice(0, opening));
          }
          tail = '';
          return restore(text);
        },
        flush() {
          const text = tail;
          tail = '';
          return restore(text);
        },
      };
    },
  };
}
