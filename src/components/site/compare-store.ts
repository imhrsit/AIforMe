/**
 * The compare tray's contents: up to three models, kept in localStorage so
 * the tray survives navigation and reloads. Browser only; components read
 * it through useCompare(), which renders an empty tray on the server.
 */
import { useSyncExternalStore } from "react";

import { trackEvent } from "@/lib/analytics";

export type CompareItem = { slug: string; name: string };

export const COMPARE_MAX = 3;
const KEY = "compare";
const EMPTY: CompareItem[] = [];

let items: CompareItem[] = EMPTY;
let message = "";
let loaded = false;
const listeners = new Set<() => void>();

function isItem(value: unknown): value is CompareItem {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as CompareItem).slug === "string" &&
    typeof (value as CompareItem).name === "string"
  );
}

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    items = Array.isArray(parsed) ? parsed.filter(isItem).slice(0, COMPARE_MAX) : EMPTY;
  } catch {
    items = EMPTY;
  }
}

function commit(next: CompareItem[], note: string) {
  items = next;
  message = note;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: the tray lasts for this page view.
  }
  listeners.forEach((l) => l());
}

export const compareStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== KEY) return;
      loaded = false;
      load();
      listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
  getSnapshot(): CompareItem[] {
    load();
    return items;
  },
  getServerSnapshot(): CompareItem[] {
    return EMPTY;
  },
  getMessage(): string {
    return message;
  },
  add(item: CompareItem) {
    load();
    if (items.some((i) => i.slug === item.slug)) {
      commit(items, `${item.name} is already in compare.`);
    } else if (items.length >= COMPARE_MAX) {
      commit(items, `Compare holds ${COMPARE_MAX} models. Remove one to add ${item.name}.`);
    } else {
      const next = [...items, item];
      commit(next, `Added ${item.name} to compare, ${next.length} of ${COMPARE_MAX}.`);
      trackEvent("Compare add", { model: item.slug });
    }
  },
  remove(slug: string) {
    load();
    const gone = items.find((i) => i.slug === slug);
    commit(
      items.filter((i) => i.slug !== slug),
      gone ? `Removed ${gone.name} from compare.` : "",
    );
  },
  clear() {
    commit(EMPTY, "Compare cleared.");
  },
};

export function useCompare(): CompareItem[] {
  return useSyncExternalStore(compareStore.subscribe, compareStore.getSnapshot, compareStore.getServerSnapshot);
}

export function useCompareMessage(): string {
  return useSyncExternalStore(compareStore.subscribe, compareStore.getMessage, () => "");
}

export function compareHref(list: { slug: string }[]): string {
  return list.length ? `/compare?models=${list.map((i) => encodeURIComponent(i.slug)).join(",")}` : "/compare";
}
