"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

export type SentenceOption = {
  value: string;
  label: string;
  /** Right-aligned mono detail, e.g. a count or a price. */
  detail?: string;
};

type SentenceSelectProps = {
  options: SentenceOption[];
  /** What this slot chooses, e.g. "Task". Read as the control's name. */
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Submits the value with a surrounding form. */
  name?: string;
  className?: string;
};

const PAGE = 10;

/**
 * An inline dropdown that sits inside a sentence. Implements the WAI-ARIA
 * select-only combobox: focus stays on the trigger and the active option is
 * tracked with aria-activedescendant. Built from spans so it can live in a <p>.
 */
export function SentenceSelect({
  options,
  label,
  value,
  defaultValue,
  onChange,
  name,
  className,
}: SentenceSelectProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-opt-${i}`;

  const [internal, setInternal] = useState(defaultValue ?? options[0]?.value);
  const selected = value ?? internal;
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === selected),
  );

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const typeahead = useRef({ text: "", timer: 0 });

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  function show(index = selectedIndex) {
    setActive(index);
    setOpen(true);
  }

  function commit(index: number) {
    const option = options[index];
    setOpen(false);
    if (!option) return;
    if (value === undefined) setInternal(option.value);
    if (option.value !== selected) onChange?.(option.value);
  }

  /** Type-ahead: repeated single letters cycle, longer strings match a prefix. */
  function match(key: string): number {
    const state = typeahead.current;
    window.clearTimeout(state.timer);
    state.text += key.toLowerCase();
    state.timer = window.setTimeout(() => {
      state.text = "";
    }, 500);

    const query = state.text;
    const cycling = query.length > 1 && [...query].every((c) => c === query[0]);
    const needle = cycling ? query[0] : query;
    const from = open ? active : selectedIndex;
    const offset = needle.length === 1 ? 1 : 0;
    for (let k = 0; k < options.length; k++) {
      const i = (from + offset + k) % options.length;
      if (options[i].label.toLowerCase().startsWith(needle)) return i;
    }
    return -1;
  }

  function onKeyDown(event: KeyboardEvent<HTMLSpanElement>) {
    const last = options.length - 1;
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
          show(last);
          return;
      }
      if (printable) {
        const i = match(event.key);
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
      case " ": {
        event.preventDefault();
        // Mid type-ahead, a space is part of the query ("long d…").
        if (typeahead.current.text) {
          const i = match(" ");
          if (i >= 0) setActive(i);
        } else {
          commit(active);
        }
        return;
      }
      case "Escape":
        event.preventDefault();
        setOpen(false);
        return;
      case "Tab":
        // Select and let focus move on.
        commit(active);
        return;
    }
    if (printable) {
      const i = match(event.key);
      if (i >= 0) setActive(i);
    }
  }

  return (
    <span className={cn("relative inline-block", className)}>
      <span id={labelId} className="sr-only">
        {label}
      </span>
      <span
        role="combobox"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? optionId(active) : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className="cursor-pointer border-b-2 border-fg whitespace-nowrap select-none"
      >
        {options[selectedIndex]?.label}
        <span aria-hidden className="ml-[0.2em] inline-block align-middle font-mono text-[0.45em] leading-none">
          {open ? "▲" : "▼"}
        </span>
      </span>

      <span
        role="listbox"
        id={listId}
        aria-labelledby={labelId}
        tabIndex={-1}
        hidden={!open}
        onMouseDown={(event) => event.preventDefault()}
        className="motion-row absolute top-full left-0 z-30 mt-2 block max-h-72 w-max max-w-[min(22rem,calc(100vw-2rem))] min-w-56 overflow-y-auto border border-fg bg-bg py-1 font-sans text-ui font-normal tracking-normal text-fg not-italic"
      >
        {options.map((option, i) => (
          <span
            key={option.value}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            onClick={() => commit(i)}
            onMouseMove={() => {
              if (i !== active) setActive(i);
            }}
            className={cn(
              "flex cursor-pointer items-baseline justify-between gap-6 px-3 py-1.5 leading-snug",
              i === active && "bg-fg text-bg",
            )}
          >
            <span className="flex items-baseline gap-2">
              <span aria-hidden className="w-2 font-mono text-mono-sm">
                {i === selectedIndex ? "■" : ""}
              </span>
              {option.label}
            </span>
            {option.detail ? (
              <span className={cn("font-mono text-mono-sm", i === active ? "text-bg" : "text-muted")}>
                {option.detail}
              </span>
            ) : null}
          </span>
        ))}
      </span>

      {name ? <input type="hidden" name={name} value={selected ?? ""} /> : null}
    </span>
  );
}
