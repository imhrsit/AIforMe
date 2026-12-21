import { describe, expect, it } from "vitest";

import { MAX_GENERATIONS, parseGeneration, selectForGeneration } from "./generate";
import { creatorMatches, matchModels, pickEffort, similarity, tokens, type AaModelRef, type OurModel } from "./match";
import { perMillion, perTokenToPerMillion, priceChanged, valueChanged } from "./prices";
import { isTrackable, parseAaModel, parseOpenRouterModel } from "./sources";

describe("price conversion", () => {
  it("converts OpenRouter per-token strings to USD per 1M tokens without float noise", () => {
    expect(perTokenToPerMillion("0.000003")).toBe(3);
    expect(perTokenToPerMillion("0.000015")).toBe(15);
    expect(perTokenToPerMillion("0.00000125")).toBe(1.25);
    expect(perTokenToPerMillion("0.0000000375")).toBe(0.0375);
    expect(perTokenToPerMillion(0.0000006)).toBe(0.6);
  });

  it("keeps free as 0 and turns sentinels and junk into null", () => {
    expect(perTokenToPerMillion("0")).toBe(0);
    expect(perTokenToPerMillion("-1")).toBeNull();
    expect(perTokenToPerMillion("")).toBeNull();
    expect(perTokenToPerMillion(undefined)).toBeNull();
    expect(perTokenToPerMillion("n/a")).toBeNull();
  });

  it("validates per-1M prices from Artificial Analysis", () => {
    expect(perMillion(1.4)).toBe(1.4);
    expect(perMillion(null)).toBeNull();
    expect(perMillion(-2)).toBeNull();
  });

  it("detects price changes, ignoring float noise and missing readings", () => {
    expect(priceChanged(null, { input: 3, output: 15 })).toBe(true);
    expect(priceChanged({ input: 3, output: 15 }, { input: 3, output: 15.0000000001 })).toBe(false);
    expect(priceChanged({ input: 3, output: 15 }, { input: 3, output: 12 })).toBe(true);
    expect(priceChanged({ input: 3, output: 15 }, { input: null, output: null })).toBe(false);
    expect(valueChanged(78.4, 78.4)).toBe(false);
    expect(valueChanged(78.4, 80)).toBe(true);
    expect(valueChanged(undefined, 80)).toBe(true);
    expect(valueChanged(80, null)).toBe(false);
  });
});

