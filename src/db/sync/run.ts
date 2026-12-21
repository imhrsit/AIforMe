import { and, desc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  appPlanModels,
  appPlans,
  apps,
  benchmarks,
  benchmarkScores,
  models,
  prices,
  providers,
  speeds,
  syncRuns,
  type SyncCounts,
  type SyncError,
} from "@/db/schema";
import { MODEL_ALIASES } from "@/lib/model-aliases";
import { MAX_GENERATIONS, selectForGeneration } from "@/lib/sync/generate";
import { chooseGenerator } from "@/lib/sync/generators";
import { matchModels } from "@/lib/sync/match";
import { priceChanged, valueChanged, type PricePair } from "@/lib/sync/prices";
import { fetchArtificialAnalysis, fetchOpenRouterModels, isTrackable, type AaModel, type OpenRouterModel } from "@/lib/sync/sources";

/** Stop starting new AI generations after this long; the function limit is 300s. */
const GENERATION_BUDGET_MS = 200_000;
/** Lists in the dry-run diff are cut to this many entries; counts stay exact. */
const DIFF_SAMPLE = 60;

type Status = "pending" | "approved";

export type SyncReport = {
  dryRun: boolean;
  runId: number | null;
  status: "succeeded" | "partial" | "failed";
  startedAt: string;
  durationMs: number;
  counts: SyncCounts;
  errors: SyncError[];
  log: string[];
  diff: {
    newDrafts: { openrouterId: string; name: string; input: number | null; output: number | null }[];
    priceChanges: { model: string; source: string; from: PricePair | null; to: PricePair }[];
    matches: { model: string; aaSlug: string; method: string; score: number }[];
    unmatched: { model: string; reason: string }[];
    speedChanges: { model: string; tokensPerSecond: number | null; ttftMs: number | null }[];
    scoreChanges: { model: string; benchmark: string; from: number | null; to: number }[];
    generations: { model: string; result: string }[];
  };
};

/** AA evaluation keys -> our benchmark rows. Unknown keys get a generated name. */
const AA_INDEX_NAMES: Record<string, string> = {
  artificial_analysis_intelligence_index: "AA Intelligence Index",
  artificial_analysis_coding_index: "AA Coding Index",
  artificial_analysis_agentic_index: "AA Agentic Index",
  artificial_analysis_math_index: "AA Math Index",
};

export function benchmarkSlugFor(key: string): string {
  return `aa-${key.replace(/^artificial_analysis_/, "").replace(/_/g, "-")}`;
}

function benchmarkNameFor(key: string): string {
  return (
    AA_INDEX_NAMES[key] ??
    `AA ${key
      .replace(/^artificial_analysis_/, "")
      .split("_")
      .map((w) => (w === "and" ? "and" : w[0].toUpperCase() + w.slice(1)))
      .join(" ")}`
  );
}

const titleCase = (slug: string) => slug.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/**
 * The daily sync. Fetches OpenRouter and Artificial Analysis, inserts new
 * models as drafts, writes a new price/speed/score row only when a value
 * changed, drafts copy for up to MAX_GENERATIONS models, and logs the run.
 * A failing step or model is recorded and skipped; it never stops the run.
 * Nothing is published: new models stay drafts until approved in /admin.
 * With dryRun, it fetches and computes the same diff but writes nothing.
 */
