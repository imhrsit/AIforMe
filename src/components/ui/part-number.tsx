import { cn } from "@/lib/cn";

type PartNumberProps = {
  /** Model slug in `provider/model` form, e.g. `anthropic/claude-sonnet-5-5`. */
  slug: string;
  size?: "sm" | "md";
  className?: string;
};

/** A model slug set like a component part number: mono, boxed in 1px ink. */
export function PartNumber({ slug, size = "md", className }: PartNumberProps) {
  const cut = slug.indexOf("/");
  const vendor = cut > 0 ? slug.slice(0, cut + 1) : "";
  const part = cut > 0 ? slug.slice(cut + 1) : slug;

  return (
    <code
      className={cn(
        "inline-flex items-baseline whitespace-nowrap border border-fg font-mono leading-none",
        size === "sm" ? "px-1 py-0.5 text-mono-sm" : "px-1.5 py-1 text-mono",
        className,
      )}
    >
      {vendor ? <span className="text-muted">{vendor}</span> : null}
      <span className="font-medium text-fg">{part}</span>
    </code>
  );
}
