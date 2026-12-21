"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

export type SentenceOption = {
  value: string;
  label: string;
  /** Right-aligned mono detail, e.g. a count or a price. */
  detail?: string;
  /** Options with the same group are listed under one heading. */
  group?: string;
  /** Extra words the filter matches, e.g. a task's full name. */
  keywords?: string;
};

type SentenceSelectProps = {
  options: SentenceOption[];
  /** What this slot chooses, e.g. "Task". Titles the phone sheet. */
  label: string;
  /**
   * The name a screen reader announces, when the sentence around the slot
   * says more than `label`, e.g. "I need to". Defaults to `label`.
   */
  accessibleName?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Typing filters the list instead of jumping through it. */
  filterable?: boolean;
  /** id for the trigger, so a shortcut can focus it. */
  triggerId?: string;
  /** "/" focuses this slot (see the site-wide Shortcuts). */
  slashTarget?: boolean;
  /** Submits the value with a surrounding form. */
  name?: string;
  className?: string;
};

const PAGE = 10;

/**
 * An inline dropdown that sits inside a sentence. Implements the WAI-ARIA
 * select-only combobox: focus stays on the trigger and the active option is
 * tracked with aria-activedescendant. Built from spans so it can live in a
 * <p> and wrap with the sentence. Below 640px the list opens as a
 * full-width bottom sheet.
 */
