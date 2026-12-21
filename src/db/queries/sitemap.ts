import { asc, eq, max } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { getDb } from "@/db";
import { runtimeDatabaseUrl } from "@/db/client";
import { models, tasks, taskVerdicts } from "@/db/schema";

export type SitemapData = {
  tasks: { slug: string; lastModified: string | null }[];
  models: { slug: string; lastModified: string }[];
};

/** Published tasks and models with the date their content last changed. */
export async function getSitemapData(): Promise<SitemapData> {
  "use cache";
  cacheLife("hours");
  cacheTag("tasks", "models");
  if (!runtimeDatabaseUrl()) return { tasks: [], models: [] };

  const db = getDb();
  const [taskRows, modelRows] = await db.batch([
    db
      .select({ slug: tasks.slug, verdictAsOf: max(taskVerdicts.asOf), updatedAt: tasks.updatedAt })
      .from(tasks)
      .leftJoin(taskVerdicts, eq(taskVerdicts.taskSlug, tasks.slug))
      .groupBy(tasks.slug, tasks.updatedAt, tasks.sortOrder)
      .orderBy(asc(tasks.sortOrder)),
    db.select({ slug: models.slug, updatedAt: models.updatedAt }).from(models).where(eq(models.reviewStatus, "approved")).orderBy(asc(models.slug)),
  ]);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  return {
    tasks: taskRows.map((t) => {
      const updated = day(t.updatedAt);
      return { slug: t.slug, lastModified: t.verdictAsOf && t.verdictAsOf > updated ? t.verdictAsOf : updated };
    }),
    models: modelRows.map((m) => ({ slug: m.slug, lastModified: day(m.updatedAt) })),
  };
}
