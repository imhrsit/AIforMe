import { cacheLife, cacheTag } from "next/cache";

import type { PaletteItem } from "@/lib/palette-search";

import { getHomeData } from "./home";
import { listModels } from "./models";

/** Everything Cmd/Ctrl+K can jump to. */
export async function getPaletteItems(): Promise<PaletteItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("home", "models");

  const [home, models] = await Promise.all([getHomeData(), listModels()]);
  return [
    { id: "go-finder", group: "Go to", label: "Finder", detail: "/", keywords: "home find pick", href: "/#finder" },
    { id: "go-models", group: "Go to", label: "All models", detail: "/models", keywords: "index list table filter", href: "/models" },
    ...home.tasks.map(
      (t): PaletteItem => ({
        id: `task-${t.slug}`,
        group: "Tasks",
        label: t.name,
        detail: t.category,
        keywords: `${t.phrase} ${t.summary}`,
        href: `/tasks/${t.slug}`,
      }),
    ),
    ...models.map(
      (m): PaletteItem => ({
        id: `model-${m.slug}`,
        group: "Models",
        label: m.name,
        detail: m.slug,
        keywords: m.provider,
        href: `/models/${m.slug}`,
      }),
    ),
  ];
}
