import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, root } from '../db/store.js';

const careerSkills = new Set([
  'analyze-jd-gap',
  'audit-ats-and-6sec',
  'craft-xyz-bullets',
  'elicit-quantified-impact',
  'generate-star-interview-prep',
  'ingest-career-materials',
  'optimize-a4-layout',
]);
const missing = () => new ApiError(404, 'AI_SKILL_NOT_FOUND');

export function createSkillLoader(repository = fileURLToPath(root)) {
  const segments = ['.agents', 'skills'];
  function read(...parts: string[]) {
    let path = repository;
    for (const part of [...segments, ...parts]) {
      path = join(path, part);
      const stat = lstatSync(path, { throwIfNoEntry: false });
      if (!stat || stat.isSymbolicLink()) throw missing();
      if (part === parts.at(-1) && (!stat.isFile() || stat.size > 100_000)) throw missing();
    }
    return readFileSync(path, 'utf8');
  }
  let metadata: { name: string; description: string }[] | undefined;
  function list() {
    if (metadata) return metadata;
    const directory = join(repository, ...segments);
    let current = repository;
    for (const segment of segments) {
      current = join(current, segment);
      if (!lstatSync(current, { throwIfNoEntry: false })?.isDirectory()) return [];
    }
    metadata = readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      if (!entry.isDirectory() || !careerSkills.has(entry.name)) return [];
      try {
        const source = read(entry.name, 'SKILL.md');
        const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? '';
        const name = /^name:[ \t]*(.*)$/m.exec(frontmatter)?.[1]?.trim();
        const description = /^description:[ \t]*(.*)((?:\r?\n[ \t]+[^\r\n]*)*)/m.exec(frontmatter);
        if (name !== entry.name || !description) return [];
        const text =
          description[1]?.startsWith('>') || description[1]?.startsWith('|')
            ? description[2]
            : description[1];
        return [{ name, description: (text ?? '').trim().replace(/\s+/g, ' ') }];
      } catch (error) {
        if (error instanceof ApiError) return [];
        throw error;
      }
    });
    return metadata;
  }
  function loadSkill(name: string) {
    if (!careerSkills.has(name)) throw missing();
    return read(name, 'SKILL.md');
  }
  function loadSkillReference(name: string, refFile: string) {
    if (!/^[a-z0-9][a-z0-9_-]{0,99}\.md$/.test(refFile)) throw missing();
    const source = loadSkill(name);
    if (
      ![...source.matchAll(/\]\((?:\.\/)?references\/([^()]+)\)/g)].some(
        (match) => match[1] === refFile,
      )
    )
      throw missing();
    return read(name, 'references', refFile);
  }
  return { list, loadSkill, loadSkillReference };
}
