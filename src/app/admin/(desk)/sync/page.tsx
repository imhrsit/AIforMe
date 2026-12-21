import type { Metadata } from "next";
import { Suspense } from "react";

import { Rule } from "@/components/ui/rule";
import { SectionLabel } from "@/components/ui/section-label";
import { listSyncRuns } from "@/db/queries/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { formatDate, formatNumber } from "@/lib/format";

import { Counts, SyncPanel } from "./sync-panel";

export const metadata: Metadata = { title: "Sync log" };

/** The "Run sync now" action runs the whole sync, so it gets the cron's time limit. */
export const maxDuration = 300;

export default function SyncPage() {
  return (
    <>
      <SectionLabel tone="ink">Pipeline</SectionLabel>
      <h1 className="mt-3 font-serif text-d2">Sync log</h1>
      <p className="mt-2 max-w-[62ch] text-ui-sm text-muted">
        Vercel Cron calls /api/sync once a day. New models arrive as drafts; prices, speeds and scores for published models update in place, and a
        price-history row is written only when a price changes.
      </p>
      <Suspense fallback={<p className="mt-10 font-mono text-mono-sm text-muted">Pulling the log.</p>}>
        <Log />
      </Suspense>
    </>
  );
}

const time = (iso: string) => iso.slice(11, 16);

async function Log() {
  await requireAdmin();
  const runs = await listSyncRuns(30);
  return (
    <div className="mt-8 space-y-14">
      <section aria-label="Run the sync">
        <SyncPanel />
      </section>
      <section aria-labelledby="runs">
        <Rule weight="ink" label={<span id="runs">Last {runs.length} runs</span>} aside="UTC" />
        {runs.length === 0 ? (
          <p className="mt-4 font-mono text-mono-sm text-muted">No runs yet. Run one above, or wait for the cron.</p>
        ) : (
          <ol className="mt-2">
            {runs.map((r) => {
              const seconds = r.finishedAt ? (Date.parse(r.finishedAt) - Date.parse(r.startedAt)) / 1000 : null;
              return (
                <li key={r.id} className="border-b border-rule py-3">
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-mono-sm">
                    <span className="text-fg">#{r.id}</span>
                    <span>
                      {formatDate(r.startedAt)} {time(r.startedAt)}
                    </span>
                    <span className="label text-muted">{r.trigger}</span>
                    <span className={r.status === "succeeded" ? "" : "font-semibold"}>{r.status}</span>
                    <span className="text-muted">{seconds === null ? "—" : `${formatNumber(seconds, 1)} s`}</span>
                    <span className="text-muted">
                      {r.errors.length} {r.errors.length === 1 ? "error" : "errors"}
                    </span>
                  </div>
                  <Counts counts={r.counts} />
                  {r.errors.length || r.log.length ? (
                    <details className="mt-2">
                      <summary className="label cursor-pointer text-muted">Errors and matching log</summary>
                      <ul className="mt-2 max-h-80 overflow-y-auto font-mono text-mono-sm">
                        {r.errors.map((e, i) => (
                          <li key={`e${i}`} className="border-b border-rule py-1 break-all">
                            {e.step}
                            {e.item ? ` · ${e.item}` : ""}: {e.message}
                          </li>
                        ))}
                        {r.log.map((line, i) => (
                          <li key={`l${i}`} className="border-b border-rule py-1 break-all text-muted">
                            {line}
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
