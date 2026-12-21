/**
 * Matching our models (from OpenRouter) to Artificial Analysis models. Pure.
 *
 * Order of precedence:
 * 1. MODEL_ALIASES (manual override, including "never match").
 * 2. A slug stored on the model by an earlier run or an editor.
 * 3. Fuzzy: compare name and slug tokens. Version numbers must agree
 *    exactly, neither side may carry a word the other lacks (except harmless
 *    ones such as "instruct" or "preview"), and the creator must be
 *    compatible. AA's reasoning variants of one model are settled by a fixed
 *    preference; any other tie stays unmatched and is logged.
 */
import { CREATOR_ALIASES } from "../model-aliases";

export type OurModel = {
  openrouterId: string;
  name: string;
  providerSlug: string;
  aaSlug: string | null;
};

export type AaModelRef = { slug: string; name: string; creator: string };

export type MatchMethod = "alias" | "stored" | "fuzzy";

export type MatchResult =
  | { openrouterId: string; aaSlug: string; method: MatchMethod; score: number }
  | { openrouterId: string; aaSlug: null; reason: string };

export const MATCH_THRESHOLD = 0.8;
export const MATCH_MARGIN = 0.08;

/** Words that say nothing about which model it is. */
const NOISE = new Set(["the", "model", "ai", "latest"]);

/**
 * AA lists reasoning variants of one model: effort levels and modes
 * ("gpt-6-2-astra-xhigh", "glm-5-2-non-reasoning"). They are ignored when
 * comparing and settled afterwards by VARIANT_ORDER.
 */
const VARIANT = new Set(["high", "xhigh", "medium", "low", "minimal", "reasoning", "non", "thinking", "adaptive"]);

/** Words that may appear on one side only without making it a different model. */
const SOFT = new Set(["instruct", "it", "chat", "preview", "exp", "experimental", "beta", "customtools", "version"]);

/** "Anthropic: Claude Sonnet 4.5" / "claude-4-5-sonnet" -> ["claude", "sonnet", "4", "5"] */
export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/^[^:/]+[:/]\s*/, "") // "Anthropic: " or "anthropic/"
    .replace(/\([^)]*\)/g, " ") // "(Max)", "(high)": AA variant labels
    .replace(/(\d)\.(\d)/g, "$1 $2")
    .split(/[^a-z0-9]+/)
    .flatMap((t) => t.split(/(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])/)) // "gpt4o" -> gpt 4 o
    .filter((t) => t && !NOISE.has(t));
}

const numbers = (ts: string[]) => ts.filter((t) => /^\d+$/.test(t)).join(".");
const core = (ts: string[]) => ts.filter((t) => !VARIANT.has(t));

/**
 * Dice coefficient on token multisets, ignoring reasoning-variant words.
 * 0 when the version numbers differ or either side has a word the other
 * lacks, unless it is a SOFT word or one of `ignore` (the provider's name).
 */
