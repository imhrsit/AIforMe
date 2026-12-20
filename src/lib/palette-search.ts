/** Ranking for the command palette. Pure. */

export type PaletteItem = {
  id: string;
  group: "Tasks" | "Models" | "Go to";
  label: string;
  /** Mono detail on the right: a slug, a category. */
  detail?: string;
  /** Extra words that match: provider, category, summary. */
  keywords?: string;
  href: string;
};

/** 0 = no match. Higher is better. */
export function scoreItem(item: PaletteItem, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const label = item.label.toLowerCase();
  const detail = (item.detail ?? "").toLowerCase();
  const keywords = (item.keywords ?? "").toLowerCase();
  if (label === q || detail === q) return 100;
  if (label.startsWith(q)) return 80;
  if (label.split(/[\s/._-]+/).some((w) => w.startsWith(q))) return 60;
  if (detail.includes(q)) return 50;
  if (label.includes(q)) return 40;
  if (keywords.includes(q)) return 20;
  // Every character of the query in order, starting at a word: "rfct" finds
  // "Refactoring", "o4m" finds "Orion 4 Mini", but "ori" doesn't find "Refactoring".
  const chars = q.replace(/\s+/g, "");
  const starts = [...label.matchAll(/(?:^|[\s/._-])(\S)/g)].map((m) => m.index + m[0].length - 1);
  for (const start of starts) {
    if (label[start] !== chars[0]) continue;
    let at = start + 1;
    let ok = true;
    for (const ch of chars.slice(1)) {
      const found = label.indexOf(ch, at);
      if (found < 0) {
        ok = false;
        break;
      }
      at = found + 1;
    }
    if (ok) return 5;
  }
  return 0;
}

/** Matching items, best first; ties keep their original order. */
export function searchPalette(items: PaletteItem[], query: string): PaletteItem[] {
  return items
    .map((item, i) => ({ item, i, s: scoreItem(item, query) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.item);
}
