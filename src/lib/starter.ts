/**
 * Starter shortlists: a data-only first draft of each task's ranking, for an
 * editor to refine. Pure.
 *
 * A shortlist holds the top three by AA Intelligence Index, plus the best
 * model for each budget the finder offers (free, a plan at $20/month or
 * less, and the two best open-weights models), the best model inside each
 * app's paid plan at $20/month or less (most readers already pay for one and
 * want to know which of its models to use) and the best value, so every
 * budget has a pick when the data allows one. Rows are ordered by score, so the editorial order is
 * still a quality order. Reasons and tradeoffs are built from the numbers only.
 */
import { formatPlanPrice, formatTokens, formatUsd } from "./format";
import { fitsBudget, isFreePlan, withinMonthlyCeiling, type AppPlan, type Budget, type Candidate } from "./recommend";

export type StarterModel = {
  id: number;
  slug: string;
  name: string;
  /** AA Intelligence Index. */
  score: number;
  inputUsdPerMtok: number | null;
  outputUsdPerMtok: number | null;
  contextWindow: number | null;
  inputModalities: string[];
  openWeights: boolean | null;
  plans: AppPlan[];
};

export type StarterRule = { minContext?: number; needsImageInput?: boolean };

/** What each task demands beyond the score. Tasks without a rule get no starter list. */
export const STARTER_RULES: Record<string, StarterRule> = {
  coding: {},
  refactoring: { minContext: 200_000 },
  debugging: {},
  writing: {},
  editing: {},
  "ui-design": { needsImageInput: true },
  "data-analysis": {},
  "long-documents": { minContext: 400_000 },
  agents: {},
};

export type StarterRow = { modelId: number; slug: string; reason: string; tradeoffs: string | null };

export const STARTER_MAX = 12;
/** Open weights gets two slots: self-hosting is a real choice between models, not one default. */
const BUDGET_SLOTS: Budget[] = ["free", "under-20", "open-weights", "open-weights"];

const blended = (m: StarterModel) =>
  m.inputUsdPerMtok === null || m.outputUsdPerMtok === null ? null : (3 * m.inputUsdPerMtok + m.outputUsdPerMtok) / 4;

const asCandidate = (m: StarterModel): Candidate => ({
  modelId: m.id,
  slug: m.slug,
  name: m.name,
  rank: 0,
  reason: "",
  contextWindow: m.contextWindow,
  outputTokensPerSecond: null,
  ttftMs: null,
  inputUsdPerMtok: m.inputUsdPerMtok,
  outputUsdPerMtok: m.outputUsdPerMtok,
  plans: m.plans,
  openWeights: m.openWeights,
});

const planName = (p: AppPlan) => `${p.app} ${p.plan}`;
const isPaidUnder20 = (p: AppPlan) => !isFreePlan(p) && withinMonthlyCeiling(p);
/** The app's cheapest paid plan at $20/month or less that includes this model. */
const cheapestPaidUnder20 = (m: StarterModel, app: string) =>
  m.plans
    .filter((p) => p.app === app && isPaidUnder20(p))
    .sort((a, b) => (a.usdPerMonth ?? Infinity) - (b.usdPerMonth ?? Infinity) || (a.inrPerMonth ?? Infinity) - (b.inrPerMonth ?? Infinity))[0];
const points = (n: number) => `${+n.toFixed(1)} ${Math.abs(+n.toFixed(1)) === 1 ? "point" : "points"}`;

export function buildStarter(pool: StarterModel[], rule: StarterRule): StarterRow[] {
  const eligible = pool
    .filter((m) => (rule.minContext ? (m.contextWindow ?? 0) >= rule.minContext : true))
    .filter((m) => (rule.needsImageInput ? m.inputModalities.includes("image") : true))
    .sort((a, b) => b.score - a.score || (blended(a) ?? Infinity) - (blended(b) ?? Infinity));
  if (!eligible.length) return [];

  const roles = new Map<number, string>();
  const take = (m: StarterModel | undefined, role: string) => {
    if (m && !roles.has(m.id) && roles.size < STARTER_MAX) roles.set(m.id, role);
  };

  eligible.slice(0, 3).forEach((m) => take(m, "top"));
  for (const budget of BUDGET_SLOTS) {
    take(eligible.find((m) => !roles.has(m.id) && fitsBudget(asCandidate(m), budget)), budget);
  }
  // Apps in order of their best model, so the strongest plan claims its slot first.
  const apps = [...new Set(eligible.flatMap((m) => m.plans.filter(isPaidUnder20).map((p) => p.app)))];
  for (const app of apps) {
    const best = eligible.find((m) => cheapestPaidUnder20(m, app));
    if (best && !roles.has(best.id)) take(best, `plan:${app}`);
  }
  const floor = eligible[0].score * 0.6;
  take(
    eligible
      .filter((m) => !roles.has(m.id) && m.score >= floor && (blended(m) ?? 0) > 0)
      .sort((a, b) => b.score / blended(b)! - a.score / blended(a)!)[0],
    "value",
  );

  const chosen = eligible.filter((m) => roles.has(m.id));
  const best = chosen[0];
  const priciest = Math.max(...chosen.map((m) => blended(m) ?? 0));
  const contextNote = (m: StarterModel) => (rule.minContext && m.contextWindow ? ` ${formatTokens(m.contextWindow)}-token context.` : "");

  return chosen.map((m, i) => {
    const role = roles.get(m.id)!;
    const below = best.score - m.score;
    let reason: string;
    if (i === 0) {
      reason = `Highest AA Intelligence Index on this shortlist (${m.score}).`;
    } else if (role === "free") {
      const plan = m.plans.find(isFreePlan);
      reason = `Best-scoring model with a free way in (index ${m.score})${plan ? `: ${planName(plan)}` : ", a free API price"}.`;
    } else if (role === "under-20") {
      const plan = m.plans.filter(withinMonthlyCeiling).sort((a, b) => (a.usdPerMonth ?? Infinity) - (b.usdPerMonth ?? Infinity))[0];
      reason = `Best-scoring model on a plan at $20/month or less (index ${m.score})${plan ? `: ${planName(plan)}` : ""}.`;
    } else if (role.startsWith("plan:")) {
      const plan = cheapestPaidUnder20(m, role.slice(5))!;
      reason = `Best-scoring model in ${planName(plan)}, ${formatPlanPrice(plan)} (index ${m.score}).`;
    } else if (role === "open-weights") {
      reason = `Best-scoring open-weights model here (index ${m.score}); you can run it yourself.`;
    } else if (role === "value") {
      reason = `AA Intelligence Index ${m.score} at ${formatUsd(blended(m)!)} per 1M tokens blended: the most index per dollar here.`;
    } else {
      reason =
        m.inputUsdPerMtok !== null && m.outputUsdPerMtok !== null
          ? `AA Intelligence Index ${m.score}; ${formatUsd(m.inputUsdPerMtok)} / ${formatUsd(m.outputUsdPerMtok)} per 1M tokens.`
          : `AA Intelligence Index ${m.score}.`;
    }
    const tradeoffs =
      i === 0
        ? (blended(m) ?? 0) === priciest && chosen.length > 1 && m.outputUsdPerMtok !== null
          ? `Most expensive here: ${formatUsd(m.outputUsdPerMtok)} per 1M output tokens.`
          : null
        : below > 0
          ? `${points(below)} below ${best.name} on the index.`
          : null;
    return { modelId: m.id, slug: m.slug, reason: `${reason}${contextNote(m)}`, tradeoffs };
  });
}
