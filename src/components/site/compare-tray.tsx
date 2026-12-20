"use client";

import Link from "next/link";
import { useEffect } from "react";

import { buttonClasses } from "@/components/ui/button";
import { PartNumber } from "@/components/ui/part-number";
import { cn } from "@/lib/cn";

import { COMPARE_MAX, compareHref, compareStore, useCompare, useCompareMessage } from "./compare-store";

/** Thin bar fixed to the bottom of every page while it holds a model. */
export function CompareTray() {
  const items = useCompare();
  const message = useCompareMessage();

  // Pad the page so the tray never covers the last line of content.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-tray", items.length > 0);
  }, [items.length]);

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
      {items.length > 0 ? (
        <div
          role="region"
          aria-label="Compare tray"
          className="motion-row fixed inset-x-0 bottom-0 z-40 border-t-(length:--rule-ink) border-fg bg-bg"
        >
          <div className="mx-auto flex h-12 max-w-[90rem] items-center gap-3 overflow-x-auto px-4 md:px-8">
            <span className="label shrink-0 text-fg">
              Compare {items.length}/{COMPARE_MAX}
            </span>
            <ul className="flex shrink-0 items-center gap-3">
              {items.map((item) => (
                <li key={item.slug} className="flex items-center gap-1">
                  <PartNumber slug={item.slug} size="sm" />
                  <button
                    type="button"
                    onClick={() => compareStore.remove(item.slug)}
                    aria-label={`Remove ${item.name} from compare`}
                    className="cursor-pointer px-1 font-mono text-mono text-muted hover:text-fg"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => compareStore.clear()}
              className={cn(buttonClasses("text"), "h-8 shrink-0")}
            >
              Clear
            </button>
            <Link href={compareHref(items)} className={cn(buttonClasses("solid"), "h-8 shrink-0 px-3")}>
              Compare
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** "+ Compare" for a single model; shows when it's already in the tray. */
export function AddToCompare({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const items = useCompare();
  const inTray = items.some((i) => i.slug === slug);
  return (
    <button
      type="button"
      onClick={() => (inTray ? compareStore.remove(slug) : compareStore.add({ slug, name }))}
      aria-pressed={inTray}
      aria-label={inTray ? `Remove ${name} from compare` : `Add ${name} to compare`}
      className={cn(
        "label h-7 cursor-pointer whitespace-nowrap underline-offset-2 hover:underline",
        inTray ? "text-fg" : "text-muted",
        className,
      )}
    >
      {inTray ? "■ In compare" : "+ Compare"}
    </button>
  );
}
