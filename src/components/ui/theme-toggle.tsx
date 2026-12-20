"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

import { cn } from "@/lib/cn";
import { EDITIONS, type Edition } from "@/lib/design-tokens";
import { isEdition, resolveEdition, THEME_STORAGE_KEY } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getSnapshot(): Edition | null {
  const value = document.documentElement.getAttribute("data-theme");
  return isEdition(value) ? value : null;
}

function getServerSnapshot(): Edition | null {
  return null;
}

function choose(edition: Edition) {
  document.documentElement.setAttribute("data-theme", edition);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, edition);
  } catch {
    // Storage blocked: the choice lasts for this page view.
  }
}

/** Switches the page between the paper and night editions. */
export function ThemeToggle({ className }: { className?: string }) {
  const edition = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // The inline script in <head> sets data-theme before paint. React's dev
  // remount can clear it, so put it back. A no-op in production.
  useLayoutEffect(() => {
    if (!getSnapshot()) document.documentElement.setAttribute("data-theme", resolveEdition());
  }, []);

  return (
    <div role="group" aria-label="Edition" className={cn("inline-flex border border-fg", className)}>
      {(Object.keys(EDITIONS) as Edition[]).map((e) => (
        <button
          key={e}
          type="button"
          aria-pressed={edition === e}
          onClick={() => choose(e)}
          className={cn(
            "label h-7 cursor-pointer px-2.5 transition-colors duration-(--dur-fast)",
            edition === e ? "bg-fg text-bg" : "text-fg hover:underline",
          )}
        >
          {e === "paper" ? "Paper" : "Night"}
        </button>
      ))}
    </div>
  );
}
