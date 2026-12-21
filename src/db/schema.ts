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
export const syncStatus = pgEnum("sync_status", ["running", "succeeded", "partial", "failed"]);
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
  /** Groups tasks in the finder and the index: "Code", "Writing"… */
  category: text().notNull().default("Other"),
  /** Verb phrase that completes "I need to …", e.g. "refactor a large codebase". */
  phrase: text().notNull().default(""),
  /** What decides the verdict for this task, one line each on why. */
  whatMatters: jsonb().$type<{ factor: string; why: string }[]>().notNull().default([]),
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
    /** OpenRouter's model id, e.g. `anthropic/claude-sonnet-4.5`. The sync matches on it. */
    openrouterId: text().unique(),
    /** Artificial Analysis model slug, once matched. */
    aaSlug: text(),
    /** AI-drafted, human-edited copy. "unknown" is a valid answer. */
    summary: text(),
    strengths: text().array().notNull().default([]),
    weaknesses: text().array().notNull().default([]),
    /** Which model wrote the draft copy, and when. */
    summaryModel: text(),
    summaryAt: timestamp({ withTimezone: true }),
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

export type SyncError = { step: string; item?: string; message: string };
export type SyncCounts = Record<string, number>;

/** One run of /api/sync. Dry runs are not recorded. */
export const syncRuns = pgTable(
  "sync_runs",
  {
    id: serial().primaryKey(),
    /** "cron" or "manual". */
    trigger: text().notNull(),
    status: syncStatus().notNull().default("running"),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
    counts: jsonb().$type<SyncCounts>().notNull().default({}),
    errors: jsonb().$type<SyncError[]>().notNull().default([]),
    /** Matching decisions and other notes, kept short. */
    log: jsonb().$type<string[]>().notNull().default([]),
  },
  (t) => [index().on(t.startedAt)],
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
  /** The sync run that wrote the row (column name kept from the first schema). */
  ingestionRunId: integer().references(() => syncRuns.id, { onDelete: "set null" }),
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

/**
 * The editorial shortlist for a task, best first. The finder starts from this
 * order and re-sorts it by the reader's priority and budget.
 */
export const taskVerdicts = pgTable(
  "task_verdicts",
  {
    id: serial().primaryKey(),
    taskSlug: text()
      .notNull()
      .references(() => tasks.slug, { onDelete: "cascade" }),
    modelId: integer()
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
    /** 1 is the editorial pick. */
    rank: smallint().notNull(),
    /** One line: why this model, for this task. */
    reason: text().notNull(),
    /** Overrides "Use <model> for this." when this row is the pick. */
    headline: text(),
    /** What you give up with this model, one or two lines. */
    tradeoffs: text(),
    asOf: asOf(),
    ...review(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.taskSlug, t.modelId), index().on(t.taskSlug, t.reviewStatus, t.rank)],
);

/** Consumer and developer apps that give access to models: chat apps, IDEs. */
export const apps = pgTable("apps", {
  slug: text().primaryKey(),
  name: text().notNull(),
  url: text().notNull(),
  createdAt: createdAt(),
});

/** A plan of an app, e.g. Free or Pro, with its monthly price. */
export const appPlans = pgTable(
  "app_plans",
  {
    id: serial().primaryKey(),
    appSlug: text()
      .notNull()
      .references(() => apps.slug, { onDelete: "cascade" }),
    name: text().notNull(),
    /** 0 for a free plan; null when the vendor publishes no USD price (e.g. Google AI in India). */
    usdPerMonth: numeric({ precision: 8, scale: 2, mode: "number" }),
    /** The Indian list price, which is set separately, not converted. Null when not sold in INR. */
    inrPerMonth: numeric({ precision: 10, scale: 2, mode: "number" }),
    url: text(),
    /** Conditions a reader should know: "Fable on usage credits", "Claude Code included". */
    notes: text(),
    sourceSlug: text()
      .notNull()
      .references(() => sources.slug),
    asOf: asOf(),
    ...review(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.appSlug, t.name)],
);

/** Which models a plan includes. */
export const appPlanModels = pgTable(
  "app_plan_models",
  {
    planId: integer()
      .notNull()
      .references(() => appPlans.id, { onDelete: "cascade" }),
    modelId: integer()
      .notNull()
      .references(() => models.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.planId, t.modelId] })],
);

/** The fixed prompts each task's outputs viewer switches between. */
export const taskPrompts = pgTable(
  "task_prompts",
  {
    /** Stable key, e.g. `refactoring-extract-hook`. */
    key: text().primaryKey(),
    taskSlug: text()
      .notNull()
      .references(() => tasks.slug, { onDelete: "cascade" }),
    /** Short name for the picker: "Extract a custom hook". */
    title: text().notNull(),
    body: text().notNull(),
    sortOrder: smallint().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.taskSlug, t.sortOrder)],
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
    promptKey: text()
      .notNull()
      .references(() => taskPrompts.key, { onDelete: "cascade" }),
    /** The prompt exactly as sent, in case the task prompt is edited later. */
    prompt: text().notNull(),
    output: text().notNull(),
    /** `text`, `markdown`, `code` or `image_url`. */
    outputFormat: text().notNull().default("text"),
    /** Where it was captured: "Claude Free app", "OpenRouter API". */
    capturedVia: text().notNull().default(""),
    /** "app" (a chat app or plan) or "api". */
    sourceKind: text().notNull().default("app"),
    /** The plan or provider it was captured on: "Claude Free", "OpenRouter". */
    planName: text().notNull().default(""),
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
  taskVerdicts: many(taskVerdicts),
  prompts: many(taskPrompts),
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

export const taskVerdictsRelations = relations(taskVerdicts, ({ one }) => ({
  task: one(tasks, { fields: [taskVerdicts.taskSlug], references: [tasks.slug] }),
  model: one(models, { fields: [taskVerdicts.modelId], references: [models.id] }),
}));

export const appsRelations = relations(apps, ({ many }) => ({
  plans: many(appPlans),
}));

export const appPlansRelations = relations(appPlans, ({ one, many }) => ({
  app: one(apps, { fields: [appPlans.appSlug], references: [apps.slug] }),
  models: many(appPlanModels),
}));

export const appPlanModelsRelations = relations(appPlanModels, ({ one }) => ({
  plan: one(appPlans, { fields: [appPlanModels.planId], references: [appPlans.id] }),
  model: one(models, { fields: [appPlanModels.modelId], references: [models.id] }),
}));

export const taskPromptsRelations = relations(taskPrompts, ({ one, many }) => ({
  task: one(tasks, { fields: [taskPrompts.taskSlug], references: [tasks.slug] }),
  samples: many(samples),
}));

export const samplesRelations = relations(samples, ({ one }) => ({
  taskPrompt: one(taskPrompts, { fields: [samples.promptKey], references: [taskPrompts.key] }),
  task: one(tasks, { fields: [samples.taskSlug], references: [tasks.slug] }),
  model: one(models, { fields: [samples.modelId], references: [models.id] }),
  source: one(sources, { fields: [samples.sourceSlug], references: [sources.slug] }),
}));

export const tickerEventsRelations = relations(tickerEvents, ({ one }) => ({
  model: one(models, { fields: [tickerEvents.modelId], references: [models.id] }),
  source: one(sources, { fields: [tickerEvents.sourceSlug], references: [sources.slug] }),
}));
