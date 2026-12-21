"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { rebuildStarters } from "../../actions";

/** Replaces every task's ranking with a data-only starter list, after asking. */
export function RebuildButton() {
  const [state, action, pending] = useActionState(rebuildStarters, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Replace every task's ranking with a starter list built from today's data? Your edits to those rankings will be lost.")) e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-4 border-y border-rule py-3"
    >
      <Button type="submit" variant="text" disabled={pending}>
        {pending ? "Rebuilding" : "Rebuild every task from data"}
      </Button>
      <p aria-live="polite" className="text-ui-sm text-muted">
        {state?.message ??
          "Top three by AA Intelligence Index, plus the best free, $20-plan and open-weights picks and the best value. Replaces your rankings."}
      </p>
    </form>
  );
}
