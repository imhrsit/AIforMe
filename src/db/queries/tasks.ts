import { and, asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { getDb } from "@/db";
import { runtimeDatabaseUrl } from "@/db/client";
import { models, samples, taskPrompts, tasks } from "@/db/schema";

export type OutputSample = {
  slug: string;
  name: string;
  output: string;
  format: string;
  capturedVia: string;
  generatedAt: string;
  outputTokens: number | null;
  source: string;
};

export type TaskPromptWithOutputs = {
  key: string;
  title: string;
  body: string;
  samples: OutputSample[];
};

/** Every task slug, in display order. */
export async function getTaskSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("tasks");
  if (!runtimeDatabaseUrl()) return [];
  const rows = await getDb().select({ slug: tasks.slug }).from(tasks).orderBy(asc(tasks.sortOrder));
  return rows.map((r) => r.slug);
}

/** The task's prompts with their approved outputs, from published models only. */
export async function getTaskOutputs(taskSlug: string): Promise<TaskPromptWithOutputs[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("tasks", `task:${taskSlug}`);
  if (!runtimeDatabaseUrl()) return [];

  const db = getDb();
  const [promptRows, sampleRows] = await db.batch([
    db
      .select()
      .from(taskPrompts)
      .where(eq(taskPrompts.taskSlug, taskSlug))
      .orderBy(asc(taskPrompts.sortOrder), asc(taskPrompts.title)),
    db
      .select({
        promptKey: samples.promptKey,
        slug: models.slug,
        name: models.name,
        output: samples.output,
        format: samples.outputFormat,
        capturedVia: samples.capturedVia,
        generatedAt: samples.generatedAt,
        outputTokens: samples.outputTokens,
        source: samples.sourceSlug,
      })
      .from(samples)
      .innerJoin(models, eq(models.id, samples.modelId))
      .where(
        and(eq(samples.taskSlug, taskSlug), eq(samples.reviewStatus, "approved"), eq(models.reviewStatus, "approved")),
      )
      .orderBy(asc(samples.promptKey), asc(models.name)),
  ]);

  return promptRows.map((p) => ({
    key: p.key,
    title: p.title,
    body: p.body,
    samples: sampleRows
      .filter((s) => s.promptKey === p.key)
      .map((s) => ({
        slug: s.slug,
        name: s.name,
        output: s.output,
        format: s.format,
        capturedVia: s.capturedVia,
        generatedAt: s.generatedAt.toISOString().slice(0, 10),
        outputTokens: s.outputTokens,
        source: s.source,
      })),
  }));
}
