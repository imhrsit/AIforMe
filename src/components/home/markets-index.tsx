import Link from "next/link";

import { Rule } from "@/components/ui/rule";
import { formatDate, formatTokens, formatUsd } from "@/lib/format";
import type { FinderTask, NewModel, PriceMove } from "@/lib/home-data";
import { blended } from "@/lib/recommend";

type MarketsIndexProps = {
  tasks: FinderTask[];
  newModels: NewModel[];
  priceMoves: PriceMove[];
  printedAt: string;
};

const TH = "label py-2 font-normal text-muted";
const TD = "border-b border-rule py-1.5 align-baseline";

/** Below the fold: every task's current pick, then this week's launches and price moves. */
export function MarketsIndex({ tasks, newModels, priceMoves, printedAt }: MarketsIndexProps) {
  const categories = [...new Set(tasks.map((t) => t.category))];

  return (
    <section aria-labelledby="index-title" className="mt-24">
      <Rule weight="ink" label={<span id="index-title">§2 The index</span>} aside={`As of ${formatDate(printedAt)}`} />

      <div className="mt-6 grid grid-cols-4 gap-x-4 gap-y-12 md:grid-cols-12 md:gap-x-6">
        <div className="col-span-4 md:col-span-7">
          <table className="w-full border-collapse">
            <caption className="label pb-1 text-left text-fg">Every task, current pick</caption>
            <thead>
              <tr className="border-b border-fg">
                <th scope="col" className={`${TH} text-left`}>
                  Task
                </th>
                <th scope="col" className={`${TH} text-left`}>
                  Pick
                </th>
                <th scope="col" className={`${TH} hidden text-right sm:table-cell`}>
                  Blended
                </th>
              </tr>
            </thead>
            {categories.map((category) => (
              <tbody key={category}>
                <tr>
                  <th scope="colgroup" colSpan={3} className="label pt-4 pb-1 text-left font-medium text-fg">
                    {category}
                  </th>
                </tr>
                {tasks
                  .filter((t) => t.category === category)
                  .map((t) => {
                    const pick = [...t.candidates].sort((a, b) => a.rank - b.rank)[0];
                    const price = pick ? blended(pick) : null;
                    return (
                      <tr key={t.slug} data-model-slug={pick?.slug} data-model-name={pick?.name}>
                        <th scope="row" className={`${TD} pr-4 text-left text-ui-sm font-normal`}>
                          <Link href={`/tasks/${t.slug}`} className="hover:underline">
                            {t.name}
                          </Link>
                        </th>
                        <td className={`${TD} pr-4 font-mono text-mono-sm break-all`}>
                          {pick ? (
                            <Link href={`/models/${pick.slug}`} className="hover:underline">
                              {pick.slug}
                            </Link>
                          ) : (
                            <span className="text-muted">pending</span>
                          )}
                        </td>
                        <td className={`${TD} hidden text-right font-mono text-mono-sm sm:table-cell`}>
                          {price === null ? <span className="text-muted">—</span> : formatUsd(price)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            ))}
          </table>
        </div>

        <div className="col-span-4 space-y-12 md:col-span-5 md:border-l md:border-rule md:pl-6">
          <table className="w-full border-collapse">
            <caption className="label pb-1 text-left text-fg">New this week</caption>
            <thead>
              <tr className="border-b border-fg">
                <th scope="col" className={`${TH} text-left`}>
                  Model
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Context
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  First seen
                </th>
              </tr>
            </thead>
            <tbody>
              {newModels.length ? (
                newModels.map((m) => (
                  <tr key={m.slug} data-model-slug={m.slug} data-model-name={m.name}>
                    <th scope="row" className={`${TD} pr-3 text-left font-mono text-mono-sm font-normal break-all`}>
                      <Link href={`/models/${m.slug}`} className="hover:underline">
                        {m.slug}
                      </Link>
                    </th>
                    <td className={`${TD} text-right font-mono text-mono-sm`}>
                      {m.contextWindow === null ? "—" : formatTokens(m.contextWindow)}
                    </td>
                    <td className={`${TD} pl-3 text-right font-mono text-mono-sm whitespace-nowrap text-muted`}>
                      {formatDate(m.firstSeen)}
                    </td>
                  </tr>
                ))
              ) : (
                <EmptyRow cols={3}>No models first seen in the last 7 days.</EmptyRow>
              )}
            </tbody>
          </table>

          <table className="w-full border-collapse">
            <caption className="label pb-1 text-left text-fg">Price moves</caption>
            <thead>
              <tr className="border-b border-fg">
                <th scope="col" className={`${TH} text-left`}>
                  Model
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Per 1M tok
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Change
                </th>
              </tr>
            </thead>
            <tbody>
              {priceMoves.length ? (
                priceMoves.map((m) => {
                  const pct = ((m.to - m.from) / m.from) * 100;
                  const down = m.to < m.from;
                  return (
                    <tr key={`${m.slug}-${m.at}-${m.leg}`} data-model-slug={m.slug} data-model-name={m.name}>
                      <th scope="row" className={`${TD} pr-3 text-left font-mono text-mono-sm font-normal break-all`}>
                        <Link href={`/models/${m.slug}`} className="hover:underline">
                          {m.slug}
                        </Link>
                      </th>
                      <td className={`${TD} text-right font-mono text-mono-sm whitespace-nowrap`}>
                        {formatUsd(m.from)} → {formatUsd(m.to)} <span className="text-muted">{m.leg}</span>
                      </td>
                      <td className={`${TD} pl-3 text-right font-mono text-mono-sm whitespace-nowrap`}>
                        <span aria-hidden className={down ? "text-good" : "text-fg"}>
                          {down ? "▼" : "▲"}
                        </span>{" "}
                        {Number.isFinite(pct) ? `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%` : "new"}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <EmptyRow cols={3}>No price changes in the last 14 days.</EmptyRow>
              )}
            </tbody>
          </table>
          <p className="text-ui-sm text-muted">A move is a change between consecutive readings from the same source.</p>
        </div>
      </div>
    </section>
  );
}

function EmptyRow({ cols, children }: { cols: number; children: string }) {
  return (
    <tr>
      <td colSpan={cols} className="border-b border-rule py-3 font-mono text-mono-sm text-muted">
        {children}
      </td>
    </tr>
  );
}
