/**
 * Admin reads. Never cached: editors must see what is in the database now.
 * Callers check the session first (requireAdmin).
 */
import { and, asc, count, desc, eq, ilike, inArray, or } from "drizzle-orm";

import { getDb } from "@/db";
import {
  appPlanModels,
  appPlans,
  apps,
  benchmarkScores,
  models,
  prices,
  providers,
  samples,
  speeds,
  syncRuns,
  taskPrompts,
  tasks,
  taskVerdicts,
} from "@/db/schema";

export type DraftStatus = "pending" | "approved" | "rejected";
export const PAGE_SIZE = 40;

export async function listModelsForReview({ status, q, page }: { status: DraftStatus; q: string; page: number }) {
  const db = getDb();
  const where = and(
    eq(models.reviewStatus, status),
    q ? or(ilike(models.name, `%${q}%`), ilike(models.slug, `%${q}%`)) : undefined,
  );
  const [rows, [{ total }], statusCounts] = await db.batch([
    db
      .select({
        id: models.id,
        slug: models.slug,
        name: models.name,
        provider: providers.name,
        description: models.description,
        openrouterId: models.openrouterId,
        aaSlug: models.aaSlug,
        releasedAt: models.releasedAt,
        createdAt: models.createdAt,
        contextWindow: models.contextWindow,
        maxOutputTokens: models.maxOutputTokens,
        inputModalities: models.inputModalities,
        outputModalities: models.outputModalities,
        openWeights: models.openWeights,
        summary: models.summary,
        strengths: models.strengths,
        weaknesses: models.weaknesses,
        summaryModel: models.summaryModel,
        reviewStatus: models.reviewStatus,
      })
      .from(models)
      .innerJoin(providers, eq(providers.slug, models.providerSlug))
      .where(where)
      .orderBy(desc(models.releasedAt), desc(models.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(models).where(where),
    db.select({ status: models.reviewStatus, n: count() }).from(models).groupBy(models.reviewStatus),
  ]);

  const ids = rows.map((r) => r.id);
  const [priceRows, speedRows, scoreRows] = ids.length
    ? await db.batch([
        db
          .selectDistinctOn([prices.modelId, prices.sourceSlug], {
            modelId: prices.modelId,
            source: prices.sourceSlug,
            input: prices.inputUsdPerMtok,
            output: prices.outputUsdPerMtok,
            asOf: prices.asOf,
          })
          .from(prices)
          .where(inArray(prices.modelId, ids))
          .orderBy(prices.modelId, prices.sourceSlug, desc(prices.asOf)),
        db
          .selectDistinctOn([speeds.modelId], { modelId: speeds.modelId, tps: speeds.outputTokensPerSecond, ttftMs: speeds.ttftMs })
          .from(speeds)
          .where(inArray(speeds.modelId, ids))
          .orderBy(speeds.modelId, desc(speeds.asOf)),
        db
          .selectDistinctOn([benchmarkScores.modelId, benchmarkScores.benchmarkSlug], {
            modelId: benchmarkScores.modelId,
            benchmark: benchmarkScores.benchmarkSlug,
            value: benchmarkScores.value,
          })
          .from(benchmarkScores)
          .where(inArray(benchmarkScores.modelId, ids))
          .orderBy(benchmarkScores.modelId, benchmarkScores.benchmarkSlug, desc(benchmarkScores.asOf)),
      ])
    : [[], [], []];

  return {
    total,
    counts: Object.fromEntries(statusCounts.map((c) => [c.status, c.n])) as Partial<Record<DraftStatus, number>>,
    models: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString().slice(0, 10),
      prices: priceRows.filter((p) => p.modelId === r.id).map(({ source, input, output, asOf }) => ({ source, input, output, asOf })),
      speed: speedRows.find((s) => s.modelId === r.id) ?? null,
      scores: scoreRows.filter((s) => s.modelId === r.id).map(({ benchmark, value }) => ({ benchmark, value })),
    })),
  };
}

export type ReviewModel = Awaited<ReturnType<typeof listModelsForReview>>["models"][number];

/** Published models, for pickers. */
export async function listPublishedModels() {
  return getDb()
    .select({ id: models.id, slug: models.slug, name: models.name })
    .from(models)
    .where(eq(models.reviewStatus, "approved"))
    .orderBy(asc(models.name));
}

