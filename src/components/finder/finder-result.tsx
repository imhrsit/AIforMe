"use client";

import Link from "next/link";

import { buttonClasses, Button } from "@/components/ui/button";
import { Datasheet, type DatasheetRow, type DatasheetSource } from "@/components/ui/datasheet";
import { PartNumber } from "@/components/ui/part-number";
import { ScoreBarGroup } from "@/components/ui/score-bar";
import { SectionLabel } from "@/components/ui/section-label";
import { SplitFlapNumber } from "@/components/ui/split-flap-number";
import { Verdict } from "@/components/ui/verdict";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import { formatDate, formatPlanPrice, unitRepeatsName, usdFractionDigits } from "@/lib/format";
import type { FinderCandidate, FinderTask, Provenance, SourceRef } from "@/lib/home-data";
import { BUDGET_LABELS, isFreePlan, LOOSER_BUDGET, type Budget, type Recommendation } from "@/lib/recommend";

import { Contender, primarySource } from "./contender";

type FinderResultProps = {
  task: FinderTask;
  result: Recommendation<FinderCandidate>;
  budget: Budget;
  sources: SourceRef[];
  idPrefix: string;
  onBudget: (budget: Budget) => void;
};

const GRID = "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6";

/** Everything under the sentence. Re-mounted on every change so it animates in. */
export function FinderResult({ task, result, budget, sources, idPrefix, onBudget }: FinderResultProps) {
  const { pick, runnerUp, budgetPick, explanation } = result;
  const sourceBy = new Map(sources.map((s) => [s.slug, s]));

  if (task.candidates.length === 0) {
    return (
      <div className="mt-12 border-t-(length:--rule-ink) border-fg pt-3">
        <SectionLabel tone="ink">The pick</SectionLabel>
        <p className="mt-5 font-mono text-mono">No verdict yet for this task. Data pending.</p>
        <p className="mt-2 max-w-[60ch] text-ui-sm text-muted">
          A verdict is published once the day&rsquo;s benchmarks, prices and speeds for {task.name.toLowerCase()} have
          been reviewed.
        </p>
      </div>
    );
  }

  if (!pick) {
    const looser = LOOSER_BUDGET[budget];
    return (
      <div className="mt-12 border-t-(length:--rule-ink) border-fg pt-3">
        <SectionLabel tone="ink">The pick</SectionLabel>
        <p className="mt-5 font-mono text-mono">{explanation ?? "Nothing on this shortlist fits."}</p>
        {looser ? (
          <Button variant="text" className="mt-3" onClick={() => onBudget(looser)}>
            Show {BUDGET_LABELS[looser]} instead
          </Button>
        ) : null}
      </div>
    );
  }

  const shown = [pick, runnerUp, budgetPick].filter((c): c is FinderCandidate => c !== null);
  const verdictSource = primarySource(pick, sourceBy);

  return (
    <div className="mt-12">
      <div className={cn(GRID, "gap-y-10")}>
        <Verdict
          className="col-span-4 md:col-span-12 lg:col-span-6"
          kicker="The pick"
          headline={pick.headline ?? <>Use {pick.name} for this.</>}
          deck={pick.reason}
          updated={pick.verdictAsOf}
          source={verdictSource}
        >
          <PartNumber slug={pick.slug} />
          {pick.tradeoffs ? <p className="mt-3 text-ui-sm text-muted">Tradeoff: {pick.tradeoffs}</p> : null}
          {explanation ? (
            <p className="mt-4 border-l-2 border-signal pl-3 text-ui-sm">{explanation}</p>
          ) : null}
        </Verdict>
        <Contender className="col-span-4 md:col-span-6 lg:col-span-3" label="Runner-up" model={runnerUp} empty="No runner-up fits this budget." />
        <Contender className="col-span-4 md:col-span-6 lg:col-span-3" label="Budget pick" model={budgetPick} empty="No third model fits this budget." />
      </div>

      <div className={cn(GRID, "mt-14 gap-y-10")}>
        <section aria-labelledby={`${idPrefix}-specs`} className="col-span-4 md:col-span-6 lg:col-span-4">
          <SectionLabel as="h3" id={`${idPrefix}-specs`} className="mb-3" tone="ink">
            Datasheet · {pick.name}
          </SectionLabel>
          <PickDatasheet pick={pick} sourceBy={sourceBy} id={`${idPrefix}-pick`} />
        </section>

        <section aria-labelledby={`${idPrefix}-bench`} className="col-span-4 md:col-span-6 lg:col-span-5">
          <SectionLabel as="h3" id={`${idPrefix}-bench`} className="mb-3" tone="ink">
            Benchmarks for {task.name.toLowerCase()}
          </SectionLabel>
          <Benchmarks task={task} shown={shown} sourceBy={sourceBy} />
        </section>

        <section aria-labelledby={`${idPrefix}-apps`} className="col-span-4 md:col-span-6 lg:col-span-3">
          <SectionLabel as="h3" id={`${idPrefix}-apps`} className="mb-3" tone="ink">
            Where to use it
          </SectionLabel>
          <Apps pick={pick} />
        </section>
      </div>

      <p className="mt-10 border-t border-rule pt-3">
        <Link href={`/tasks/${task.slug}#outputs`} className={buttonClasses("text")} onClick={() => trackEvent("See outputs", { task: task.slug })}>
          See the outputs for {task.name.toLowerCase()} &rarr;
        </Link>
      </p>
    </div>
  );
}

