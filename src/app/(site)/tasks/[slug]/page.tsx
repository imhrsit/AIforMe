import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Contender, primarySource } from "@/components/finder/contender";
import { OutputMarkdown } from "@/components/task/output-markdown";
import { OutputsViewer, type ViewerPrompt } from "@/components/task/outputs-viewer";
import { RankingTable, type RankingRow } from "@/components/task/ranking-table";
import { PartNumber } from "@/components/ui/part-number";
import { Rule } from "@/components/ui/rule";
import { SectionLabel } from "@/components/ui/section-label";
import { Verdict } from "@/components/ui/verdict";
import { getHomeData } from "@/db/queries/home";
import { getTaskOutputs, getTaskSlugs } from "@/db/queries/tasks";
import { extractCode } from "@/lib/diff";
import { blended, recommend } from "@/lib/recommend";
import { jsonLdScript, rankingJsonLd, taskDescription, taskTitle } from "@/lib/seo";
import { absoluteUrl, pageMetadata } from "@/lib/site-url";
import { approxTokens, countWords } from "@/lib/text-stats";

const GRID = "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6";

/** Prerender every task; data inside is cached for an hour (ISR). */
export async function generateStaticParams() {
  const slugs = await getTaskSlugs();
  // Cache Components needs at least one param; the placeholder 404s.
  return (slugs.length ? slugs : ["__none__"]).map((slug) => ({ slug }));
}

async function loadTask(slug: string) {
  const home = await getHomeData();
  return { home, task: home.tasks.find((t) => t.slug === slug) };
}

export async function generateMetadata({ params }: PageProps<"/tasks/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { home, task } = await loadTask(slug);
  if (!task) return { title: "Task not found" };
  const picks = recommend({ candidates: task.candidates, priority: "quality", budget: "no-limit" });
  return pageMetadata({
    title: taskTitle(task, home.printedAt),
    description: taskDescription(task, picks, home.printedAt),
    path: `/tasks/${task.slug}`,
  });
}

const modelPath = (slug: string) => `/models/${slug.split("/").map(encodeURIComponent).join("/")}`;

export default async function TaskPage({ params }: PageProps<"/tasks/[slug]">) {
  const { slug } = await params;
  const [{ home, task }, prompts] = await Promise.all([loadTask(slug), getTaskOutputs(slug)]);
  if (!task) notFound();

  const { pick, runnerUp, budgetPick } = recommend({ candidates: task.candidates, priority: "quality", budget: "no-limit" });
  const sourceBy = new Map(home.sources.map((s) => [s.slug, s]));
  const rankBy = new Map(task.candidates.map((c) => [c.slug, c.rank]));

  const viewerPrompts: ViewerPrompt[] = prompts.map((p) => ({
    key: p.key,
    title: p.title,
    body: p.body,
    outputs: [...p.samples]
      .sort((a, b) => (rankBy.get(a.slug) ?? 999) - (rankBy.get(b.slug) ?? 999) || a.name.localeCompare(b.name))
      .slice(0, 3)
      .map((s) => ({
        slug: s.slug,
        name: s.name,
        capturedVia: s.capturedVia,
        generatedAt: s.generatedAt,
        words: countWords(s.output),
        tokens: s.outputTokens ?? approxTokens(s.output),
        tokensExact: s.outputTokens !== null,
        code: extractCode(s.output, s.format),
        body: <OutputMarkdown source={s.output} format={s.format} />,
      })),
  }));

  const rows: RankingRow[] = task.candidates.map((c) => ({
    slug: c.slug,
    name: c.name,
    rank: c.rank,
    scores: Object.fromEntries(task.benchmarks.map((b) => [b.slug, c.scores.find((s) => s.benchmark === b.slug)?.value ?? null])),
    blended: blended(c),
    input: c.inputUsdPerMtok,
    output: c.outputUsdPerMtok,
    tokensPerSecond: c.outputTokensPerSecond,
    contextWindow: c.contextWindow,
  }));

  const jsonLd = rankingJsonLd(
    taskTitle(task, home.printedAt),
    absoluteUrl(`/tasks/${task.slug}`),
    task.candidates.map((c) => ({ name: c.name, url: absoluteUrl(modelPath(c.slug)) })),
  );

  return (
    <article>
      {task.candidates.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} /> : null}
      <header className={`${GRID} gap-y-4 pt-12 md:pt-16`}>
        <div className="col-span-4 md:col-span-8">
          <SectionLabel tone="ink">{task.category} · Task</SectionLabel>
          <h1 className="mt-4 font-serif text-d2 md:text-d1">{task.name}</h1>
          <p className="mt-4 max-w-[60ch] text-ui text-pretty">{task.summary}</p>
        </div>
      </header>

      <section aria-label="Verdict" className="mt-12">
        {pick ? (
          <div className={`${GRID} gap-y-10`}>
            <Verdict
              className="col-span-4 md:col-span-12 lg:col-span-6"
              as="h2"
              kicker="The pick"
              headline={pick.headline ?? <>Use {pick.name} for this.</>}
              deck={pick.reason}
              updated={pick.verdictAsOf}
              source={primarySource(pick, sourceBy)}
            >
              <PartNumber slug={pick.slug} />
              {pick.tradeoffs ? <p className="mt-3 text-ui-sm text-muted">Tradeoff: {pick.tradeoffs}</p> : null}
            </Verdict>
            <Contender className="col-span-4 md:col-span-6 lg:col-span-3" label="Runner-up" model={runnerUp} empty="No runner-up yet." />
            <Contender className="col-span-4 md:col-span-6 lg:col-span-3" label="Budget pick" model={budgetPick} empty="No third model on the shortlist yet." />
          </div>
        ) : (
          <div className="border-t-(length:--rule-ink) border-fg pt-3">
            <SectionLabel tone="ink">The pick</SectionLabel>
            <p className="mt-5 font-mono text-mono">No verdict yet for this task. Data pending.</p>
          </div>
        )}
      </section>

      <section aria-labelledby="what-matters" className="mt-20">
        <Rule weight="ink" label={<span id="what-matters">§1 What matters for this task</span>} />
        {task.whatMatters.length ? (
          <ol className={`${GRID} mt-6 gap-y-6`}>
            {task.whatMatters.map((w, i) => (
              <li key={w.factor} className="col-span-4 border-t border-rule pt-3">
                <p className="flex items-baseline gap-3">
                  <span className="font-mono text-mono-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-ui font-medium">{w.factor}</span>
                </p>
                <p className="mt-2 pl-8 text-ui-sm text-pretty text-muted">{w.why}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-6 font-mono text-mono-sm text-muted">Criteria pending.</p>
        )}
      </section>

      <section aria-labelledby="outputs" className="mt-20">
        <Rule weight="ink" label={<span id="outputs">§2 The outputs</span>} aside="Same prompt, side by side" />
        <div className="mt-6">
          <OutputsViewer prompts={viewerPrompts} />
        </div>
      </section>

      <section aria-labelledby="ranking" className="mt-20">
        <Rule weight="ink" label={<span id="ranking">§3 Full ranking</span>} aside={`${rows.length} published`} />
        <div className="mt-6">
          <RankingTable rows={rows} benchmarks={task.benchmarks} caption={`Every published model for ${task.name.toLowerCase()}`} />
        </div>
      </section>
    </article>
  );
}
