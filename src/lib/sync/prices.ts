/** Price conversion and change detection for the sync. Pure. */

/**
 * OpenRouter quotes USD per token as a string ("0.000003"). We store USD per
 * 1M tokens, rounded to 6 decimal places to match the column. "-1" (no fixed
 * price, e.g. routers), blanks and junk become null; "0" stays 0 (free).
 */
export function perTokenToPerMillion(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 1e12) / 1e6;
}

/** Already per 1M (Artificial Analysis): only validates and rounds. */
export function perMillion(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 1e6) / 1e6;
}

export type PricePair = { input: number | null; output: number | null };

/**
 * True when `next` should be written as a new price-history row: there is
 * a price, and it differs from the last stored one. A missing reading never
 * overwrites a known price.
 */
export function priceChanged(previous: PricePair | null, next: PricePair): boolean {
  if (next.input === null && next.output === null) return false;
  if (!previous) return true;
  return !same(previous.input, next.input) || !same(previous.output, next.output);
}

/** Same for single readings (speed, TTFT, a benchmark index). */
export function valueChanged(previous: number | null | undefined, next: number | null | undefined): boolean {
  if (next === null || next === undefined) return false;
  return !same(previous ?? null, next);
}

function same(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return a === b;
  return Math.abs(a - b) < 1e-9;
}