/** Every task with its ranked shortlist, for the verdict editor. */
export async function listVerdictsForEditor() {
  const db = getDb();
  const [taskRows, verdictRows] = await db.batch([
    db.select({ slug: tasks.slug, name: tasks.name, category: tasks.category }).from(tasks).orderBy(asc(tasks.sortOrder)),
    db
      .select({
        taskSlug: taskVerdicts.taskSlug,
        modelId: taskVerdicts.modelId,
        rank: taskVerdicts.rank,
        reason: taskVerdicts.reason,
        headline: taskVerdicts.headline,
        tradeoffs: taskVerdicts.tradeoffs,
        slug: models.slug,
        name: models.name,
        modelStatus: models.reviewStatus,
      })
      .from(taskVerdicts)
      .innerJoin(models, eq(models.id, taskVerdicts.modelId))
      .orderBy(asc(taskVerdicts.taskSlug), asc(taskVerdicts.rank)),
  ]);
  return taskRows.map((t) => ({ ...t, rows: verdictRows.filter((v) => v.taskSlug === t.slug) }));
}

/** Tasks, their prompts and shortlists, and which outputs exist, for the samples manager. */
export async function getSamplesWorkspace() {
  const db = getDb();
  const [taskRows, promptRows, verdictRows, sampleRows] = await db.batch([
    db.select({ slug: tasks.slug, name: tasks.name }).from(tasks).orderBy(asc(tasks.sortOrder)),
    db
      .select({ key: taskPrompts.key, taskSlug: taskPrompts.taskSlug, title: taskPrompts.title, body: taskPrompts.body })
      .from(taskPrompts)
      .orderBy(asc(taskPrompts.taskSlug), asc(taskPrompts.sortOrder), asc(taskPrompts.title)),
    db
      .select({ taskSlug: taskVerdicts.taskSlug, modelId: models.id, slug: models.slug, name: models.name, rank: taskVerdicts.rank })
      .from(taskVerdicts)
      .innerJoin(models, eq(models.id, taskVerdicts.modelId))
      .orderBy(asc(taskVerdicts.taskSlug), asc(taskVerdicts.rank)),
    db
      .select({
        id: samples.id,
        taskSlug: samples.taskSlug,
        promptKey: samples.promptKey,
        modelId: samples.modelId,
        slug: models.slug,
        capturedVia: samples.capturedVia,
        generatedAt: samples.generatedAt,
        reviewStatus: samples.reviewStatus,
      })
      .from(samples)
      .innerJoin(models, eq(models.id, samples.modelId))
      .orderBy(desc(samples.generatedAt)),
  ]);
  return {
    tasks: taskRows.map((t) => ({
      ...t,
      prompts: promptRows.filter((p) => p.taskSlug === t.slug),
      shortlist: verdictRows.filter((v) => v.taskSlug === t.slug),
    })),
    samples: sampleRows.map((s) => ({ ...s, generatedAt: s.generatedAt.toISOString().slice(0, 10) })),
  };
}

export async function listSyncRuns(limit = 30) {
  const rows = await getDb().select().from(syncRuns).orderBy(desc(syncRuns.startedAt)).limit(limit);
  return rows.map((r) => ({
    ...r,
    startedAt: r.startedAt.toISOString(),
    finishedAt: r.finishedAt?.toISOString() ?? null,
  }));
}

/** Apps with their plans and the ids of the models each plan includes. */
export async function listAppsWithPlans() {
  const db = getDb();
  const [appRows, planRows, links] = await db.batch([
    db.select().from(apps).orderBy(asc(apps.name)),
    db.select().from(appPlans).orderBy(asc(appPlans.appSlug), asc(appPlans.usdPerMonth), asc(appPlans.inrPerMonth), asc(appPlans.name)),
    db.select({ planId: appPlanModels.planId, modelId: appPlanModels.modelId }).from(appPlanModels),
  ]);
  return appRows.map((app) => ({
    ...app,
    plans: planRows
      .filter((p) => p.appSlug === app.slug)
      .map((p) => ({
        id: p.id,
        name: p.name,
        usdPerMonth: p.usdPerMonth,
        inrPerMonth: p.inrPerMonth,
        url: p.url,
        notes: p.notes,
        asOf: p.asOf,
        modelIds: links.filter((l) => l.planId === p.id).map((l) => l.modelId),
      })),
  }));
}
