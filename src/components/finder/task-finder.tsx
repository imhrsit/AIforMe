"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { Kbd } from "@/components/ui/kbd";
import { SentenceSelect, type SentenceOption } from "@/components/ui/sentence-select";
import type { FinderTask, SourceRef } from "@/lib/home-data";
import {
  BUDGET_LABELS,
  BUDGETS,
  PRIORITIES,
  PRIORITY_LABELS,
  recommend,
  type Budget,
  type Priority,
} from "@/lib/recommend";
import { FINDER_DEFAULTS } from "@/lib/site";

import { FinderResult } from "./finder-result";

type FinderState = { task: string; priority: Priority; budget: Budget };

type TaskFinderProps = {
  tasks: FinderTask[];
  sources: SourceRef[];
  /** Read and write ?task=&priority=&budget=. Off for specimens. */
  syncUrl?: boolean;
  /** "/" and Cmd/Ctrl+K focus the task slot. Off for specimens. */
  shortcuts?: boolean;
  /** Prefix for element ids, so two finders can share a page. */
  idPrefix?: string;
};

const URL_EVENT = "finder:url";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_EVENT, onChange);
  };
}

const getSearch = () => window.location.search;
const getServerSearch = () => "";

function isPriority(value: unknown): value is Priority {
  return PRIORITIES.includes(value as Priority);
}

function isBudget(value: unknown): value is Budget {
  return BUDGETS.includes(value as Budget);
}

/**
 * The task finder: one sentence, three slots, and the verdict under it. The
 * sentence is the whole form. Every change re-ranks in the browser and is
 * written to the URL, so each result can be shared.
 */
export function TaskFinder({ tasks, sources, syncUrl = true, shortcuts = true, idPrefix = "finder" }: TaskFinderProps) {
  const fallback: FinderState = {
    ...FINDER_DEFAULTS,
    task: tasks.some((t) => t.slug === FINDER_DEFAULTS.task) ? FINDER_DEFAULTS.task : (tasks[0]?.slug ?? ""),
  };

  // The server renders the defaults; the URL takes over after hydration.
  const search = useSyncExternalStore(subscribe, getSearch, getServerSearch);
  const [local, setLocal] = useState<FinderState>(fallback);

  const state: FinderState = useMemo(() => {
    if (!syncUrl) return local;
    const params = new URLSearchParams(search);
    const task = params.get("task");
    const priority = params.get("priority");
    const budget = params.get("budget");
    return {
      task: tasks.some((t) => t.slug === task) ? task! : fallback.task,
      priority: isPriority(priority) ? priority : fallback.priority,
      budget: isBudget(budget) ? budget : fallback.budget,
    };
  }, [syncUrl, local, search, tasks, fallback.task, fallback.priority, fallback.budget]);

  function update(patch: Partial<FinderState>) {
    const next = { ...state, ...patch };
    if (!syncUrl) {
      setLocal(next);
      return;
    }
    const params = new URLSearchParams(next);
    window.history.replaceState(window.history.state, "", `?${params}`);
    window.dispatchEvent(new Event(URL_EVENT));
  }

  const taskSlotId = `${idPrefix}-task`;

  useEffect(() => {
    if (!shortcuts) return;
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const typing = target?.closest("input, textarea, select, [contenteditable='true'], [role='combobox']");
      const slot = document.getElementById(taskSlotId);
      if (!slot) return;
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !typing) {
        event.preventDefault();
        slot.focus();
        slot.scrollIntoView({ block: "center" });
      } else if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey) {
        // Until the command palette exists, Cmd/Ctrl+K opens the task list.
        event.preventDefault();
        slot.focus();
        slot.scrollIntoView({ block: "center" });
        if (slot.getAttribute("aria-expanded") !== "true") slot.click();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcuts, taskSlotId]);

  const taskOptions: SentenceOption[] = useMemo(() => {
    const order = [...new Set(tasks.map((t) => t.category))];
    return [...tasks]
      .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))
      .map((t) => ({
        value: t.slug,
        label: t.phrase || t.name.toLowerCase(),
        group: t.category,
        keywords: `${t.name} ${t.summary}`,
        detail: t.candidates.length ? `${t.candidates.length} ranked` : "pending",
      }));
  }, [tasks]);

  const priorityOptions: SentenceOption[] = PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }));
  const budgetOptions: SentenceOption[] = BUDGETS.map((b) => ({ value: b, label: BUDGET_LABELS[b] }));

  const task = tasks.find((t) => t.slug === state.task);
  const result = useMemo(
    () => (task ? recommend({ candidates: task.candidates, priority: state.priority, budget: state.budget }) : null),
    [task, state.priority, state.budget],
  );

  if (!task || !result) {
    return (
      <div className="border-t-(length:--rule-ink) border-fg pt-3">
        <p className="label text-fg">The finder</p>
        <p className="mt-4 font-mono text-mono">No tasks yet. Data pending.</p>
      </div>
    );
  }

  return (
    <div>
      <form
        role="search"
        aria-label="Find a model for your task"
        onSubmit={(event) => event.preventDefault()}
      >
        <p className="font-serif text-[2.25rem] leading-[1.22] text-balance md:text-d2 md:leading-[1.18] lg:text-d1 lg:leading-[1.12]">
          I need to{" "}
          <SentenceSelect
            label="Task"
            options={taskOptions}
            value={state.task}
            onChange={(v) => update({ task: v })}
            filterable
            triggerId={taskSlotId}
            name="task"
          />
          , I care most about{" "}
          <SentenceSelect
            label="Priority"
            options={priorityOptions}
            value={state.priority}
            onChange={(v) => update({ priority: v as Priority })}
            name="priority"
          />
          , and my budget is{" "}
          <SentenceSelect
            label="Budget"
            options={budgetOptions}
            value={state.budget}
            onChange={(v) => update({ budget: v as Budget })}
            name="budget"
          />
          .
        </p>
      </form>
      {shortcuts ? (
        <p className="mt-5 hidden items-center gap-2 text-ui-sm text-muted sm:flex">
          <Kbd>/</Kbd> picks a task. Arrows move, letters filter, Enter chooses. The result and the link update as you go.
        </p>
      ) : null}

      <p aria-live="polite" className="sr-only">
        {result.pick ? `The pick: ${result.pick.name}.` : "No pick for this choice."}
      </p>

      <FinderResult
        key={`${state.task}|${state.priority}|${state.budget}`}
        task={task}
        result={result}
        budget={state.budget}
        sources={sources}
        idPrefix={idPrefix}
        onBudget={(budget) => update({ budget })}
      />
    </div>
  );
}
