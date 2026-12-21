"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import type { SyncReport } from "@/db/sync/run";
import { formatNumber, formatUsd } from "@/lib/format";

import { runSyncNow } from "../../actions";

/** "Run sync now" and "Dry run", with the result shown in place. */
export function SyncPanel() {
  const [state, action, pending] = useActionState(runSyncNow, null);

  return (
    <div>
      <form action={action} className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button type="submit" name="mode" value="live" disabled={pending}>
          {pending ? "Running" : "Run sync now"}
        </Button>
        <Button type="submit" variant="text" name="mode" value="dry" disabled={pending}>
          Dry run (writes nothing)
        </Button>
        <p aria-live="polite" className="font-mono text-mono-sm text-muted">
          {pending ? "Fetching OpenRouter and Artificial Analysis. This can take a minute." : ""}
        </p>
      </form>
      {state && "error" in state ? <p className="mt-4 font-mono text-mono-sm">Failed to start: {state.error}</p> : null}
      {state && "report" in state ? <Report report={state.report} /> : null}
    </div>
  );
}

function Report({ report }: { report: SyncReport }) {
  const { diff } = report;
  const price = (p: { input: number | null; output: number | null } | null) =>
    p ? `${p.input === null ? "—" : formatUsd(p.input)} / ${p.output === null ? "—" : formatUsd(p.output)}` : "none";

  return (
    <div className="mt-6 border-t-(length:--rule-ink) border-fg pt-3">
      <p className="label text-fg">
        {report.dryRun ? "Dry run" : `Run #${report.runId}`} · {report.status} · {formatNumber(report.durationMs / 1000, 1)} s
      </p>
      <Counts counts={report.counts} />
      {report.errors.length ? (
        <ul className="mt-3 space-y-1 font-mono text-mono-sm">
          {report.errors.slice(0, 20).map((e, i) => (
            <li key={i}>
              {e.step}
              {e.item ? ` · ${e.item}` : ""}: {e.message}
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DiffList title={`New drafts (${report.counts["models.newDrafts"] ?? 0})`} items={diff.newDrafts.map((d) => `${d.openrouterId}  ${price(d)}`)} />
        <DiffList title={`Price changes (${diff.priceChanges.length}${diff.priceChanges.length >= 60 ? "+" : ""})`} items={diff.priceChanges.map((c) => `${c.model} · ${c.source}: ${price(c.from)} → ${price(c.to)}`)} />
        <DiffList title={`AA matches (${report.counts["aa.matched"] ?? 0})`} items={diff.matches.map((m) => `${m.model} → ${m.aaSlug} (${m.method} ${m.score})`)} />
        <DiffList title={`Unmatched (${report.counts["aa.unmatched"] ?? 0})`} items={diff.unmatched.map((u) => `${u.model}: ${u.reason}`)} />
        <DiffList title="Speed and score changes" items={[...diff.speedChanges.map((s) => `${s.model}: ${s.tokensPerSecond ?? "—"} tok/s, TTFT ${s.ttftMs ?? "—"} ms`), ...diff.scoreChanges.map((s) => `${s.model} · ${s.benchmark}: ${s.from ?? "—"} → ${s.to}`)]} />
        <DiffList title="Log" items={report.log} />
      </div>
    </div>
  );
}

export function Counts({ counts }: { counts: Record<string, number> }) {
  const entries = Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) return <p className="mt-2 font-mono text-mono-sm text-muted">No counts.</p>;
  return (
    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-mono-sm">
      {entries.map(([k, v]) => (
        <div key={k} className="flex gap-1.5">
          <dt className="text-muted">{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function DiffList({ title, items }: { title: string; items: string[] }) {
  return (
    <details open={items.length > 0 && items.length <= 12}>
      <summary className="label cursor-pointer text-fg">{title}</summary>
      {items.length ? (
        <ul className="mt-2 max-h-72 overflow-y-auto border-t border-rule font-mono text-mono-sm">
          {items.map((item, i) => (
            <li key={i} className="border-b border-rule py-1 break-all">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 font-mono text-mono-sm text-muted">None.</p>
      )}
    </details>
  );
}
