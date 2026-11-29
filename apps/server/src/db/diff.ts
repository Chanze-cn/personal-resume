export interface DiffEntry {
  path: string;
  kind: 'added' | 'removed' | 'changed';
  before?: unknown;
  after?: unknown;
}

export function structDiff(rootPath: string, before: unknown, after: unknown): DiffEntry[] {
  const changes: DiffEntry[] = [];
  function walk(path: string, before: unknown, after: unknown) {
    if (Object.is(before, after)) return;
    if (before && after && typeof before === 'object' && typeof after === 'object') {
      const index = (values: unknown[]) =>
        values.every((item) => item && typeof item === 'object' && 'id' in item)
          ? Object.fromEntries(values.map((item) => [(item as { id: string }).id, item]))
          : values;
      const a = (Array.isArray(before) ? index(before) : before) as Record<string, unknown>;
      const b = (Array.isArray(after) ? index(after) : after) as Record<string, unknown>;
      if (
        Array.isArray(before) &&
        Array.isArray(after) &&
        !Array.isArray(a) &&
        !Array.isArray(b) &&
        JSON.stringify(Object.keys(a)) !== JSON.stringify(Object.keys(b))
      )
        walk(path + '.$order', JSON.stringify(Object.keys(a)), JSON.stringify(Object.keys(b)));
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
        walk(
          path + '.' + key,
          Object.hasOwn(a, key) ? a[key] : undefined,
          Object.hasOwn(b, key) ? b[key] : undefined,
        );
      return;
    }
    changes.push({
      path,
      kind: before === undefined ? 'added' : after === undefined ? 'removed' : 'changed',
      before,
      after,
    });
  }
  walk(rootPath, before, after);
  return changes;
}
