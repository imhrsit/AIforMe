"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import { sortRows, type SortDir, type SortValue } from "@/lib/sort";

export type SortColumn<T> = {
  key: string;
  label: string;
  value: (row: T) => SortValue;
  /** Direction on first click: numbers where bigger is better start descending. */
  firstDir?: SortDir;
  align?: "left" | "right";
  className?: string;
};

/** Sort state plus the sorted rows. Click a header again to flip it. */
export function useSort<T>(rows: T[], columns: SortColumn<T>[], initial: { key: string; dir: SortDir }) {
  const [state, setState] = useState(initial);
  const column = columns.find((c) => c.key === state.key) ?? columns[0];
  const sorted = sortRows(rows, column.value, state.dir);
  const toggle = (key: string) =>
    setState((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: columns.find((c) => c.key === key)?.firstDir ?? "asc" },
    );
  return { sorted, state, toggle };
}

/** A <th> whose label is a button; announces its sort with aria-sort. */
export function SortHeader<T>({
  column,
  state,
  onSort,
}: {
  column: SortColumn<T>;
  state: { key: string; dir: SortDir };
  onSort: (key: string) => void;
}) {
  const active = state.key === column.key;
  return (
    <th
      scope="col"
      aria-sort={active ? (state.dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("py-2 font-normal", column.align === "right" ? "text-right" : "text-left", column.className)}
    >
      <button
        type="button"
        onClick={() => onSort(column.key)}
        className={cn(
          "label inline-flex cursor-pointer items-center gap-1 hover:text-fg",
          active ? "text-fg" : "text-muted",
          column.align === "right" && "flex-row-reverse",
        )}
      >
        {column.label}
        <span aria-hidden className="inline-block w-2 font-mono">
          {active ? (state.dir === "asc" ? "▲" : "▼") : ""}
        </span>
      </button>
    </th>
  );
}
