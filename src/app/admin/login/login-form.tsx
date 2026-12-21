"use client";

import { use, useActionState } from "react";

import { Button } from "@/components/ui/button";

import { login } from "../actions";

export function LoginForm({ next }: { next: Promise<string> }) {
  const target = use(next);
  const [state, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="mt-8 border-t-(length:--rule-ink) border-fg pt-4">
      <input type="hidden" name="next" value={target} />
      <label className="flex flex-col gap-1">
        <span className="label text-muted">Password</span>
        <input
          type="password"
          name="password"
          required
          autoFocus
          autoComplete="current-password"
          className="h-10 rounded-input border border-fg bg-bg px-2 font-mono text-mono text-fg"
        />
      </label>
      <div className="mt-4 flex items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? "Checking" : "Sign in"}
        </Button>
        <p aria-live="polite" className="font-mono text-mono-sm">
          {state && !state.ok ? state.message : ""}
        </p>
      </div>
    </form>
  );
}
