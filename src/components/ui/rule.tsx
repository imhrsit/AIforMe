import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { SectionLabel } from "./section-label";

type RuleProps = {
  /** `hair`: 1px hairline between rows. `ink`: 3px rule between sections. */
  weight?: "hair" | "ink";
  /** Margin label under the rule's left end, e.g. "§2 Pricing". */
  label?: ReactNode;
  /** Label under the right end, e.g. "FIG. 3". */
  aside?: ReactNode;
  /** Draw left to right on mount. Off under reduced motion. */
  animate?: boolean;
  className?: string;
};

export function Rule({ weight = "hair", label, aside, animate = true, className }: RuleProps) {
  const line = (
    <hr
      className={cn(
        "border-0",
        weight === "ink" ? "h-(--rule-ink) bg-fg" : "h-(--rule-hair) bg-rule",
        animate && "motion-draw",
        !label && !aside && className,
      )}
    />
  );

  if (!label && !aside) return line;

  return (
    <div className={className}>
      {line}
      <div className="mt-2 flex items-baseline justify-between gap-4">
        {label ? <SectionLabel tone="ink">{label}</SectionLabel> : <span />}
        {aside ? <SectionLabel>{aside}</SectionLabel> : null}
      </div>
    </div>
  );
}