describe("alias and fuzzy matching", () => {
  const aa: AaModelRef[] = [
    { slug: "claude-4-5-sonnet", name: "Claude 4.5 Sonnet", creator: "Anthropic" },
    { slug: "claude-4-sonnet", name: "Claude 4 Sonnet", creator: "Anthropic" },
    { slug: "gpt-5", name: "GPT-5 (high)", creator: "OpenAI" },
    { slug: "gpt-5-mini", name: "GPT-5 mini", creator: "OpenAI" },
    { slug: "glm-5-3", name: "GLM-5.3 (Max)", creator: "Z.ai" },
    { slug: "llama-4-maverick", name: "Llama 4 Maverick", creator: "Meta" },
  ];
  const ours = (openrouterId: string, name: string, aaSlug: string | null = null): OurModel => ({
    openrouterId,
    name,
    providerSlug: openrouterId.split("/")[0],
    aaSlug,
  });
  const run = (models: OurModel[], aliases: Record<string, string | null> = {}) =>
    Object.fromEntries(matchModels(models, aa, aliases).results.map((r) => [r.openrouterId, r.aaSlug]));

  it("tokenises names and slugs the same way", () => {
    expect(tokens("Anthropic: Claude Sonnet 4.5")).toEqual(["claude", "sonnet", "4", "5"]);
    expect(tokens("claude-4-5-sonnet")).toEqual(["claude", "4", "5", "sonnet"]);
    expect(tokens("GLM-5.3 (Max)")).toEqual(["glm", "5", "3"]);
  });

  it("refuses to match different versions", () => {
    expect(similarity(tokens("claude-sonnet-4.5"), tokens("claude-4-sonnet"))).toBe(0);
  });

  it("matches across word order and punctuation, version-exact", () => {
    const r = run([ours("anthropic/claude-sonnet-4.5", "Claude Sonnet 4.5"), ours("anthropic/claude-sonnet-4", "Claude Sonnet 4")]);
    expect(r["anthropic/claude-sonnet-4.5"]).toBe("claude-4-5-sonnet");
    expect(r["anthropic/claude-sonnet-4"]).toBe("claude-4-sonnet");
  });

  it("ignores AA effort variants and maps creators to OpenRouter authors", () => {
    const r = run([ours("z-ai/glm-5.3", "GLM 5.3"), ours("meta-llama/llama-4-maverick", "Llama 4 Maverick")]);
    expect(r["z-ai/glm-5.3"]).toBe("glm-5-3");
    expect(r["meta-llama/llama-4-maverick"]).toBe("llama-4-maverick");
  });

  it("keeps gpt-5 and gpt-5-mini apart", () => {
    const r = run([ours("openai/gpt-5", "GPT-5"), ours("openai/gpt-5-mini", "GPT-5 Mini")]);
    expect(r["openai/gpt-5"]).toBe("gpt-5");
    expect(r["openai/gpt-5-mini"]).toBe("gpt-5-mini");
  });

  it("never matches across creators", () => {
    expect(creatorMatches("OpenAI", "anthropic")).toBe(false);
    expect(run([ours("someone/gpt-5", "GPT-5")])["someone/gpt-5"]).toBeNull();
  });

  it("lets the alias map force or forbid a match, and logs it", () => {
    const aliases = { "openai/gpt-5-chat": "gpt-5", "openai/gpt-5-mini": null };
    const { results, log } = matchModels([ours("openai/gpt-5-chat", "GPT-5 Chat"), ours("openai/gpt-5-mini", "GPT-5 Mini")], aa, aliases);
    expect(results.find((r) => r.openrouterId === "openai/gpt-5-chat")).toMatchObject({ aaSlug: "gpt-5", method: "alias" });
    expect(results.find((r) => r.openrouterId === "openai/gpt-5-mini")).toMatchObject({ aaSlug: null, reason: "alias: never match" });
    expect(log).toContain("alias   openai/gpt-5-chat -> gpt-5");
  });

  it("prefers a stored slug over fuzzy matching", () => {
    expect(run([ours("openai/gpt-5-chat", "GPT-5 Chat", "gpt-5")])["openai/gpt-5-chat"]).toBe("gpt-5");
  });

  it("rejects matches where one side has a distinguishing word (cases from the live data)", () => {
    expect(similarity(tokens("google/gemini-3-pro-image"), tokens("gemini-3-pro"))).toBe(0);
    expect(similarity(tokens("qwen/qwen3.8-omni-flash"), tokens("qwen3-8-flash-next"))).toBe(0);
    expect(similarity(tokens("openai/gpt-5.1-codex-max"), tokens("gpt-5-1-codex"))).toBe(0);
    expect(similarity(tokens("google/gemini-3.1-flash-lite"), tokens("gemini-3-1-flash-lite-preview"))).toBeGreaterThan(0.8);
  });

  it("settles AA effort variants: default first, then the highest effort", () => {
    const live: AaModelRef[] = [
      { slug: "gpt-6-2-astra-xhigh", name: "GPT-6.2 Astra (xhigh)", creator: "OpenAI" },
      { slug: "gpt-6-2-astra", name: "GPT-6.2 Astra", creator: "OpenAI" },
      { slug: "glm-5-4-low", name: "GLM-5.4 (low)", creator: "Z.ai" },
      { slug: "glm-5-4-high", name: "GLM-5.4 (high)", creator: "Z.ai" },
    ];
    const { results, log } = matchModels(
      [ours("openai/gpt-6.2-astra", "GPT-6.2 Astra"), ours("z-ai/glm-5.4", "GLM 5.4"), ours("openai/gpt-6.2-astra-pro", "GPT-6.2 Astra Pro")],
      live,
      {},
    );
    const by = Object.fromEntries(results.map((r) => [r.openrouterId, r.aaSlug]));
    expect(by["openai/gpt-6.2-astra"]).toBe("gpt-6-2-astra");
    expect(by["z-ai/glm-5.4"]).toBe("glm-5-4-high");
    expect(by["openai/gpt-6.2-astra-pro"]).toBeNull();
    expect(log.some((l) => l.startsWith("variant z-ai/glm-5.4 -> glm-5-4-high"))).toBe(true);
  });

  it("reports an alias that points at a missing AA model instead of matching", () => {
    expect(run([ours("openai/gpt-6", "GPT-6")], { "openai/gpt-6": "gpt-6" })["openai/gpt-6"]).toBeNull();
  });
});

