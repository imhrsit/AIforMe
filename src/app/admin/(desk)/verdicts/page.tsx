import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SectionLabel } from "@/components/ui/section-label";
import { listPublishedModels, listVerdictsForEditor } from "@/db/queries/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { cn } from "@/lib/cn";

import { RebuildButton } from "./rebuild-button";
import { VerdictEditor } from "./verdict-editor";

export const metadata: Metadata = { title: "Verdicts" };

export default function VerdictsPage({ searchParams }: PageProps<"/admin/verdicts">) {
  return (
    <>
      <SectionLabel tone="ink">Editorial</SectionLabel>
      <h1 className="mt-3 font-serif text-d2">Task verdicts</h1>
      <p className="mt-2 max-w-[62ch] text-ui-sm text-muted">
        The ranked shortlist each task starts from. Saving publishes it: the finder, the task page and model pages update straight away.
      </p>
      <div className="mt-6">
        <RebuildButton />
      </div>
      <Suspense fallback={<p className="mt-10 font-mono text-mono-sm text-muted">Pulling verdicts.</p>}>
        <Editor searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Editor({ searchParams }: Pick<PageProps<"/admin/verdicts">, "searchParams">) {
  await requireAdmin();
  const [tasks, published, sp] = await Promise.all([listVerdictsForEditor(), listPublishedModels(), searchParams]);
  const current = tasks.find((t) => t.slug === sp.task) ?? tasks[0];
  if (!current) return <p className="mt-8 font-mono text-mono text-muted">No tasks yet.</p>;

  return (
    <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
      <nav aria-label="Tasks" className="lg:col-span-3">
        <ol className="border-t border-fg">
          {tasks.map((t) => (
            <li key={t.slug} className="border-b border-rule">
              <Link
                href={`/admin/verdicts?task=${t.slug}`}
                aria-current={t.slug === current.slug ? "page" : undefined}
                className={cn("flex items-baseline justify-between gap-3 py-2 text-ui-sm", t.slug === current.slug ? "font-medium" : "text-muted hover:text-fg")}
              >
                {t.name}
                <span className="font-mono text-mono-sm">{t.rows.length || "—"}</span>
              </Link>
            </li>
          ))}
        </ol>
        {published.length === 0 ? (
          <p className="mt-4 text-ui-sm text-muted">Publish models in the drafts inbox before ranking them.</p>
        ) : null}
      </nav>
      <div className="lg:col-span-9">
        <h2 className="font-serif text-d3">{current.name}</h2>
        <div className="mt-5">
          <VerdictEditor
            key={current.slug}
            taskSlug={current.slug}
            taskName={current.name}
            models={published}
            initial={current.rows
              .filter((r) => r.modelStatus === "approved")
              .map((r) => ({ modelId: r.modelId, slug: r.slug, name: r.name, reason: r.reason, headline: r.headline ?? "", tradeoffs: r.tradeoffs ?? "" }))}
          />
        </div>
      </div>
    </div>
  );
}
