export type TagStat = { tag: string; count: number };

export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase();
}

export function dedupeAndSortTags(tags: string[]): TagStat[] {
  const counter = new Map<string, number>();

  for (const tag of tags) {
    const key = normalizeTag(tag);
    if (!key) continue;
    counter.set(key, (counter.get(key) ?? 0) + 1);
  }

  return [...counter.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
