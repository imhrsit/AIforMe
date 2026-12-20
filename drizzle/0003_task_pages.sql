CREATE TABLE "task_prompts" (
	"key" text PRIMARY KEY NOT NULL,
	"task_slug" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app_plans" ADD COLUMN "inr_per_month" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "samples" ADD COLUMN "captured_via" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "what_matters" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "task_prompts" ADD CONSTRAINT "task_prompts_task_slug_tasks_slug_fk" FOREIGN KEY ("task_slug") REFERENCES "public"."tasks"("slug") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_prompts_task_slug_sort_order_index" ON "task_prompts" USING btree ("task_slug","sort_order");--> statement-breakpoint
ALTER TABLE "samples" ADD CONSTRAINT "samples_prompt_key_task_prompts_key_fk" FOREIGN KEY ("prompt_key") REFERENCES "public"."task_prompts"("key") ON DELETE cascade ON UPDATE no action;