export async function runSync({ dryRun, trigger }: { dryRun: boolean; trigger: "cron" | "manual" }): Promise<SyncReport> {
  const started = Date.now();
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  const counts: SyncCounts = {};
  const errors: SyncError[] = [];
  const log: string[] = [];
  const bump = (key: string, by = 1) => (counts[key] = (counts[key] ?? 0) + by);
  const diff: SyncReport["diff"] = {
    newDrafts: [],
    priceChanges: [],
    matches: [],
    unmatched: [],
    speedChanges: [],
    scoreChanges: [],
    generations: [],
  };
  const note = <T>(list: T[], item: T) => {
    if (list.length < DIFF_SAMPLE) list.push(item);
  };
  const failed = (step: string, error: unknown, item?: string) => {
    errors.push({ step, item, message: error instanceof Error ? error.message : String(error) });
    bump("errors");
  };

  let runId: number | null = null;
  if (!dryRun) {
    const [row] = await db.insert(syncRuns).values({ trigger }).returning({ id: syncRuns.id });
    runId = row.id;
  }

  // ---- Load what we have -------------------------------------------------
  const loadOurs = () =>
    db
      .select({
        id: models.id,
        slug: models.slug,
        name: models.name,
        openrouterId: models.openrouterId,
        providerSlug: models.providerSlug,
        reviewStatus: models.reviewStatus,
        aaSlug: models.aaSlug,
        summary: models.summary,
        releasedAt: models.releasedAt,
        createdAt: models.createdAt,
      })
      .from(models);
  let ours = await loadOurs();
  const statusOf = (modelId: number): Status =>
    ours.find((m) => m.id === modelId)?.reviewStatus === "approved" ? "approved" : "pending";

  // ---- a. OpenRouter: new models become drafts ---------------------------
  let openrouter: OpenRouterModel[] = [];
  let freeModels: string[] = [];
  try {
    const fetched = await fetchOpenRouterModels();
    openrouter = fetched.models;
    freeModels = fetched.freeModels;
    bump("openrouter.fetched", openrouter.length);
    if (fetched.dropped) bump("openrouter.malformed", fetched.dropped);
  } catch (error) {
    failed("openrouter.fetch", error);
  }

  const known = new Set(ours.map((m) => m.openrouterId).filter(Boolean));
  const knownSlugs = new Set(ours.map((m) => m.slug));
  const fresh = openrouter.filter((m) => isTrackable(m) && !known.has(m.id));
  bump("openrouter.skippedVariantsAndRouters", openrouter.filter((m) => !isTrackable(m)).length);
  const newIds = new Set<string>();

  // Writes are gathered first and sent in chunks: one round trip per ~200
  // rows instead of one per row, so a first run fits in the time limit. If a
  // chunk fails, its rows are retried one by one so one bad row costs only itself.
  async function writeChunks<T>(step: string, rows: T[], size: number, write: (chunk: T[]) => Promise<unknown>, label: (row: T) => string) {
    for (let i = 0; i < rows.length; i += size) {
      const chunk = rows.slice(i, i + size);
      try {
        await write(chunk);
      } catch {
        for (const row of chunk) {
          try {
            await write([row]);
          } catch (error) {
            failed(step, error, label(row));
          }
        }
      }
    }
  }

  const drafts: OpenRouterModel[] = [];
  for (const m of fresh) {
    note(diff.newDrafts, { openrouterId: m.id, name: m.name, input: m.inputUsdPerMtok, output: m.outputUsdPerMtok });
    if (knownSlugs.has(m.id)) {
      // A hand-made model already uses this slug: link it rather than duplicate it.
      log.push(`link    ${m.id} to the existing model with that slug`);
      if (!dryRun) {
        try {
          await db.update(models).set({ openrouterId: m.id }).where(and(eq(models.slug, m.id), isNull(models.openrouterId)));
          bump("models.linked");
        } catch (error) {
          failed("openrouter.link", error, m.id);
        }
      }
      continue;
    }
    bump("models.newDrafts");
    drafts.push(m);
  }

  if (!dryRun && drafts.length) {
    const providerRows = [...new Map(drafts.map((m) => [m.id.split("/")[0], m.providerName])).entries()].map(([slug, name]) => ({
      slug,
      name: name ?? titleCase(slug),
    }));
    await writeChunks("openrouter.providers", providerRows, 200, (chunk) => db.insert(providers).values(chunk).onConflictDoNothing(), (p) => p.slug);
    await writeChunks(
      "openrouter.insert",
      drafts,
      100,
      async (chunk) => {
        const inserted = await db
          .insert(models)
          .values(
            chunk.map((m) => ({
              slug: m.id,
              openrouterId: m.id,
              providerSlug: m.id.split("/")[0],
              name: m.name,
              description: m.description,
              releasedAt: m.createdAt,
              contextWindow: m.contextWindow,
              maxOutputTokens: m.maxOutputTokens,
              inputModalities: m.inputModalities,
              outputModalities: m.outputModalities,
              openWeights: m.openWeights,
              sourceSlug: "openrouter",
              reviewStatus: "pending" as const,
            })),
          )
          .onConflictDoNothing()
          .returning({ openrouterId: models.openrouterId });
        for (const row of inserted) if (row.openrouterId) newIds.add(row.openrouterId);
      },
      (m) => m.id,
    );
  }
  if (!dryRun && newIds.size) ours = await loadOurs();
  const byOpenRouterId = new Map(ours.filter((m) => m.openrouterId).map((m) => [m.openrouterId!, m]));

  // ---- Free API tier: models OpenRouter also serves as a ":free" variant ---
  // Recorded as a $0 plan so the finder's "free" budget can find them.
  if (openrouter.length) {
    const freeBase = new Set(openrouter.filter((m) => m.id.endsWith(":free") && !m.id.startsWith("~")).map((m) => m.id.slice(0, -":free".length)));
    const freeIds = ours.filter((m) => m.openrouterId && freeBase.has(m.openrouterId)).map((m) => m.id);
    bump("freeTier.models", freeIds.length);
    if (!dryRun) {
      try {
        await db.insert(apps).values({ slug: "openrouter", name: "OpenRouter", url: "https://openrouter.ai/models?max_price=0" }).onConflictDoNothing();
        const plan = {
          usdPerMonth: 0,
          inrPerMonth: 0,
          url: "https://openrouter.ai/models?max_price=0",
          notes: 'Rate-limited ":free" variants: 20 requests a minute, 50 a day on accounts with under 10 credits.',
          sourceSlug: "openrouter",
          asOf: today,
          reviewStatus: "approved" as const,
          reviewedAt: new Date(),
        };
        const [{ id: planId }] = await db
          .insert(appPlans)
          .values({ appSlug: "openrouter", name: "Free API tier", ...plan })
          .onConflictDoUpdate({ target: [appPlans.appSlug, appPlans.name], set: plan })
          .returning({ id: appPlans.id });
        await db.batch([
          db.delete(appPlanModels).where(freeIds.length ? and(eq(appPlanModels.planId, planId), notInArray(appPlanModels.modelId, freeIds)) : eq(appPlanModels.planId, planId)),
          ...(freeIds.length ? [db.insert(appPlanModels).values(freeIds.map((modelId) => ({ planId, modelId }))).onConflictDoNothing()] : []),
        ]);
      } catch (error) {
        failed("freeTier", error);
      }
    }
  }

  // ---- Latest stored readings, for change detection ----------------------
  const ourIds = ours.map((m) => m.id);
  const [latestPrices, latestSpeeds, latestScores] = ourIds.length
    ? await db.batch([
        db
          .selectDistinctOn([prices.modelId, prices.sourceSlug], {
            modelId: prices.modelId,
            source: prices.sourceSlug,
            input: prices.inputUsdPerMtok,
            output: prices.outputUsdPerMtok,
          })
          .from(prices)
          .orderBy(prices.modelId, prices.sourceSlug, desc(prices.asOf)),
        db
          .selectDistinctOn([speeds.modelId, speeds.sourceSlug], {
            modelId: speeds.modelId,
            source: speeds.sourceSlug,
            tps: speeds.outputTokensPerSecond,
            ttftMs: speeds.ttftMs,
          })
          .from(speeds)
          .orderBy(speeds.modelId, speeds.sourceSlug, desc(speeds.asOf)),
        db
          .selectDistinctOn([benchmarkScores.modelId, benchmarkScores.benchmarkSlug, benchmarkScores.sourceSlug], {
            modelId: benchmarkScores.modelId,
            benchmark: benchmarkScores.benchmarkSlug,
            value: benchmarkScores.value,
          })
          .from(benchmarkScores)
          .where(eq(benchmarkScores.sourceSlug, "artificial-analysis"))
          .orderBy(benchmarkScores.modelId, benchmarkScores.benchmarkSlug, benchmarkScores.sourceSlug, desc(benchmarkScores.asOf)),
      ])
    : [[], [], []];
  const priceKey = (modelId: number, source: string) => `${modelId}|${source}`;
  const lastPrice = new Map(latestPrices.map((p) => [priceKey(p.modelId, p.source), { input: p.input, output: p.output }]));
  const lastSpeed = new Map(latestSpeeds.map((s) => [priceKey(s.modelId, s.source), s]));
  const lastScore = new Map(latestScores.map((s) => [`${s.modelId}|${s.benchmark}`, s.value]));

  type Tagged<T> = T & { slug: string };
  const priceRows: Tagged<typeof prices.$inferInsert>[] = [];
  const speedRows: Tagged<typeof speeds.$inferInsert>[] = [];
  const scoreRows: Tagged<typeof benchmarkScores.$inferInsert>[] = [];
  const aaLinks: { id: number; slug: string; aaSlug: string }[] = [];
  /** The slug rides along for error messages; strip it before inserting. */
  const untag = <T extends { slug: string }>(rows: T[]): Omit<T, "slug">[] =>
    rows.map((row) => {
      const copy: Partial<T> = { ...row };
      delete copy.slug;
      return copy as Omit<T, "slug">;
    });

  // ---- c. Price history: a row only when a price changes -----------------
  function recordPrice(model: { id: number; slug: string }, source: string, next: PricePair & { cached?: number | null }) {
    const previous = lastPrice.get(priceKey(model.id, source)) ?? null;
    if (!priceChanged(previous, next)) return;
    note(diff.priceChanges, { model: model.slug, source, from: previous, to: { input: next.input, output: next.output } });
    bump(`prices.${source}`);
    lastPrice.set(priceKey(model.id, source), { input: next.input, output: next.output });
    if (dryRun) return;
    priceRows.push({
      slug: model.slug,
      modelId: model.id,
      sourceSlug: source,
      asOf: today,
      inputUsdPerMtok: next.input,
      outputUsdPerMtok: next.output,
      cachedInputUsdPerMtok: next.cached ?? null,
      ingestionRunId: runId,
      reviewStatus: statusOf(model.id),
    });
  }

  for (const m of openrouter) {
    const model = byOpenRouterId.get(m.id);
    if (!model) continue;
    recordPrice(model, "openrouter", { input: m.inputUsdPerMtok, output: m.outputUsdPerMtok, cached: m.cachedInputUsdPerMtok });
  }
  // Dry run: new drafts don't exist yet, but their first price row would.
  if (dryRun) bump("prices.openrouter", fresh.filter((m) => m.inputUsdPerMtok !== null || m.outputUsdPerMtok !== null).length);

  // ---- b. Artificial Analysis: match, then indices, speeds, prices -------
  const aaKey = process.env.ARTIFICIAL_ANALYSIS_API_KEY;
  if (!aaKey) {
    log.push("skip    Artificial Analysis: ARTIFICIAL_ANALYSIS_API_KEY not set");
  } else {
    let aa: AaModel[] = [];
    try {
      const fetched = await fetchArtificialAnalysis(aaKey);
      aa = fetched.models;
      bump("aa.fetched", aa.length);
      bump("aa.requests", fetched.requests);
      if (fetched.truncated) log.push("warn    Artificial Analysis has more pages than one run fetches");
    } catch (error) {
      failed("aa.fetch", error);
    }

    if (aa.length) {
      const aaBySlug = new Map(aa.map((m) => [m.slug, m]));
      const candidates = ours.filter((m) => m.openrouterId).map((m) => ({ openrouterId: m.openrouterId!, name: m.name, providerSlug: m.providerSlug, aaSlug: m.aaSlug }));
      // Dry run: preview matching for the drafts this run would create.
      if (dryRun) {
        for (const m of fresh) candidates.push({ openrouterId: m.id, name: m.name, providerSlug: m.id.split("/")[0], aaSlug: null });
      }
      const { results, log: matchLog } = matchModels(candidates, aa.map((m) => ({ slug: m.slug, name: m.name, creator: m.creator })), MODEL_ALIASES);
      log.push(...matchLog);

      if (!dryRun) {
        // The indices are benchmarks; create any we haven't seen.
        const keys = [...new Set(aa.flatMap((m) => Object.keys(m.indices)))];
        try {
          if (keys.length) {
            await db
              .insert(benchmarks)
              .values(keys.map((key) => ({ slug: benchmarkSlugFor(key), name: benchmarkNameFor(key), sourceSlug: "artificial-analysis", unit: "index", higherIsBetter: true, url: "https://artificialanalysis.ai/" })))
              .onConflictDoNothing();
          }
        } catch (error) {
          failed("aa.benchmarks", error);
        }
      }

      for (const result of results) {
        // In a dry run the would-be drafts have no row yet; stand in with id -1 (nothing is written).
        const model = byOpenRouterId.get(result.openrouterId) ?? (dryRun ? { id: -1, slug: result.openrouterId, aaSlug: null } : undefined);
        if (!model) continue;
        if (result.aaSlug === null) {
          bump("aa.unmatched");
          note(diff.unmatched, { model: model.slug, reason: result.reason });
          continue;
        }
        bump("aa.matched");
        note(diff.matches, { model: model.slug, aaSlug: result.aaSlug, method: result.method, score: Number(result.score.toFixed(2)) });
        const data = aaBySlug.get(result.aaSlug)!;
        if (model.aaSlug !== result.aaSlug) aaLinks.push({ id: model.id, slug: model.slug, aaSlug: result.aaSlug });
        recordPrice(model, "artificial-analysis", { input: data.inputUsdPerMtok, output: data.outputUsdPerMtok, cached: data.cachedInputUsdPerMtok });

        const prevSpeed = lastSpeed.get(priceKey(model.id, "artificial-analysis"));
        if (valueChanged(prevSpeed?.tps, data.outputTokensPerSecond) || valueChanged(prevSpeed?.ttftMs, data.ttftMs)) {
          bump("speeds");
          note(diff.speedChanges, { model: model.slug, tokensPerSecond: data.outputTokensPerSecond, ttftMs: data.ttftMs });
          speedRows.push({ slug: model.slug, modelId: model.id, sourceSlug: "artificial-analysis", asOf: today, outputTokensPerSecond: data.outputTokensPerSecond, ttftMs: data.ttftMs, ingestionRunId: runId, reviewStatus: statusOf(model.id) });
        }

        for (const [key, value] of Object.entries(data.indices)) {
          const slug = benchmarkSlugFor(key);
          const previous = lastScore.get(`${model.id}|${slug}`);
          if (!valueChanged(previous, value)) continue;
          bump("scores");
          note(diff.scoreChanges, { model: model.slug, benchmark: slug, from: previous ?? null, to: value });
          scoreRows.push({ slug: model.slug, modelId: model.id, benchmarkSlug: slug, sourceSlug: "artificial-analysis", asOf: today, value, ingestionRunId: runId, reviewStatus: statusOf(model.id) });
        }
      }
    }
  }

  // ---- Write everything gathered above -----------------------------------
  if (!dryRun) {
    await writeChunks("aa.link", aaLinks, 50, (chunk) => {
      const [first, ...rest] = chunk.map((l) => db.update(models).set({ aaSlug: l.aaSlug }).where(eq(models.id, l.id)));
      return db.batch([first, ...rest]);
    }, (l) => l.slug);
    await writeChunks("prices.insert", priceRows, 200, (chunk) => db.insert(prices).values(untag(chunk)).onConflictDoNothing(), (r) => r.slug);
    await writeChunks("speeds.insert", speedRows, 200, (chunk) => db.insert(speeds).values(untag(chunk)).onConflictDoNothing(), (r) => r.slug);
    await writeChunks("scores.insert", scoreRows, 200, (chunk) => db.insert(benchmarkScores).values(untag(chunk)).onConflictDoNothing(), (r) => r.slug);
  }

  // ---- d. Draft copy for new drafts, at most MAX_GENERATIONS per run -----
  const generator = chooseGenerator(process.env, freeModels);
  const needCopy = ours.filter((m) => m.reviewStatus === "pending" && !m.summary);
  const chosen = selectForGeneration(
    // Newest releases first: they are what readers look for.
    needCopy.map((m) => ({
      ...m,
      createdAt: m.releasedAt ? new Date(m.releasedAt) : m.createdAt,
      isNewThisRun: dryRun ? !known.has(m.openrouterId) : newIds.has(m.openrouterId ?? ""),
    })),
    MAX_GENERATIONS,
  );
  // In a dry run the new drafts aren't in the DB; count them as the first in line.
  const planned = dryRun ? Math.min(MAX_GENERATIONS, fresh.length + needCopy.length) : chosen.length;
  if (!generator) {
    log.push("skip    copy: set OPENROUTER_API_KEY or GEMINI_API_KEY to draft summaries");
    bump("copy.skippedNoKey", planned);
  } else if (dryRun) {
    bump("copy.planned", planned);
    log.push(`copy    would draft ${planned} with ${generator.label}`);
  } else {
    log.push(`copy    using ${generator.label}`);
    const facts = chosen.length
      ? await db
          .select({
            id: models.id,
            name: models.name,
            openrouterId: models.openrouterId,
            provider: providers.name,
            description: models.description,
            contextWindow: models.contextWindow,
            releasedAt: models.releasedAt,
            inputModalities: models.inputModalities,
            outputModalities: models.outputModalities,
          })
          .from(models)
          .innerJoin(providers, eq(providers.slug, models.providerSlug))
          .where(inArray(models.id, chosen.map((c) => c.id)))
      : [];

    // Two at a time: quicker than one by one, gentle on free-tier rate limits.
    const queue = [...chosen];
    const worker = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        if (Date.now() - started > GENERATION_BUDGET_MS) {
          bump("copy.deferred");
          continue;
        }
        const f = facts.find((x) => x.id === c!.id);
        if (!f) continue;
        const price = lastPrice.get(priceKey(c.id, "openrouter"));
        try {
          const copy = await generator.generate({
            ...f,
            openrouterId: f.openrouterId ?? c.slug,
            inputUsdPerMtok: price?.input ?? null,
            outputUsdPerMtok: price?.output ?? null,
          });
          await db
            .update(models)
            .set({ summary: copy.summary, strengths: copy.strengths, weaknesses: copy.weaknesses, summaryModel: copy.by, summaryAt: new Date() })
            .where(and(eq(models.id, c.id), isNull(models.summary)));
          bump("copy.drafted");
          note(diff.generations, { model: c.slug, result: "drafted" });
        } catch (error) {
          bump("copy.failed");
          failed("copy.generate", error, c.slug);
          note(diff.generations, { model: c.slug, result: "failed" });
        }
      }
    };
    await Promise.all([worker(), worker()]);
    if (counts["copy.deferred"]) log.push(`copy    deferred ${counts["copy.deferred"]}: time budget reached`);
  }

  // ---- e. Log the run ----------------------------------------------------
  const status: SyncReport["status"] = errors.length === 0 ? "succeeded" : openrouter.length || counts["aa.fetched"] ? "partial" : "failed";
  const trimmedLog = log.slice(0, 300);
  if (!dryRun && runId !== null) {
    await db
      .update(syncRuns)
      .set({ status, finishedAt: new Date(), counts, errors: errors.slice(0, 100), log: trimmedLog })
      .where(eq(syncRuns.id, runId));
  }

  return {
    dryRun,
    runId,
    status,
    startedAt: new Date(started).toISOString(),
    durationMs: Date.now() - started,
    counts,
    errors,
    log: trimmedLog,
    diff,
  };
}

/** Marks runs that never finished (a crashed or timed-out function) as failed. */
export async function closeStaleRuns() {
  await getDb()
    .update(syncRuns)
    .set({ status: "failed", finishedAt: new Date(), errors: sql`${syncRuns.errors} || '[{"step":"run","message":"did not finish (timed out or crashed)"}]'::jsonb` })
    .where(and(eq(syncRuns.status, "running"), sql`${syncRuns.startedAt} < now() - interval '15 minutes'`));
}
