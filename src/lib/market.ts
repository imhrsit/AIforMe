/** Price moves and the ticker tape, derived from price history. Pure. */
import type { TickerItem } from "@/components/ui/ticker";

import { formatTokens, formatUsd } from "./format";
import type { NewModel, PriceMove } from "./home-data";

export type PricePoint = {
  modelId: number;
  slug: string;
  name: string;
  source: string;
  asOf: string;
  input: number | null;
  output: number | null;
};

/**
 * Every change between consecutive observations of the same model from the
 * same source, newest first. Output price changes win over input when both
 * move, since output dominates most bills.
 */
export function findPriceMoves(history: PricePoint[], since: string): PriceMove[] {
  const series = new Map<string, PricePoint[]>();
  for (const p of history) {
    const key = `${p.modelId}|${p.source}`;
    series.set(key, [...(series.get(key) ?? []), p]);
  }

  const moves: PriceMove[] = [];
  for (const points of series.values()) {
    points.sort((a, b) => a.asOf.localeCompare(b.asOf));
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const next = points[i];
      if (next.asOf < since) continue;
      const leg =
        prev.output !== null && next.output !== null && prev.output !== next.output
          ? "out"
          : prev.input !== null && next.input !== null && prev.input !== next.input
            ? "in"
            : null;
      if (!leg) continue;
      moves.push({
        slug: next.slug,
        name: next.name,
        at: next.asOf,
        leg,
        from: leg === "out" ? prev.output! : prev.input!,
        to: leg === "out" ? next.output! : next.input!,
      });
    }
  }
  return moves.sort((a, b) => b.at.localeCompare(a.at) || a.slug.localeCompare(b.slug));
}

export type Launch = NewModel & { input: number | null; output: number | null };

/** Launches and price moves merged into one tape, newest first. */
export function buildTape(launches: Launch[], moves: PriceMove[], limit = 12): TickerItem[] {
  const items: TickerItem[] = [
    ...launches.map((m) => ({
      id: `launch-${m.slug}`,
      kind: "launch" as const,
      slug: m.slug,
      text: [
        m.contextWindow !== null ? `${formatTokens(m.contextWindow)} ctx` : null,
        m.input !== null && m.output !== null ? `${formatUsd(m.input)} / ${formatUsd(m.output)}` : null,
      ]
        .filter(Boolean)
        .join(" · ") || "First seen",
      at: m.firstSeen,
    })),
    ...moves.map((m) => ({
      id: `price-${m.slug}-${m.at}-${m.leg}`,
      kind: "price" as const,
      slug: m.slug,
      text: `${formatUsd(m.from)} → ${formatUsd(m.to)} ${m.leg}`,
      direction: m.to < m.from ? ("down" as const) : ("up" as const),
      at: m.at,
    })),
  ];
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
