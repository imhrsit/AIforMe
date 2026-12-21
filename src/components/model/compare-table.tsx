import Link from "next/link";

import { PartNumber } from "@/components/ui/part-number";
import { bestIndices, type Better } from "@/lib/compare";
import { formatDate, formatNumber, formatUsd, unitRepeatsName } from "@/lib/format";
import { blendedOf, type ModelDetail } from "@/lib/model-data";

type Row = {
  label: string;
  unit?: string;
  values: (number | null)[];
  better?: Better;
  format: (v: number) => string;
};

type TextRow = { label: string; text: (m: ModelDetail) => string; mono?: boolean };

const TEXT_ROWS: TextRow[] = [
  { label: "Provider", text: (m) => m.provider },
  { label: "Released", text: (m) => (m.releasedAt ? formatDate(m.releasedAt) : "—"), mono: true },
  { label: "Open weights", text: (m) => (m.openWeights === null ? "—" : m.openWeights ? "Yes" : "No") },
  { label: "Input", text: (m) => m.inputModalities.join(", ") || "—" },
  { label: "Output", text: (m) => m.outputModalities.join(", ") || "—" },
];

/** Up to three models in aligned datasheet columns; a vermilion tick marks the better value in each row. */
export function CompareTable({ models, removeHref }: { models: ModelDetail[]; removeHref: (slug: string) => string }) {
  const numeric: Row[] = [
    { label: "Context window", unit: "tok", values: models.map((m) => m.contextWindow), better: "higher", format: (v) => formatNumber(v) },
    { label: "Max output", unit: "tok", values: models.map((m) => m.maxOutputTokens), better: "higher", format: (v) => formatNumber(v) },
    { label: "Input price", unit: "/ 1M tok", values: models.map((m) => m.inputUsdPerMtok), better: "lower", format: formatUsd },
    { label: "Output price", unit: "/ 1M tok", values: models.map((m) => m.outputUsdPerMtok), better: "lower", format: formatUsd },
    { label: "Blended price", unit: "3:1", values: models.map((m) => blendedOf(m)), better: "lower", format: formatUsd },
    { label: "Output speed", unit: "tok/s", values: models.map((m) => m.outputTokensPerSecond), better: "higher", format: (v) => formatNumber(v, 1) },
    { label: "Time to first token", unit: "s", values: models.map((m) => (m.ttftMs === null ? null : m.ttftMs / 1000)), better: "lower", format: (v) => formatNumber(v, 2) },
  ];

  const benchmarks = new Map<string, { name: string; unit: string; higher: boolean }>();
  for (const m of models) for (const s of m.scores) benchmarks.set(s.benchmark, { name: s.name, unit: s.unit, higher: s.higherIsBetter });
  const benchRows: Row[] = [...benchmarks.entries()]
    .sort((a, b) => a[1].name.localeCompare(b[1].name))
    .map(([slug, b]) => ({
      label: b.name,
      unit: unitRepeatsName(b.name, b.unit) ? undefined : b.unit,
      values: models.map((m) => m.scores.find((s) => s.benchmark === slug)?.value ?? null),
      better: b.higher ? "higher" : "lower",
      format: (v) => formatNumber(v, 1),
    }));

  const cellW = models.length === 3 ? "w-[26%]" : models.length === 2 ? "w-[37%]" : "w-[70%]";

  const renderRow = (row: Row) => {
    const best = row.better ? bestIndices(row.values, row.better) : [];
    return (
      <tr key={row.label} className="border-b border-rule">
        <th scope="row" className="py-1.5 pr-4 text-left align-baseline text-ui-sm font-normal">
          {row.label}
          {row.unit ? <span className="ml-1 font-mono text-mono-sm text-muted">{row.unit}</span> : null}
        </th>
        {row.values.map((v, i) => (
          <td key={models[i].slug} className={`${cellW} py-1.5 pl-4 text-right align-baseline font-mono text-mono whitespace-nowrap`}>
            {v === null ? <span className="text-muted">—</span> : row.format(v)}
            <span className="inline-block w-4 text-left">
              {best.includes(i) ? (
                <>
                  <span aria-hidden className="ml-1 text-fg">
                    ✓
                  </span>
                  <span className="sr-only"> (better)</span>
                </>
              ) : null}
            </span>
          </td>
        ))}
      </tr>
    );
  };

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[36rem] table-fixed border-collapse">
        <caption className="sr-only">
          Side-by-side comparison. A tick marks the better value in each row.
        </caption>
        <colgroup>
          <col className="w-[22%]" />
        </colgroup>
        <thead>
          <tr className="border-b-(length:--rule-ink) border-fg align-bottom">
            <th scope="col" className="label pb-3 text-left font-normal text-muted">
              Parameter
            </th>
            {models.map((m) => (
              <th key={m.slug} scope="col" className="pb-3 pl-4 text-right font-normal">
                <Link href={`/models/${m.slug}`} className="block font-serif text-d3 leading-none hover:underline">
                  {m.name}
                </Link>
                <span className="mt-2 flex flex-wrap items-center justify-end gap-2">
                  <PartNumber slug={m.slug} size="sm" />
                  <Link href={removeHref(m.slug)} className="label text-muted hover:text-fg hover:underline" aria-label={`Remove ${m.name} from comparison`}>
                    Remove
                  </Link>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TEXT_ROWS.map((r) => (
            <tr key={r.label} className="border-b border-rule">
              <th scope="row" className="py-1.5 pr-4 text-left text-ui-sm font-normal">
                {r.label}
              </th>
              {models.map((m) => (
                <td key={m.slug} className={`py-1.5 pl-4 text-right ${r.mono ? "font-mono text-mono" : "text-ui-sm"}`}>
                  {r.text(m)}
                  <span className="inline-block w-4" />
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th colSpan={models.length + 1} scope="colgroup" className="label pt-5 pb-1.5 text-left font-medium text-fg">
              Specs
            </th>
          </tr>
          {numeric.map(renderRow)}
          {benchRows.length ? (
            <tr>
              <th colSpan={models.length + 1} scope="colgroup" className="label pt-5 pb-1.5 text-left font-medium text-fg">
                Benchmarks
              </th>
            </tr>
          ) : null}
          {benchRows.map(renderRow)}
        </tbody>
      </table>
      <p className="mt-3 text-ui-sm text-muted">
        <span aria-hidden className="text-fg">
          ✓
        </span>{" "}
        marks the better value in a row when at least two models have one.
      </p>
    </div>
  );
}
