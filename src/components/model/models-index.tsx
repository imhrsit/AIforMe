"use client";

import Link from "next/link";
import { useId, useMemo, useState, type CSSProperties } from "react";

import { AddToCompare } from "@/components/site/compare-tray";
import { SortHeader, useSort, type SortColumn } from "@/components/site/sortable";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { PartNumber } from "@/components/ui/part-number";
import { formatDate, formatNumber, formatTokens, formatUsd } from "@/lib/format";
import { blendedOf, filterModels, type IndexFilter, type ModelRow } from "@/lib/model-data";

const CEILINGS = [0.5, 1, 5, 15] as const;
const EMPTY: IndexFilter = { query: "", provider: "", modality: "", openWeights: false, maxBlended: null };
const FIELD = "h-9 rounded-input border border-fg bg-bg px-2 text-ui-sm text-fg";

/** Every published model, filterable. "/" focuses the search box. */
export function ModelsIndex({ models }: { models: ModelRow[] }) {
  const id = useId();
  const [filter, setFilter] = useState<IndexFilter>(EMPTY);
  const providers = useMemo(
    () => [...new Map(models.map((m) => [m.providerSlug, m.provider])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [models],
  );
  const modalities = useMemo(
    () => [...new Set(models.flatMap((m) => [...m.inputModalities, ...m.outputModalities]))].sort(),
    [models],
  );
  const shown = useMemo(() => filterModels(models, filter), [models, filter]);

  const columns: SortColumn<ModelRow>[] = [
    { key: "model", label: "Model", value: (m) => m.name, firstDir: "asc" },
    { key: "provider", label: "Provider", value: (m) => m.provider, firstDir: "asc", className: "hidden sm:table-cell" },
    { key: "released", label: "Released", value: (m) => m.releasedAt ?? m.firstSeen, firstDir: "desc", align: "right" },
    { key: "context", label: "Context", value: (m) => m.contextWindow, firstDir: "desc", align: "right" },
    { key: "price", label: "In / out $/1M", value: (m) => blendedOf(m), firstDir: "asc", align: "right" },
    { key: "speed", label: "tok/s", value: (m) => m.outputTokensPerSecond, firstDir: "desc", align: "right" },
    { key: "open", label: "Open", value: (m) => (m.openWeights === null ? null : m.openWeights ? 1 : 0), firstDir: "desc", align: "right" },
  ];
  const { sorted, state, toggle } = useSort(shown, columns, { key: "released", dir: "desc" });
  const set = (patch: Partial<IndexFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const filtered = JSON.stringify(filter) !== JSON.stringify(EMPTY);

  if (models.length === 0) {
    return <p className="border-t border-rule pt-3 font-mono text-mono">No published models yet. Data pending.</p>;
  }

  return (
    <div>
      <form
        role="search"
        aria-label="Filter models"
        onSubmit={(e) => e.preventDefault()}
        className="flex flex-wrap items-end gap-x-4 gap-y-3 border-y border-fg py-3"
      >
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="label flex items-center gap-2 text-muted">
            Search <Kbd>/</Kbd>
          </span>
          <input
            type="search"
            data-slash-target
            value={filter.query}
            onChange={(e) => set({ query: e.target.value })}
            placeholder="Name, slug or provider"
            className={FIELD}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label text-muted">Provider</span>
          <select value={filter.provider} onChange={(e) => set({ provider: e.target.value })} className={FIELD}>
            <option value="">All</option>
            {providers.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label text-muted">Modality</span>
          <select value={filter.modality} onChange={(e) => set({ modality: e.target.value })} className={FIELD}>
            <option value="">Any</option>
            {modalities.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="label text-muted">Blended price</span>
          <select
            value={filter.maxBlended ?? ""}
            onChange={(e) => set({ maxBlended: e.target.value === "" ? null : Number(e.target.value) })}
            className={FIELD}
          >
            <option value="">Any</option>
            {CEILINGS.map((c) => (
              <option key={c} value={c}>
                Up to {formatUsd(c)} / 1M
              </option>
            ))}
          </select>
        </label>
        <label className="flex h-9 items-center gap-2 text-ui-sm">
          <input
            type="checkbox"
            checked={filter.openWeights}
            onChange={(e) => set({ openWeights: e.target.checked })}
            className="size-4 accent-[var(--fg)]"
          />
          Open weights only
        </label>
      </form>

      <p id={`${id}-count`} aria-live="polite" className="mt-3 flex items-center gap-4 font-mono text-mono-sm text-muted">
        {shown.length} of {models.length} models
        {filtered ? (
          <Button variant="text" className="h-auto" onClick={() => setFilter(EMPTY)}>
            Clear filters
          </Button>
        ) : null}
      </p>

      {shown.length === 0 ? (
        <p className="mt-6 border-t border-rule pt-3 font-mono text-mono-sm text-muted">No models match these filters.</p>
      ) : (
        <div className="relative mt-3 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse" aria-describedby={`${id}-count`}>
            <caption className="sr-only">
              Published models. Column headers sort the table; press c on a model to add it to compare.
            </caption>
            <thead>
              <tr className="border-b border-fg">
                {columns.map((c) => (
                  <SortHeader key={c.key} column={c} state={state} onSort={toggle} />
                ))}
                <th scope="col">
                  <span className="sr-only">Compare</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((m, i) => {
                const blended = blendedOf(m);
                return (
                  <tr
                    key={m.slug}
                    data-model-slug={m.slug}
                    data-model-name={m.name}
                    className="motion-row border-b border-rule"
                    style={{ "--row": Math.min(i, 20) } as CSSProperties}
                  >
                    <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                      <Link href={`/models/${m.slug}`} className="group inline-flex flex-wrap items-center gap-2">
                        <PartNumber slug={m.slug} size="sm" />
                        <span className="text-ui-sm group-hover:underline">{m.name}</span>
                      </Link>
                    </th>
                    <td className="hidden py-1.5 pr-3 text-ui-sm text-muted sm:table-cell">{m.provider}</td>
                    <td className="py-1.5 pl-3 text-right font-mono text-mono-sm whitespace-nowrap text-muted">
                      {formatDate(m.releasedAt ?? m.firstSeen)}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono text-mono-sm">
                      {m.contextWindow === null ? <span className="text-muted">—</span> : formatTokens(m.contextWindow)}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono text-mono-sm whitespace-nowrap">
                      {m.inputUsdPerMtok === null || m.outputUsdPerMtok === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <>
                          {formatUsd(m.inputUsdPerMtok)} <span className="text-muted">/</span> {formatUsd(m.outputUsdPerMtok)}
                          {blended === 0 ? <span className="sr-only"> free</span> : null}
                        </>
                      )}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono text-mono-sm">
                      {m.outputTokensPerSecond === null ? <span className="text-muted">—</span> : formatNumber(m.outputTokensPerSecond)}
                    </td>
                    <td className="py-1.5 pl-3 text-right font-mono text-mono-sm">
                      {m.openWeights === null ? <span className="text-muted">—</span> : m.openWeights ? "Yes" : "No"}
                    </td>
                    <td className="py-1.5 pl-3 text-right">
                      <AddToCompare slug={m.slug} name={m.name} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
