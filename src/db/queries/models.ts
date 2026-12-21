import { and, asc, count, desc, eq, type Column } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { getDb } from "@/db";
import { runtimeDatabaseUrl } from "@/db/client";
import {
  appPlanModels,
  appPlans,
  apps,
  benchmarkScores,
  benchmarks,
  models,
  prices,
  providers,
  speeds,
  tasks,
  taskVerdicts,
} from "@/db/schema";
import type { ModelDetail, ModelRow } from "@/lib/model-data";

const approved = (reviewStatus: Column) => eq(reviewStatus, "approved");
const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const configured = () => Boolean(runtimeDatabaseUrl());

/** Every published model with its latest price and speed, newest first. */
export async function listModels(): Promise<ModelRow[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("models");
  if (!configured()) return [];

  const db = getDb();
  const [modelRows, priceRows, speedRows] = await db.batch([
    db
      .select({
        id: models.id,
        slug: models.slug,
        name: models.name,
        provider: providers.name,
        providerSlug: models.providerSlug,
        releasedAt: models.releasedAt,
        createdAt: models.createdAt,
        contextWindow: models.contextWindow,
        maxOutputTokens: models.maxOutputTokens,
        inputModalities: models.inputModalities,
        outputModalities: models.outputModalities,
        openWeights: models.openWeights,
      })
      .from(models)
      .innerJoin(providers, eq(providers.slug, models.providerSlug))
      .where(approved(models.reviewStatus))
      .orderBy(desc(models.createdAt)),
    db
      .selectDistinctOn([prices.modelId], {
        modelId: prices.modelId,
        input: prices.inputUsdPerMtok,
        output: prices.outputUsdPerMtok,
      })
      .from(prices)
      .where(approved(prices.reviewStatus))
      .orderBy(prices.modelId, desc(prices.asOf)),
    db
      .selectDistinctOn([speeds.modelId], { modelId: speeds.modelId, tps: speeds.outputTokensPerSecond })
      .from(speeds)
      .where(approved(speeds.reviewStatus))
      .orderBy(speeds.modelId, desc(speeds.asOf)),
  ]);

  const priceBy = new Map(priceRows.map((p) => [p.modelId, p]));
  const speedBy = new Map(speedRows.map((s) => [s.modelId, s]));
  return modelRows.map((m) => ({
    slug: m.slug,
    name: m.name,
    provider: m.provider,
    providerSlug: m.providerSlug,
    releasedAt: m.releasedAt,
    firstSeen: isoDate(m.createdAt),
    contextWindow: m.contextWindow,
    maxOutputTokens: m.maxOutputTokens,
    inputModalities: m.inputModalities,
    outputModalities: m.outputModalities,
    openWeights: m.openWeights,
    inputUsdPerMtok: priceBy.get(m.id)?.input ?? null,
    outputUsdPerMtok: priceBy.get(m.id)?.output ?? null,
    outputTokensPerSecond: speedBy.get(m.id)?.tps ?? null,
  }));
}

