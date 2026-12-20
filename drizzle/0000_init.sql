CREATE TYPE "public"."ingestion_status" AS ENUM('running', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."ticker_event_type" AS ENUM('launch', 'price_change', 'deprecation');--> statement-breakpoint
CREATE TABLE "benchmark_scores" (
	"id" serial PRIMARY KEY NOT NULL,
	"benchmark_slug" text NOT NULL,
	"value" numeric(10, 4) NOT NULL,
	"model_id" integer NOT NULL,
	"source_slug" text NOT NULL,
	"as_of" date NOT NULL,
	"ingestion_run_id" integer,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "benchmarks" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"source_slug" text NOT NULL,
	"unit" text NOT NULL,
	"higher_is_better" boolean DEFAULT true NOT NULL,
	"url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ingestion_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_slug" text NOT NULL,
	"status" "ingestion_status" DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"stats" jsonb,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "models" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"provider_slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"released_at" date,
	"deprecated_at" date,
	"context_window" integer,
	"max_output_tokens" integer,
	"input_modalities" text[] DEFAULT '{}' NOT NULL,
	"output_modalities" text[] DEFAULT '{}' NOT NULL,
	"open_weights" boolean,
	"source_slug" text NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "models_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "prices" (
	"id" serial PRIMARY KEY NOT NULL,
	"input_usd_per_mtok" numeric(12, 6),
	"output_usd_per_mtok" numeric(12, 6),
	"cached_input_usd_per_mtok" numeric(12, 6),
	"usd_per_image" numeric(12, 6),
	"model_id" integer NOT NULL,
	"source_slug" text NOT NULL,
	"as_of" date NOT NULL,
	"ingestion_run_id" integer,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "providers" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "samples" (
	"id" serial PRIMARY KEY NOT NULL,
	"task_slug" text NOT NULL,
	"prompt_key" text NOT NULL,
	"prompt" text NOT NULL,
	"output" text NOT NULL,
	"output_format" text DEFAULT 'text' NOT NULL,
	"latency_ms" integer,
	"output_tokens" integer,
	"generated_at" timestamp with time zone NOT NULL,
	"model_id" integer NOT NULL,
	"source_slug" text NOT NULL,
	"as_of" date NOT NULL,
	"ingestion_run_id" integer,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"attribution_required" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "speeds" (
	"id" serial PRIMARY KEY NOT NULL,
	"output_tokens_per_second" numeric(10, 2),
	"ttft_ms" integer,
	"model_id" integer NOT NULL,
	"source_slug" text NOT NULL,
	"as_of" date NOT NULL,
	"ingestion_run_id" integer,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_benchmarks" (
	"task_slug" text NOT NULL,
	"benchmark_slug" text NOT NULL,
	"weight" numeric(4, 3) NOT NULL,
	CONSTRAINT "task_benchmarks_task_slug_benchmark_slug_pk" PRIMARY KEY("task_slug","benchmark_slug")
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"sort_order" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ticker_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" "ticker_event_type" NOT NULL,
	"model_id" integer NOT NULL,
	"summary" text NOT NULL,
	"details" jsonb,
	"occurred_at" timestamp with time zone NOT NULL,
	"source_slug" text NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verdicts" (
	"id" serial PRIMARY KEY NOT NULL,
	"task_slug" text NOT NULL,
	"pick_model_id" integer NOT NULL,
	"runner_up_model_id" integer,
	"budget_model_id" integer,
	"headline" text NOT NULL,
	"rationale" text NOT NULL,
	"as_of" date NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "benchmark_scores" ADD CONSTRAINT "benchmark_scores_benchmark_slug_benchmarks_slug_fk" FOREIGN KEY ("benchmark_slug") REFERENCES "public"."benchmarks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benchmark_scores" ADD CONSTRAINT "benchmark_scores_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benchmark_scores" ADD CONSTRAINT "benchmark_scores_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benchmark_scores" ADD CONSTRAINT "benchmark_scores_ingestion_run_id_ingestion_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."ingestion_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "benchmarks" ADD CONSTRAINT "benchmarks_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ingestion_runs" ADD CONSTRAINT "ingestion_runs_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "models" ADD CONSTRAINT "models_provider_slug_providers_slug_fk" FOREIGN KEY ("provider_slug") REFERENCES "public"."providers"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "models" ADD CONSTRAINT "models_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_ingestion_run_id_ingestion_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."ingestion_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_task_slug_tasks_slug_fk" FOREIGN KEY ("task_slug") REFERENCES "public"."tasks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_ingestion_run_id_ingestion_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."ingestion_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speeds" ADD CONSTRAINT "speeds_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speeds" ADD CONSTRAINT "speeds_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speeds" ADD CONSTRAINT "speeds_ingestion_run_id_ingestion_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."ingestion_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_benchmarks" ADD CONSTRAINT "task_benchmarks_task_slug_tasks_slug_fk" FOREIGN KEY ("task_slug") REFERENCES "public"."tasks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_benchmarks" ADD CONSTRAINT "task_benchmarks_benchmark_slug_benchmarks_slug_fk" FOREIGN KEY ("benchmark_slug") REFERENCES "public"."benchmarks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticker_events" ADD CONSTRAINT "ticker_events_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticker_events" ADD CONSTRAINT "ticker_events_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_task_slug_tasks_slug_fk" FOREIGN KEY ("task_slug") REFERENCES "public"."tasks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_pick_model_id_models_id_fk" FOREIGN KEY ("pick_model_id") REFERENCES "public"."models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_runner_up_model_id_models_id_fk" FOREIGN KEY ("runner_up_model_id") REFERENCES "public"."models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verdicts" ADD CONSTRAINT "verdicts_budget_model_id_models_id_fk" FOREIGN KEY ("budget_model_id") REFERENCES "public"."models"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "benchmark_scores_model_id_benchmark_slug_source_slug_as_of_index" ON "benchmark_scores" USING btree ("model_id","benchmark_slug","source_slug","as_of");--> statement-breakpoint
CREATE INDEX "benchmark_scores_benchmark_slug_review_status_index" ON "benchmark_scores" USING btree ("benchmark_slug","review_status");--> statement-breakpoint
CREATE INDEX "ingestion_runs_source_slug_started_at_index" ON "ingestion_runs" USING btree ("source_slug","started_at");--> statement-breakpoint
CREATE INDEX "models_provider_slug_index" ON "models" USING btree ("provider_slug");--> statement-breakpoint
CREATE INDEX "models_review_status_index" ON "models" USING btree ("review_status");--> statement-breakpoint
CREATE UNIQUE INDEX "prices_model_id_source_slug_as_of_index" ON "prices" USING btree ("model_id","source_slug","as_of");--> statement-breakpoint
CREATE INDEX "prices_model_id_review_status_index" ON "prices" USING btree ("model_id","review_status");--> statement-breakpoint
CREATE UNIQUE INDEX "samples_prompt_key_model_id_index" ON "samples" USING btree ("prompt_key","model_id");--> statement-breakpoint
CREATE INDEX "samples_task_slug_review_status_index" ON "samples" USING btree ("task_slug","review_status");--> statement-breakpoint
CREATE UNIQUE INDEX "speeds_model_id_source_slug_as_of_index" ON "speeds" USING btree ("model_id","source_slug","as_of");--> statement-breakpoint
CREATE INDEX "speeds_model_id_review_status_index" ON "speeds" USING btree ("model_id","review_status");--> statement-breakpoint
CREATE INDEX "ticker_events_review_status_occurred_at_index" ON "ticker_events" USING btree ("review_status","occurred_at");--> statement-breakpoint
CREATE INDEX "verdicts_task_slug_review_status_as_of_index" ON "verdicts" USING btree ("task_slug","review_status","as_of");