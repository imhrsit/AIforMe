import { describe, expect, it } from "vitest";

import { buildStarter, STARTER_MAX, type StarterModel } from "./starter";

const m = (id: number, score: number, extra: Partial<StarterModel> = {}): StarterModel => ({
  id,
  slug: `v/m${id}`,
  name: `M${id}`,
  score,
  inputUsdPerMtok: 3,
  outputUsdPerMtok: 15,
  contextWindow: 1_000_000,
  inputModalities: ["text", "image"],
  openWeights: false,
  plans: [],
  ...extra,
});

const pool: StarterModel[] = [
  m(1, 62),
  m(2, 61),
  m(3, 59),
  m(4, 55),
  m(5, 52, { plans: [{ app: "ChatGPT", plan: "Plus", usdPerMonth: 20, inrPerMonth: 1999 }] }),
  m(6, 40, { plans: [{ app: "Claude", plan: "Free", usdPerMonth: 0 }] }),
  m(7, 35, { openWeights: true, inputUsdPerMtok: 0.2, outputUsdPerMtok: 0.8 }),
  m(8, 38, { inputUsdPerMtok: 0.03, outputUsdPerMtok: 0.6 }),
  m(9, 20),
];

describe("buildStarter", () => {
  const rows = buildStarter(pool, {});
  const ids = rows.map((r) => r.modelId);

  it("keeps the top three and adds the best pick for each budget plus best value", () => {
    expect(ids.slice(0, 3)).toEqual([1, 2, 3]);
    expect(ids).toContain(5); // best on a $20 plan
    expect(ids).toContain(6); // best free
    expect(ids).toContain(7); // best open weights
    expect(ids).toContain(8); // best value
    expect(ids).not.toContain(9);
  });

  it("orders by score so the editorial order stays a quality order", () => {
    expect(ids).toEqual([1, 2, 3, 5, 6, 8, 7]);
  });

  it("states the role in the reason and the gap in the tradeoff", () => {
    const byId = new Map(rows.map((r) => [r.modelId, r]));
    expect(byId.get(1)!.reason).toBe("Highest AA Intelligence Index on this shortlist (62).");
    expect(byId.get(6)!.reason).toBe("Best-scoring model with a free way in (index 40): Claude Free.");
    expect(byId.get(5)!.reason).toBe("Best-scoring model on a plan at $20/month or less (index 52): ChatGPT Plus.");
    expect(byId.get(7)!.reason).toBe("Best-scoring open-weights model here (index 35); you can run it yourself.");
    expect(byId.get(2)!.tradeoffs).toBe("1 point below M1 on the index.");
    expect(byId.get(6)!.tradeoffs).toBe("22 points below M1 on the index.");
  });

  it("adds the best model in each app's paid plan at $20/month or less", () => {
    const claudePro = { app: "Claude", plan: "Pro", usdPerMonth: 20 };
    const withPlans = buildStarter(
      [
        ...pool,
        // Ties M4 on score but costs more, so the generic $20 slot goes elsewhere; the Claude Pro slot still takes it.
        m(12, 52, { inputUsdPerMtok: 4, outputUsdPerMtok: 20, plans: [claudePro] }),
        m(13, 45, { plans: [claudePro, { app: "Claude", plan: "Free", usdPerMonth: 0 }] }),
      ],
      {},
    );
    const byId = new Map(withPlans.map((r) => [r.modelId, r]));
    expect(byId.get(12)!.reason).toBe("Best-scoring model in Claude Pro, $20.00/mo (index 52).");
    expect(byId.has(13)).toBe(true); // still the best free pick
    expect(withPlans.filter((r) => r.reason.includes("Claude Pro")).length).toBe(1);
  });

  it("gives open weights two slots", () => {
    const open = buildStarter([...pool, m(11, 34, { openWeights: true })], {});
    expect(open.map((r) => r.modelId)).toEqual(expect.arrayContaining([7, 11]));
    expect(open.filter((r) => r.reason.startsWith("Best-scoring open-weights")).length).toBe(2);
  });

  it("applies task rules and never exceeds the cap", () => {
    const long = buildStarter([...pool, m(10, 70, { contextWindow: 128_000 })], { minContext: 400_000 });
    expect(long.map((r) => r.modelId)).not.toContain(10);
    expect(long[0].reason).toBe("Highest AA Intelligence Index on this shortlist (62). 1M-token context.");
    const many = buildStarter(Array.from({ length: 30 }, (_, i) => m(100 + i, 60 - i, { openWeights: i % 2 === 0 })), {});
    expect(many.length).toBeLessThanOrEqual(STARTER_MAX);
    expect(buildStarter(pool, { needsImageInput: true }).length).toBeGreaterThan(0);
    expect(buildStarter([], {})).toEqual([]);
  });
});
