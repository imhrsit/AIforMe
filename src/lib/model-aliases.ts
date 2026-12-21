/**
 * Manual overrides for matching our models (keyed by OpenRouter id) to
 * Artificial Analysis models (by AA slug). The sync checks this map first,
 * so it beats fuzzy matching every time.
 *
 * - A string forces a match:  "anthropic/claude-sonnet-4.5": "claude-4-5-sonnet"
 * - null forbids any match:   "openai/gpt-4o-search-preview": null
 *
 * Add an entry when the sync log shows a wrong or ambiguous match. AA slugs
 * are on the model's artificialanalysis.ai page URL.
 */
export const MODEL_ALIASES: Record<string, string | null> = {};

/**
 * OpenRouter author prefixes for AA model creator names, where they differ
 * after lower-casing and dropping punctuation. Creators that already line up
 * (anthropic, openai, google, deepseek…) need no entry. Verify new entries
 * against the sync log.
 */
export const CREATOR_ALIASES: Record<string, string[]> = {
  meta: ["meta-llama"],
  mistral: ["mistralai"],
  alibaba: ["qwen"],
  xai: ["x-ai"],
  zai: ["z-ai"],
  moonshotai: ["moonshotai"],
  moonshot: ["moonshotai"],
  amazon: ["amazon"],
  nvidia: ["nvidia"],
  microsoft: ["microsoft"],
  ibm: ["ibm-granite"],
};
