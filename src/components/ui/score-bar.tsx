import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

type ScoreBarProps = {
  /** 0 to `max`. */
  value: number;
  max?: number;
  label?: ReactNode;
  /** Draws the bar in the signal colour. Only the top value in a group gets it. */
  top?: boolean;
  decimals?: number;
  className?: string;
  style?: CSSProperties;
};

/** Thin bar with the number in mono beside it. */
export function ScoreBar({ value, max = 100, label, top = false, decimals = 1, className, style }: ScoreBarProps) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));

  return (
    <div
      className={cn(
        "grid items-center gap-x-3",
        label ? "grid-cols-[minmax(0,11rem)_minmax(3rem,1fr)_3.5rem]" : "grid-cols-[minmax(3rem,1fr)_3.5rem]",
        className,
      )}
      style={style}
    >
      {label ? <div className="min-w-0 truncate text-ui-sm">{label}</div> : null}
      <div className="relative h-1 bg-rule" aria-hidden>
        <div
          className={cn("motion-draw absolute inset-y-0 left-0", top ? "bg-signal" : "bg-fg")}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="text-right font-mono text-mono">
        {formatNumber(value, decimals)}
        {top ? <span className="sr-only"> (highest)</span> : null}
      </div>
    </div>
  );
}

type ScoreBarGroupProps = {
  items: { key: string; label: ReactNode; value: number }[];
  max?: number;
  decimals?: number;
  /** Shown above the bars, e.g. "SWE-bench Verified, % resolved". */
  caption?: ReactNode;
  className?: string;
};

/** A set of ScoreBars where the highest value (ties included) takes the signal colour. */
export function ScoreBarGroup({ items, max = 100, decimals = 1, caption, className }: ScoreBarGroupProps) {
  const best = Math.max(...items.map((item) => item.value));

  return (
    <figure className={className}>
      {caption ? <figcaption className="label mb-3 text-muted">{caption}</figcaption> : null}
      <ol className="space-y-2">
        {items.map((item, i) => (
          <li key={item.key}>
            <ScoreBar
              value={item.value}
              max={max}
              label={item.label}
              top={item.value === best}
              decimals={decimals}
              className="motion-row"
              style={{ "--row": i } as CSSProperties}
            />
          </li>
        ))}
      </ol>
    </figure>
  );
}