/** One model, everything the datasheet page shows. Null when not published. */
export async function getModelDetail(slug: string): Promise<ModelDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("models", `model:${slug}`);
  if (!configured()) return null;

  const db = getDb();
  const [model] = await db
    .select({
      id: models.id,
      slug: models.slug,
      name: models.name,
      description: models.description,
      summary: models.summary,
      strengths: models.strengths,
      weaknesses: models.weaknesses,
      provider: providers.name,
      providerSlug: models.providerSlug,
      releasedAt: models.releasedAt,
      createdAt: models.createdAt,
      updatedAt: models.updatedAt,
      sourceSlug: models.sourceSlug,
      contextWindow: models.contextWindow,
      maxOutputTokens: models.maxOutputTokens,
      inputModalities: models.inputModalities,
      outputModalities: models.outputModalities,
      openWeights: models.openWeights,
    })
    .from(models)
    .innerJoin(providers, eq(providers.slug, models.providerSlug))
    .where(and(eq(models.slug, slug), approved(models.reviewStatus)))
    .limit(1);
  if (!model) return null;

  const [history, speedRows, scoreRows, rankRows, shortlistSizes, planRows] = await db.batch([
    db
      .select({
        asOf: prices.asOf,
        source: prices.sourceSlug,
        input: prices.inputUsdPerMtok,
        output: prices.outputUsdPerMtok,
        cached: prices.cachedInputUsdPerMtok,
      })
      .from(prices)
      .where(and(eq(prices.modelId, model.id), approved(prices.reviewStatus)))
      .orderBy(asc(prices.asOf)),
    db
      .select({ tps: speeds.outputTokensPerSecond, ttftMs: speeds.ttftMs, source: speeds.sourceSlug, asOf: speeds.asOf })
      .from(speeds)
      .where(and(eq(speeds.modelId, model.id), approved(speeds.reviewStatus)))
      .orderBy(desc(speeds.asOf))
      .limit(1),
    db
      .selectDistinctOn([benchmarkScores.benchmarkSlug], {
        benchmark: benchmarkScores.benchmarkSlug,
        name: benchmarks.name,
        unit: benchmarks.unit,
        higherIsBetter: benchmarks.higherIsBetter,
        value: benchmarkScores.value,
        source: benchmarkScores.sourceSlug,
        asOf: benchmarkScores.asOf,
      })
      .from(benchmarkScores)
      .innerJoin(benchmarks, eq(benchmarks.slug, benchmarkScores.benchmarkSlug))
      .where(and(eq(benchmarkScores.modelId, model.id), approved(benchmarkScores.reviewStatus)))
      .orderBy(benchmarkScores.benchmarkSlug, desc(benchmarkScores.asOf)),
    db
      .select({ taskSlug: taskVerdicts.taskSlug, taskName: tasks.name, rank: taskVerdicts.rank })
      .from(taskVerdicts)
      .innerJoin(tasks, eq(tasks.slug, taskVerdicts.taskSlug))
      .where(and(eq(taskVerdicts.modelId, model.id), approved(taskVerdicts.reviewStatus))),
    db
      .select({ taskSlug: taskVerdicts.taskSlug, n: count() })
      .from(taskVerdicts)
      .innerJoin(models, eq(models.id, taskVerdicts.modelId))
      .where(and(approved(taskVerdicts.reviewStatus), approved(models.reviewStatus)))
      .groupBy(taskVerdicts.taskSlug),
    db
      .select({
        app: apps.name,
        plan: appPlans.name,
        usdPerMonth: appPlans.usdPerMonth,
        inrPerMonth: appPlans.inrPerMonth,
        notes: appPlans.notes,
        url: appPlans.url,
        appUrl: apps.url,
        asOf: appPlans.asOf,
      })
      .from(appPlanModels)
      .innerJoin(appPlans, eq(appPlans.id, appPlanModels.planId))
      .innerJoin(apps, eq(apps.slug, appPlans.appSlug))
      .where(and(eq(appPlanModels.modelId, model.id), approved(appPlans.reviewStatus)))
      .orderBy(asc(appPlans.usdPerMonth), asc(apps.name)),
  ]);

  // Chart one source: the one with the most readings.
  const perSource = new Map<string, number>();
  for (const p of history) perSource.set(p.source, (perSource.get(p.source) ?? 0) + 1);
  const chartSource = [...perSource.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const latestPrice = history.filter((p) => p.source === chartSource).at(-1);
  const speed = speedRows[0];
  const sizes = new Map(shortlistSizes.map((s) => [s.taskSlug, s.n]));

  return {
    printedAt: isoDate(new Date()),
    slug: model.slug,
    name: model.name,
    description: model.description,
    summary: model.summary,
    strengths: model.strengths,
    weaknesses: model.weaknesses,
    provider: model.provider,
    providerSlug: model.providerSlug,
    releasedAt: model.releasedAt,
    firstSeen: isoDate(model.createdAt),
    contextWindow: model.contextWindow,
    maxOutputTokens: model.maxOutputTokens,
    inputModalities: model.inputModalities,
    outputModalities: model.outputModalities,
    openWeights: model.openWeights,
    modelProvenance: { source: model.sourceSlug, asOf: isoDate(model.updatedAt) },
    inputUsdPerMtok: latestPrice?.input ?? null,
    outputUsdPerMtok: latestPrice?.output ?? null,
    cachedInputUsdPerMtok: latestPrice?.cached ?? null,
    priceProvenance: latestPrice ? { source: latestPrice.source, asOf: latestPrice.asOf } : null,
    outputTokensPerSecond: speed?.tps ?? null,
    ttftMs: speed?.ttftMs ?? null,
    speedProvenance: speed ? { source: speed.source, asOf: speed.asOf } : null,
    scores: scoreRows.sort((a, b) => a.name.localeCompare(b.name)),
    ranks: rankRows.map((r) => ({ ...r, of: sizes.get(r.taskSlug) ?? r.rank })),
    priceHistory: history
      .filter((p) => p.source === chartSource)
      .map(({ asOf, input, output }) => ({ asOf, input, output })),
    plans: planRows.map(({ appUrl, url, ...p }) => ({ ...p, url: url ?? appUrl })),
  };
}

/** Slugs to prerender. Never empty: Cache Components needs at least one param. */
export async function getModelSlugs(): Promise<string[]> {
  return (await listModels()).map((m) => m.slug);
}
