import { describe, expect, it } from "vitest";

import { bestIndices } from "./compare";
import { diffLines, extractCode } from "./diff";
import { blendedOf, filterModels, type ModelRow } from "./model-data";
import { searchPalette, type PaletteItem } from "./palette-search";
import { niceCeiling, stepChart } from "./price-chart";
import { sortRows } from "./sort";
import { standing } from "./standing";
import { approxTokens, countWords } from "./text-stats";

describe("diffLines", () => {
  it("marks only the lines outside the common subsequence", () => {
    const a = ["const a = 1;", "const b = 2;", "return a + b;"];
    const b = ["const a = 1;", "const b = 3;", "return a + b;"];
    expect(diffLines(a, b)).toEqual({ a: [false, true, false], b: [false, true, false] });
  });

  it("handles insertions and deletions", () => {
    expect(diffLines(["x", "y"], ["x", "new", "y"])).toEqual({ a: [false, false], b: [false, true, false] });
    expect(diffLines(["x", "gone", "y"], ["x", "y"])).toEqual({ a: [false, true, false], b: [false, false] });
  });

  it("ignores trailing whitespace and handles empty sides", () => {
    expect(diffLines(["a  "], ["a"])).toEqual({ a: [false], b: [false] });
    expect(diffLines([], ["a"])).toEqual({ a: [], b: [true] });
  });
});

describe("extractCode", () => {
  it("joins fenced blocks from markdown", () => {
    const md = "Intro\n\n```ts\nconst a = 1;\n```\n\nThen\n\n~~~\nb()\n~~~\n";
    expect(extractCode(md, "markdown")).toBe("const a = 1;\n\nb()");
  });

  it("returns whole code outputs and null when there is no code", () => {
    expect(extractCode("fn main() {}\n", "code")).toBe("fn main() {}");
    expect(extractCode("No code here.", "markdown")).toBeNull();
    expect(extractCode("https://x/y.png", "image_url")).toBeNull();
  });
});

describe("text stats", () => {
  it("counts words and approximates tokens", () => {
    expect(countWords("  one two\nthree  ")).toBe(3);
    expect(countWords("")).toBe(0);
    expect(approxTokens("abcdefgh")).toBe(2);
  });
});

describe("bestIndices", () => {
  it("picks the higher or lower value", () => {
    expect(bestIndices([74.2, 71.8, 61.3], "higher")).toEqual([0]);
    expect(bestIndices([3, 1.25, 0.25], "lower")).toEqual([2]);
  });

  it("marks ties and ignores nulls", () => {
    expect(bestIndices([200_000, null, 200_000, 128_000], "higher")).toEqual([0, 2]);
  });

  it("marks nothing when only one value exists or all are equal", () => {
    expect(bestIndices([5, null, null], "higher")).toEqual([]);
    expect(bestIndices([5, 5], "lower")).toEqual([]);
  });
});

describe("price chart", () => {
  const box = { width: 100, height: 60, padLeft: 0, padRight: 0, padTop: 0, padBottom: 0 };

  it("rounds the axis to a tidy ceiling", () => {
    expect(niceCeiling(15)).toBe(20);
    expect(niceCeiling(12)).toBe(20);
    expect(niceCeiling(2.4)).toBe(2.5);
    expect(niceCeiling(0)).toBe(1);
  });

  it("draws step-after lines that hold the last price to the edition date", () => {
    const chart = stepChart(
      [
        { asOf: "2026-12-10", input: 1, output: 12 },
        { asOf: "2026-12-15", input: 1, output: 10 },
      ],
      "2026-12-20",
      box,
    );
    // 10 days span, yMax 20: output 12 -> y 24, output 10 -> y 30.
    expect(chart.output).toBe("M0,24 H50 V30 H100");
    expect(chart.input).toBe("M0,57 H50 V57 H100");
    expect(chart.xTicks).toEqual([
      { date: "2026-12-10", x: 0 },
      { date: "2026-12-20", x: 100 },
    ]);
    expect(chart.yTicks.map((t) => t.value)).toEqual([0, 10, 20]);
  });

  it("returns no path for a series without values", () => {
    expect(stepChart([{ asOf: "2026-12-10", input: null, output: 5 }], "2026-12-10", box).input).toBeNull();
  });
});

