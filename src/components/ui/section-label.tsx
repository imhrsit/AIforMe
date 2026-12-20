import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

type SectionLabelProps = {
  children: ReactNode;
  as?: "span" | "p" | "div" | "h2" | "h3" | "h4" | "dt" | "figcaption";
  /** Graphite by default; ink when the label carries the meaning. */
  tone?: "muted" | "ink";
  className?: string;
  id?: string;
};

/** Small-caps mono margin label: "FIG. 1", "§2 PRICING". */
export function SectionLabel({ children, as: Tag = "span", tone = "muted", className, id }: SectionLabelProps) {
  return (
    <Tag id={id} className={cn("label block", tone === "muted" ? "text-muted" : "text-fg", className)}>
      {children}
    </Tag>
  );
}
