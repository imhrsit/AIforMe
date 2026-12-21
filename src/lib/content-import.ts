/**
 * Parsing and validation for captured outputs in /content/outputs. Pure: the
 * importer (src/db/import-outputs.ts) does the file reading and the writes.
 *
 *   content/outputs/<task>/<prompt>/prompt.md   the prompt, front-matter: title, order
 *   content/outputs/<task>/<prompt>/<model>.md  one model's output, front-matter:
 *     source, app_plan, captured_at, and optionally model, format, output_tokens
 *
 * See content/outputs/README.md for the format as the editor sees it.
 */

export const FORMATS = ["markdown", "code", "text", "image_url"] as const;
export type OutputFormat = (typeof FORMATS)[number];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_OUTPUT = 100_000;
const MAX_PROMPT = 8_000;

export type FrontMatter = { data: Record<string, string>; body: string };

/**
 * Reads a `---` fenced block of `key: value` lines. Values may be quoted.
 * Deliberately flat: no nesting, lists or multi-line values, so a typo
 * fails loudly instead of being read as YAML structure.
 */
export function parseFrontMatter(text: string): FrontMatter | { error: string } {
  const src = text.replace(/^﻿/, "").replace(/\r\n/g, "\n");
  if (!src.startsWith("---\n")) return { error: "missing front-matter: the file must start with a --- line" };
  const end = src.indexOf("\n---", 4);
  if (end === -1) return { error: "front-matter is not closed with a --- line" };
  const data: Record<string, string> = {};
  for (const [i, raw] of src.slice(4, end).split("\n").entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^([a-z_]+)\s*:\s*(.*)$/.exec(line);
    if (!m) return { error: `front-matter line ${i + 2} is not "key: value": ${line}` };
    const [, key, value] = m;
    if (key in data) return { error: `front-matter key "${key}" appears twice` };
    data[key] = value.replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  const body = src.slice(end + 4).replace(/^[^\n]*\n/, "").trim();
  return { data, body };
}

export type PromptFile = { key: string; taskSlug: string; title: string; body: string; sortOrder: number };

/** `prompt.md` in content/outputs/<task>/<prompt>/. */
export function parsePromptFile(taskSlug: string, promptSlug: string, text: string): PromptFile | { error: string } {
  if (!SLUG.test(promptSlug)) return { error: `prompt folder "${promptSlug}" must be lowercase words joined by hyphens` };
  const fm = parseFrontMatter(text);
  if ("error" in fm) return fm;
  const title = fm.data.title ?? "";
  if (!title) return { error: "prompt.md needs a title in its front-matter" };
  if (title.length > 120) return { error: "title is over 120 characters" };
  if (!fm.body) return { error: "prompt.md has no prompt text below the front-matter" };
  if (fm.body.length > MAX_PROMPT) return { error: `the prompt is over ${MAX_PROMPT.toLocaleString("en-US")} characters` };
  const order = fm.data.order === undefined ? 0 : Number(fm.data.order);
  if (!Number.isInteger(order) || order < 0) return { error: "order must be a whole number, 0 or more" };
  return { key: `${taskSlug}-${promptSlug}`, taskSlug, title, body: fm.body, sortOrder: order };
}

export type OutputFile = {
  /** File name without .md, or the `model` override. */
  modelRef: string;
  sourceKind: "app" | "api";
  planName: string;
  capturedVia: string;
  capturedOn: string;
  format: OutputFormat;
  outputTokens: number | null;
  output: string;
};

const KNOWN_KEYS = new Set(["source", "app_plan", "captured_at", "model", "format", "output_tokens"]);

/** `<model>.md` in content/outputs/<task>/<prompt>/. */
export function parseOutputFile(fileStem: string, text: string): OutputFile | { error: string } {
  const fm = parseFrontMatter(text);
  if ("error" in fm) return fm;
  const d = fm.data;
  const unknown = Object.keys(d).filter((k) => !KNOWN_KEYS.has(k));
  if (unknown.length) return { error: `unknown front-matter key: ${unknown.join(", ")}` };

  const source = (d.source ?? "").toLowerCase();
  if (source !== "app" && source !== "api") return { error: 'source must be "app" or "api"' };
  const planName = d.app_plan ?? "";
  if (source === "app" && !planName) return { error: 'app_plan is required when source is "app", e.g. "Claude Free"' };
  if (planName.length > 80) return { error: "app_plan is over 80 characters" };

  const capturedOn = d.captured_at ?? "";
  if (!DATE.test(capturedOn) || Number.isNaN(Date.parse(`${capturedOn}T00:00:00Z`))) {
    return { error: "captured_at must be a date as YYYY-MM-DD" };
  }

  const format = (d.format ?? "markdown") as OutputFormat;
  if (!FORMATS.includes(format)) return { error: `format must be one of ${FORMATS.join(", ")}` };

  let outputTokens: number | null = null;
  if (d.output_tokens !== undefined && d.output_tokens !== "") {
    outputTokens = Number(d.output_tokens);
    if (!Number.isInteger(outputTokens) || outputTokens < 0) return { error: "output_tokens must be a whole number" };
  }

  if (!fm.body) return { error: "no output below the front-matter" };
  if (fm.body.length > MAX_OUTPUT) return { error: `the output is over ${MAX_OUTPUT.toLocaleString("en-US")} characters` };
  if (format === "image_url" && !/^https:\/\/\S+$/.test(fm.body)) return { error: "an image_url output must be a single https:// URL" };

  return {
    modelRef: d.model || fileStem,
    sourceKind: source,
    planName,
    capturedVia: source === "app" ? `${planName} app` : planName ? `${planName} API` : "API",
    capturedOn,
    format,
    outputTokens,
    output: fm.body,
  };
}

/**
 * A file name is the model slug without its provider (`claude-sonnet-5.5`);
 * a full slug (`anthropic/claude-sonnet-5.5`) is also accepted, for the
 * `model` override when two providers share a name.
 */
export function resolveModel<M extends { slug: string }>(ref: string, published: M[]): M | { error: string } {
  const exact = published.find((m) => m.slug === ref);
  if (exact) return exact;
  const hits = published.filter((m) => m.slug.slice(m.slug.indexOf("/") + 1) === ref);
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) return { error: `"${ref}" matches ${hits.map((h) => h.slug).join(" and ")}; add model: <full slug> to the front-matter` };
  return { error: `no published model is called "${ref}"; check the slug on its /models page` };
}
