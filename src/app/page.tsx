import { TaskFinder } from "@/components/finder/task-finder";
import { MarketsIndex } from "@/components/home/markets-index";
import { Masthead } from "@/components/home/masthead";
import { SiteFooter } from "@/components/home/site-footer";
import { Tape } from "@/components/home/tape";
import { SectionLabel } from "@/components/ui/section-label";
import { getHomeData } from "@/db/queries/home";
import { pageMetadata } from "@/lib/site-url";

export const metadata = pageMetadata({
  title: "AIforMe: which AI model to use, task by task",
  description:
    "Pick the AI model for coding, refactoring, debugging, writing, agents and more. One verdict per task, backed by benchmarks, price, speed and real outputs. Updated daily.",
  path: "/",
  absoluteTitle: true,
});

/** Static, regenerated in the background at most hourly (see getHomeData). */
export default async function Home() {
  const data = await getHomeData();

  return (
    <div className="mx-auto max-w-[90rem] px-4 md:px-8">
      <Masthead printedAt={data.printedAt} />
      <div className="mt-3">
        <Tape items={data.ticker} />
      </div>

      <main id="main" tabIndex={-1} className="outline-none">
        <section id="finder" aria-labelledby="finder-title" className="scroll-mt-6 pt-14 md:pt-20">
          <SectionLabel as="h2" id="finder-title" className="mb-5" tone="ink">
            §1 The finder
          </SectionLabel>
          <TaskFinder tasks={data.tasks} sources={data.sources} />
        </section>

        <MarketsIndex
          tasks={data.tasks}
          newModels={data.newModels}
          priceMoves={data.priceMoves}
          printedAt={data.printedAt}
        />
      </main>

      <SiteFooter sources={data.sources} printedAt={data.printedAt} />
    </div>
  );
}
