import { and, asc, type Column, desc, eq, gte, sql } from "drizzle-orm";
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
  samples,
  sources,
  speeds,
  taskBenchmarks,
  tasks,
  taskVerdicts,
} from "@/db/schema";
import type { FinderCandidate, FinderTask, HomeData } from "@/lib/home-data";
import { buildTape, findPriceMoves } from "@/lib/market";
import type { AppPlan } from "@/lib/recommend";

const DAY = 86_400_000;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Everything the homepage shows, approved rows only. Cached for an hour and
 * regenerated in the background (ISR); the date it was generated is the
 * edition date.
 */
export async function getHomeData(): Promise<HomeData> {
  "use cache";
  cacheLife("hours");
  cacheTag("home");

  const now = new Date();
  const printedAt = isoDate(now);

  if (!runtimeDatabaseUrl()) {
    console.warn("No database URL is set; rendering the homepage without data.");
    return { printedAt, configured: false, tasks: [], sources: [], ticker: [], newModels: [], priceMoves: [] };
  }

  const db = getDb();
  const approved = (reviewStatus: Column) => eq(reviewStatus, "approved");
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const historySince = isoDate(new Date(now.getTime() - 45 * DAY));
  const movesSince = isoDate(new Date(now.getTime() - 14 * DAY));

  const [
    taskRows,
    verdictRows,
    priceRows,
    speedRows,
    scoreRows,
    benchmarkRows,
    planRows,
    sourceRows,
    launchRows,
    historyRows,
    priceAsOf,
    speedAsOf,
    scoreAsOf,
    planAsOf,
    sampleAsOf,
  ] = await db.batch([
    db.select().from(tasks).orderBy(asc(tasks.sortOrder)),
    db
      .select({
        taskSlug: taskVerdicts.taskSlug,
        rank: taskVerdicts.rank,
        reason: taskVerdicts.reason,
        headline: taskVerdicts.headline,
        tradeoffs: taskVerdicts.tradeoffs,
        asOf: taskVerdicts.asOf,
        modelId: models.id,
        slug: models.slug,
        name: models.name,
        contextWindow: models.contextWindow,
        openWeights: models.openWeights,
        modelSource: models.sourceSlug,
        modelUpdatedAt: models.updatedAt,
      })
      .from(taskVerdicts)
      .innerJoin(models, eq(models.id, taskVerdicts.modelId))
      .where(and(approved(taskVerdicts.reviewStatus), approved(models.reviewStatus)))
      .orderBy(asc(taskVerdicts.taskSlug), asc(taskVerdicts.rank)),
    db
      .selectDistinctOn([prices.modelId], {
        modelId: prices.modelId,
        input: prices.inputUsdPerMtok,
        output: prices.outputUsdPerMtok,
        source: prices.sourceSlug,
        asOf: prices.asOf,
      })
      .from(prices)
      .where(approved(prices.reviewStatus))
      .orderBy(prices.modelId, desc(prices.asOf)),
    db
      .selectDistinctOn([speeds.modelId], {
        modelId: speeds.modelId,
        tokensPerSecond: speeds.outputTokensPerSecond,
        ttftMs: speeds.ttftMs,
        source: speeds.sourceSlug,
        asOf: speeds.asOf,
      })
      .from(speeds)
      .where(approved(speeds.reviewStatus))
      .orderBy(speeds.modelId, desc(speeds.asOf)),
    db
      .selectDistinctOn([benchmarkScores.modelId, benchmarkScores.benchmarkSlug], {
        modelId: benchmarkScores.modelId,
        benchmark: benchmarkScores.benchmarkSlug,
        value: benchmarkScores.value,
        source: benchmarkScores.sourceSlug,
        asOf: benchmarkScores.asOf,
      })
      .from(benchmarkScores)
      .where(approved(benchmarkScores.reviewStatus))
      .orderBy(benchmarkScores.modelId, benchmarkScores.benchmarkSlug, desc(benchmarkScores.asOf)),
    db
      .select({
        taskSlug: taskBenchmarks.taskSlug,
        weight: taskBenchmarks.weight,
        slug: benchmarks.slug,
        name: benchmarks.name,
        unit: benchmarks.unit,
        url: benchmarks.url,
      })
      .from(taskBenchmarks)
      .innerJoin(benchmarks, eq(benchmarks.slug, taskBenchmarks.benchmarkSlug))
      .where(eq(benchmarks.higherIsBetter, true))
      .orderBy(asc(taskBenchmarks.taskSlug), desc(taskBenchmarks.weight)),
    db
      .select({
        modelId: appPlanModels.modelId,
        app: apps.name,
        plan: appPlans.name,
        usdPerMonth: appPlans.usdPerMonth,
        inrPerMonth: appPlans.inrPerMonth,
        notes: appPlans.notes,
        url: sql<string>`coalesce(${appPlans.url}, ${apps.url})`,
      })
      .from(appPlanModels)
      .innerJoin(appPlans, eq(appPlans.id, appPlanModels.planId))
      .innerJoin(apps, eq(apps.slug, appPlans.appSlug))
      .where(approved(appPlans.reviewStatus))
      .orderBy(asc(appPlans.usdPerMonth), asc(apps.name)),
    db.select().from(sources).orderBy(asc(sources.name)),
    db
      .select({
        modelId: models.id,
        slug: models.slug,
        name: models.name,
        // When it launched: OpenRouter's listing date, else when we first saw it.
        // (The first sync "saw" every model at once, so first-seen alone calls old models new.)
        launchedOn: sql<string>`coalesce(${models.releasedAt}, ${models.createdAt}::date)::text`,
        contextWindow: models.contextWindow,
      })
      .from(models)
      .where(approved(models.reviewStatus))
      .orderBy(desc(sql`coalesce(${models.releasedAt}, ${models.createdAt}::date)`))
      .limit(24),
    db
      .select({
        modelId: prices.modelId,
        slug: models.slug,
        name: models.name,
        source: prices.sourceSlug,
        asOf: prices.asOf,
        input: prices.inputUsdPerMtok,
        output: prices.outputUsdPerMtok,
      })
      .from(prices)
      .innerJoin(models, eq(models.id, prices.modelId))
      .where(and(approved(prices.reviewStatus), approved(models.reviewStatus), gte(prices.asOf, historySince))),
    db
      .select({ source: prices.sourceSlug, asOf: sql<string>`max(${prices.asOf})` })
      .from(prices)
      .where(approved(prices.reviewStatus))
      .groupBy(prices.sourceSlug),
    db
      .select({ source: speeds.sourceSlug, asOf: sql<string>`max(${speeds.asOf})` })
      .from(speeds)
      .where(approved(speeds.reviewStatus))
      .groupBy(speeds.sourceSlug),
    db
      .select({ source: benchmarkScores.sourceSlug, asOf: sql<string>`max(${benchmarkScores.asOf})` })
      .from(benchmarkScores)
      .where(approved(benchmarkScores.reviewStatus))
      .groupBy(benchmarkScores.sourceSlug),
    db
      .select({ source: appPlans.sourceSlug, asOf: sql<string>`max(${appPlans.asOf})` })
      .from(appPlans)
      .where(approved(appPlans.reviewStatus))
      .groupBy(appPlans.sourceSlug),
    db
      .select({ source: samples.sourceSlug, asOf: sql<string>`max(${samples.asOf})` })
      .from(samples)
      .where(approved(samples.reviewStatus))
      .groupBy(samples.sourceSlug),
  ]);

  const priceBy = new Map(priceRows.map((r) => [r.modelId, r]));
  const speedBy = new Map(speedRows.map((r) => [r.modelId, r]));
  const scoresBy = group(scoreRows, (r) => r.modelId);
  const plansBy = group(planRows, (r) => r.modelId);
  const verdictsBy = group(verdictRows, (r) => r.taskSlug);
  const benchmarksBy = group(benchmarkRows, (r) => r.taskSlug);

  const finderTasks: FinderTask[] = taskRows.map((t) => {
    // Only the scores this task ranks on: the finder ships to every visitor, and the rest are on the model pages.
    const counted = new Set((benchmarksBy.get(t.slug) ?? []).map((b) => b.slug));
    return {
      slug: t.slug,
      name: t.name,
      phrase: t.phrase,
      category: t.category,
      summary: t.summary,
      whatMatters: t.whatMatters,
      benchmarks: (benchmarksBy.get(t.slug) ?? []).map(({ slug, name, unit, url, weight }) => ({ slug, name, unit, url, weight })),
      candidates: (verdictsBy.get(t.slug) ?? []).map((v): FinderCandidate => {
        const price = priceBy.get(v.modelId);
        const speed = speedBy.get(v.modelId);
        return {
          modelId: v.modelId,
          slug: v.slug,
          name: v.name,
          rank: v.rank,
          reason: v.reason,
          headline: v.headline,
          tradeoffs: v.tradeoffs,
          verdictAsOf: v.asOf,
          contextWindow: v.contextWindow,
          openWeights: v.openWeights,
          modelProvenance: { source: v.modelSource, asOf: isoDate(v.modelUpdatedAt) },
          inputUsdPerMtok: price?.input ?? null,
          outputUsdPerMtok: price?.output ?? null,
          priceProvenance: price ? { source: price.source, asOf: price.asOf } : null,
          outputTokensPerSecond: speed?.tokensPerSecond ?? null,
          ttftMs: speed?.ttftMs ?? null,
          speedProvenance: speed ? { source: speed.source, asOf: speed.asOf } : null,
          scores: (scoresBy.get(v.modelId) ?? [])
            .filter((r) => counted.has(r.benchmark))
            .map(({ benchmark, value, source, asOf }) => ({ benchmark, value, source, asOf })),
          plans: (plansBy.get(v.modelId) ?? []).map(({ app, plan, usdPerMonth, inrPerMonth, notes, url }): AppPlan => ({ app, plan, usdPerMonth, inrPerMonth, notes, url })),
        };
      }),
    };
  });

  const latestBySource = new Map<string, string>();
  for (const r of [...priceAsOf, ...speedAsOf, ...scoreAsOf, ...planAsOf, ...sampleAsOf]) {
    const current = latestBySource.get(r.source);
    if (!current || r.asOf > current) latestBySource.set(r.source, r.asOf);
  }

  const newModels = launchRows
    .filter((m) => m.launchedOn >= isoDate(weekAgo))
    .map((m) => ({ slug: m.slug, name: m.name, firstSeen: m.launchedOn, contextWindow: m.contextWindow }));
  const priceMoves = findPriceMoves(historyRows, movesSince);
  const ticker = buildTape(
    launchRows.slice(0, 8).map((m) => ({
      slug: m.slug,
      name: m.name,
      firstSeen: m.launchedOn,
      contextWindow: m.contextWindow,
      input: priceBy.get(m.modelId)?.input ?? null,
      output: priceBy.get(m.modelId)?.output ?? null,
    })),
    priceMoves,
  );

  return {
    printedAt,
    configured: true,
    tasks: finderTasks,
    sources: sourceRows.map((s) => ({
      slug: s.slug,
      name: s.name,
      url: s.url,
      attributionRequired: s.attributionRequired,
      asOf: latestBySource.get(s.slug) ?? null,
    })),
    ticker,
    newModels,
    priceMoves,
  };
}

function group<T, K>(rows: T[], key: (row: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
}
