"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

type SplitFlapNumberProps = {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** `plain` flips inline text; `board` sets each digit in an inverted flap cell. */
  variant?: "plain" | "board";
  className?: string;
};

/** Flaps each digit passes through before it settles. */
const FLAPS = 4;
const FLAP_MS = 40;
/** Delay between neighbouring digits, left to right. */
const STAGGER_MS = 30;

/**
 * A number that flips digit by digit into place on mount. Every character is
 * one mono cell wide, so the width is fixed before, during and after the
 * flip. The server renders the final value; reduced motion skips the flip.
 */
export function SplitFlapNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  variant = "plain",
  className,
}: SplitFlapNumberProps) {
  const text = `${prefix}${formatNumber(value, decimals)}${suffix}`;
  const [frame, setFrame] = useState<string | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const chars = [...text];
    const digits = chars.flatMap((c, i) => (/\d/.test(c) ? [i] : []));
    const total = (digits.length - 1) * STAGGER_MS + FLAPS * FLAP_MS;
    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= total) {
        setFrame(null);
        return;
      }
      setFrame(
        chars
          .map((c, i) => {
            const order = digits.indexOf(i);
            if (order < 0) return c;
            const flap = Math.max(0, Math.min(FLAPS, Math.floor((elapsed - order * STAGGER_MS) / FLAP_MS)));
            // Count up through the digits before the target, like a real board.
            return String((Number(c) - FLAPS + flap + 10) % 10);
          })
          .join(""),
      );
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text]);

  const shown = frame ?? text;
  const board = variant === "board";

  return (
    <span className={cn("inline-flex font-mono tabular", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className={cn("inline-flex", board && "gap-px")}>
        {[...shown].map((c, i) => {
          const isDigit = /\d/.test(text[i]);
          return (
            <span
              key={`${i}-${c}`}
              className={cn(
                "inline-block text-center",
                board && isDigit
                  ? "motion-flap relative w-[1.25ch] bg-fg text-bg after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-bg"
                  : "w-[1ch]",
                !board && isDigit && "motion-flap",
              )}
            >
              {c}
            </span>
          );
        })}
      </span>
    </span>
  );
}
