"use client";

import { useState, type CSSProperties } from "react";

import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

import { PartNumber } from "./part-number";

export type TickerItem = {
  id: string;
  kind: "launch" | "price";
  slug: string;
  /** Short line, e.g. "1M ctx, open weights" or "$0.40 → $0.30 in". */
  text: string;
  /** Price moves only. Cuts are marked green. */
  direction?: "down" | "up";
  /** ISO date. */
  at: string;
};

type TickerProps = {
  items: TickerItem[];
  label?: string;
  /** Seconds per item for one pass of the tape. */
  secondsPerItem?: number;
  className?: string;
};

/**
 * Ticker tape of launches and price changes. Pauses on hover, on focus and
 * with the Pause button (WCAG 2.2.2). Under reduced motion it stands still
 * as one row you scroll sideways, and the button is hidden.
 */
export function Ticker({ items, label = "Tape", secondsPerItem = 5, className }: TickerProps) {
  const [paused, setPaused] = useState(false);

  return (
    <section
      aria-label="Model launches and price changes"
      className={cn("ticker flex items-stretch border-y border-fg", className)}
      data-paused={paused || undefined}
    >
      <div className="label flex shrink-0 items-center gap-2 border-r border-fg px-3 text-fg">
        <span aria-hidden className="motion-live size-1.5 bg-signal" />
        {label}
      </div>

      {/* Focusable so the tape pauses for keyboard users and, under reduced motion, scrolls sideways. */}
      <div className="ticker-viewport relative min-w-0 flex-1 overflow-hidden" tabIndex={0} role="group" aria-label="Tape items">
        <div
          className="ticker-track flex w-max"
          style={{ "--tape-duration": `${items.length * secondsPerItem}s` } as CSSProperties}
        >
          <TapeList items={items} />
          <TapeList items={items} duplicate />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        className="ticker-pause label shrink-0 cursor-pointer border-l border-fg px-3 text-fg hover:bg-fg hover:text-bg"
      >
        {paused ? "Play" : "Pause"}
      </button>
    </section>
  );
}

function TapeList({ items, duplicate = false }: { items: TickerItem[]; duplicate?: boolean }) {
  return (
    <ul className={cn("flex shrink-0", duplicate && "ticker-duplicate")} aria-hidden={duplicate || undefined}>
      {items.map((item) => (
        <li key={item.id} className="flex h-9 items-center gap-2.5 border-r border-rule px-4 whitespace-nowrap">
          {item.kind === "launch" ? (
            <span className="label border border-signal px-1 py-0.5 text-fg">New</span>
          ) : (
            <span className="label flex items-center gap-1 text-muted">
              Price
              <span aria-hidden className={item.direction === "down" ? "text-good" : "text-fg"}>
                {item.direction === "down" ? "▼" : "▲"}
              </span>
              <span className="sr-only">{item.direction === "down" ? "cut" : "rise"}</span>
            </span>
          )}
          <PartNumber slug={item.slug} size="sm" />
          <span className="font-mono text-mono-sm">{item.text}</span>
          <time dateTime={item.at} className="font-mono text-mono-sm text-muted">
            {formatDate(item.at)}
          </time>
        </li>
      ))}
    </ul>
  );
}
