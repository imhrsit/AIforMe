/** Shapes for the model, compare and index pages. Types only, plus the index filter. */
import type { PriceReading } from "./price-chart";
import type { TaskRank } from "./standing";

export type ModelRow = {
  slug: string;
  name: string;
  provider: string;
  providerSlug: string;
  releasedAt: string | null;
  firstSeen: string;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  inputModalities: string[];
  outputModalities: string[];
  openWeights: boolean | null;
  inputUsdPerMtok: number | null;
  outputUsdPerMtok: number | null;
  outputTokensPerSecond: number | null;
};

export type ScoreRow = {
  benchmark: string;
  name: string;
  unit: string;
  higherIsBetter: boolean;
  value: number;
  source: string;
  asOf: string;
};

export type PlanRow = {
  app: string;
  plan: string;
  /** null when the vendor publishes no USD price. */
  usdPerMonth: number | null;
  notes: string | null;
  inrPerMonth: number | null;
  url: string | null;
  asOf: string;
};

export type Provenance = { source: string; asOf: string };

export type ModelDetail = ModelRow & {
  /** ISO date this page was generated; the NEW stamp and chart end use it. */
  printedAt: string;
  description: string | null;
  /** Reviewed copy: AI-drafted, edited and published by a person. */
  summary: string | null;
  strengths: string[];
  weaknesses: string[];
  cachedInputUsdPerMtok: number | null;
  ttftMs: number | null;
  modelProvenance: Provenance;
  priceProvenance: Provenance | null;
  speedProvenance: Provenance | null;
  scores: ScoreRow[];
  ranks: TaskRank[];
  priceHistory: PriceReading[];
  plans: PlanRow[];
};

export type IndexFilter = {
  query: string;
  provider: string;
  modality: string;
  openWeights: boolean;
  /** USD per 1M tokens, blended; null = any. */
  maxBlended: number | null;
};

/** Blended price, 3 input : 1 output. */
export function blendedOf(m: Pick<ModelRow, "inputUsdPerMtok" | "outputUsdPerMtok">): number | null {
  return m.inputUsdPerMtok === null || m.outputUsdPerMtok === null ? null : (3 * m.inputUsdPerMtok + m.outputUsdPerMtok) / 4;
}

export function filterModels(rows: ModelRow[], f: IndexFilter): ModelRow[] {
  const q = f.query.trim().toLowerCase();
  return rows.filter((m) => {
    if (q && !`${m.name} ${m.slug} ${m.provider}`.toLowerCase().includes(q)) return false;
    if (f.provider && m.providerSlug !== f.provider) return false;
    if (f.modality && !m.inputModalities.includes(f.modality) && !m.outputModalities.includes(f.modality)) return false;
    if (f.openWeights && m.openWeights !== true) return false;
    if (f.maxBlended !== null) {
      const price = blendedOf(m);
      if (price === null || price > f.maxBlended) return false;
    }
    return true;
  });
}
