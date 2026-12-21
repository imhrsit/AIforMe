import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CompareTable } from "@/components/model/compare-table";
import { buttonClasses } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { SectionLabel } from "@/components/ui/section-label";
import { getModelDetail } from "@/db/queries/models";
import { DEFAULT_OG_IMAGE, pageMetadata } from "@/lib/site-url";

export const metadata: Metadata = pageMetadata({
  title: "Compare AI models side by side",
  description: "Up to three AI models side by side: price, speed, context window and benchmarks, with the better value in each row marked.",
  path: "/compare",
  image: DEFAULT_OG_IMAGE,
});

const MAX = 3;
const SLUG = /^[a-z0-9][a-z0-9._:/-]{0,99}$/i;

/** The shell is static; the columns depend on ?models= and render per request. */
export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <article className="pt-12 md:pt-16">
      <SectionLabel tone="ink">Compare</SectionLabel>
      <h1 className="mt-4 font-serif text-d2 md:text-d1">Side by side</h1>
      <Suspense fallback={<p className="mt-10 font-mono text-mono-sm text-muted">Setting the columns.</p>}>
        <CompareBody searchParams={searchParams} />
      </Suspense>
    </article>
  );
}

async function CompareBody({ searchParams }: Pick<PageProps<"/compare">, "searchParams">) {
  const raw = (await searchParams).models;
  const value = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const slugs = [...new Set(value.split(",").map((s) => s.trim()))].filter((s) => SLUG.test(s)).slice(0, MAX);

  if (slugs.length === 0) {
    return (
      <div className="mt-10 border-t-(length:--rule-ink) border-fg pt-3">
        <p className="font-mono text-mono">Nothing to compare yet.</p>
        <p className="mt-2 flex flex-wrap items-center gap-1 text-ui-sm text-muted">
          Press <Kbd>c</Kbd> on a model in any list to add it to the tray, up to {MAX}, or open{" "}
          <Link href="/models" className="text-fg underline underline-offset-2">
            every model
          </Link>
          .
        </p>
      </div>
    );
  }

  const found = await Promise.all(slugs.map((s) => getModelDetail(s)));
  const models = found.filter((m) => m !== null);
  const missing = slugs.filter((_, i) => !found[i]);
  const without = (slug: string) => {
    const rest = models.map((m) => m.slug).filter((s) => s !== slug);
    return rest.length ? `/compare?models=${rest.join(",")}` : "/compare";
  };

  return (
    <div className="mt-10">
      {missing.length ? (
        <p className="mb-4 font-mono text-mono-sm text-muted">Not published, so not shown: {missing.join(", ")}.</p>
      ) : null}
      {models.length ? (
        <CompareTable models={models} removeHref={without} />
      ) : (
        <p className="border-t border-rule pt-3 font-mono text-mono">None of these models is published yet.</p>
      )}
      {models.length && models.length < MAX ? (
        <p className="mt-6">
          <Link href="/models" className={buttonClasses("text")}>
            Add another from every model &rarr;
          </Link>
        </p>
      ) : null}
    </div>
  );
}
