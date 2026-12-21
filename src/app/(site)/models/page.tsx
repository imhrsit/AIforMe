import type { Metadata } from "next";

import { ModelsIndex } from "@/components/model/models-index";
import { SectionLabel } from "@/components/ui/section-label";
import { listModels } from "@/db/queries/models";
import { DEFAULT_OG_IMAGE, pageMetadata } from "@/lib/site-url";

export const metadata: Metadata = pageMetadata({
  title: "Every AI model: price, speed and context window",
  description: "Every published AI model with its latest price per 1M tokens, output speed and context window. Filter by provider, modality, open weights and price.",
  path: "/models",
  image: DEFAULT_OG_IMAGE,
});

export default async function ModelsPage() {
  const models = await listModels();

  return (
    <article className="pt-12 md:pt-16">
      <SectionLabel tone="ink">Index</SectionLabel>
      <h1 className="mt-4 font-serif text-d2 md:text-d1">Every model</h1>
      <p className="mt-4 mb-10 max-w-[60ch] text-ui text-pretty">
        Published models with their latest price, speed and context. Filter, sort by any column, and press{" "}
        <kbd className="border border-muted px-1 font-mono text-mono-sm">c</kbd> on a model to add it to compare.
      </p>
      <ModelsIndex models={models} />
    </article>
  );
}
