/**
 * Fetchers for the two upstream sources. Each returns parsed, typed rows and
 * never throws on a single malformed entry; it drops the entry and notes it.
 *
 * OpenRouter: GET https://openrouter.ai/api/v1/models?sort=newest
 *   Prices are USD per token as strings; "-1" means no fixed price.
 * Artificial Analysis (free tier): GET https://artificialanalysis.ai/api/v2/language/models/free
 *   Header x-api-key. Paginated (page_size 200). 100 requests per 24 hours.
 *   Speeds come from performance_v3 (means); the old median fields are null
 *   from 10 Dec 2026.
 */
import { perMillion, perTokenToPerMillion } from "./prices";

const TIMEOUT_MS = 20_000;

export type OpenRouterModel = {
  id: string;
  name: string;
  /** Provider part of the name ("Anthropic: Claude…") when present. */
  providerName: string | null;
  description: string | null;
  createdAt: string | null;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  inputModalities: string[];
  outputModalities: string[];
  openWeights: boolean | null;
  inputUsdPerMtok: number | null;
  outputUsdPerMtok: number | null;
  cachedInputUsdPerMtok: number | null;
  /** Price is "-1": routers that pick a model per request. */
  variablePrice: boolean;
};

export type AaModel = {
  slug: string;
  name: string;
  creator: string;
  releaseDate: string | null;
  inputUsdPerMtok: number | null;
  outputUsdPerMtok: number | null;
  cachedInputUsdPerMtok: number | null;
  outputTokensPerSecond: number | null;
  ttftMs: number | null;
  /** evaluations.* keys with numeric values, e.g. artificial_analysis_intelligence_index. */
  indices: Record<string, number>;
};

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const response = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`${new URL(url).host} responded ${response.status}: ${body.slice(0, 200)}`);
  }
  return response.json();
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {});

/** One OpenRouter entry -> our shape, or null when it has no usable id or name. Pure. */
export function parseOpenRouterModel(raw: unknown): OpenRouterModel | null {
  const m = obj(raw);
  const id = str(m.id);
  const fullName = str(m.name);
  if (!id || !fullName) return null;
  const colon = fullName.indexOf(": ");
  const architecture = obj(m.architecture);
  const pricing = obj(m.pricing);
  const top = obj(m.top_provider);
  const created = num(m.created);
  return {
    id,
    name: colon > 0 ? fullName.slice(colon + 2) : fullName,
    providerName: colon > 0 ? fullName.slice(0, colon) : null,
    description: str(m.description),
    createdAt: created === null ? null : new Date(created * 1000).toISOString().slice(0, 10),
    contextWindow: num(m.context_length) ?? num(top.context_length),
    maxOutputTokens: num(top.max_completion_tokens),
    inputModalities: strings(architecture.input_modalities),
    outputModalities: strings(architecture.output_modalities),
    openWeights: typeof m.is_open_weight === "boolean" ? m.is_open_weight : null,
    inputUsdPerMtok: perTokenToPerMillion(pricing.prompt as string | undefined),
    outputUsdPerMtok: perTokenToPerMillion(pricing.completion as string | undefined),
    cachedInputUsdPerMtok: perTokenToPerMillion(pricing.input_cache_read as string | undefined),
    variablePrice: pricing.prompt === "-1" || pricing.completion === "-1",
  };
}

/**
 * Which OpenRouter entries become drafts. Skipped, because they aren't
 * distinct models:
 * - routing variants with a ":" suffix (":free", ":batch", ":tee"…), which
 *   duplicate a base model at another price or on other hardware;
 * - "~" aliases such as "~google/gemini-helium-latest", which point at
 *   whatever is newest;
 * - routers: openrouter/* and anything with a variable ("-1") price.
 */
export function isTrackable(model: Pick<OpenRouterModel, "id" | "variablePrice">): boolean {
  const { id } = model;
  return !id.includes(":") && !id.startsWith("~") && !id.startsWith("openrouter/") && !model.variablePrice;
}

export async function fetchOpenRouterModels(): Promise<{ models: OpenRouterModel[]; dropped: number; freeModels: string[] }> {
  const models: OpenRouterModel[] = [];
  const freeModels: string[] = [];
  let dropped = 0;
  let url: string | null = "https://openrouter.ai/api/v1/models?sort=newest";
  // The list may paginate via links.next; follow a few pages at most.
  for (let page = 0; url && page < 10; page++) {
    const body = obj(await getJson(url));
    for (const raw of Array.isArray(body.data) ? body.data : []) {
      const parsed = parseOpenRouterModel(raw);
      if (!parsed) {
        dropped++;
        continue;
      }
      if (parsed.id.endsWith(":free")) freeModels.push(parsed.id);
      models.push(parsed);
    }
    const next = str(obj(body.links).next);
    url = next ? new URL(next, "https://openrouter.ai/api/v1/").toString() : null;
  }
  return { models, dropped, freeModels };
}

/** One AA entry -> our shape, or null without a slug and name. Pure. */
export function parseAaModel(raw: unknown): AaModel | null {
  const m = obj(raw);
  const slug = str(m.slug);
  const name = str(m.name);
  if (!slug || !name) return null;
  const pricing = obj(m.pricing);
  const perf = obj(m.performance_v3);
  const evaluations = obj(m.evaluations);
  const indices: Record<string, number> = {};
  for (const [key, value] of Object.entries(evaluations)) {
    const v = num(value);
    if (v !== null) indices[key] = v;
  }
  const ttft = num(perf.mean_time_to_first_token_seconds);
  return {
    slug,
    name,
    creator: str(obj(m.model_creator).name) ?? "",
    releaseDate: str(m.release_date),
    inputUsdPerMtok: perMillion(num(pricing.price_1m_input_tokens)),
    outputUsdPerMtok: perMillion(num(pricing.price_1m_output_tokens)),
    cachedInputUsdPerMtok: perMillion(num(pricing.price_1m_cache_hit_tokens)),
    outputTokensPerSecond: num(perf.mean_output_tokens_per_second),
    ttftMs: ttft === null ? null : Math.round(ttft * 1000),
    indices,
  };
}

export async function fetchArtificialAnalysis(apiKey: string): Promise<{ models: AaModel[]; requests: number; dropped: number; truncated: boolean }> {
  const models: AaModel[] = [];
  let dropped = 0;
  let requests = 0;
  let truncated = false;
  // Free tier: 100 requests per 24 hours. A daily run uses one per page of 200 models.
  for (let page = 1; page <= MAX_AA_PAGES; page++) {
    const url = `https://artificialanalysis.ai/api/v2/language/models/free${page > 1 ? `?page=${page}` : ""}`;
    const body = obj(await getJson(url, { "x-api-key": apiKey }));
    requests++;
    for (const raw of Array.isArray(body.data) ? body.data : []) {
      const parsed = parseAaModel(raw);
      if (parsed) models.push(parsed);
      else dropped++;
    }
    if (obj(body.pagination).has_more !== true) break;
    if (page === MAX_AA_PAGES) truncated = true;
  }
  return { models, requests, dropped, truncated };
}

/** Pages of 200 per run: 2,000 models for at most 10 of the 100 daily requests. */
const MAX_AA_PAGES = 10;
