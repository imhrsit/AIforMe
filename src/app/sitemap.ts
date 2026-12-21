import type { MetadataRoute } from "next";

import { getSitemapData } from "@/db/queries/sitemap";
import { absoluteUrl } from "@/lib/site-url";

/** Home, the models index, every task and every published model. Regenerated with the data (hourly). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { tasks, models } = await getSitemapData();
  const newest = [...tasks.map((t) => t.lastModified), ...models.map((m) => m.lastModified)].filter((d): d is string => !!d).sort().at(-1);
  return [
    { url: absoluteUrl("/"), lastModified: newest, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/models"), lastModified: newest, changeFrequency: "daily", priority: 0.7 },
    ...tasks.map((t) => ({ url: absoluteUrl(`/tasks/${t.slug}`), lastModified: t.lastModified ?? undefined, changeFrequency: "daily" as const, priority: 0.9 })),
    ...models.map((m) => ({
      url: absoluteUrl(`/models/${m.slug.split("/").map(encodeURIComponent).join("/")}`),
      lastModified: m.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
