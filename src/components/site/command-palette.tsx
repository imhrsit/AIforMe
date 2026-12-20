"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import { searchPalette, type PaletteItem } from "@/lib/palette-search";

import { compareHref, useCompare } from "./compare-store";

const OPEN_EVENT = "palette:open";

/** Opens the command palette from anywhere, e.g. a header button. */
export function openPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * Cmd/Ctrl+K: jump to any task, any model, or compare. A modal <dialog>, so
 * focus is trapped, Esc closes and focus returns to where it was. The input
 * is an editable combobox driving a grouped listbox.
 */
export function CommandPalette({ items }: { items: PaletteItem[] }) {
  const router = useRouter();
  const tray = useCompare();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const all = useMemo<PaletteItem[]>(
    () => [
      ...items,
      {
        id: "go-compare",
        group: "Go to",
        label: tray.length ? `Compare ${tray.map((t) => t.name).join(", ")}` : "Compare models",
        detail: tray.length ? `${tray.length} in tray` : "/compare",
        keywords: "compare side by side versus vs",
        href: compareHref(tray),
      },
    ],
    [items, tray],
  );

  const results = useMemo(() => searchPalette(all, query).slice(0, 40), [all, query]);

  // Group in order of each group's best result.
  const groups = useMemo(() => {
    const order: PaletteItem["group"][] = [];
    for (const r of results) if (!order.includes(r.group)) order.push(r.group);
    return order.map((g) => ({ name: g, items: results.filter((r) => r.group === g) }));
  }, [results]);
  const flat = groups.flatMap((g) => g.items);

  useEffect(() => {
    function show() {
      const el = dialog.current;
      if (!el || el.open) return;
      setQuery("");
      setActive(0);
      el.showModal();
      input.current?.focus();
    }
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else show();
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, show);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, show);
    };
  }, []);

  useEffect(() => {
    document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  function go(item: PaletteItem | undefined) {
    if (!item) return;
    dialog.current?.close();
    router.push(item.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const last = flat.length - 1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((a) => (a >= last ? 0 : a + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((a) => (a <= 0 ? last : a - 1));
    } else if (event.key === "Home" && event.ctrlKey) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && event.ctrlKey) {
      event.preventDefault();
      setActive(last);
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(flat[active]);
    }
  }

  let index = -1;

  return (
    <dialog
      ref={dialog}
      aria-label="Jump to a task, model or compare"
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
      className="palette m-0 mx-auto mt-[12vh] w-[min(40rem,calc(100vw-2rem))] max-w-none border border-fg border-t-(length:--rule-ink) bg-bg p-0 text-fg"
    >
      <div className="flex items-center gap-3 border-b border-fg px-4">
        <span aria-hidden className="label text-muted">
          Jump to
        </span>
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={flat[active] ? `${id}-opt-${active}` : undefined}
          aria-label="Search tasks, models and pages"
          placeholder="Task, model or provider"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-12 min-w-0 flex-1 bg-transparent font-sans text-ui text-fg outline-none placeholder:text-muted"
        />
        <Kbd>Esc</Kbd>
      </div>
      <div id={`${id}-list`} role="listbox" aria-label="Results" className="max-h-[60vh] overflow-y-auto py-1">
        {groups.map((g) => (
          <div key={g.name} role="group" aria-labelledby={`${id}-g-${g.name.replace(/\s/g, "")}`}>
            <div
              id={`${id}-g-${g.name.replace(/\s/g, "")}`}
              role="presentation"
              className="label px-4 pt-3 pb-1 text-muted"
            >
              {g.name}
            </div>
            {g.items.map((item) => {
              index += 1;
              const i = index;
              return (
                <div
                  key={item.id}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => {
                    if (i !== active) setActive(i);
                  }}
                  onClick={() => go(item)}
                  className={cn(
                    "flex cursor-pointer items-baseline justify-between gap-6 px-4 py-2",
                    i === active && "bg-fg text-bg",
                  )}
                >
                  <span className="min-w-0 truncate text-ui">{item.label}</span>
                  {item.detail ? (
                    <span className={cn("shrink-0 font-mono text-mono-sm", i === active ? "text-bg" : "text-muted")}>
                      {item.detail}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
        {flat.length === 0 ? (
          <p className="px-4 py-4 font-mono text-mono-sm text-muted">Nothing matches &ldquo;{query}&rdquo;.</p>
        ) : null}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-rule px-4 py-2 text-ui-sm text-muted">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> move
        </span>
        <span className="flex items-center gap-1">
          <Kbd>Enter</Kbd> open
        </span>
      </p>
    </dialog>
  );
}

/** Header button that opens the palette, with its shortcut. */
export function PaletteButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={openPalette}
      className={cn("inline-flex cursor-pointer items-center gap-1 text-ui-sm text-muted hover:text-fg", className)}
    >
      <Kbd>⌘</Kbd>
      <Kbd>K</Kbd>
      <span className="sr-only">or</span>
      <span aria-hidden>/</span>
      <Kbd>Ctrl</Kbd>
      <Kbd>K</Kbd>
      <span className="ml-1">Jump to</span>
    </button>
  );
}
