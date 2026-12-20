import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/*
 * Conventions
 * - Reference data (tasks, sources, providers, benchmarks) is keyed by a
 *   human-readable slug.
 * - Every observed number (score, price, speed) is one row per model, per
 *   source, per as-of date. Nothing is overwritten, so history and the
 *   "as of" label come for free.
 * - Anything the daily ingestion writes starts as `pending`. Public pages read
 *   `approved` rows only; a human flips the status.
 * - Column names are camelCase here and snake_case in Postgres (the `casing`
 *   option in client.ts and drizzle.config.ts).
 */

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const asOf = () => date({ mode: "string" }).notNull();
const usd = () => numeric({ precision: 12, scale: 6, mode: "number" });

export const reviewStatus = pgEnum("review_status", ["pending", "approved", "rejected"]);
export const ingestionStatus = pgEnum("ingestion_status", ["running", "succeeded", "failed"]);
export const tickerEventType = pgEnum("ticker_event_type", [
  "launch",
  "price_change",
  "deprecation",
]);

/** Review columns shared by everything ingestion can create. */
const review = () => ({
  reviewStatus: reviewStatus().notNull().default("pending"),
  reviewedAt: timestamp({ withTimezone: true }),
  reviewNote: text(),
});

// ---------------------------------------------------------------------------
// Reference data

/** Where a number came from. Shown next to every figure on the site. */
export const sources = pgTable("sources", {
  slug: text().primaryKey(),
  name: text().notNull(),
  url: text().notNull(),
  /** When true, pages must render a visible attribution link to `url`. */
  attributionRequired: boolean().notNull().default(false),
  createdAt: createdAt(),
});

