import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

const HEADLINE_SIZE = {
  lg: "text-d1",
  md: "text-d2",
  sm: "text-d3",
} as const;

type VerdictProps = {
  /** Small line above the headline: "The pick", "Runner-up", "Budget pick". */
  kicker?: string;
  headline: ReactNode;
  /** One line under the headline. */
  deck: ReactNode;
  /** ISO date of the data behind the verdict. */
  updated: string;
  source: { name: string; href?: string };
  size?: keyof typeof HEADLINE_SIZE;
  as?: "h1" | "h2" | "h3";
  className?: string;
  children?: ReactNode;
};

/** The verdict set as a newspaper headline: kicker, serif headline, deck, byline. */
export function Verdict({
  kicker = "The pick",
  headline,
  deck,
  updated,
  source,
  size = "md",
  as: Heading = "h2",
  className,
  children,
}: VerdictProps) {
  return (
    <article className={cn("border-t-(length:--rule-ink) border-signal pt-3", className)}>
      <p className="label flex items-center gap-2 text-fg">
        <span aria-hidden className="size-2 bg-signal" />
        {kicker}
      </p>
      <Heading className={cn("mt-3 font-serif font-normal text-balance", HEADLINE_SIZE[size])}>{headline}</Heading>
      <p className="mt-3 max-w-[62ch] text-ui text-pretty">{deck}</p>
      {children ? <div className="mt-4">{children}</div> : null}
      <p className="label mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t border-rule pt-2 text-muted">
        <span>
          Updated{" "}
          <time dateTime={updated} className="text-fg">
            {formatDate(updated)}
          </time>
        </span>
        <span aria-hidden>·</span>
        <span>
          Data{" "}
          {source.href ? (
            <a href={source.href} className="text-fg underline decoration-1 underline-offset-2 hover:decoration-2">
              {source.name}
            </a>
          ) : (
            <span className="text-fg">{source.name}</span>
          )}
        </span>
      </p>
    </article>
  );
}
