import type { Metadata } from "next";
import { Suspense } from "react";

import { Rule } from "@/components/ui/rule";
import { SectionLabel } from "@/components/ui/section-label";
import { listAppsWithPlans, listPublishedModels } from "@/db/queries/admin";
import { requireAdmin } from "@/lib/admin-auth";

import { AppForm, PlanCard } from "./plan-forms";

export const metadata: Metadata = { title: "Apps and plans" };

export default function PlansPage() {
  return (
    <>
      <SectionLabel tone="ink">Pricing</SectionLabel>
      <h1 className="mt-3 font-serif text-d2">Apps and plans</h1>
      <p className="mt-2 max-w-[62ch] text-ui-sm text-muted">
        Subscription plans and the models they include. Enter prices exactly as each vendor publishes them: USD, INR or both, never a conversion.
        The finder&rsquo;s free and under-$20 budgets read these. The OpenRouter free API tier is kept up to date by the daily sync.
      </p>
      <Suspense fallback={<p className="mt-10 font-mono text-mono-sm text-muted">Pulling plans.</p>}>
        <Plans />
      </Suspense>
    </>
  );
}

async function Plans() {
  await requireAdmin();
  const [appsWithPlans, models] = await Promise.all([listAppsWithPlans(), listPublishedModels()]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mt-8 space-y-16">
      {appsWithPlans.map((app) => (
        <section key={app.slug} aria-labelledby={`app-${app.slug}`}>
          <Rule weight="ink" label={<span id={`app-${app.slug}`}>{app.name}</span>} aside={`${app.plans.length} plans`} />
          <p className="mt-2 font-mono text-mono-sm text-muted">
            <a href={app.url} className="underline underline-offset-2">
              {app.url}
            </a>
          </p>
          <div className="mt-5 space-y-8">
            {app.plans.map((plan) => (
              <PlanCard key={plan.id} appSlug={app.slug} plan={plan} models={models} />
            ))}
            <details>
              <summary className="label cursor-pointer text-fg">Add a plan to {app.name}</summary>
              <div className="mt-3">
                <PlanCard appSlug={app.slug} models={models} plan={{ id: null, name: "", usdPerMonth: null, inrPerMonth: null, url: app.url, notes: null, asOf: today, modelIds: [] }} />
              </div>
            </details>
          </div>
        </section>
      ))}
      <section aria-label="Add an app">
        <Rule weight="ink" label="Add an app" />
        <div className="mt-4">
          <AppForm />
        </div>
      </section>
    </div>
  );
}
