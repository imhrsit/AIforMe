"use client";

import { useEffect } from "react";

import { compareStore } from "./compare-store";

const TYPING = "input, textarea, select, [contenteditable='true'], [role='combobox']";

/**
 * Site-wide keys:
 * - "/" focuses the page's search target, marked with data-slash-target.
 * - "c" adds the focused model (inside an element with data-model-slug) to compare.
 * Cmd/Ctrl+K belongs to the command palette.
 */
export function Shortcuts() {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(TYPING)) return;

      if (event.key === "/") {
        const search = document.querySelector<HTMLElement>("[data-slash-target]");
        if (!search) return;
        event.preventDefault();
        search.focus();
        search.scrollIntoView({ block: "center" });
      } else if (event.key === "c") {
        const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-model-slug]");
        if (!row?.dataset.modelSlug) return;
        event.preventDefault();
        compareStore.add({ slug: row.dataset.modelSlug, name: row.dataset.modelName ?? row.dataset.modelSlug });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return null;
}