export function SentenceSelect({
  options,
  label,
  accessibleName,
  value,
  defaultValue,
  onChange,
  filterable = false,
  triggerId,
  slashTarget = false,
  name,
  className,
}: SentenceSelectProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-opt-${i}`;

  const [internal, setInternal] = useState(defaultValue ?? options[0]?.value);
  const selected = value ?? internal;
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === selected),
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(selectedIndex);
  const typeahead = useRef({ text: "", timer: 0 });

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? options.filter((o) => [o.label, o.group, o.keywords, o.detail].join(" ").toLowerCase().includes(needle))
    : options;
  const activeOption = open ? visible[active] : undefined;

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id, query]);

  function show(index = selectedIndex, initialQuery = "") {
    setQuery(initialQuery);
    setActive(index);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setQuery("");
  }

  function commit(index: number) {
    const option = visible[index];
    close();
    if (!option) return;
    if (value === undefined) setInternal(option.value);
    if (option.value !== selected) onChange?.(option.value);
  }

  /** Type-ahead for unfiltered lists: repeated letters cycle, longer strings match a prefix. */
  function jump(key: string): number {
    const state = typeahead.current;
    window.clearTimeout(state.timer);
    state.text += key.toLowerCase();
    state.timer = window.setTimeout(() => {
      state.text = "";
    }, 500);

    const text = state.text;
    const cycling = text.length > 1 && [...text].every((c) => c === text[0]);
    const prefix = cycling ? text[0] : text;
    const from = open ? active : selectedIndex;
    const offset = prefix.length === 1 ? 1 : 0;
    for (let k = 0; k < options.length; k++) {
      const i = (from + offset + k) % options.length;
      if (options[i].label.toLowerCase().startsWith(prefix)) return i;
    }
    return -1;
  }

  function onKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const last = visible.length - 1;
    const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;

    if (!open) {
      switch (event.key) {
        case "ArrowDown":
        case "ArrowUp":
        case "Enter":
        case " ":
          event.preventDefault();
          show();
          return;
        case "Home":
          event.preventDefault();
          show(0);
          return;
        case "End":
          event.preventDefault();
          show(options.length - 1);
          return;
      }
      if (printable && filterable) {
        event.preventDefault();
        show(0, event.key);
      } else if (printable) {
        const i = jump(event.key);
        if (i >= 0) show(i);
      }
      return;
    }

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((a) => Math.min(last, a + 1));
        return;
      case "ArrowUp":
        event.preventDefault();
        if (event.altKey) commit(active);
        else setActive((a) => Math.max(0, a - 1));
        return;
      case "Home":
        event.preventDefault();
        setActive(0);
        return;
      case "End":
        event.preventDefault();
        setActive(last);
        return;
      case "PageDown":
        event.preventDefault();
        setActive((a) => Math.min(last, a + PAGE));
        return;
      case "PageUp":
        event.preventDefault();
        setActive((a) => Math.max(0, a - PAGE));
        return;
      case "Enter":
        event.preventDefault();
        commit(active);
        return;
      case "Escape":
        event.preventDefault();
        // First Escape clears a filter, the second closes.
        if (query) {
          setQuery("");
          setActive(selectedIndex);
        } else {
          close();
        }
        return;
      case "Tab":
        // Select and let focus move on.
        commit(active);
        return;
      case "Backspace":
        if (filterable) {
          event.preventDefault();
          setQuery((q) => q.slice(0, -1));
          setActive(0);
        }
        return;
      case " ":
        event.preventDefault();
        if (filterable && query) {
          setQuery((q) => q + " ");
        } else if (!filterable && typeahead.current.text) {
          // Mid type-ahead, a space is part of the query ("long d…").
          const i = jump(" ");
          if (i >= 0) setActive(i);
        } else {
          commit(active);
        }
        return;
    }
    if (printable && filterable) {
      event.preventDefault();
      setQuery((q) => q + event.key);
      setActive(0);
    } else if (printable) {
      const i = jump(event.key);
      if (i >= 0) setActive(i);
    }
  }

  // Consecutive options with the same group render under one heading.
  const groups: { name: string; items: { option: SentenceOption; index: number }[] }[] = [];
  visible.forEach((option, index) => {
    const name = option.group ?? "";
    const last = groups[groups.length - 1];
    if (last && last.name === name) last.items.push({ option, index });
    else groups.push({ name, items: [{ option, index }] });
  });

  const renderOption = ({ option, index }: { option: SentenceOption; index: number }) => {
    const isActive = index === active;
    const isSelected = option.value === selected;
    return (
      <span
        key={option.value}
        id={optionId(index)}
        role="option"
        aria-selected={isActive}
        onClick={() => commit(index)}
        onMouseMove={() => {
          if (!isActive) setActive(index);
        }}
        className={cn(
          "flex cursor-pointer items-baseline justify-between gap-6 px-4 py-3 leading-snug sm:px-3 sm:py-1.5",
          isActive && "bg-fg text-bg",
        )}
      >
        <span className="flex items-baseline gap-2">
          <span aria-hidden className="w-2 shrink-0 font-mono text-mono-sm">
            {isSelected ? "■" : ""}
          </span>
          {option.label}
        </span>
        {option.detail ? (
          <span className={cn("shrink-0 font-mono text-mono-sm", isActive ? "text-bg" : "text-muted")}>
            {option.detail}
          </span>
        ) : null}
      </span>
    );
  };

  return (
    <span className={cn("relative", className)}>
      <span id={labelId} className="sr-only">
        {accessibleName ?? label}
      </span>
      <span id={hintId} className="sr-only">
        {filterable
          ? "Press Enter or Down to open. Type to filter, arrows to move, Enter to choose, Escape to close."
          : "Press Enter or Down to open. Arrows or the first letter to move, Enter to choose, Escape to close."}
      </span>
      <span
        id={triggerId}
        data-slash-target={slashTarget || undefined}
        role="combobox"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-describedby={hintId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={activeOption ? optionId(active) : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKeyDown}
        onBlur={close}
        className="cursor-pointer underline decoration-fg decoration-2 underline-offset-[0.14em] [text-decoration-skip-ink:none] select-none box-decoration-clone"
      >
        {options[selectedIndex]?.label}
        <span aria-hidden className="ml-[0.2em] inline-block align-middle font-mono text-[0.4em] leading-none no-underline">
          {open ? "▲" : "▼"}
        </span>
      </span>

      {/* Phones: a bottom sheet. From 640px: a popover under the slot. */}
      <span
        hidden={!open}
        onMouseDown={(event) => event.preventDefault()}
        className="motion-row fixed inset-x-0 bottom-0 z-50 block border-t-(length:--rule-ink) border-fg bg-bg font-sans text-ui font-normal tracking-normal text-fg not-italic sm:absolute sm:inset-x-auto sm:top-full sm:bottom-auto sm:left-0 sm:mt-2 sm:w-max sm:max-w-[min(26rem,calc(100vw-2rem))] sm:min-w-64 sm:border"
      >
        <span className="flex items-center justify-between border-b border-rule px-4 py-2 sm:hidden">
          <span className="label text-muted">{label}</span>
          <button type="button" tabIndex={-1} onClick={close} className="label cursor-pointer py-1 underline underline-offset-2">
            Close
          </button>
        </span>
        {filterable ? (
          <span className="flex justify-between gap-4 border-b border-rule px-4 py-2 font-mono text-mono-sm text-muted sm:px-3">
            {query ? (
              <>
                <span>
                  Filter <span className="text-fg">{query}</span>
                  <span aria-hidden className="text-fg">
                    _
                  </span>
                </span>
                <span>
                  {visible.length} of {options.length}
                </span>
              </>
            ) : (
              <span>Type to filter</span>
            )}
          </span>
        ) : null}
        <span
          role="listbox"
          id={listId}
          aria-labelledby={labelId}
          tabIndex={-1}
          className="block max-h-[60dvh] overflow-y-auto py-1 sm:max-h-80"
        >
          {groups.map((g, gi) =>
            g.name ? (
              <span key={g.name} role="group" aria-labelledby={`${id}-g${gi}`} className="block">
                <span
                  id={`${id}-g${gi}`}
                  role="presentation"
                  className="label block px-4 pt-3 pb-1 text-muted sm:px-3"
                >
                  {g.name}
                </span>
                {g.items.map(renderOption)}
              </span>
            ) : (
              g.items.map(renderOption)
            ),
          )}
          {visible.length === 0 ? (
            <span className="block px-4 py-3 font-mono text-mono-sm text-muted sm:px-3">
              No match for &ldquo;{query}&rdquo;.
            </span>
          ) : null}
        </span>
      </span>

      <span aria-live="polite" className="sr-only">
        {open && needle ? `${visible.length} ${visible.length === 1 ? "result" : "results"}` : ""}
      </span>
      {name ? <input type="hidden" name={name} value={selected ?? ""} /> : null}
    </span>
  );
}
