/** Shapes the homepage query hands to the page and the finder. Types only. */
import type { TickerItem } from "@/components/ui/ticker";

import type { Candidate } from "./recommend";

export type SourceRef = {
  slug: string;
  name: string;
  url: string;
  attributionRequired: boolean;
};

/** Where one figure came from. */
export type Provenance = { source: string; asOf: string };

export type BenchmarkScore = { benchmark: string; value: number } & Provenance;

export type FinderCandidate = Candidate & {
  /** Editor's headline when this model is the pick; null uses "Use <name> for this." */
  headline: string | null;
  /** What you give up with this model. */
  tradeoffs: string | null;
  /** Context window and other model-card facts. */
  modelProvenance: Provenance;
  priceProvenance: Provenance | null;
  speedProvenance: Provenance | null;
  scores: BenchmarkScore[];
  verdictAsOf: string;
};

export type FinderBenchmark = {
  slug: string;
  name: string;
  unit: string;
  url: string | null;
  weight: number;
};

export type FinderTask = {
  slug: string;
  name: string;
  phrase: string;
  category: string;
  summary: string;
  whatMatters: { factor: string; why: string }[];
  candidates: FinderCandidate[];
  /** Benchmarks that count for this task, heaviest first. Higher is better. */
  benchmarks: FinderBenchmark[];
};

export type NewModel = {
  slug: string;
  name: string;
  firstSeen: string;
  contextWindow: number | null;
};

export type PriceMove = {
  slug: string;
  name: string;
  at: string;
  leg: "in" | "out";
  from: number;
  to: number;
};

export type HomeData = {
  /** ISO date this edition was generated. */
  printedAt: string;
  /** False when no database is configured, e.g. a fresh clone. */
  configured: boolean;
  tasks: FinderTask[];
  sources: (SourceRef & { asOf: string | null })[];
  ticker: TickerItem[];
  newModels: NewModel[];
  priceMoves: PriceMove[];
};
