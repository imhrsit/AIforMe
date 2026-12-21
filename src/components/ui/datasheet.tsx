import type { CSSProperties, ReactNode } from "react";

import { formatDate } from "@/lib/format";

export type DatasheetSource = {
  name: string;
  href?: string;
  /** ISO date the figure was read. */
  asOf: string;
  note?: string;
};

export type DatasheetRow =
  | { group: string }
  | {
      label: string;
      value: ReactNode;
      /** Shown in graphite after the value: "tok", "tok/s", "s". */
      unit?: string;
      /** 1-based index into `sources`. */
      source?: number;
    };

type DatasheetProps = {
  /** Unique on the page; prefixes the footnote anchors. */
  id: string;
  rows: DatasheetRow[];
  sources: DatasheetSource[];
  /** Read by screen readers as the table's name. */
  caption: string;
  className?: string;
};

/** Two-column spec table with superscript source markers and a sources list. */
export function Datasheet({ id, rows, sources, caption, className }: DatasheetProps) {
  const sourceId = (n: number) => `${id}-src-${n}`;
  let row = 0;

  return (
    <div className={className}>
      <table className="w-full border-collapse border-t-(length:--rule-ink) border-fg">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-fg">
            <th scope="col" className="label py-2 text-left font-normal text-muted">
              Parameter
            </th>
            <th scope="col" className="label py-2 text-right font-normal text-muted">
              Value
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            if ("group" in r) {
              return (
                <tr key={`g-${r.group}`}>
                  <th scope="colgroup" colSpan={2} className="label pt-4 pb-1.5 text-left font-medium text-fg">
                    {r.group}
                  </th>
                </tr>
              );
            }
            return (
              <tr
                key={r.label}
                className="motion-row border-b border-rule"
                style={{ "--row": row++ } as CSSProperties}
              >
                <th scope="row" className="py-1.5 pr-4 text-left align-baseline text-ui-sm font-normal">
                  {r.label}
                </th>
                <td className="py-1.5 text-right align-baseline font-mono text-mono whitespace-nowrap">
                  {r.value}
                  {r.unit ? <span className="ml-1 text-muted">{r.unit}</span> : null}
                  {r.source ? (
                    <sup className="ml-0.5 text-[0.625rem] leading-none">
                      <a
                        href={`#${sourceId(r.source)}`}
                        className="text-muted no-underline hover:text-fg hover:underline"
                        aria-label={`Source ${r.source}: ${sources[r.source - 1]?.name ?? ""}`}
                      >
                        {r.source}
                      </a>
                    </sup>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ol className="mt-3 space-y-1">
        {sources.map((s, i) => (
          <li
            // One source can appear twice with different as-of dates; the footnote number is unique.
            key={sourceId(i + 1)}
            id={sourceId(i + 1)}
            className="grid scroll-mt-24 grid-cols-[1.25rem_1fr] text-ui-sm text-muted target:text-fg"
          >
            <span className="font-mono text-mono-sm leading-[inherit]">{i + 1}</span>
            <span>
              {s.href ? (
                <a href={s.href} className="text-fg underline decoration-1 underline-offset-2 hover:decoration-2">
                  {s.name}
                </a>
              ) : (
                <span className="text-fg">{s.name}</span>
              )}
              , as of{" "}
              <time dateTime={s.asOf} className="font-mono text-mono-sm">
                {formatDate(s.asOf)}
              </time>
              {s.note ? `. ${s.note}` : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