export function similarity(left: string[], right: string[], ignore: ReadonlySet<string> = new Set()): number {
  const a = core(left).filter((t) => !ignore.has(t));
  const b = core(right).filter((t) => !ignore.has(t));
  if (!a.length || !b.length) return 0;
  if (numbers(a) !== numbers(b)) return 0;
  const extra = (x: string[], y: string[]) => x.some((t) => /^[a-z]{2,}$/.test(t) && !SOFT.has(t) && !y.includes(t));
  if (extra(a, b) || extra(b, a)) return 0;
  const pool = [...b];
  let shared = 0;
  for (const t of a) {
    const i = pool.indexOf(t);
    if (i >= 0) {
      shared++;
      pool.splice(i, 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** AA gives a creator display name ("Z.ai"); OpenRouter an author slug ("z-ai"). */
export function creatorMatches(creator: string, providerSlug: string): boolean {
  const c = squash(creator);
  const p = squash(providerSlug);
  if (!c) return true;
  if (c === p || p.startsWith(c) || c.startsWith(p)) return true;
  return (CREATOR_ALIASES[c] ?? []).some((slug) => squash(slug) === p);
}

/** The model a variant belongs to: its slug tokens without variant words. */
const family = (slug: string) => core(tokens(slug)).join("-");

/** Plain entry first, then by effort, then reasoning modes, non-reasoning last. */
const VARIANT_ORDER = ["high", "xhigh", "medium", "low", "minimal"];
function variantRank(slug: string): number {
  const v = tokens(slug).filter((t) => VARIANT.has(t));
  if (!v.length) return -1;
  if (v.includes("non")) return 100;
  const effort = v.map((t) => VARIANT_ORDER.indexOf(t)).filter((i) => i >= 0);
  return effort.length ? Math.min(...effort) : 50;
}

/**
 * When tied candidates are variants of one model, take the plain entry, else
 * the highest effort AA lists. Null if the ties are different models.
 */
export function pickEffort(slugs: string[]): string | null {
  if (slugs.length < 2 || new Set(slugs.map(family)).size !== 1) return null;
  return [...slugs].sort((x, y) => variantRank(x) - variantRank(y))[0];
}

export function matchModels(
  ours: OurModel[],
  theirs: AaModelRef[],
  aliases: Record<string, string | null>,
): { results: MatchResult[]; log: string[] } {
  const bySlug = new Map(theirs.map((m) => [m.slug, m]));
  const log: string[] = [];
  const results: MatchResult[] = [];

  for (const model of ours) {
    const id = model.openrouterId;

    if (id in aliases) {
      const forced = aliases[id];
      if (forced === null) {
        results.push({ openrouterId: id, aaSlug: null, reason: "alias: never match" });
        continue;
      }
      if (bySlug.has(forced)) {
        results.push({ openrouterId: id, aaSlug: forced, method: "alias", score: 1 });
        log.push(`alias   ${id} -> ${forced}`);
      } else {
        results.push({ openrouterId: id, aaSlug: null, reason: `alias target ${forced} not in AA data` });
        log.push(`alias!  ${id} -> ${forced} (not in AA data)`);
      }
      continue;
    }

    if (model.aaSlug && bySlug.has(model.aaSlug)) {
      results.push({ openrouterId: id, aaSlug: model.aaSlug, method: "stored", score: 1 });
      continue;
    }

    const nameTokens = tokens(model.name);
    const idTokens = tokens(id);
    const scored = theirs
      .filter((t) => creatorMatches(t.creator, model.providerSlug))
      .map((t) => {
        // The creator's own name may appear on one side only ("nvidia-nemotron-…").
        const ignore = new Set([...model.providerSlug.split(/[^a-z0-9]+/), ...t.creator.toLowerCase().split(/[^a-z0-9]+/)].filter(Boolean));
        const slugTokens = tokens(t.slug);
        const strict = similarity(idTokens, slugTokens, ignore);
        return {
          slug: t.slug,
          score: Math.max(similarity(nameTokens, tokens(t.name), ignore), strict, similarity(nameTokens, slugTokens, ignore)),
          // Tie-break: slug against slug keeps dated snapshots apart.
          strict,
        };
      })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score || b.strict - a.strict);

    const best = scored[0];
    if (!best || best.score < MATCH_THRESHOLD) {
      results.push({ openrouterId: id, aaSlug: null, reason: best ? `best ${best.slug} at ${best.score.toFixed(2)}` : "no candidate" });
      continue;
    }

    const ties = scored.filter((s) => best.score - s.score < MATCH_MARGIN && Math.abs(best.strict - s.strict) < 0.01);
    if (ties.length > 1) {
      const pick = pickEffort(ties.map((t) => t.slug));
      if (pick) {
        results.push({ openrouterId: id, aaSlug: pick, method: "fuzzy", score: best.score });
        log.push(`variant ${id} -> ${pick} (of ${ties.map((t) => t.slug).join(", ")})`);
      } else {
        results.push({ openrouterId: id, aaSlug: null, reason: `ambiguous: ${ties.slice(0, 3).map((t) => `${t.slug} ${t.score.toFixed(2)}`).join(" vs ")}` });
        log.push(`unclear ${id}: ${ties.slice(0, 3).map((t) => `${t.slug} ${t.score.toFixed(2)}`).join(" vs ")}`);
      }
      continue;
    }

    results.push({ openrouterId: id, aaSlug: best.slug, method: "fuzzy", score: best.score });
    log.push(`fuzzy   ${id} -> ${best.slug} (${best.score.toFixed(2)})`);
  }

  return { results, log };
}
