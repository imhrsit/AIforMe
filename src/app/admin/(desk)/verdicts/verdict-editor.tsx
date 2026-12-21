"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { PartNumber } from "@/components/ui/part-number";
import { cn } from "@/lib/cn";

import { saveVerdicts, type ActionState } from "../../actions";

export type EditorRow = { modelId: number; slug: string; name: string; reason: string; headline: string; tradeoffs: string };
type ModelOption = { id: number; slug: string; name: string };

const FIELD = "w-full rounded-input border border-fg bg-bg px-2 py-1.5 text-ui-sm text-fg";
const RANK_LABEL = ["The pick", "Runner-up", "Third"];

/**
 * Ranked shortlist for one task. Reorder by dragging a row, by the arrow
 * keys on its handle, or with the ↑ ↓ buttons. Ranks 1–3 are what the site
 * shows first; the budget pick is chosen by price from the whole list.
 */
export function VerdictEditor({ taskSlug, taskName, initial, models }: { taskSlug: string; taskName: string; initial: EditorRow[]; models: ModelOption[] }) {
  const [rows, setRows] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<ActionState>(null);
  const [announce, setAnnounce] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const [adding, setAdding] = useState("");
  const [pending, start] = useTransition();
  const focusAfter = useRef<number | null>(null);

  useEffect(() => {
    if (focusAfter.current === null) return;
    document.getElementById(`handle-${taskSlug}-${focusAfter.current}`)?.focus();
    focusAfter.current = null;
  }, [rows, taskSlug]);

  function change(next: EditorRow[]) {
    setRows(next);
    setDirty(true);
    setStatus(null);
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= rows.length || from === to) return;
    const next = [...rows];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    change(next);
    focusAfter.current = row.modelId;
    setAnnounce(`${row.name} moved to rank ${to + 1} of ${next.length}.`);
  }

  function onHandleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      move(index, index - 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      move(index, index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      move(index, 0);
    } else if (event.key === "End") {
      event.preventDefault();
      move(index, rows.length - 1);
    }
  }

  const edit = (index: number, patch: Partial<EditorRow>) => change(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const available = models.filter((m) => !rows.some((r) => r.modelId === m.id));

  function save() {
    start(async () => {
      const result = await saveVerdicts(
        taskSlug,
        rows.map(({ modelId, reason, headline, tradeoffs }) => ({ modelId, reason, headline, tradeoffs })),
      );
      setStatus(result);
      if (result?.ok) setDirty(false);
    });
  }

  return (
    <section aria-label={`Ranking for ${taskName}`}>
      <p aria-live="assertive" className="sr-only">
        {announce}
      </p>
      {rows.length === 0 ? <p className="border-t border-rule pt-3 font-mono text-mono-sm text-muted">No ranked models yet. Add published models below.</p> : null}
      <ol className="space-y-4">
        {rows.map((row, i) => (
          <li
            key={row.modelId}
            draggable
            onDragStart={(e) => {
              setDragging(i);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", String(i));
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const from = Number(e.dataTransfer.getData("text/plain"));
              if (Number.isInteger(from)) move(from, i);
              setDragging(null);
            }}
            onDragEnd={() => setDragging(null)}
            className={cn(
              "grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 pt-3",
              i < 3 ? "border-t-(length:--rule-ink) border-fg" : "border-t border-rule",
              dragging === i && "opacity-40",
            )}
          >
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                id={`handle-${taskSlug}-${row.modelId}`}
                onKeyDown={(e) => onHandleKey(e, i)}
                aria-label={`${row.name}, rank ${i + 1} of ${rows.length}. Use the arrow keys to move it.`}
                aria-describedby={`help-${taskSlug}`}
                className="h-9 w-9 cursor-grab border border-fg font-mono text-mono hover:bg-fg hover:text-bg active:cursor-grabbing"
              >
                {i + 1}
              </button>
              <div className="flex gap-1">
                <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${row.name} up`} className="label cursor-pointer px-1 disabled:opacity-30">
                  ↑
                </button>
                <button type="button" onClick={() => move(i, i + 1)} disabled={i === rows.length - 1} aria-label={`Move ${row.name} down`} className="label cursor-pointer px-1 disabled:opacity-30">
                  ↓
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <span className={cn("label", i < 3 ? "text-fg" : "text-muted")}>{RANK_LABEL[i] ?? "Shortlist"}</span>
                  <PartNumber slug={row.slug} size="sm" />
                </span>
                <button type="button" onClick={() => change(rows.filter((_, j) => j !== i))} className="label cursor-pointer text-muted hover:text-fg hover:underline">
                  Remove
                </button>
              </div>
              {i === 0 ? (
                <label className="block">
                  <span className="label text-muted">Headline</span>
                  <input value={row.headline} onChange={(e) => edit(i, { headline: e.target.value })} placeholder={`Use ${row.name} for this.`} className={cn(FIELD, "mt-1 font-serif text-[1.25rem]")} />
                </label>
              ) : null}
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <label className="block">
                  <span className="label text-muted">Reasoning, one line</span>
                  <input value={row.reason} onChange={(e) => edit(i, { reason: e.target.value })} required className={cn(FIELD, "mt-1")} />
                </label>
                <label className="block">
                  <span className="label text-muted">Tradeoffs</span>
                  <input value={row.tradeoffs} onChange={(e) => edit(i, { tradeoffs: e.target.value })} placeholder="What you give up" className={cn(FIELD, "mt-1")} />
                </label>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p id={`help-${taskSlug}`} className="mt-3 text-ui-sm text-muted">
        Drag a row, or focus its number and press ↑ ↓ (Home and End jump). Ranks 1–3 lead the page.
      </p>

      <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-3 border-t border-rule pt-4">
        <label className="flex flex-col gap-1">
          <span className="label text-muted">Add a published model</span>
          <select value={adding} onChange={(e) => setAdding(e.target.value)} className="h-9 rounded-input border border-fg bg-bg px-2 text-ui-sm text-fg">
            <option value="">{available.length ? "Choose" : "No more published models"}</option>
            {available.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.slug}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="text"
          disabled={!adding}
          onClick={() => {
            const m = available.find((x) => x.id === Number(adding));
            if (!m) return;
            change([...rows, { modelId: m.id, slug: m.slug, name: m.name, reason: "", headline: "", tradeoffs: "" }]);
            setAdding("");
          }}
        >
          Add to list
        </Button>
        <span className="flex-1" />
        <p aria-live="polite" className="font-mono text-mono-sm text-muted">
          {status ? status.message : dirty ? "Unsaved changes." : ""}
        </p>
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? "Saving" : "Save ranking"}
        </Button>
      </div>
    </section>
  );
}
