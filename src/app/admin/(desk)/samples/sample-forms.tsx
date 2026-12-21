"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { createPrompt, saveSample } from "../../actions";

type Task = {
  slug: string;
  name: string;
  prompts: { key: string; title: string; body: string }[];
  shortlist: { modelId: number; slug: string; name: string }[];
};
type Model = { id: number; slug: string; name: string };

const FIELD = "w-full rounded-input border border-fg bg-bg px-2 py-1.5 text-ui-sm text-fg";
const LABEL = "label text-muted";

/** Paste one model's output for one prompt. Picking a task narrows the prompts and models. */
export function SampleForm({ tasks, models, today }: { tasks: Task[]; models: Model[]; today: string }) {
  const [taskSlug, setTaskSlug] = useState(tasks[0]?.slug ?? "");
  const [sourceKind, setSourceKind] = useState<"app" | "api">("app");
  const [state, action, pending] = useActionState(saveSample, null);
  const task = tasks.find((t) => t.slug === taskSlug);
  const shortlisted = new Set(task?.shortlist.map((s) => s.modelId));
  const others = models.filter((m) => !shortlisted.has(m.id));

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <label className="block">
          <span className={LABEL}>Task</span>
          <select name="taskSlug" value={taskSlug} onChange={(e) => setTaskSlug(e.target.value)} className={cn(FIELD, "mt-1 h-9")}>
            {tasks.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>Prompt</span>
          <select key={taskSlug} name="promptKey" required className={cn(FIELD, "mt-1 h-9")} disabled={!task?.prompts.length}>
            {task?.prompts.length ? (
              task.prompts.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.title}
                </option>
              ))
            ) : (
              <option value="">Add a prompt for this task first</option>
            )}
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>Model</span>
          <select key={taskSlug} name="modelId" required className={cn(FIELD, "mt-1 h-9")}>
            {task?.shortlist.length ? (
              <optgroup label="On this task's shortlist">
                {task.shortlist.map((m) => (
                  <option key={m.modelId} value={m.modelId}>
                    {m.name} · {m.slug}
                  </option>
                ))}
              </optgroup>
            ) : null}
            <optgroup label="Other published models">
              {others.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.slug}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <label className="block">
          <span className={LABEL}>Source</span>
          <select name="sourceKind" value={sourceKind} onChange={(e) => setSourceKind(e.target.value === "api" ? "api" : "app")} className={cn(FIELD, "mt-1 h-9")}>
            <option value="app">App (a chat plan)</option>
            <option value="api">API</option>
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>{sourceKind === "app" ? "App plan" : "API (optional)"}</span>
          <input name="planName" placeholder={sourceKind === "app" ? "Claude Free" : "OpenRouter"} required={sourceKind === "app"} className={cn(FIELD, "mt-1 h-9")} />
        </label>
        <label className="block">
          <span className={LABEL}>Captured on</span>
          <input type="date" name="capturedOn" defaultValue={today} className={cn(FIELD, "mt-1 h-9 font-mono")} />
        </label>
        <label className="block">
          <span className={LABEL}>Format</span>
          <select name="format" defaultValue="markdown" className={cn(FIELD, "mt-1 h-9")}>
            <option value="markdown">Markdown</option>
            <option value="code">Code only</option>
            <option value="text">Plain text</option>
            <option value="image_url">Image URL</option>
          </select>
        </label>
      </div>

      <label className="block">
        <span className={cn(LABEL, "flex justify-between")}>
          Output, exactly as returned
          <span className="font-mono normal-case">Output tokens (if shown)</span>
        </span>
        <div className="mt-1 grid grid-cols-[1fr_8rem] gap-3">
          <textarea name="output" required rows={14} spellCheck={false} className={cn(FIELD, "font-mono text-mono-sm")} />
          <input name="outputTokens" inputMode="numeric" placeholder="—" className={cn(FIELD, "h-9 self-start font-mono")} />
        </div>
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending || !task?.prompts.length}>
          {pending ? "Saving" : "Save output"}
        </Button>
        <p aria-live="polite" className="font-mono text-mono-sm text-muted">
          {state ? `${state.ok ? "" : "Not saved: "}${state.message}` : "Saving again for the same prompt and model replaces it."}
        </p>
      </div>
    </form>
  );
}

export function PromptForm({ tasks }: { tasks: { slug: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createPrompt, null);
  return (
    <form action={action} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-[12rem_1fr]">
        <label className="block">
          <span className={LABEL}>Task</span>
          <select name="taskSlug" className={cn(FIELD, "mt-1 h-9")}>
            {tasks.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={LABEL}>Title</span>
          <input name="title" required placeholder="Extract a data-fetching hook" className={cn(FIELD, "mt-1 h-9")} />
        </label>
      </div>
      <label className="block">
        <span className={LABEL}>Prompt text, sent to every model unchanged</span>
        <textarea name="body" required rows={5} className={cn(FIELD, "mt-1 font-mono text-mono-sm")} />
      </label>
      <div className="flex items-center gap-4">
        <Button type="submit" variant="text" disabled={pending}>
          Add prompt
        </Button>
        <p aria-live="polite" className="font-mono text-mono-sm text-muted">
          {state?.message ?? ""}
        </p>
      </div>
    </form>
  );
}
