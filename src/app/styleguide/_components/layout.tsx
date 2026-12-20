import type { ReactNode } from "react";

import { Rule } from "@/components/ui/rule";
import { cn } from "@/lib/cn";
import { EDITIONS, type Edition } from "@/lib/design-tokens";

/** The 12-column grid: 4 columns on phones, 12 from md up. */
export const GRID = "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6";

const COLUMNS = Array.from({ length: 12 }, (_, i) => i + 1);

/** Dashed column guides behind the page, numbered along the top. */
export function GridOverlay() {
  return (
    <div aria-hidden className={cn(GRID, "pointer-events-none absolute inset-y-0 inset-x-4 md:inset-x-8")}>
      {COLUMNS.map((n) => (
        <div key={n} className={cn("border-x border-dashed border-rule", n > 4 && "hidden md:block")}>
          <span className="label block pt-14 pl-1 text-muted">{String(n).padStart(2, "0")}</span>
        </div>
      ))}
    </div>
  );
}

type SectionProps = {
  id: string;
  n: number;
  title: string;
  file?: string;
  children: ReactNode;
  summary: ReactNode;
};

export function Section({ id, n, title, file, summary, children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-20 scroll-mt-6">
      <Rule weight="ink" />
      <div className={cn(GRID, "mt-2 gap-y-2")}>
        <h2 id={`${id}-title`} className="label col-span-4 text-fg md:col-span-3">
          §{n} {title}
        </h2>
        <p className="col-span-4 max-w-[62ch] text-ui-sm md:col-span-6">{summary}</p>
        {file ? (
          <p className="col-span-4 font-mono text-mono-sm break-all text-muted md:col-span-3 md:text-right">{file}</p>
        ) : null}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

type PlatesProps = {
  /** Figure number; plates are lettered A (paper) and B (night). */
  fig: number;
  /** `split`: side by side from md up. `stack`: full width, one above the other. */
  layout?: "split" | "stack";
  children: (edition: Edition) => ReactNode;
};

/** Prints a specimen twice, once per edition, each in its own data-theme scope. */
export function Plates({ fig, layout = "split", children }: PlatesProps) {
  return (
    <div className={cn(GRID, "gap-y-4")}>
      {(Object.keys(EDITIONS) as Edition[]).map((edition, i) => (
        <figure
          key={edition}
          data-theme={edition}
          className={cn(
            "m-0 min-w-0 border border-rule bg-bg p-4 text-fg md:p-6",
            layout === "split" ? "col-span-4 md:col-span-6" : "col-span-4 md:col-span-12",
          )}
        >
          <figcaption className="label mb-5 flex justify-between gap-4 text-muted">
            <span>
              Fig. {fig}
              {i === 0 ? "A" : "B"}
            </span>
            <span>{EDITIONS[edition].label}</span>
          </figcaption>
          {children(edition)}
        </figure>
      ))}
    </div>
  );
}
