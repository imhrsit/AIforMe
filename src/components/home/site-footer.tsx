import { Rule } from "@/components/ui/rule";
import { formatDate } from "@/lib/format";
import type { HomeData } from "@/lib/home-data";
import { ARTIFICIAL_ANALYSIS_URL } from "@/lib/site";

const SUPPLIES: Record<string, string> = {
  "artificial-analysis": "Benchmarks, output speed, time to first token",
  openrouter: "Model list, context windows, token prices",
  aiforme: "Side-by-side outputs, captured by hand",
  "vendor-pricing": "App plans and monthly prices, from each vendor's pricing page",
};

/** Sources with as-of dates, the Artificial Analysis attribution, and the update cadence. */
export function SiteFooter({ sources, printedAt }: Pick<HomeData, "sources" | "printedAt">) {
  return (
    <footer id="sources" className="mt-24 pb-16">
      <Rule weight="ink" label="Sources" aside="Updated daily" />
      <div className="mt-4 grid grid-cols-4 gap-x-4 gap-y-8 md:grid-cols-12 md:gap-x-6">
        <div className="col-span-4 md:col-span-8">
          <table className="w-full border-collapse">
            <caption className="sr-only">Data sources and the date of their latest approved data</caption>
            <thead>
              <tr className="border-b border-fg">
                <th scope="col" className="label py-2 text-left font-normal text-muted">
                  Source
                </th>
                <th scope="col" className="label hidden py-2 text-left font-normal text-muted sm:table-cell">
                  Supplies
                </th>
                <th scope="col" className="label py-2 text-right font-normal text-muted">
                  As of
                </th>
              </tr>
            </thead>
            <tbody>
              {sources.length ? (
                sources.map((s) => (
                  <tr key={s.slug} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-4 text-left text-ui-sm font-normal">
                      <a href={s.url} className="underline decoration-1 underline-offset-2 hover:decoration-2">
                        {s.name}
                      </a>
                    </th>
                    <td className="hidden py-2 pr-4 text-ui-sm text-muted sm:table-cell">{SUPPLIES[s.slug] ?? ""}</td>
                    <td className="py-2 text-right font-mono text-mono-sm whitespace-nowrap">
                      {s.asOf ? formatDate(s.asOf) : <span className="text-muted">no data yet</span>}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="border-b border-rule py-3 font-mono text-mono-sm text-muted">
                    Sources pending.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="mt-4 text-ui-sm">
            Benchmark and speed data:{" "}
            <a
              href={ARTIFICIAL_ANALYSIS_URL}
              className="underline decoration-1 underline-offset-2 hover:decoration-2"
            >
              Artificial Analysis
            </a>
            .
          </p>
        </div>
        <div className="col-span-4 text-ui-sm text-muted md:col-span-4">
          <p>
            Updated daily. A person approves every new figure before it is published. Each number links to its source
            and carries the date it was read.
          </p>
          <p className="mt-3 font-mono text-mono-sm">
            Printed <time dateTime={printedAt}>{formatDate(printedAt)}</time>
          </p>
        </div>
      </div>
    </footer>
  );
}