describe("searchPalette", () => {
  const items: PaletteItem[] = [
    { id: "t1", group: "Tasks", label: "Refactoring", keywords: "Code", href: "/tasks/refactoring" },
    { id: "m1", group: "Models", label: "Orion 4 Pro", detail: "meridian/orion-4-pro", keywords: "Meridian", href: "/models/x" },
    { id: "m2", group: "Models", label: "Orion 4 Mini", detail: "meridian/orion-4-mini", keywords: "Meridian", href: "/models/y" },
    { id: "g1", group: "Go to", label: "Compare", href: "/compare" },
  ];

  it("returns everything in order for an empty query", () => {
    expect(searchPalette(items, " ").map((i) => i.id)).toEqual(["t1", "m1", "m2", "g1"]);
  });

  it("ranks prefix matches above keyword matches", () => {
    // "Refactoring" contains "ori" mid-word, so it matches, but below the word-prefix matches.
    expect(searchPalette(items, "ori").map((i) => i.id)).toEqual(["m1", "m2", "t1"]);
    expect(searchPalette(items, "meridian").map((i) => i.id)).toEqual(["m1", "m2"]);
    expect(searchPalette(items, "mini")[0].id).toBe("m2");
  });

  it("matches characters in order as a last resort", () => {
    expect(searchPalette(items, "rfct").map((i) => i.id)).toEqual(["t1"]);
    expect(searchPalette(items, "o4m").map((i) => i.id)).toEqual(["m2"]);
    // In-order letters must start at a word: "fct" is inside "Refactoring" but starts mid-word.
    expect(searchPalette(items, "fctg")).toEqual([]);
    expect(searchPalette(items, "zzz")).toEqual([]);
  });
});

describe("standing", () => {
  it("splits best (1-3) from avoid (bottom third of a list of 4+)", () => {
    const r = standing([
      { taskSlug: "a", taskName: "A", rank: 2, of: 5 },
      { taskSlug: "b", taskName: "B", rank: 5, of: 6 },
      { taskSlug: "c", taskName: "C", rank: 4, of: 4 },
      { taskSlug: "d", taskName: "D", rank: 4, of: 9 },
      { taskSlug: "e", taskName: "E", rank: 1, of: 1 },
    ]);
    expect(r.best.map((t) => t.taskSlug)).toEqual(["e", "a"]);
    expect(r.avoid.map((t) => t.taskSlug)).toEqual(["c", "b"]);
  });
});

describe("sortRows", () => {
  const rows = [{ v: 3 }, { v: null }, { v: 1 }, { v: 2 }];

  it("sorts both ways with nulls last", () => {
    expect(sortRows(rows, (r) => r.v, "asc").map((r) => r.v)).toEqual([1, 2, 3, null]);
    expect(sortRows(rows, (r) => r.v, "desc").map((r) => r.v)).toEqual([3, 2, 1, null]);
  });

  it("sorts strings and keeps ties stable", () => {
    const named = [{ n: "b", k: 1 }, { n: "a", k: 2 }, { n: "b", k: 3 }];
    expect(sortRows(named, (r) => r.n, "asc").map((r) => r.k)).toEqual([2, 1, 3]);
  });
});

describe("filterModels", () => {
  const base: ModelRow = {
    slug: "meridian/orion-4-pro",
    name: "Orion 4 Pro",
    provider: "Meridian",
    providerSlug: "meridian",
    releasedAt: null,
    firstSeen: "2026-12-01",
    contextWindow: 1_000_000,
    maxOutputTokens: null,
    inputModalities: ["text", "image"],
    outputModalities: ["text"],
    openWeights: false,
    inputUsdPerMtok: 3,
    outputUsdPerMtok: 15,
    outputTokensPerSecond: 78,
  };
  const k3: ModelRow = { ...base, slug: "kestrel/k3", name: "K3", provider: "Kestrel", providerSlug: "kestrel", openWeights: true, inputUsdPerMtok: 0.35, outputUsdPerMtok: 0.4, inputModalities: ["text"] };
  const none = { query: "", provider: "", modality: "", openWeights: false, maxBlended: null };

  it("filters by query, provider, modality, open weights and price", () => {
    expect(filterModels([base, k3], { ...none, query: "orion" })).toEqual([base]);
    expect(filterModels([base, k3], { ...none, provider: "kestrel" })).toEqual([k3]);
    expect(filterModels([base, k3], { ...none, modality: "image" })).toEqual([base]);
    expect(filterModels([base, k3], { ...none, openWeights: true })).toEqual([k3]);
    expect(filterModels([base, k3], { ...none, maxBlended: 1 })).toEqual([k3]);
  });

  it("excludes unpriced models when a price ceiling is set", () => {
    const unpriced = { ...k3, slug: "x/y", inputUsdPerMtok: null };
    expect(blendedOf(unpriced)).toBeNull();
    expect(filterModels([unpriced], { ...none, maxBlended: 100 })).toEqual([]);
  });
});
