/** Titles, descriptions and structured data for search and link previews. Pure. */

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "December 2026" from an ISO date. */
export function monthYear(isoDate: string): string {
  const [year, month] = isoDate.slice(0, 10).split("-").map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/** How people search for each task: "best AI model for <this>". */
const SEARCH_TERMS: Record<string, string> = {
  coding: "coding",
  refactoring: "refactoring code",
  debugging: "debugging code",
  writing: "writing",
  editing: "editing text",
  "image-generation": "image generation",
  "ui-design": "UI design",
  "data-analysis": "data analysis",
  "long-documents": "long documents",
  agents: "agents and tool use",
};

export const searchTerm = (task: { slug: string; name: string }) => SEARCH_TERMS[task.slug] ?? task.name.toLowerCase();

/** "Best AI model for refactoring code, December 2026" */
export function taskTitle(task: { slug: string; name: string }, asOf: string): string {
  return `Best AI model for ${searchTerm(task)}, ${monthYear(asOf)}`;
}

type Named = { name: string } | null;

/** One sentence per contender, cut to fit a search snippet. */
export function taskDescription(task: { slug: string; name: string; summary: string }, picks: { pick: Named; runnerUp: Named; budgetPick: Named }, asOf: string): string {
  const { pick, runnerUp, budgetPick } = picks;
  if (!pick) return clip(`${task.summary} Verdict pending: models are ranked once benchmark data is in.`);
  const rest = [runnerUp && `${runnerUp.name} runner-up`, budgetPick && `${budgetPick.name} budget pick`].filter(Boolean).join(", ");
  const verdict = `For ${searchTerm(task)}, use ${pick.name}${rest ? `; ${rest}` : ""}.`;
  // The longest closing sentence that fits; never a sentence cut in half.
  const long = fitSentences([verdict, `Ranked on benchmarks, price, speed and context, as of ${monthYear(asOf)}.`]);
  return long === verdict ? fitSentences([verdict, `As of ${monthYear(asOf)}.`]) : long;
}

/** As many whole sentences as fit in a snippet; the first is always kept (clipped if it must be). */
export function fitSentences(sentences: string[], max = 160): string {
  let out = clip(sentences[0], max);
  for (const s of sentences.slice(1)) if (`${out} ${s}`.length <= max) out = `${out} ${s}`;
  return out;
}

/** Search snippets are cut around 160 characters; cut at a word instead. */
export function clip(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.]$/, "")}…`;
}

/** schema.org ItemList for a ranked shortlist: the one type that describes it as it is. */
export function rankingJsonLd(name: string, url: string, items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: items.length,
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, url: item.url })),
  };
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so no string can close the tag. */
export const jsonLdScript = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
