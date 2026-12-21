"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { PartNumber } from "@/components/ui/part-number";
import type { ReviewModel } from "@/db/queries/admin";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber, formatUsd } from "@/lib/format";

import { publishModel, reopenModel, retireModel, saveModel, type ActionState } from "../actions";

const FIELD = "w-full rounded-input border border-fg bg-bg px-2 py-1.5 text-ui-sm text-fg";

/** One model under review: fetched data on the left, editable copy on the right. */
export function DraftCard({ model }: { model: ReviewModel }) {
  const [saved, save, saving] = useActionState(saveModel, null);
  const [published, publish, publishing] = useActionState(publishModel, null);
  const [retired, retire, retiring] = useActionState(retireModel, null);
  const [reopened, reopen, reopening] = useActionState(reopenModel, null);
  const busy = saving || publishing || retiring || reopening;
  const state: ActionState = [published, retired, reopened, saved].find(Boolean) ?? null;
  const fetched = [
    ["Provider", model.provider],
    ["OpenRouter id", model.openrouterId ?? "—"],
    ["Released", model.releasedAt ? formatDate(model.releasedAt) : "—"],
    ["First seen", formatDate(model.createdAt)],
    ["Context", model.contextWindow === null ? "—" : `${formatNumber(model.contextWindow)} tok`],
    ["Max output", model.maxOutputTokens === null ? "—" : `${formatNumber(model.maxOutputTokens)} tok`],
    ["Input", model.inputModalities.join(", ") || "—"],
    ["Output", model.outputModalities.join(", ") || "—"],
    ["Open weights", model.openWeights === null ? "—" : model.openWeights ? "Yes" : "No"],
    ...model.prices.map((p) => [
      `Price · ${p.source}`,
      `${p.input === null ? "—" : formatUsd(p.input)} / ${p.output === null ? "—" : formatUsd(p.output)} (${formatDate(p.asOf)})`,
    ]),
    ["Speed", model.speed ? `${model.speed.tps === null ? "—" : formatNumber(model.speed.tps, 1)} tok/s · TTFT ${model.speed.ttftMs === null ? "—" : formatNumber(model.speed.ttftMs / 1000, 2)} s` : "—"],
    ...model.scores.map((s) => [s.benchmark, formatNumber(s.value, 1)]),
  ];

  return (
    <article className="grid grid-cols-1 gap-x-6 gap-y-6 border-t-(length:--rule-ink) border-fg pt-4 lg:grid-cols-12" aria-label={model.name}>
      <div className="lg:col-span-5">
        <div className="flex flex-wrap items-center gap-3">
          <PartNumber slug={model.slug} size="sm" />
          <span className="label text-muted">
            {model.reviewStatus === "pending" ? "Draft" : model.reviewStatus === "approved" ? "Published" : "Retired"}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 border-t border-rule">
          {fetched.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="label border-b border-rule py-1.5 text-muted">{k}</dt>
              <dd className="border-b border-rule py-1.5 text-right font-mono text-mono-sm break-all">{v}</dd>
            </div>
          ))}
        </dl>
        {model.description ? (
          <details className="mt-3">
            <summary className="label cursor-pointer text-muted">Provider description</summary>
            <p className="mt-2 text-ui-sm whitespace-pre-wrap text-muted">{model.description}</p>
          </details>
        ) : null}
      </div>

      <form className="space-y-3 lg:col-span-7">
        <input type="hidden" name="id" value={model.id} />
        <label className="block">
          <span className="label text-muted">Name</span>
          <input name="name" defaultValue={model.name} required className={cn(FIELD, "mt-1 font-serif text-[1.375rem]")} />
        </label>
        <label className="block">
          <span className="label flex justify-between text-muted">
            Summary
            <span className="font-mono normal-case">{model.summaryModel ? `drafted by ${model.summaryModel}` : "no draft yet"}</span>
          </span>
          <textarea name="summary" defaultValue={model.summary ?? ""} rows={3} className={cn(FIELD, "mt-1")} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label text-muted">Strengths, one per line</span>
            <textarea name="strengths" defaultValue={model.strengths.join("\n")} rows={4} className={cn(FIELD, "mt-1")} />
          </label>
          <label className="block">
            <span className="label text-muted">Weaknesses, one per line</span>
            <textarea name="weaknesses" defaultValue={model.weaknesses.join("\n")} rows={4} className={cn(FIELD, "mt-1")} />
          </label>
        </div>
        <label className="block">
          <span className="label text-muted">Artificial Analysis slug (overrides matching)</span>
          <input name="aaSlug" defaultValue={model.aaSlug ?? ""} placeholder="unmatched" className={cn(FIELD, "mt-1 font-mono")} />
        </label>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
          {model.reviewStatus !== "approved" ? (
            <Button type="submit" formAction={publish} disabled={busy}>
              {publishing ? "Publishing" : "Publish"}
            </Button>
          ) : null}
          <Button type="submit" variant="text" formAction={save} disabled={busy}>
            {saving ? "Saving" : "Save edits"}
          </Button>
          {model.reviewStatus === "rejected" ? (
            <Button type="submit" variant="text" formAction={reopen} disabled={busy}>
              Back to drafts
            </Button>
          ) : (
            <Button type="submit" variant="text" formAction={retire} disabled={busy}>
              {retiring ? "Retiring" : "Retire"}
            </Button>
          )}
          <p aria-live="polite" className={cn("font-mono text-mono-sm", state && !state.ok ? "text-fg" : "text-muted")}>
            {state ? `${state.ok ? "" : "Not saved: "}${state.message}` : ""}
          </p>
        </div>
      </form>
    </article>
  );
}
