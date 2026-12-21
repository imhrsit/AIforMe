import { and, desc, eq } from "drizzle-orm";

import type { Db } from "@/db/client";
import { appPlanModels, appPlans, apps, benchmarkScores, models, prices, taskBenchmarks, tasks, taskVerdicts } from "@/db/schema";
import type { AppPlan } from "@/lib/recommend";
import { buildStarter, STARTER_RULES, type StarterModel } from "@/lib/starter";

const INDEX = "aa-intelligence-index";

/**
 * Rewrites every task's shortlist from the current data (see lib/starter).
 * Replaces editors' rankings for those tasks, so the admin asks first.
 * Tasks without a rule (image generation) are left alone.
 */
export async function rebuildStarterShortlists(db: Db): Promise<{ task: string; models: string[] }[]> {
  const [scores, priceRows, modelRows, planRows, taskRows] = await db.batch([
    db
      .selectDistinctOn([benchmarkScores.modelId], { modelId: benchmarkScores.modelId, value: benchmarkScores.value })
      .from(benchmarkScores)
      .where(and(eq(benchmarkScores.benchmarkSlug, INDEX), eq(benchmarkScores.reviewStatus, "approved")))
      .orderBy(benchmarkScores.modelId, desc(benchmarkScores.asOf)),
    db
      .selectDistinctOn([prices.modelId], { modelId: prices.modelId, input: prices.inputUsdPerMtok, output: prices.outputUsdPerMtok })
      .from(prices)
      .where(and(eq(prices.reviewStatus, "approved"), eq(prices.sourceSlug, "openrouter")))
      .orderBy(prices.modelId, desc(prices.asOf)),
    db
      .select({
        id: models.id,
        slug: models.slug,
        name: models.name,
        aaSlug: models.aaSlug,
        releasedAt: models.releasedAt,
        contextWindow: models.contextWindow,
        inputModalities: models.inputModalities,
        openWeights: models.openWeights,
      })
      .from(models)
      .where(eq(models.reviewStatus, "approved")),
    db
      .select({
        modelId: appPlanModels.modelId,
        app: apps.name,
        plan: appPlans.name,
        usdPerMonth: appPlans.usdPerMonth,
        inrPerMonth: appPlans.inrPerMonth,
      })
      .from(appPlanModels)
      .innerJoin(appPlans, eq(appPlans.id, appPlanModels.planId))
      .innerJoin(apps, eq(apps.slug, appPlans.appSlug))
      .where(eq(appPlans.reviewStatus, "approved")),
    db.select({ slug: tasks.slug }).from(tasks),
  ]);

  const scoreBy = new Map(scores.map((s) => [s.modelId, s.value]));
  const priceBy = new Map(priceRows.map((p) => [p.modelId, p]));
  const plansBy = new Map<number, AppPlan[]>();
  for (const p of planRows) plansBy.set(p.modelId, [...(plansBy.get(p.modelId) ?? []), { app: p.app, plan: p.plan, usdPerMonth: p.usdPerMonth, inrPerMonth: p.inrPerMonth }]);

  // One entry per AA model: two OpenRouter ids for one model (a dated snapshot) keep the newest.
  const byAa = new Map<string, StarterModel & { releasedAt: string | null }>();
  for (const m of modelRows) {
    const score = scoreBy.get(m.id);
    if (score === undefined) continue;
    const price = priceBy.get(m.id);
    const entry = {
      id: m.id,
      slug: m.slug,
      name: m.name,
      score,
      inputUsdPerMtok: price?.input ?? null,
      outputUsdPerMtok: price?.output ?? null,
      contextWindow: m.contextWindow,
      inputModalities: m.inputModalities,
      openWeights: m.openWeights,
      plans: plansBy.get(m.id) ?? [],
      releasedAt: m.releasedAt,
    };
    const key = m.aaSlug ?? m.slug;
    const prev = byAa.get(key);
    if (!prev || (entry.releasedAt ?? "") > (prev.releasedAt ?? "")) byAa.set(key, entry);
  }
  const pool = [...byAa.values()];

  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();
  const summary: { task: string; models: string[] }[] = [];
  for (const { slug: taskSlug } of taskRows) {
    const rule = STARTER_RULES[taskSlug];
    if (!rule) continue;
    const rows = buildStarter(pool, rule);
    if (!rows.length) continue;
    await db.batch([
      db.delete(taskVerdicts).where(eq(taskVerdicts.taskSlug, taskSlug)),
      db.insert(taskVerdicts).values(
        rows.map((r, i) => ({
          taskSlug,
          modelId: r.modelId,
          rank: i + 1,
          reason: r.reason,
          tradeoffs: r.tradeoffs,
          headline: null,
          asOf: today,
          reviewStatus: "approved" as const,
          reviewedAt: now,
        })),
      ),
      db.insert(taskBenchmarks).values({ taskSlug, benchmarkSlug: INDEX, weight: 1 }).onConflictDoNothing(),
    ]);
    summary.push({ task: taskSlug, models: rows.map((r) => r.slug) });
  }
  return summary;
}
