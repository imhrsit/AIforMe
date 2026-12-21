/**
 * The two free generators. OpenRouter wins when both keys are set.
 *
 * OpenRouter: POST https://openrouter.ai/api/v1/chat/completions with a
 *   ":free" model (50 requests a day on accounts with under 10 credits).
 * Gemini: POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key=…
 *   gemini-2.5-flash is deprecated; the docs point new projects to
 *   gemini-3.5-flash-lite. Override with GEMINI_MODEL.
 */
import { buildUserPrompt, parseGeneration, SYSTEM_PROMPT, type Generator, type ModelFacts } from "./generate";

const TIMEOUT_MS = 40_000;
/**
 * Reasoning models spend hidden tokens before answering; z-ai/glm-5.3:free
 * used all of a 500-token budget on reasoning and returned nothing. The
 * answer itself is ~150 tokens.
 */
const MAX_TOKENS = 2500;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function fail(where: string, text: string): never {
  throw new Error(`${where}: could not read the reply as summary JSON (${text.slice(0, 120)})`);
}

function openRouterGenerator(apiKey: string, model: string): Generator {
  return {
    label: `openrouter:${model}`,
    async generate(facts: ModelFacts) {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
          "X-OpenRouter-Title": "AIforMe",
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: MAX_TOKENS,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserPrompt(facts) },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = (await response.json().catch(() => ({}))) as {
        choices?: { message?: { content?: string } }[];
        error?: { code?: number; message?: string };
      };
      if (!response.ok || body.error) throw new Error(`OpenRouter ${body.error?.code ?? response.status}: ${body.error?.message ?? "request failed"}`);
      const text = body.choices?.[0]?.message?.content ?? "";
      const copy = parseGeneration(text) ?? fail("OpenRouter", text);
      return { ...copy, by: `openrouter:${model}` };
    },
  };
}

function geminiGenerator(apiKey: string, model: string): Generator {
  return {
    label: `gemini:${model}`,
    async generate(facts: ModelFacts) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: buildUserPrompt(facts) }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: MAX_TOKENS },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = (await response.json().catch(() => ({}))) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        error?: { code?: number; message?: string };
        promptFeedback?: { blockReason?: string };
      };
      if (!response.ok || body.error) throw new Error(`Gemini ${body.error?.code ?? response.status}: ${body.error?.message ?? "request failed"}`);
      if (body.promptFeedback?.blockReason) throw new Error(`Gemini blocked the prompt: ${body.promptFeedback.blockReason}`);
      const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const copy = parseGeneration(text) ?? fail("Gemini", text);
      return { ...copy, by: `gemini:${model}` };
    },
  };
}

/**
 * The generator for this run, or null when no key is set. OpenRouter first
 * (OPENROUTER_FREE_MODEL, else the newest ":free" model in today's list);
 * when both keys are set, a model OpenRouter fails on is retried on Gemini.
 */
export function chooseGenerator(env: NodeJS.ProcessEnv, freeModels: string[]): Generator | null {
  const model = env.OPENROUTER_FREE_MODEL || freeModels[0];
  const primary = env.OPENROUTER_API_KEY && model ? openRouterGenerator(env.OPENROUTER_API_KEY, model) : null;
  const backup = env.GEMINI_API_KEY ? geminiGenerator(env.GEMINI_API_KEY, env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL) : null;
  if (primary && backup) {
    return {
      label: `${primary.label} (fallback ${backup.label})`,
      async generate(facts) {
        try {
          return await primary.generate(facts);
        } catch (error) {
          try {
            return await backup.generate(facts);
          } catch (second) {
            const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
            throw new Error(`${why(error)}; fallback: ${why(second)}`);
          }
        }
      },
    };
  }
  return primary ?? backup;
}