describe("more live-data cases", () => {
  const live: AaModelRef[] = [
    { slug: "gpt-5-5", name: "GPT-5.5", creator: "OpenAI" },
    { slug: "gpt-5", name: "GPT-5", creator: "OpenAI" },
    { slug: "glm-5-3", name: "GLM-5.3", creator: "Z.ai" },
    { slug: "gpt-oss-20b", name: "gpt-oss-20B", creator: "OpenAI" },
    { slug: "glm-5-2", name: "GLM-5.2", creator: "Z.ai" },
    { slug: "glm-5-2-non-reasoning", name: "GLM-5.2 (Non-reasoning)", creator: "Z.ai" },
    { slug: "qwen3-8-max", name: "Qwen3.8 Max", creator: "Alibaba" },
    { slug: "qwen3-8-max-0803", name: "Qwen3.8 Max 0803", creator: "Alibaba" },
    { slug: "nvidia-nemotron-3-nano-30b-a3b", name: "NVIDIA Nemotron 3 Nano 30B A3B", creator: "NVIDIA" },
    { slug: "claude-4-5-sonnet", name: "Claude 4.5 Sonnet", creator: "Anthropic" },
    { slug: "claude-4-5-sonnet-thinking", name: "Claude 4.5 Sonnet (Thinking)", creator: "Anthropic" },
  ];
  const ours = (openrouterId: string, name: string): OurModel => ({ openrouterId, name, providerSlug: openrouterId.split("/")[0], aaSlug: null });
  const by = (models: OurModel[]) => Object.fromEntries(matchModels(models, live, {}).results.map((r) => [r.openrouterId, r.aaSlug]));

  it("keeps repeated version digits (gpt-5.5 is not gpt-5)", () => {
    expect(by([ours("openai/gpt-5.5", "GPT-5.5")])["openai/gpt-5.5"]).toBe("gpt-5-5");
  });

  it("refuses an extra word on one side (prime, safeguard)", () => {
    const r = by([ours("z-ai/glm-5.3-prime", "GLM 5.3 Prime"), ours("openai/gpt-oss-safeguard-20b", "gpt-oss-safeguard-20b")]);
    expect(r["z-ai/glm-5.3-prime"]).toBeNull();
    expect(r["openai/gpt-oss-safeguard-20b"]).toBeNull();
  });

  it("prefers the plain entry over reasoning modes", () => {
    const r = by([ours("z-ai/glm-5.2", "GLM 5.2"), ours("anthropic/claude-sonnet-4.5", "Claude Sonnet 4.5")]);
    expect(r["z-ai/glm-5.2"]).toBe("glm-5-2");
    expect(r["anthropic/claude-sonnet-4.5"]).toBe("claude-4-5-sonnet");
  });

  it("breaks dated-snapshot ties on the slug", () => {
    expect(by([ours("qwen/qwen3.8-max", "Qwen3.8 Max")])["qwen/qwen3.8-max"]).toBe("qwen3-8-max");
  });

  it("ignores the creator's name appearing on one side", () => {
    expect(by([ours("nvidia/nemotron-3-nano-30b-a3b", "Nemotron 3 Nano 30B A3B")])["nvidia/nemotron-3-nano-30b-a3b"]).toBe("nvidia-nemotron-3-nano-30b-a3b");
  });
});

describe("pickEffort", () => {
  it("only settles ties that are effort variants of one model", () => {
    expect(pickEffort(["m-low", "m-high", "m-xhigh"])).toBe("m-high");
    expect(pickEffort(["m-medium", "m"])).toBe("m");
    expect(pickEffort(["m-high", "n-high"])).toBeNull();
    expect(pickEffort(["m"])).toBeNull();
    expect(pickEffort(["m-non-reasoning", "m-reasoning"])).toBe("m-reasoning");
  });
});

