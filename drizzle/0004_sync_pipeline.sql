CREATE TYPE "public"."sync_status" AS ENUM('running', 'succeeded', 'partial', 'failed');--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"trigger" text NOT NULL,
	"status" "sync_status" DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"counts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"errors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"log" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "benchmark_scores" DROP CONSTRAINT "benchmark_scores_ingestion_run_id_ingestion_runs_id_fk";
--> statement-breakpoint
ALTER TABLE "prices" DROP CONSTRAINT "prices_ingestion_run_id_ingestion_runs_id_fk";
--> statement-breakpoint
ALTER TABLE "samples" DROP CONSTRAINT "samples_ingestion_run_id_ingestion_runs_id_fk";
--> statement-breakpoint
ALTER TABLE "speeds" DROP CONSTRAINT "speeds_ingestion_run_id_ingestion_runs_id_fk";
--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "openrouter_id" text;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "aa_slug" text;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "summary" text;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "strengths" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "weaknesses" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "summary_model" text;--> statement-breakpoint
ALTER TABLE "models" ADD COLUMN "summary_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "samples" ADD COLUMN "source_kind" text DEFAULT 'app' NOT NULL;--> statement-breakpoint
ALTER TABLE "samples" ADD COLUMN "plan_name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "task_verdicts" ADD COLUMN "headline" text;--> statement-breakpoint
ALTER TABLE "task_verdicts" ADD COLUMN "tradeoffs" text;--> statement-breakpoint
CREATE INDEX "sync_runs_started_at_index" ON "sync_runs" USING btree ("started_at");--> statement-breakpoint
ALTER TABLE "benchmark_scores" ADD CONSTRAINT "benchmark_scores_ingestion_run_id_sync_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."sync_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_ingestion_run_id_sync_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."sync_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_ingestion_run_id_sync_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."sync_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speeds" ADD CONSTRAINT "speeds_ingestion_run_id_sync_runs_id_fk" FOREIGN KEY ("ingestion_run_id") REFERENCES "public"."sync_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "models" ADD CONSTRAINT "models_openrouterId_unique" UNIQUE("openrouter_id");