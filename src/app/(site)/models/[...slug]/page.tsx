import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { NewStamp, isNew, ModelDatasheet, PlansTable, RankList } from "@/components/model/model-sheet";
import { PriceHistoryChart } from "@/components/model/price-history-chart";
import { AddToCompare } from "@/components/site/compare-tray";
import { PartNumber } from "@/components/ui/part-number";
import { Rule } from "@/components/ui/rule";
import { SectionLabel } from "@/components/ui/section-label";
import { getHomeData } from "@/db/queries/home";
import { getModelDetail, getModelSlugs } from "@/db/queries/models";
import { formatDate, formatTokens, formatUsd } from "@/lib/format";
import { fitSentences } from "@/lib/seo";
import { pageMetadata } from "@/lib/site-url";
import { standing } from "@/lib/standing";

const GRID = "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6";

/** Model slugs are provider/model, so the route is a catch-all: /models/meridian/orion-4-pro. */
const joinSlug = (parts: string[]) => parts.map(decodeURIComponent).join("/");

/** Prerender every published model; data inside is cached for an hour (ISR). */
export async function generateStaticParams() {
  const slugs = await getModelSlugs();
  // Cache Components needs at least one param; the placeholder 404s.
  return (slugs.length ? slugs : ["__none__"]).map((slug) => ({ slug: slug.split("/") }));
}

export async function generateMetadata({ params }: PageProps<"/models/[...slug]">): Promise<Metadata> {
  const slug = joinSlug((await params).slug);
  const model = await getModelDetail(slug);
  if (!model) return { title: "Model not found" };
  const facts = [
    model.contextWindow !== null ? `${formatTokens(model.contextWindow)} context` : null,
    model.inputUsdPerMtok !== null && model.outputUsdPerMtok !== null
      ? `${formatUsd(model.inputUsdPerMtok)} / ${formatUsd(model.outputUsdPerMtok)} per 1M tokens`
      : null,
  ].filter(Boolean);
  const path = model.slug.split("/").map(encodeURIComponent).join("/");
  return pageMetadata({
    title: `${model.name}: price, speed and benchmarks`,
    description: fitSentences([`${model.name} (${model.slug}) by ${model.provider}${facts.length ? `: ${facts.join(", ")}` : ""}.`, "Benchmarks, speed, price history and the tasks it's best for."]),
    path: `/models/${path}`,
    image: { url: `/og/models/${path}`, alt: `Datasheet header for ${model.name}: part number, provider, dates, context window, price and speed.` },
  });
}

export default async function ModelPage({ params }: PageProps<"/models/[...slug]">) {
  const slug = joinSlug((await params).slug);
  const [model, home] = await Promise.all([getModelDetail(slug), getHomeData()]);
  if (!model) notFound();

  const { best, avoid } = standing(model.ranks);
  const chartSource = home.sources.find((s) => s.slug === model.priceProvenance?.source)?.name;

  return (
    <article>
      <header className={`${GRID} gap-y-8 pt-12 md:pt-16`}>
        <div className="col-span-4 md:col-span-8">
          <SectionLabel tone="ink">Component datasheet · {model.provider}</SectionLabel>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="font-serif text-d2 md:text-d1">{model.name}</h1>
            {isNew(model, model.printedAt) ? <NewStamp /> : null}
          </div>
          <PartNumber slug={model.slug} className="mt-4" />
          {model.description ? <p className="mt-4 max-w-[62ch] text-ui text-pretty">{model.description}</p> : null}
        </div>
        <div className="col-span-4 flex flex-col justify-end md:col-span-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 border-t border-fg">
            {[
              ["Provider", model.provider],
              ["Released", model.releasedAt ? formatDate(model.releasedAt) : "—"],
              ["First seen", formatDate(model.firstSeen)],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="label border-b border-rule py-2 text-muted">{k}</dt>
                <dd className="border-b border-rule py-2 text-right font-mono text-mono-sm">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="pt-2 text-right">
            <AddToCompare slug={model.slug} name={model.name} />
          </p>
        </div>
      </header>

      {model.summary || model.strengths.length || model.weaknesses.length ? (
        <section aria-labelledby="in-brief" className={`${GRID} mt-14 gap-y-6`}>
          <div className="col-span-4 md:col-span-12">
            <Rule weight="ink" label={<span id="in-brief">In brief</span>} aside="Drafted with AI from the figures below; may contain errors" />
          </div>
          {model.summary ? <p className="col-span-4 text-ui text-pretty md:col-span-6">{model.summary}</p> : null}
          {[
            ["Strengths", model.strengths],
            ["Weaknesses", model.weaknesses],
          ].map(([title, items]) =>
            (items as string[]).length ? (
              <div key={title as string} className="col-span-4 md:col-span-3">
                <SectionLabel>{title as string}</SectionLabel>
                <ul className="mt-2 border-t border-rule">
                  {(items as string[]).map((item) => (
                    <li key={item} className="border-b border-rule py-1.5 text-ui-sm">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </section>
      ) : null}

      <div className={`${GRID} mt-14 gap-y-10`}>
        <div className="col-span-4 md:col-span-6">
          <RankList title="Best for" ranks={best} empty="Not in the top three for any task yet." />
        </div>
        <div className="col-span-4 md:col-span-6">
          <RankList
            title="Avoid for"
            ranks={avoid}
            empty="Not in the bottom third of any shortlist."
            note="Bottom third of a shortlist of four or more models: there are clearly better options."
          />
        </div>
      </div>

      <div className={`${GRID} mt-16 gap-y-14`}>
        <section aria-labelledby="datasheet" className="col-span-4 md:col-span-7">
          <Rule weight="ink" label={<span id="datasheet">§1 Datasheet</span>} aside={`Rev. ${formatDate(model.printedAt)}`} />
          <div className="mt-4">
            <ModelDatasheet model={model} sources={home.sources} />
          </div>
        </section>
        <div className="col-span-4 space-y-14 md:col-span-5">
          <section aria-labelledby="price-history">
            <Rule weight="ink" label={<span id="price-history">§2 Price history</span>} />
            <div className="mt-4">
              <PriceHistoryChart readings={model.priceHistory} until={model.printedAt} source={chartSource} />
            </div>
          </section>
          <section aria-labelledby="plans">
            <Rule weight="ink" label={<span id="plans">§3 Apps and plans</span>} />
            <div className="mt-4">
              <PlansTable plans={model.plans} />
            </div>
          </section>
        </div>
      </div>
    </article>
  );
}