function PickDatasheet({ pick, sourceBy, id }: { pick: FinderCandidate; sourceBy: Map<string, SourceRef>; id: string }) {
  const list: DatasheetSource[] = [];
  const keys: string[] = [];
  const cite = (p: Provenance | null) => {
    if (!p) return undefined;
    const key = `${p.source}|${p.asOf}`;
    let n = keys.indexOf(key);
    if (n < 0) {
      const s = sourceBy.get(p.source);
      keys.push(key);
      list.push({ name: s?.name ?? p.source, href: s?.url, asOf: p.asOf });
      n = keys.length - 1;
    }
    return n + 1;
  };

  const flap = (value: number | null, decimals = 0, prefix = "") =>
    value === null ? "—" : <SplitFlapNumber value={value} decimals={decimals} prefix={prefix} />;
  const usd = (value: number | null) => (value === null ? "—" : flap(value, usdFractionDigits(value), "$"));

  const rows: DatasheetRow[] = [
    { group: "Context" },
    {
      label: "Context window",
      value: flap(pick.contextWindow),
      unit: pick.contextWindow === null ? "pending" : "tok",
      source: pick.contextWindow === null ? undefined : cite(pick.modelProvenance),
    },
    { group: "Price" },
    {
      label: "Input",
      value: usd(pick.inputUsdPerMtok),
      unit: pick.inputUsdPerMtok === null ? "pending" : "/ 1M tok",
      source: cite(pick.priceProvenance),
    },
    {
      label: "Output",
      value: usd(pick.outputUsdPerMtok),
      unit: pick.outputUsdPerMtok === null ? "pending" : "/ 1M tok",
      source: cite(pick.priceProvenance),
    },
    { group: "Speed" },
    {
      label: "Output speed",
      value: flap(pick.outputTokensPerSecond, 1),
      unit: pick.outputTokensPerSecond === null ? "pending" : "tok/s",
      source: cite(pick.speedProvenance),
    },
    {
      label: "Time to first token",
      value: pick.ttftMs === null ? "—" : flap(pick.ttftMs / 1000, 2),
      unit: pick.ttftMs === null ? "pending" : "s",
      source: pick.ttftMs === null ? undefined : cite(pick.speedProvenance),
    },
  ];

  return <Datasheet id={id} caption={`Specifications for ${pick.slug}`} rows={rows} sources={list} />;
}

function Benchmarks({
  task,
  shown,
  sourceBy,
}: {
  task: FinderTask;
  shown: FinderCandidate[];
  sourceBy: Map<string, SourceRef>;
}) {
  const groups = task.benchmarks
    .map((b) => {
      const scored = shown.flatMap((m) => {
        const s = m.scores.find((x) => x.benchmark === b.slug);
        return s ? [{ model: m, score: s }] : [];
      });
      return { benchmark: b, scored };
    })
    .filter((g) => g.scored.length > 0);

  if (groups.length === 0) {
    return <p className="font-mono text-mono-sm text-muted">No benchmark scores for this task yet. Data pending.</p>;
  }

  return (
    <div className="space-y-8">
      {groups.map(({ benchmark, scored }) => {
        const latest = scored.reduce((a, b) => (b.score.asOf > a.score.asOf ? b : a)).score;
        const source = sourceBy.get(latest.source);
        const max = benchmark.unit === "%" ? 100 : Math.max(...scored.map((s) => s.score.value));
        return (
          <div key={benchmark.slug}>
            <ScoreBarGroup
              caption={unitRepeatsName(benchmark.name, benchmark.unit) ? benchmark.name : `${benchmark.name} · ${benchmark.unit}`}
              max={max}
              items={scored.map(({ model, score }) => ({
                key: model.slug,
                value: score.value,
                label: <span className="font-mono text-mono-sm">{model.slug}</span>,
              }))}
            />
            <p className="mt-2 text-ui-sm text-muted">
              {source ? (
                <a href={source.url} className="text-fg underline decoration-1 underline-offset-2 hover:decoration-2">
                  {source.name}
                </a>
              ) : (
                latest.source
              )}
              , as of{" "}
              <time dateTime={latest.asOf} className="font-mono text-mono-sm">
                {formatDate(latest.asOf)}
              </time>
            </p>
          </div>
        );
      })}
    </div>
  );
}

function Apps({ pick }: { pick: FinderCandidate }) {
  if (pick.plans.length === 0) {
    return <p className="font-mono text-mono-sm text-muted">No app plans recorded for this model yet.</p>;
  }
  const free = pick.plans.filter(isFreePlan);
  const paid = pick.plans.filter((p) => !isFreePlan(p));
  return (
    <div className="space-y-5">
      {[
        { title: "Free", plans: free },
        { title: "Paid", plans: paid },
      ].map(({ title, plans }) => (
        <div key={title}>
          <SectionLabel className="mb-1">{title}</SectionLabel>
          {plans.length ? (
            <ul className="border-t border-rule">
              {plans.map((p) => (
                <li key={`${p.app}-${p.plan}`} className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 text-ui-sm">
                  <span>
                    {p.url ? (
                      <a href={p.url} className="underline decoration-1 underline-offset-2 hover:decoration-2">
                        {p.app}
                      </a>
                    ) : (
                      p.app
                    )}{" "}
                    <span className="text-muted">{p.plan}</span>
                    {p.notes ? <span className="block text-ui-sm text-muted">{p.notes}</span> : null}
                  </span>
                  {isFreePlan(p) ? (
                    <span className="inline-flex items-center gap-1.5 font-mono text-mono-sm">
                      <span aria-hidden className="size-1.5 bg-good" />
                      Free
                    </span>
                  ) : (
                    <span className="shrink-0 font-mono text-mono-sm">{formatPlanPrice(p)}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-t border-rule pt-1.5 font-mono text-mono-sm text-muted">None recorded.</p>
          )}
        </div>
      ))}
    </div>
  );
}
