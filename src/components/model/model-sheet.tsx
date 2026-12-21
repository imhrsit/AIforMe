import Link from "next/link";

import { Datasheet, type DatasheetRow, type DatasheetSource } from "@/components/ui/datasheet";
import { SectionLabel } from "@/components/ui/section-label";
import { daysBetween, formatDate, formatInr, formatNumber, formatUsd } from "@/lib/format";
import type { SourceRef } from "@/lib/home-data";
import type { ModelDetail, PlanRow, Provenance } from "@/lib/model-data";
import type { TaskRank } from "@/lib/standing";

/** Days a model counts as new, from release (or first sighting). */
export const NEW_FOR_DAYS = 14;

export function isNew(model: Pick<ModelDetail, "releasedAt" | "firstSeen">, today: string): boolean {
  const since = model.releasedAt ?? model.firstSeen;
  const age = daysBetween(since, today);
  return age >= 0 && age < NEW_FOR_DAYS;
}

/** The NEW stamp: vermilion frame, ink text, so it stays AA at 11px. */
export function NewStamp() {
  return (
    <span className="label inline-flex items-center border border-signal px-1.5 py-1 text-fg">
      New<span className="sr-only">: released in the last {NEW_FOR_DAYS} days</span>
    </span>
  );
}

/** BEST FOR or AVOID FOR: tasks with the model's rank on each. */
export function RankList({ title, ranks, empty, note }: { title: string; ranks: TaskRank[]; empty: string; note?: string }) {
  return (
    <section aria-label={title} className="border-t-(length:--rule-ink) border-fg pt-3">
      <SectionLabel as="h2" tone="ink">
        {title}
      </SectionLabel>
      {ranks.length ? (
        <ol className="mt-3 border-t border-rule">
          {ranks.map((r) => (
            <li key={r.taskSlug} className="flex items-baseline justify-between gap-4 border-b border-rule py-1.5">
              <Link href={`/tasks/${r.taskSlug}`} className="text-ui-sm hover:underline">
                {r.taskName}
              </Link>
              <span className="font-mono text-mono-sm">
                No. {r.rank} <span className="text-muted">of {r.of}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 font-mono text-mono-sm text-muted">{empty}</p>
      )}
      {note ? <p className="mt-2 text-ui-sm text-muted">{note}</p> : null}
    </section>
  );
}

const MODALITY_LABELS: Record<string, string> = { text: "Text", image: "Image", audio: "Audio", video: "Video", file: "File" };
const modalities = (list: string[]) => (list.length ? list.map((m) => MODALITY_LABELS[m] ?? m).join(", ") : null);

/** The model's full spec table, every figure with its source marker. */
export function ModelDatasheet({ model, sources }: { model: ModelDetail; sources: SourceRef[] }) {
  const bySlug = new Map(sources.map((s) => [s.slug, s]));
  const list: DatasheetSource[] = [];
  const keys: string[] = [];
  const cite = (p: Provenance | null | undefined) => {
    if (!p) return undefined;
    const key = `${p.source}|${p.asOf}`;
    let n = keys.indexOf(key);
    if (n < 0) {
      const s = bySlug.get(p.source);
      keys.push(key);
      list.push({ name: s?.name ?? p.source, href: s?.url, asOf: p.asOf });
      n = keys.length - 1;
    }
    return n + 1;
  };
  const num = (v: number | null, decimals = 0) => (v === null ? "—" : formatNumber(v, decimals));
  const usd = (v: number | null) => (v === null ? "—" : formatUsd(v));
  const pending = (v: unknown, unit: string) => (v === null || v === undefined ? "pending" : unit);

  const rows: DatasheetRow[] = [
    { group: "Context" },
    { label: "Context window", value: num(model.contextWindow), unit: pending(model.contextWindow, "tok"), source: model.contextWindow === null ? undefined : cite(model.modelProvenance) },
    { label: "Max output", value: num(model.maxOutputTokens), unit: pending(model.maxOutputTokens, "tok"), source: model.maxOutputTokens === null ? undefined : cite(model.modelProvenance) },
    { group: "Price" },
    { label: "Input", value: usd(model.inputUsdPerMtok), unit: pending(model.inputUsdPerMtok, "/ 1M tok"), source: cite(model.priceProvenance) },
    { label: "Output", value: usd(model.outputUsdPerMtok), unit: pending(model.outputUsdPerMtok, "/ 1M tok"), source: cite(model.priceProvenance) },
    ...(model.cachedInputUsdPerMtok !== null
      ? [{ label: "Cached input", value: usd(model.cachedInputUsdPerMtok), unit: "/ 1M tok", source: cite(model.priceProvenance) }]
      : []),
    { group: "Speed" },
    { label: "Output speed", value: num(model.outputTokensPerSecond, 1), unit: pending(model.outputTokensPerSecond, "tok/s"), source: cite(model.speedProvenance) },
    { label: "Time to first token", value: model.ttftMs === null ? "—" : formatNumber(model.ttftMs / 1000, 2), unit: pending(model.ttftMs, "s"), source: model.ttftMs === null ? undefined : cite(model.speedProvenance) },
    { group: "Capabilities" },
    { label: "Input modalities", value: modalities(model.inputModalities) ?? "—", source: model.inputModalities.length ? cite(model.modelProvenance) : undefined },
    { label: "Output modalities", value: modalities(model.outputModalities) ?? "—", source: model.outputModalities.length ? cite(model.modelProvenance) : undefined },
    { label: "Open weights", value: model.openWeights === null ? "—" : model.openWeights ? "Yes" : "No", source: model.openWeights === null ? undefined : cite(model.modelProvenance) },
  ];

  if (model.scores.length) {
    rows.push({ group: "Benchmarks" });
    for (const s of model.scores) {
      rows.push({ label: s.name, value: formatNumber(s.value, 1), unit: s.unit, source: cite({ source: s.source, asOf: s.asOf }) });
    }
  }

  return <Datasheet id={`model-${model.slug.replace(/[^a-z0-9]+/gi, "-")}`} caption={`Specifications for ${model.slug}`} rows={rows} sources={list} />;
}

/** Apps and plans that include the model, with USD and INR monthly prices. */
export function PlansTable({ plans }: { plans: PlanRow[] }) {
  if (!plans.length) {
    return <p className="border-t border-rule pt-3 font-mono text-mono-sm text-muted">No app plans recorded for this model yet.</p>;
  }
  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">Apps and plans that include this model, monthly prices</caption>
      <thead>
        <tr className="border-b border-fg">
          <th scope="col" className="label py-2 text-left font-normal text-muted">
            App and plan
          </th>
          <th scope="col" className="label py-2 text-right font-normal text-muted">
            USD/mo
          </th>
          <th scope="col" className="label py-2 text-right font-normal text-muted">
            INR/mo
          </th>
        </tr>
      </thead>
      <tbody>
        {plans.map((p) => (
          <tr key={`${p.app}-${p.plan}`} className="border-b border-rule">
            <th scope="row" className="py-1.5 pr-3 text-left text-ui-sm font-normal">
              {p.url ? (
                <a href={p.url} className="underline decoration-1 underline-offset-2 hover:decoration-2">
                  {p.app}
                </a>
              ) : (
                p.app
              )}{" "}
              <span className="text-muted">{p.plan}</span>
              {p.notes ? <span className="block text-ui-sm text-muted">{p.notes}</span> : null}
            </th>
            <td className="py-1.5 text-right font-mono text-mono-sm whitespace-nowrap">
              {p.usdPerMonth === 0 || p.inrPerMonth === 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="size-1.5 bg-good" />
                  Free
                </span>
              ) : p.usdPerMonth === null ? (
                <span className="text-muted">not published</span>
              ) : (
                formatUsd(p.usdPerMonth)
              )}
            </td>
            <td className="py-1.5 pl-3 text-right font-mono text-mono-sm whitespace-nowrap">
              {p.usdPerMonth === 0 || p.inrPerMonth === 0 ? "—" : p.inrPerMonth === null ? <span className="text-muted">not published</span> : formatInr(p.inrPerMonth)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3} className="pt-2 text-ui-sm text-muted">
            Prices as published on each vendor&rsquo;s page; INR is the Indian list price, never a conversion. As of{" "}
            <span className="font-mono text-mono-sm">{formatDate(plans.map((p) => p.asOf).sort().at(-1)!)}</span>.
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