describe("generation limit", () => {
  const draft = (id: number, day: number, isNewThisRun: boolean) => ({ id, createdAt: new Date(Date.UTC(2026, 11, day)), isNewThisRun });

  it("never selects more than the limit", () => {
    const drafts = Array.from({ length: 25 }, (_, i) => draft(i, 1 + (i % 20), i % 2 === 0));
    expect(selectForGeneration(drafts)).toHaveLength(MAX_GENERATIONS);
    expect(MAX_GENERATIONS).toBe(10);
  });

  it("puts this run's drafts first, newest first, then the backlog", () => {
    const picked = selectForGeneration([draft(1, 5, false), draft(2, 3, true), draft(3, 9, true), draft(4, 8, false)], 3);
    expect(picked.map((d) => d.id)).toEqual([3, 2, 4]);
  });

  it("returns nothing for a zero limit or no drafts", () => {
    expect(selectForGeneration([draft(1, 1, true)], 0)).toEqual([]);
    expect(selectForGeneration([])).toEqual([]);
  });
});

describe("parsing", () => {
  it("reads generated copy from fenced or chatty replies and caps lists", () => {
    const reply = 'Sure!\n```json\n{"summary":"A mid-size model.","strengths":["a","b","c","d"],"weaknesses":[]}\n```';
    expect(parseGeneration(reply)).toEqual({ summary: "A mid-size model.", strengths: ["a", "b", "c"], weaknesses: ["unknown"] });
    expect(parseGeneration("no json here")).toBeNull();
    expect(parseGeneration('{"summary":"","strengths":[],"weaknesses":[]}')).toBeNull();
  });

  it("parses an OpenRouter model entry", () => {
    const m = parseOpenRouterModel({
      id: "anthropic/claude-sonnet-4.5",
      name: "Anthropic: Claude Sonnet 4.5",
      created: 1759190400,
      context_length: 1000000,
      architecture: { input_modalities: ["text", "image"], output_modalities: ["text"] },
      pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: "0.0000003" },
      top_provider: { max_completion_tokens: 64000 },
      is_open_weight: false,
    });
    expect(m).toMatchObject({
      name: "Claude Sonnet 4.5",
      providerName: "Anthropic",
      createdAt: "2025-09-30",
      contextWindow: 1000000,
      maxOutputTokens: 64000,
      inputUsdPerMtok: 3,
      outputUsdPerMtok: 15,
      cachedInputUsdPerMtok: 0.3,
      openWeights: false,
    });
    expect(parseOpenRouterModel({ id: "x" })).toBeNull();
  });

  it("skips routing variants, aliases and routers (cases from the live list)", () => {
    const m = (id: string, variablePrice = false) => ({ id, variablePrice });
    expect(isTrackable(m("meta-llama/llama-4-maverick"))).toBe(true);
    expect(isTrackable(m("meta-llama/llama-4-maverick:free"))).toBe(false);
    expect(isTrackable(m("google/gemini-helium:batch"))).toBe(false);
    expect(isTrackable(m("z-ai/glm-5.3:tee"))).toBe(false);
    expect(isTrackable(m("~google/gemini-helium-latest"))).toBe(false);
    expect(isTrackable(m("openrouter/auto"))).toBe(false);
    expect(isTrackable(m("nvidia/switchyard", true))).toBe(false);
  });

  it("flags variable (-1) prices", () => {
    expect(parseOpenRouterModel({ id: "x/router", name: "Router", pricing: { prompt: "-1", completion: "-1" } })?.variablePrice).toBe(true);
    expect(parseOpenRouterModel({ id: "x/model", name: "Model", pricing: { prompt: "0.000001", completion: "0.000002" } })?.variablePrice).toBe(false);
  });

  it("parses an Artificial Analysis entry, speeds from performance_v3", () => {
    const m = parseAaModel({
      slug: "glm-5-3",
      name: "GLM-5.3 (Max)",
      model_creator: { name: "Z.ai" },
      evaluations: { artificial_analysis_intelligence_index: 32, artificial_analysis_coding_index: null },
      pricing: { price_1m_input_tokens: 1.4, price_1m_output_tokens: 4.4 },
      performance: { median_output_tokens_per_second: null },
      performance_v3: { mean_output_tokens_per_second: 62, mean_time_to_first_token_seconds: 3.45 },
    });
    expect(m).toMatchObject({
      creator: "Z.ai",
      inputUsdPerMtok: 1.4,
      outputTokensPerSecond: 62,
      ttftMs: 3450,
      indices: { artificial_analysis_intelligence_index: 32 },
    });
  });
});
