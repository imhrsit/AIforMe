/**
 * The finder's ranking. Pure: no I/O, no clock, no randomness.
 *
 * 1. Start from the editorial shortlist for the task (task_verdicts, rank 1
 *    first).
 * 2. Keep the models that fit the reader's budget.
 * 3. Re-order by the reader's priority. The sort is stable, so ties and
 *    missing data keep the editorial order.
 * 4. Explain, in one sentence, any change from the editorial pick.
 */
import { formatTokens, formatUsd } from "./format";

export const PRIORITIES = ["quality", "speed", "cost", "long-context"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const BUDGETS = ["free", "under-20", "api", "open-weights", "no-limit"] as const;
export type Budget = (typeof BUDGETS)[number];

export const PRIORITY_LABELS: Record<Priority, string> = {
  quality: "quality",
  speed: "speed",
  cost: "cost",
  "long-context": "long context",
};

export const BUDGET_LABELS: Record<Budget, string> = {
  free: "free",
  "under-20": "under $20/month",
  api: "API, pay per token",
  "open-weights": "open weights, self-hosted",
  "no-limit": "no limit",
};

/** Where to send someone whose budget leaves nothing on the shortlist. */
export const LOOSER_BUDGET: Record<Budget, Budget | null> = {
  free: "under-20",
  "under-20": "api",
  api: "no-limit",
  "open-weights": "no-limit",
  "no-limit": null,
};

/** Monthly ceiling for the "under $20/month" budget, in USD. */
export const MONTHLY_CEILING = 20;
/**
 * The same ceiling for plans that publish only an Indian price (Google AI in
 * India): ₹2,000, the band ChatGPT Plus (₹1,999) and Google AI Pro (₹1,950) sit in.
 */
export const MONTHLY_CEILING_INR = 2000;

export type AppPlan = {
  app: string;
  plan: string;
  /** null when the vendor publishes no USD price. */
  usdPerMonth: number | null;
  inrPerMonth?: number | null;
  url?: string | null;
  notes?: string | null;
};

/** $0 or ₹0. */
export const isFreePlan = (p: AppPlan) => p.usdPerMonth === 0 || p.inrPerMonth === 0;

/** At most $20, or ₹2,000 when only an Indian price is published. */
export const withinMonthlyCeiling = (p: AppPlan) =>
  p.usdPerMonth !== null ? p.usdPerMonth <= MONTHLY_CEILING : p.inrPerMonth != null && p.inrPerMonth <= MONTHLY_CEILING_INR;

export type Candidate = {
  modelId: number;
  slug: string;
  name: string;
  /** Editorial rank for the task, 1 = pick. */
  rank: number;
  /** Editorial one-liner. */
  reason: string;
  contextWindow: number | null;
  outputTokensPerSecond: number | null;
  ttftMs: number | null;
  /** USD per 1M tokens; null when the model isn't sold per token. */
  inputUsdPerMtok: number | null;
  outputUsdPerMtok: number | null;
  /** App plans that include the model. */
  plans: AppPlan[];
  /** Weights published for self-hosting; null when unknown. */
  openWeights?: boolean | null;
};

export type Recommendation<C extends Candidate = Candidate> = {
  pick: C | null;
  runnerUp: C | null;
  budgetPick: C | null;
  /** Every candidate that fits the budget, in final order. */
  ranked: C[];
  /** Candidates removed by the budget. */
  excluded: C[];
  /** Why the pick differs from the editorial pick; null when it doesn't. */
  explanation: string | null;
};

const hasTokenPrice = (c: Candidate) => c.inputUsdPerMtok !== null && c.outputUsdPerMtok !== null;
const freeApi = (c: Candidate) => hasTokenPrice(c) && c.inputUsdPerMtok === 0 && c.outputUsdPerMtok === 0;

/** Blended price, 3 input : 1 output, USD per 1M tokens. */
export function blended(c: Candidate): number | null {
  if (!hasTokenPrice(c)) return null;
  return (3 * c.inputUsdPerMtok! + c.outputUsdPerMtok!) / 4;
}

/** 0 when there is any free way in; else the blended token price; else null. */
export function effectiveCost(c: Candidate): number | null {
  if (freeApi(c) || c.plans.some(isFreePlan)) return 0;
  return blended(c);
}

export function fitsBudget(c: Candidate, budget: Budget): boolean {
  switch (budget) {
    case "free":
      return freeApi(c) || c.plans.some(isFreePlan);
    case "under-20":
      return freeApi(c) || c.plans.some(withinMonthlyCeiling);
    case "api":
      return hasTokenPrice(c);
    case "open-weights":
      return c.openWeights === true;
    case "no-limit":
      return true;
  }
}

const OUT_OF_BUDGET: Record<Exclude<Budget, "no-limit">, { why: string; best: string }> = {
  free: { why: "has no free plan or free API tier", best: "the highest-ranked free option" },
  "under-20": {
    why: `isn't in any plan at $${MONTHLY_CEILING}/month or less`,
    best: `the highest-ranked option at $${MONTHLY_CEILING}/month or less`,
  },
  api: { why: "isn't sold per token", best: "the highest-ranked model sold per token" },
  "open-weights": { why: "doesn't publish its weights", best: "the highest-ranked open-weights model" },
};

const NOTHING_FITS: Record<Exclude<Budget, "no-limit">, string> = {
  free: "Nothing on this task's shortlist is free.",
  "under-20": `Nothing on this task's shortlist is in a plan at $${MONTHLY_CEILING}/month or less.`,
  api: "Nothing on this task's shortlist is sold per token.",
  "open-weights": "Nothing on this task's shortlist has open weights.",
};

/** The value each priority sorts on; higher is better. null sorts last. */
function score(c: Candidate, priority: Priority): number | null {
  switch (priority) {
    case "quality":
      return -c.rank;
    case "speed":
      return c.outputTokensPerSecond;
    case "cost": {
      const cost = effectiveCost(c);
      return cost === null ? null : -cost;
    }
    case "long-context":
      return c.contextWindow;
  }
}

function sortBy<C extends Candidate>(list: C[], key: (c: C) => number | null): C[] {
  return list
    .map((c, i) => ({ c, i, k: key(c) }))
    .sort((a, b) => {
      if (a.k === null && b.k === null) return a.i - b.i;
      if (a.k === null) return 1;
      if (b.k === null) return -1;
      return b.k - a.k || a.i - b.i;
    })
    .map((x) => x.c);
}

function describe(c: Candidate, priority: Priority): string {
  switch (priority) {
    case "speed":
      return c.outputTokensPerSecond === null ? "no speed data" : `${Math.round(c.outputTokensPerSecond)} tok/s`;
    case "cost": {
      const cost = effectiveCost(c);
      return cost === null ? "no price data" : cost === 0 ? "free" : `${formatUsd(cost)} per 1M tokens blended`;
    }
    case "long-context":
      return c.contextWindow === null ? "no context data" : `${formatTokens(c.contextWindow)} tokens of context`;
    case "quality":
      return `editorial rank ${c.rank}`;
  }
}

/** "268 tok/s vs 116", "free vs $6.00 per 1M tokens blended", "1M tokens of context vs 200K". */
function comparison(pick: Candidate, base: Candidate, priority: Priority): string {
  const a = describe(pick, priority);
  const b = describe(base, priority);
  // Drop the unit the two sides share: "268 tok/s vs 116".
  const unit = { speed: " tok/s", cost: " per 1M tokens blended", "long-context": " tokens of context", quality: "" }[
    priority
  ];
  if (unit && a.endsWith(unit) && b.endsWith(unit)) return `${a} vs ${b.slice(0, -unit.length)}`;
  if (priority === "cost" && a === "free" && b.endsWith(unit)) return `free vs ${b}`;
  return `${a} vs ${b} for ${base.name}`;
}

export function recommend<C extends Candidate>(input: {
  candidates: C[];
  priority: Priority;
  budget: Budget;
}): Recommendation<C> {
  const { priority, budget } = input;
  const editorial = sortBy([...input.candidates], (c) => -c.rank);
  const fits = editorial.filter((c) => fitsBudget(c, budget));
  const excluded = editorial.filter((c) => !fitsBudget(c, budget));
  const ranked = priority === "quality" ? fits : sortBy(fits, (c) => score(c, priority));

  const pick = ranked[0] ?? null;
  const runnerUp = ranked[1] ?? null;
  const rest = ranked.filter((c) => c !== pick && c !== runnerUp);
  const budgetPick = sortBy(rest, (c) => {
    const cost = effectiveCost(c);
    return cost === null ? null : -cost;
  })[0] ?? null;

  const editorialPick = editorial[0] ?? null;
  const topWithinBudget = fits[0] ?? null;
  let explanation: string | null = null;

  if (!pick) {
    if (editorialPick && budget !== "no-limit") explanation = NOTHING_FITS[budget];
  } else if (pick !== editorialPick) {
    const budgetChanged = topWithinBudget !== editorialPick && budget !== "no-limit";
    const outOfBudget = budgetChanged ? `${editorialPick!.name} ${OUT_OF_BUDGET[budget as Exclude<Budget, "no-limit">].why}` : null;

    if (pick === topWithinBudget) {
      explanation = `${outOfBudget}, so this is ${OUT_OF_BUDGET[budget as Exclude<Budget, "no-limit">].best}.`;
    } else {
      const moved = `Moved up because you picked ${PRIORITY_LABELS[priority]}: ${comparison(pick, topWithinBudget!, priority)}`;
      explanation = outOfBudget ? `${moved}; ${outOfBudget}.` : `${moved}.`;
    }
  }

  return { pick, runnerUp, budgetPick, ranked, excluded, explanation };
}
