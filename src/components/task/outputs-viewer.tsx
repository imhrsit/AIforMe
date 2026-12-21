"use client";

import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { PartNumber } from "@/components/ui/part-number";
import { SectionLabel } from "@/components/ui/section-label";
import { SentenceSelect } from "@/components/ui/sentence-select";
import { cn } from "@/lib/cn";
import { diffLines } from "@/lib/diff";
import { formatDate, formatNumber } from "@/lib/format";

export type ViewerOutput = {
  slug: string;
  name: string;
  capturedVia: string;
  generatedAt: string;
  words: number;
  tokens: number;
  /** True when `tokens` is the recorded count, false when estimated. */
  tokensExact: boolean;
  /** The code in the output, for the diff; null when there is none. */
  code: string | null;
  /** Server-rendered markdown. */
  body: ReactNode;
};

export type ViewerPrompt = {
  key: string;
  title: string;
  body: string;
  outputs: ViewerOutput[];
};

/**
 * Same prompt, two or three models, side by side. Columns scroll together;
 * on phones they become a swipeable strip with a column indicator. Diff
 * marks the lines of code that differ from the first column.
 */
export function OutputsViewer({ prompts }: { prompts: ViewerPrompt[] }) {
  const [key, setKey] = useState(prompts[0]?.key ?? "");
  const [diff, setDiff] = useState(false);
  const [sync, setSync] = useState(true);
  const [column, setColumn] = useState(0);

  const prompt = prompts.find((p) => p.key === key) ?? prompts[0];
  const outputs = useMemo(() => prompt?.outputs ?? [], [prompt]);
  const withCode = outputs.filter((o) => o.code !== null).length;
  const canDiff = withCode >= 2;
  const showDiff = diff && canDiff;
  /** The first column is diffed against the next output that has code. */
  const diffPartner = outputs.find((o, j) => j > 0 && o.code !== null)?.name;

  const strip = useRef<HTMLDivElement>(null);
  const bodies = useRef<(HTMLDivElement | null)[]>([]);
  const driving = useRef<{ index: number; timer: number } | null>(null);

  const marks = useMemo(() => {
    const lines = outputs.map((o) => (o.code ?? "").split("\n"));
    return outputs.map((o, i) => {
      if (o.code === null || !outputs[0]?.code) return null;
      if (i === 0) {
        const other = outputs.findIndex((x, j) => j > 0 && x.code !== null);
        return other < 0 ? null : diffLines(lines[0], lines[other]).a;
      }
      return diffLines(lines[0], lines[i]).b;
    });
  }, [outputs]);

  function onBodyScroll(index: number) {
    if (!sync) return;
    const current = driving.current;
    if (current && current.index !== index) return;
    const source = bodies.current[index];
    if (!source) return;
    const range = source.scrollHeight - source.clientHeight;
    const ratio = range > 0 ? source.scrollTop / range : 0;
    window.clearTimeout(current?.timer);
    driving.current = { index, timer: window.setTimeout(() => (driving.current = null), 80) };
    bodies.current.forEach((el, j) => {
      if (el && j !== index) el.scrollTop = ratio * (el.scrollHeight - el.clientHeight);
    });
  }

  function onStripScroll() {
    const el = strip.current;
    if (!el || el.clientWidth === 0) return;
    setColumn(Math.round(el.scrollLeft / el.clientWidth));
  }

  function showColumn(i: number) {
    const el = strip.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  }

  if (!prompt) {
    return (
      <p className="border-t border-rule pt-3 font-mono text-mono-sm text-muted">
        No prompts for this task yet. Data pending.
      </p>
    );
  }

  return (
    <div>
      {prompts.length > 1 ? (
        <p className="font-serif text-d3 leading-[1.2] text-balance">
          Show me{" "}
          <SentenceSelect
            label="Prompt"
            options={prompts.map((p) => ({
              value: p.key,
              label: p.title.toLowerCase(),
              detail: `${p.outputs.length} ${p.outputs.length === 1 ? "output" : "outputs"}`,
            }))}
            value={prompt.key}
            onChange={(v) => {
              setKey(v);
              setColumn(0);
              strip.current?.scrollTo({ left: 0 });
            }}
          />{" "}
          side by side.
        </p>
      ) : (
        <p className="font-serif text-d3 leading-[1.2]">{prompt.title}</p>
      )}

      <figure className="mt-5 max-w-[80ch] border-l-2 border-fg pl-4">
        <figcaption className="label text-muted">Prompt</figcaption>
        <p className="mt-2 font-mono text-mono-sm whitespace-pre-wrap">{prompt.body}</p>
      </figure>

      {outputs.length === 0 ? (
        <p className="mt-8 border-t border-rule pt-3 font-mono text-mono-sm text-muted">
          No outputs captured for this prompt yet. Data pending.
        </p>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-rule py-2">
            <Button
              variant="text"
              className="h-7"
              aria-pressed={showDiff}
              disabled={!canDiff}
              onClick={() => setDiff((d) => !d)}
              title={canDiff ? undefined : "Needs code in at least two outputs"}
            >
              Diff: {showDiff ? "on" : "off"}
            </Button>
            <Button variant="text" className="h-7" aria-pressed={sync} onClick={() => setSync((s) => !s)}>
              Sync scroll: {sync ? "on" : "off"}
            </Button>
            {showDiff ? (
              <span className="flex items-center gap-2 text-ui-sm text-muted">
                <span aria-hidden className="inline-block h-3 w-3 border-l-2 border-fg bg-rule" />
                <span>
                  <span className="font-mono text-fg">+</span> not in {outputs[0].name}
                  {diffPartner ? (
                    <>
                      ; <span className="font-mono text-fg">−</span> in {outputs[0].name}, not in {diffPartner}
                    </>
                  ) : null}
                </span>
              </span>
            ) : null}

            {/* Phones: which column is showing, and a way to jump. */}
            {outputs.length > 1 ? (
              <span className="ml-auto flex items-center gap-0.5 md:hidden">
                <span className="mr-1.5 font-mono text-mono-sm" aria-live="polite">
                  {column + 1} / {outputs.length}
                </span>
                {outputs.map((o, i) => (
                  <button
                    key={o.slug}
                    type="button"
                    onClick={() => showColumn(i)}
                    aria-label={`Show column ${i + 1}: ${o.name}`}
                    aria-current={i === column}
                    // A 12px square to look at, a 24px target to hit (WCAG 2.5.8).
                    className="grid size-6 cursor-pointer place-items-center"
                  >
                    <span aria-hidden className={cn("size-3 border border-fg", i === column ? "bg-fg" : "bg-transparent")} />
                  </button>
                ))}
              </span>
            ) : null}
          </div>

          <div
            key={prompt.key}
            ref={strip}
            onScroll={onStripScroll}
            style={{ "--cols": `repeat(${outputs.length}, minmax(0, 1fr))` } as CSSProperties}
            className="relative mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto md:grid md:snap-none md:grid-cols-(--cols) md:gap-6 md:overflow-visible"
          >
            {outputs.map((o, i) => (
              <section
                key={o.slug}
                aria-label={`Output from ${o.name}`}
                className="motion-row w-full shrink-0 snap-start border-t-(length:--rule-ink) border-fg pt-3 md:w-auto"
                style={{ "--row": i } as CSSProperties}
              >
                <header>
                  <PartNumber slug={o.slug} size="sm" />
                  <p className="mt-2 text-ui-sm text-muted">
                    {o.capturedVia || "Source pending"}, captured{" "}
                    <time dateTime={o.generatedAt} className="font-mono text-mono-sm">
                      {formatDate(o.generatedAt)}
                    </time>
                  </p>
                  <p className="mt-1 font-mono text-mono-sm">
                    {formatNumber(o.words)} words
                    <span className="text-muted"> · </span>
                    {o.tokensExact ? "" : "≈ "}
                    {formatNumber(o.tokens)} tok
                  </p>
                </header>
                <div
                  ref={(el) => {
                    bodies.current[i] = el;
                  }}
                  onScroll={() => onBodyScroll(i)}
                  tabIndex={0}
                  role="region"
                  aria-label={`${o.name} output, scrollable`}
                  className="mt-4 max-h-[70vh] overflow-y-auto border-t border-rule pt-3 pr-2"
                >
                  {showDiff ? <DiffBody code={o.code} marks={marks[i]} first={i === 0} /> : o.body}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function DiffBody({ code, marks, first }: { code: string | null; marks: boolean[] | null; first: boolean }) {
  if (code === null) {
    return <p className="font-mono text-mono-sm text-muted">No code in this output.</p>;
  }
  const lines = code.split("\n");
  const changed = marks?.filter(Boolean).length ?? 0;
  return (
    <>
      <SectionLabel className="mb-2">
        {changed} of {lines.length} lines differ
      </SectionLabel>
      <pre className="font-mono text-mono-sm leading-[1.55]">
        <code>
          {lines.map((line, i) => {
            const differs = marks?.[i] ?? false;
            return (
              <span
                key={i}
                className={cn("block border-l-2 pl-2 whitespace-pre-wrap", differs ? "border-fg bg-rule" : "border-transparent")}
              >
                <span aria-hidden className="mr-2 inline-block w-3 text-muted select-none">
                  {differs ? (first ? "−" : "+") : ""}
                </span>
                {differs ? <span className="sr-only">Differs: </span> : null}
                {line || " "}
              </span>
            );
          })}
        </code>
      </pre>
    </>
  );
}
