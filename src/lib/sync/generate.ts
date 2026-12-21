/**
 * Draft copy (summary, strengths, weaknesses) for new models, written by a
 * free model and always reviewed by a person before it is published.
 * Selection, prompt and parsing are pure; the network call takes fetch.
 */

/** Generations per sync run. Keeps us inside the free tiers. */
export const MAX_GENERATIONS = 10;

export type GenerationCandidate = { id: number; createdAt: Date; isNewThisRun: boolean };

/**
 * Which drafts get copy this run: this run's new drafts first (newest
 * first), then older drafts still without copy (newest first), never more
 * than `limit`.
 */
export function selectForGeneration<T extends GenerationCandidate>(drafts: T[], limit = MAX_GENERATIONS): T[] {
  if (limit <= 0) return [];
  const byNewest = (a: T, b: T) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id;
  const fresh = drafts.filter((d) => d.isNewThisRun).sort(byNewest);
  const backlog = drafts.filter((d) => !d.isNewThisRun).sort(byNewest);
  return [...fresh, ...backlog].slice(0, limit);
}

export type ModelFacts = {
  name: string;
  openrouterId: string;
  provider: string;
  description: string | null;
  contextWindow: number | null;
  inputUsdPerMtok: number | null;
  outputUsdPerMtok: number | null;
  inputModalities: string[];
  outputModalities: string[];
  releasedAt: string | null;
};

export type GeneratedCopy = { summary: string; strengths: string[]; weaknesses: string[] };

export const SYSTEM_PROMPT = [
  "You write entries for a reference site that tells developers which AI model to use for a job.",
  "Style: specific, dry, factual, like a component datasheet. No hype, no marketing words, no superlatives, no emoji.",
  "Use only the facts provided. If something is not in the facts, write \"unknown\". Never guess benchmark results, prices or release dates.",
  'Reply with JSON only: {"summary": string, "strengths": string[], "weaknesses": string[]}.',
  "summary: one or two sentences, at most 300 characters. strengths and weaknesses: up to 3 short items each, or [\"unknown\"].",
].join("\n");

export function buildUserPrompt(f: ModelFacts): string {
  const usd = (v: number | null) => (v === null ? "unknown" : `$${v}`);
  return [
    `Model: ${f.name} (${f.openrouterId})`,
    `Provider: ${f.provider}`,
    `Released: ${f.releasedAt ?? "unknown"}`,
    `Context window: ${f.contextWindow ?? "unknown"} tokens`,
    `Price per 1M tokens: input ${usd(f.inputUsdPerMtok)}, output ${usd(f.outputUsdPerMtok)}`,
    `Input modalities: ${f.inputModalities.join(", ") || "unknown"}`,
    `Output modalities: ${f.outputModalities.join(", ") || "unknown"}`,
    `Provider description: ${f.description?.slice(0, 1500) || "none"}`,
  ].join("\n");
}

/** Pulls the JSON object out of a reply (tolerates code fences and chatter) and validates it. */
export function parseGeneration(text: string): GeneratedCopy | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown) =>
    Array.isArray(v)
      ? v
          .filter((x): x is string => typeof x === "string")
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, 3)
          .map((x) => x.slice(0, 160))
      : null;
  const summary = typeof r.summary === "string" ? r.summary.trim().slice(0, 400) : "";
  const strengths = list(r.strengths);
  const weaknesses = list(r.weaknesses);
  if (!summary || !strengths || !weaknesses) return null;
  return {
    summary,
    strengths: strengths.length ? strengths : ["unknown"],
    weaknesses: weaknesses.length ? weaknesses : ["unknown"],
  };
}

export type Generator = {
  /** Shown in the log: "openrouter:z-ai/glm-5.3:free", plus any fallback. */
  label: string;
  /** `by` names the model that actually wrote it, shown in the admin. */
  generate: (facts: ModelFacts) => Promise<GeneratedCopy & { by: string }>;
};
