"use client";

import Link from "next/link";
import type { CSSProperties } from "react";

import { AddToCompare } from "@/components/site/compare-tray";
import { SortHeader, useSort, type SortColumn } from "@/components/site/sortable";
import { PartNumber } from "@/components/ui/part-number";
import { formatNumber, formatTokens, formatUsd, unitRepeatsName } from "@/lib/format";

export type RankingRow = {
  slug: string;
  name: string;
  rank: number;
  scores: Record<string, number | null>;
  blended: number | null;
  input: number | null;
  output: number | null;
  tokensPerSecond: number | null;
  contextWindow: number | null;
};

type RankingTableProps = {
  rows: RankingRow[];
  benchmarks: { slug: string; name: string; unit: string }[];
  caption: string;
};

/** Every published model for a task. Sort by clicking or pressing Enter on a header. */
export function RankingTable({ rows, benchmarks, caption }: RankingTableProps) {
  const columns: SortColumn<RankingRow>[] = [
    { key: "rank", label: "Rank", value: (r) => r.rank, firstDir: "asc", align: "right", className: "w-14 pr-4" },
    { key: "model", label: "Model", value: (r) => r.name, firstDir: "asc" },
    ...benchmarks.map(
      (b): SortColumn<RankingRow> => ({
        key: `b:${b.slug}`,
        label: b.unit === "%" || unitRepeatsName(b.name, b.unit) ? b.name : `${b.name} (${b.unit})`,
        value: (r) => r.scores[b.slug] ?? null,
        firstDir: "desc",
        align: "right",
      }),
    ),
    { key: "price", label: "Blended $/1M", value: (r) => r.blended, firstDir: "asc", align: "right" },
    { key: "speed", label: "tok/s", value: (r) => r.tokensPerSecond, firstDir: "desc", align: "right" },
    { key: "context", label: "Context", value: (r) => r.contextWindow, firstDir: "desc", align: "right" },
  ];
  const { sorted, state, toggle } = useSort(rows, columns, { key: "rank", dir: "asc" });

  if (rows.length === 0) {
    return <p className="border-t border-rule pt-3 font-mono text-mono-sm text-muted">No ranked models for this task yet. Data pending.</p>;
  }

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse">
        <caption className="sr-only">{caption}. Column headers sort the table.</caption>
        <thead>
          <tr className="border-b border-fg">
            {columns.map((c) => (
              <SortHeader key={c.key} column={c} state={state} onSort={toggle} />
            ))}
            <th scope="col" className="py-2">
              <span className="sr-only">Compare</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr
              key={r.slug}
              data-model-slug={r.slug}
              data-model-name={r.name}
              className="motion-row border-b border-rule"
              style={{ "--row": i } as CSSProperties}
            >
              <td className="py-2 pr-4 text-right font-mono text-mono">{r.rank}</td>
              <th scope="row" className="py-2 pr-4 text-left font-normal">
                <Link href={`/models/${r.slug}`} className="group inline-flex items-center gap-2">
                  <PartNumber slug={r.slug} size="sm" />
                  <span className="text-ui-sm group-hover:underline">{r.name}</span>
                </Link>
              </th>
              {benchmarks.map((b) => (
                <td key={b.slug} className="py-2 pl-3 text-right font-mono text-mono-sm">
                  {r.scores[b.slug] == null ? <span className="text-muted">—</span> : formatNumber(r.scores[b.slug]!, 1)}
                </td>
              ))}
              <td className="py-2 pl-3 text-right font-mono text-mono-sm whitespace-nowrap">
                {r.blended === null ? <span className="text-muted">—</span> : formatUsd(r.blended)}
              </td>
              <td className="py-2 pl-3 text-right font-mono text-mono-sm">
                {r.tokensPerSecond === null ? <span className="text-muted">—</span> : formatNumber(r.tokensPerSecond)}
              </td>
              <td className="py-2 pl-3 text-right font-mono text-mono-sm">
                {r.contextWindow === null ? <span className="text-muted">—</span> : formatTokens(r.contextWindow)}
              </td>
              <td className="py-2 pl-3 text-right">
                <AddToCompare slug={r.slug} name={r.name} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
