CREATE TABLE "app_plan_models" (
	"plan_id" integer NOT NULL,
	"model_id" integer NOT NULL,
	CONSTRAINT "app_plan_models_plan_id_model_id_pk" PRIMARY KEY("plan_id","model_id")
);
--> statement-breakpoint
CREATE TABLE "app_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"app_slug" text NOT NULL,
	"name" text NOT NULL,
	"usd_per_month" numeric(8, 2) NOT NULL,
	"url" text,
	"source_slug" text NOT NULL,
	"as_of" date NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "apps" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_verdicts" (
	"id" serial PRIMARY KEY NOT NULL,
	"task_slug" text NOT NULL,
	"model_id" integer NOT NULL,
	"rank" smallint NOT NULL,
	"reason" text NOT NULL,
	"as_of" date NOT NULL,
	"review_status" "review_status" DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "category" text DEFAULT 'Other' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "phrase" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "app_plan_models" ADD CONSTRAINT "app_plan_models_plan_id_app_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."app_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_plan_models" ADD CONSTRAINT "app_plan_models_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_plans" ADD CONSTRAINT "app_plans_app_slug_apps_slug_fk" FOREIGN KEY ("app_slug") REFERENCES "public"."apps"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_plans" ADD CONSTRAINT "app_plans_source_slug_sources_slug_fk" FOREIGN KEY ("source_slug") REFERENCES "public"."sources"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_verdicts" ADD CONSTRAINT "task_verdicts_task_slug_tasks_slug_fk" FOREIGN KEY ("task_slug") REFERENCES "public"."tasks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_verdicts" ADD CONSTRAINT "task_verdicts_model_id_models_id_fk" FOREIGN KEY ("model_id") REFERENCES "public"."models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_plans_app_slug_name_index" ON "app_plans" USING btree ("app_slug","name");--> statement-breakpoint
CREATE UNIQUE INDEX "task_verdicts_task_slug_model_id_index" ON "task_verdicts" USING btree ("task_slug","model_id");--> statement-breakpoint
CREATE INDEX "task_verdicts_task_slug_review_status_rank_index" ON "task_verdicts" USING btree ("task_slug","review_status","rank");