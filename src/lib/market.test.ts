import { describe, expect, it } from "vitest";

import { buildTape, findPriceMoves, type PricePoint } from "./market";

const point = (asOf: string, input: number | null, output: number | null, overrides: Partial<PricePoint> = {}): PricePoint => ({
  modelId: 1,
  slug: "a/alpha",
  name: "alpha",
  source: "openrouter",
  asOf,
  input,
  output,
  ...overrides,
});

describe("findPriceMoves", () => {
  it("reports an output change between consecutive observations", () => {
    const moves = findPriceMoves([point("2026-12-18", 1.25, 12), point("2026-12-19", 1.25, 10)], "2026-12-01");
    expect(moves).toEqual([{ slug: "a/alpha", name: "alpha", at: "2026-12-19", leg: "out", from: 12, to: 10 }]);
  });

  it("reports an input change when output is unchanged", () => {
    const [move] = findPriceMoves([point("2026-12-18", 0.3, 1.25), point("2026-12-19", 0.25, 1.25)], "2026-12-01");
    expect(move).toMatchObject({ leg: "in", from: 0.3, to: 0.25 });
  });

  it("ignores unchanged observations and sorts input out of order", () => {
    const moves = findPriceMoves(
      [point("2026-12-19", 1, 2), point("2026-12-17", 1, 3), point("2026-12-18", 1, 2)],
      "2026-12-01",
    );
    expect(moves.map((m) => [m.at, m.from, m.to])).toEqual([["2026-12-18", 3, 2]]);
  });

  it("never compares across sources", () => {
    const moves = findPriceMoves(
      [point("2026-12-18", 1, 2), point("2026-12-19", 1, 5, { source: "artificial-analysis" })],
      "2026-12-01",
    );
    expect(moves).toEqual([]);
  });

  it("drops moves before the window", () => {
    const moves = findPriceMoves([point("2026-11-01", 1, 2), point("2026-11-02", 1, 3)], "2026-12-01");
    expect(moves).toEqual([]);
  });
});

describe("buildTape", () => {
  it("merges launches and moves newest first, with direction", () => {
    const tape = buildTape(
      [{ slug: "b/bravo", name: "bravo", firstSeen: "2026-12-18", contextWindow: 1_000_000, input: 3, output: 15 }],
      [{ slug: "a/alpha", name: "alpha", at: "2026-12-19", leg: "out", from: 12, to: 10 }],
    );
    expect(tape.map((t) => [t.kind, t.slug, t.text, t.direction])).toEqual([
      ["price", "a/alpha", "$12.00 → $10.00 out", "down"],
      ["launch", "b/bravo", "1M ctx · $3.00 / $15.00", undefined],
    ]);
  });

  it("labels a launch with no figures as first seen", () => {
    const [item] = buildTape([{ slug: "c/c", name: "c", firstSeen: "2026-12-18", contextWindow: null, input: null, output: null }], []);
    expect(item.text).toBe("First seen");
  });
});
