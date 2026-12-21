"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { deletePlan, saveApp, savePlan } from "../../actions";

const FIELD = "w-full rounded-input border border-fg bg-bg px-2 py-1.5 text-ui-sm text-fg";
const LABEL = "label text-muted";

type Model = { id: number; slug: string; name: string };
export type PlanData = {
  id: number | null;
  name: string;
  usdPerMonth: number | null;
  inrPerMonth: number | null;
  url: string | null;
  notes: string | null;
  asOf: string;
  modelIds: number[];
};

/** One plan: price as published (USD and/or INR), source URL, notes and included models. */
export function PlanCard({ appSlug, plan, models }: { appSlug: string; plan: PlanData; models: Model[] }) {
  const [state, action, pending] = useActionState(savePlan, null);
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState(new Set(plan.modelIds));
  const needle = filter.trim().toLowerCase();
  const shown = models.filter((m) => picked.has(m.id) || (needle && `${m.name} ${m.slug}`.toLowerCase().includes(needle)));

  return (
    <form action={action} className="border-t border-fg pt-3">
      {plan.id ? <input type="hidden" name="id" value={plan.id} /> : null}
      <input type="hidden" name="appSlug" value={appSlug} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <label className="col-span-2 block">
          <span className={LABEL}>Plan</span>
          <input name="name" defaultValue={plan.name} required placeholder="Pro" className={cn(FIELD, "mt-1 h-9")} />
        </label>
        <label className="block">
          <span className={LABEL}>USD / mo</span>
          <input name="usd" defaultValue={plan.usdPerMonth ?? ""} inputMode="decimal" placeholder="not published" className={cn(FIELD, "mt-1 h-9 font-mono")} />
        </label>
        <label className="block">
          <span className={LABEL}>INR / mo</span>
          <input name="inr" defaultValue={plan.inrPerMonth ?? ""} inputMode="decimal" placeholder="not published" className={cn(FIELD, "mt-1 h-9 font-mono")} />
        </label>
        <label className="col-span-2 block">
          <span className={LABEL}>As of (date you read the page)</span>
          <input type="date" name="asOf" defaultValue={plan.asOf} required className={cn(FIELD, "mt-1 h-9 font-mono")} />
        </label>
        <label className="col-span-2 block md:col-span-3">
          <span className={LABEL}>Pricing page URL</span>
          <input name="url" defaultValue={plan.url ?? ""} placeholder="https://" className={cn(FIELD, "mt-1 h-9 font-mono")} />
        </label>
        <label className="col-span-2 block md:col-span-3">
          <span className={LABEL}>Notes readers should know</span>
          <input name="notes" defaultValue={plan.notes ?? ""} placeholder="Claude Code included" className={cn(FIELD, "mt-1 h-9")} />
        </label>
      </div>

      <fieldset className="mt-3">
        <legend className={LABEL}>
          Models included <span className="font-mono normal-case">({picked.size})</span>
        </legend>
        {[...picked].map((id) => (
          <input key={id} type="hidden" name="modelIds" value={id} />
        ))}
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Type to find models to add" className={cn(FIELD, "mt-1 h-8 max-w-sm")} />
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {shown.slice(0, 60).map((m) => (
            <li key={m.id}>
              <label className="flex items-center gap-1.5 font-mono text-mono-sm">
                <input
                  type="checkbox"
                  checked={picked.has(m.id)}
                  onChange={(e) => {
                    const next = new Set(picked);
                    if (e.target.checked) next.add(m.id);
                    else next.delete(m.id);
                    setPicked(next);
                  }}
                  className="accent-[var(--fg)]"
                />
                {m.slug}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving" : plan.id ? "Save plan" : "Add plan"}
        </Button>
        {plan.id ? (
          <Button
            type="submit"
            variant="text"
            formAction={async (data) => {
              if (window.confirm(`Delete ${plan.name}?`)) await deletePlan(data);
            }}
          >
            Delete
          </Button>
        ) : null}
        <p aria-live="polite" className="font-mono text-mono-sm text-muted">
          {state ? `${state.ok ? "" : "Not saved: "}${state.message}` : ""}
        </p>
      </div>
    </form>
  );
}

export function AppForm() {
  const [state, action, pending] = useActionState(saveApp, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <label className="block">
        <span className={LABEL}>App name</span>
        <input name="name" required placeholder="Cursor" className={cn(FIELD, "mt-1 h-9")} />
      </label>
      <label className="block min-w-64 flex-1">
        <span className={LABEL}>Pricing page</span>
        <input name="url" required placeholder="https://" className={cn(FIELD, "mt-1 h-9 font-mono")} />
      </label>
      <Button type="submit" variant="text" disabled={pending}>
        Add app
      </Button>
      <p aria-live="polite" className="font-mono text-mono-sm text-muted">
        {state?.message ?? ""}
      </p>
    </form>
  );
}
