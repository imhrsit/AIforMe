import type { Edition } from "./design-tokens";

export const THEME_STORAGE_KEY = "edition";

export function isEdition(value: unknown): value is Edition {
  return value === "paper" || value === "night";
}

/** Saved choice, else the OS preference. Browser only. */
export function resolveEdition(): Edition {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (isEdition(saved)) return saved;
  } catch {
    // Storage blocked: fall through to the OS preference.
  }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "paper";
}

/**
 * Runs in <head> before first paint: a saved choice wins, otherwise the OS
 * preference. Keeps the night edition from flashing paper on load.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="paper"&&t!=="night"){t=matchMedia("(prefers-color-scheme: dark)").matches?"night":"paper"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