/** The jobs users come to the site with. Every flow starts here. */
export const tasks = pgTable("tasks", {
  slug: text().primaryKey(),
  name: text().notNull(),
  /** One spec-sheet line describing the job. */
  summary: text().notNull(),
  sortOrder: smallint().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const providers = pgTable("providers", {
  slug: text().primaryKey(),
  name: text().notNull(),
  url: text(),
  createdAt: createdAt(),
});

export const models = pgTable(
  "models",
  {
    id: serial().primaryKey(),
    /** Part-number style ID, e.g. `anthropic/claude-sonnet-5-5` (OpenRouter's format). */
    slug: text().notNull().unique(),
    providerSlug: text()
      .notNull()
      .references(() => providers.slug),
    name: text().notNull(),
    description: text(),
    releasedAt: date({ mode: "string" }),
    deprecatedAt: date({ mode: "string" }),
    contextWindow: integer(),
    maxOutputTokens: integer(),
    inputModalities: text().array().notNull().default([]),
    outputModalities: text().array().notNull().default([]),
    openWeights: boolean(),
    /** Source that first reported the model. */
    sourceSlug: text()
      .notNull()
      .references(() => sources.slug),
    ...review(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index().on(t.providerSlug), index().on(t.reviewStatus)],
);

export const benchmarks = pgTable("benchmarks", {
  slug: text().primaryKey(),
  name: text().notNull(),
  description: text(),
  sourceSlug: text()
    .notNull()
    .references(() => sources.slug),
  /** e.g. `%`, `index`, `elo`. */
  unit: text().notNull(),
  higherIsBetter: boolean().notNull().default(true),
  url: text(),
  createdAt: createdAt(),
});

/** Which benchmarks count for a task, and how much. Editorial, set by hand. */
export const taskBenchmarks = pgTable(
  "task_benchmarks",
  {
    taskSlug: text()
      .notNull()
      .references(() => tasks.slug, { onDelete: "cascade" }),
    benchmarkSlug: text()
      .notNull()
      .references(() => benchmarks.slug, { onDelete: "cascade" }),
    weight: numeric({ precision: 4, scale: 3, mode: "number" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.taskSlug, t.benchmarkSlug] })],
);

// ---------------------------------------------------------------------------
// Ingestion and observations

export const ingestionRuns = pgTable(
  "ingestion_runs",
  {
    id: serial().primaryKey(),
    sourceSlug: text()
      .notNull()
      .references(() => sources.slug),
    status: ingestionStatus().notNull().default("running"),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
    /** Counts of rows inserted/updated/skipped, per table. */
    stats: jsonb().$type<Record<string, number>>(),
    error: text(),
  },
  (t) => [index().on(t.sourceSlug, t.startedAt)],
);

/** Columns every observation row carries. */
const observation = () => ({
  modelId: integer()
    .notNull()
    .references(() => models.id, { onDelete: "cascade" }),
  sourceSlug: text()
    .notNull()
    .references(() => sources.slug),
  asOf: asOf(),
  ingestionRunId: integer().references(() => ingestionRuns.id, { onDelete: "set null" }),
  ...review(),
  createdAt: createdAt(),
});

export const benchmarkScores = pgTable(
  "benchmark_scores",
  {
    id: serial().primaryKey(),
    benchmarkSlug: text()
      .notNull()
      .references(() => benchmarks.slug, { onDelete: "cascade" }),
    value: numeric({ precision: 10, scale: 4, mode: "number" }).notNull(),
    ...observation(),
  },
  (t) => [
    uniqueIndex().on(t.modelId, t.benchmarkSlug, t.sourceSlug, t.asOf),
    index().on(t.benchmarkSlug, t.reviewStatus),
  ],
);

/** Token prices are USD per 1M tokens; null when the model isn't priced that way. */
export const prices = pgTable(
  "prices",
  {
    id: serial().primaryKey(),
    inputUsdPerMtok: usd(),
    outputUsdPerMtok: usd(),
    cachedInputUsdPerMtok: usd(),
    /** Image models priced per generated image. */
    usdPerImage: usd(),
    ...observation(),
  },
  (t) => [
    uniqueIndex().on(t.modelId, t.sourceSlug, t.asOf),
    index().on(t.modelId, t.reviewStatus),
  ],
);

export const speeds = pgTable(
  "speeds",
  {
    id: serial().primaryKey(),
    outputTokensPerSecond: numeric({ precision: 10, scale: 2, mode: "number" }),
    /** Time to first token, milliseconds. */
    ttftMs: integer(),
    ...observation(),
  },
  (t) => [
    uniqueIndex().on(t.modelId, t.sourceSlug, t.asOf),
    index().on(t.modelId, t.reviewStatus),
  ],
);

// ---------------------------------------------------------------------------
// Editorial output

/** The headline answer for a task: pick, runner-up, budget pick. */
export const verdicts = pgTable(
  "verdicts",
  {
    id: serial().primaryKey(),
    taskSlug: text()
      .notNull()
      .references(() => tasks.slug, { onDelete: "cascade" }),
    pickModelId: integer()
      .notNull()
      .references(() => models.id),
    runnerUpModelId: integer().references(() => models.id),
    budgetModelId: integer().references(() => models.id),
    /** Set like a newspaper headline. */
    headline: text().notNull(),
    rationale: text().notNull(),
    asOf: asOf(),
    ...review(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.taskSlug, t.reviewStatus, t.asOf)],
);

/** Real side-by-side outputs: same prompt, different models. */
export const samples = pgTable(
  "samples",
  {
    id: serial().primaryKey(),
    taskSlug: text()
      .notNull()
      .references(() => tasks.slug, { onDelete: "cascade" }),
    /** Samples with the same promptKey are shown side by side. */
    promptKey: text().notNull(),
    prompt: text().notNull(),
    output: text().notNull(),
    /** `text`, `markdown`, `code` or `image_url`. */
    outputFormat: text().notNull().default("text"),
    latencyMs: integer(),
    outputTokens: integer(),
    generatedAt: timestamp({ withTimezone: true }).notNull(),
    ...observation(),
  },
  (t) => [
    uniqueIndex().on(t.promptKey, t.modelId),
    index().on(t.taskSlug, t.reviewStatus),
  ],
);

/** Feeds the ticker tape: launches, price changes, deprecations. */
export const tickerEvents = pgTable(
  "ticker_events",
  {
    id: serial().primaryKey(),
    type: tickerEventType().notNull(),
    modelId: integer()
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    /** Short line as it appears on the tape. */
    summary: text().notNull(),
    details: jsonb().$type<Record<string, unknown>>(),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
    sourceSlug: text()
      .notNull()
      .references(() => sources.slug),
    ...review(),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.reviewStatus, t.occurredAt)],
);

// ---------------------------------------------------------------------------
// Relations (for db.query)

export const providersRelations = relations(providers, ({ many }) => ({
  models: many(models),
}));

export const modelsRelations = relations(models, ({ one, many }) => ({
  provider: one(providers, { fields: [models.providerSlug], references: [providers.slug] }),
  source: one(sources, { fields: [models.sourceSlug], references: [sources.slug] }),
  benchmarkScores: many(benchmarkScores),
  prices: many(prices),
  speeds: many(speeds),
  samples: many(samples),
}));

export const tasksRelations = relations(tasks, ({ many }) => ({
  taskBenchmarks: many(taskBenchmarks),
  verdicts: many(verdicts),
  samples: many(samples),
}));

export const benchmarksRelations = relations(benchmarks, ({ one, many }) => ({
  source: one(sources, { fields: [benchmarks.sourceSlug], references: [sources.slug] }),
  scores: many(benchmarkScores),
  taskBenchmarks: many(taskBenchmarks),
}));

export const taskBenchmarksRelations = relations(taskBenchmarks, ({ one }) => ({
  task: one(tasks, { fields: [taskBenchmarks.taskSlug], references: [tasks.slug] }),
  benchmark: one(benchmarks, {
    fields: [taskBenchmarks.benchmarkSlug],
    references: [benchmarks.slug],
  }),
}));

export const benchmarkScoresRelations = relations(benchmarkScores, ({ one }) => ({
  model: one(models, { fields: [benchmarkScores.modelId], references: [models.id] }),
  benchmark: one(benchmarks, {
    fields: [benchmarkScores.benchmarkSlug],
    references: [benchmarks.slug],
  }),
  source: one(sources, { fields: [benchmarkScores.sourceSlug], references: [sources.slug] }),
}));

export const pricesRelations = relations(prices, ({ one }) => ({
  model: one(models, { fields: [prices.modelId], references: [models.id] }),
  source: one(sources, { fields: [prices.sourceSlug], references: [sources.slug] }),
}));

export const speedsRelations = relations(speeds, ({ one }) => ({
  model: one(models, { fields: [speeds.modelId], references: [models.id] }),
  source: one(sources, { fields: [speeds.sourceSlug], references: [sources.slug] }),
}));

export const verdictsRelations = relations(verdicts, ({ one }) => ({
  task: one(tasks, { fields: [verdicts.taskSlug], references: [tasks.slug] }),
  pick: one(models, {
    fields: [verdicts.pickModelId],
    references: [models.id],
    relationName: "verdictPick",
  }),
  runnerUp: one(models, {
    fields: [verdicts.runnerUpModelId],
    references: [models.id],
    relationName: "verdictRunnerUp",
  }),
  budget: one(models, {
    fields: [verdicts.budgetModelId],
    references: [models.id],
    relationName: "verdictBudget",
  }),
}));

export const samplesRelations = relations(samples, ({ one }) => ({
  task: one(tasks, { fields: [samples.taskSlug], references: [tasks.slug] }),
  model: one(models, { fields: [samples.modelId], references: [models.id] }),
  source: one(sources, { fields: [samples.sourceSlug], references: [sources.slug] }),
}));

export const tickerEventsRelations = relations(tickerEvents, ({ one }) => ({
  model: one(models, { fields: [tickerEvents.modelId], references: [models.id] }),
  source: one(sources, { fields: [tickerEvents.sourceSlug], references: [sources.slug] }),
}));
