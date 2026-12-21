import type { Metadata } from "next";
import { Suspense } from "react";

import { SectionLabel } from "@/components/ui/section-label";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <div className="max-w-md">
      <SectionLabel tone="ink">The desk</SectionLabel>
      <h1 className="mt-4 font-serif text-d2">Sign in</h1>
      <p className="mt-3 text-ui-sm text-muted">Drafts, verdicts and outputs are edited here. Nothing reaches the site without a person approving it.</p>
      <Suspense fallback={<p className="mt-8 font-mono text-mono-sm text-muted">Setting the form.</p>}>
        <LoginForm next={searchParams.then((p) => (typeof p.next === "string" ? p.next : "/admin"))} />
      </Suspense>
    </div>
  );
}
