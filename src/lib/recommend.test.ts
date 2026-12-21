import { describe, expect, it } from "vitest";

import { effectiveCost, fitsBudget, recommend, type Candidate } from "./recommend";

function model(overrides: Partial<Candidate> & Pick<Candidate, "slug" | "rank">): Candidate {
  return {
    modelId: overrides.rank,
    name: overrides.slug.split("/")[1],
    reason: "",
    contextWindow: null,
    outputTokensPerSecond: null,
    ttftMs: null,
    inputUsdPerMtok: null,
    outputUsdPerMtok: null,
    plans: [],
    ...overrides,
  };
}

// Editorial order: alpha (1), bravo (2), charlie (3), delta (4).
const alpha = model({
  slug: "a/alpha",
  rank: 1,
  contextWindow: 200_000,
  outputTokensPerSecond: 116,
  inputUsdPerMtok: 3,
  outputUsdPerMtok: 15,
  plans: [{ app: "Chat", plan: "Pro", usdPerMonth: 20 }],
});
const bravo = model({
  slug: "b/bravo",
  rank: 2,
  contextWindow: 1_000_000,
  outputTokensPerSecond: 268,
  inputUsdPerMtok: 1.25,
  outputUsdPerMtok: 10,
});
const charlie = model({
  slug: "c/charlie",
  rank: 3,
  contextWindow: 128_000,
  outputTokensPerSecond: null,
  inputUsdPerMtok: 0.25,
  outputUsdPerMtok: 1.25,
  plans: [{ app: "Chat", plan: "Free", usdPerMonth: 0 }],
});
const delta = model({
  slug: "d/delta",
  rank: 4,
  contextWindow: 32_000,
  outputTokensPerSecond: 90,
  inputUsdPerMtok: 0,
  outputUsdPerMtok: 0,
});

// Passed in shuffled order on purpose: rank decides the editorial order.
const ALL = [charlie, alpha, delta, bravo];
const slugs = (list: Candidate[]) => list.map((c) => c.slug);

