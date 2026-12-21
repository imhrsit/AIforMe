"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { retireDraftsBefore } from "../actions";

/** Bulk-retire old drafts: the first sync imports every model OpenRouter lists. */
export function RetireBefore() {
  const [state, action, pending] = useActionState(retireDraftsBefore, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-x-4 gap-y-2 border-y border-rule py-3 text-ui-sm">
      <label className="flex flex-col gap-1">
        <span className="label text-muted">Retire drafts released before</span>
        <input type="date" name="before" required className="h-9 rounded-input border border-fg bg-bg px-2 font-mono text-mono-sm text-fg" />
      </label>
      <label className="flex h-9 items-center gap-2">
        <input type="checkbox" name="confirm" className="size-4 accent-[var(--fg)]" /> I mean it
      </label>
      <Button type="submit" variant="text" disabled={pending}>
        Retire them
      </Button>
      <p aria-live="polite" className="font-mono text-mono-sm text-muted">
        {state?.message ?? ""}
      </p>
    </form>
  );
}