describe("recommend", () => {
  it("keeps the editorial order for quality with no budget limit", () => {
    const r = recommend({ candidates: ALL, priority: "quality", budget: "no-limit" });
    expect(slugs(r.ranked)).toEqual(["a/alpha", "b/bravo", "c/charlie", "d/delta"]);
    expect(r.pick).toBe(alpha);
    expect(r.runnerUp).toBe(bravo);
    expect(r.explanation).toBeNull();
  });

  it("re-orders by speed and explains the move", () => {
    const r = recommend({ candidates: ALL, priority: "speed", budget: "no-limit" });
    expect(r.pick).toBe(bravo);
    expect(r.explanation).toBe("Moved up because you picked speed: 268 tok/s vs 116.");
  });

  it("sorts missing data last and keeps editorial order among them", () => {
    const r = recommend({ candidates: ALL, priority: "speed", budget: "no-limit" });
    expect(slugs(r.ranked)).toEqual(["b/bravo", "a/alpha", "d/delta", "c/charlie"]);
  });

  it("keeps editorial order on ties", () => {
    const twin = model({ slug: "e/echo", rank: 5, outputTokensPerSecond: 268 });
    const r = recommend({ candidates: [twin, bravo], priority: "speed", budget: "no-limit" });
    expect(slugs(r.ranked)).toEqual(["b/bravo", "e/echo"]);
  });

  it("puts free options first for cost and says so", () => {
    const r = recommend({ candidates: ALL, priority: "cost", budget: "no-limit" });
    // charlie (free plan) and delta (free API) both cost 0; charlie ranks higher.
    expect(slugs(r.ranked)).toEqual(["c/charlie", "d/delta", "b/bravo", "a/alpha"]);
    expect(r.explanation).toBe("Moved up because you picked cost: free vs $6.00 per 1M tokens blended.");
  });

  it("re-orders by context window", () => {
    const r = recommend({ candidates: ALL, priority: "long-context", budget: "no-limit" });
    expect(r.pick).toBe(bravo);
    expect(r.explanation).toBe("Moved up because you picked long context: 1M tokens of context vs 200K.");
  });

  it("filters by a free budget and explains the editorial pick is out", () => {
    const r = recommend({ candidates: ALL, priority: "quality", budget: "free" });
    expect(slugs(r.ranked)).toEqual(["c/charlie", "d/delta"]);
    expect(slugs(r.excluded)).toEqual(["a/alpha", "b/bravo"]);
    expect(r.explanation).toBe("alpha has no free plan or free API tier, so this is the highest-ranked free option.");
  });

  it("combines a priority move and a budget filter in one sentence", () => {
    const r = recommend({ candidates: ALL, priority: "speed", budget: "free" });
    expect(r.pick).toBe(delta);
    expect(r.explanation).toBe(
      "Moved up because you picked speed: 90 tok/s vs no speed data for charlie; alpha has no free plan or free API tier.",
    );
  });

  it("counts a $20 plan as under $20/month", () => {
    const r = recommend({ candidates: ALL, priority: "quality", budget: "under-20" });
    expect(slugs(r.ranked)).toEqual(["a/alpha", "c/charlie", "d/delta"]);
    expect(r.explanation).toBeNull();
  });

  it("counts an INR-only plan at or under ₹2,000 as under $20/month", () => {
    const inrOnly = model({ slug: "g/inr-only", rank: 1, plans: [{ app: "Google AI", plan: "Pro", usdPerMonth: null, inrPerMonth: 1950 }] });
    const pricey = model({ slug: "g/pricey", rank: 2, plans: [{ app: "Google AI", plan: "Ultra", usdPerMonth: null, inrPerMonth: 6500 }] });
    expect(fitsBudget(inrOnly, "under-20")).toBe(true);
    expect(fitsBudget(pricey, "under-20")).toBe(false);
    expect(fitsBudget(model({ slug: "g/free", rank: 3, plans: [{ app: "X", plan: "Free", usdPerMonth: null, inrPerMonth: 0 }] }), "free")).toBe(true);
  });

  it("keeps only models sold per token for the API budget", () => {
    const planOnly = model({ slug: "p/plan-only", rank: 0, plans: [{ app: "Chat", plan: "Pro", usdPerMonth: 20 }] });
    const r = recommend({ candidates: [planOnly, ...ALL], priority: "quality", budget: "api" });
    expect(r.pick).toBe(alpha);
    expect(r.explanation).toBe("plan-only isn't sold per token, so this is the highest-ranked model sold per token.");
  });

  it("keeps only open-weights models for the self-hosted budget", () => {
    const open = model({ slug: "o/open", rank: 3, openWeights: true });
    const r = recommend({ candidates: [alpha, bravo, open], priority: "quality", budget: "open-weights" });
    expect(r.pick).toBe(open);
    expect(r.explanation).toBe("alpha doesn't publish its weights, so this is the highest-ranked open-weights model.");
    expect(recommend({ candidates: [alpha], priority: "quality", budget: "open-weights" }).explanation).toBe(
      "Nothing on this task's shortlist has open weights.",
    );
  });

  it("picks the cheapest remaining model as the budget pick", () => {
    const r = recommend({ candidates: ALL, priority: "quality", budget: "no-limit" });
    // alpha and bravo are pick and runner-up; charlie and delta both cost 0, charlie ranks higher.
    expect(r.budgetPick).toBe(charlie);
  });

  it("returns no budget pick when only two models fit", () => {
    const r = recommend({ candidates: [alpha, bravo], priority: "quality", budget: "no-limit" });
    expect(r.budgetPick).toBeNull();
  });

  it("explains when nothing fits the budget", () => {
    const r = recommend({ candidates: [alpha, bravo], priority: "quality", budget: "free" });
    expect(r.pick).toBeNull();
    expect(r.ranked).toEqual([]);
    expect(r.explanation).toBe("Nothing on this task's shortlist is free.");
  });

  it("returns an empty result with no explanation for an empty shortlist", () => {
    const r = recommend({ candidates: [], priority: "speed", budget: "free" });
    expect(r).toEqual({ pick: null, runnerUp: null, budgetPick: null, ranked: [], excluded: [], explanation: null });
  });

  it("does not mutate its input", () => {
    const input = [...ALL];
    recommend({ candidates: input, priority: "speed", budget: "free" });
    expect(input).toEqual([charlie, alpha, delta, bravo]);
  });
});

describe("budget helpers", () => {
  it("treats a free plan or a zero token price as free", () => {
    expect(fitsBudget(charlie, "free")).toBe(true);
    expect(fitsBudget(delta, "free")).toBe(true);
    expect(fitsBudget(alpha, "free")).toBe(false);
  });

  it("computes effective cost: free, blended, or unknown", () => {
    expect(effectiveCost(charlie)).toBe(0);
    expect(effectiveCost(alpha)).toBe(6);
    expect(effectiveCost(model({ slug: "x/none", rank: 9 }))).toBeNull();
  });
});
