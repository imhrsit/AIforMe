import type { Metadata } from "next";
import { Suspense } from "react";

import { Rule } from "@/components/ui/rule";
import { SectionLabel } from "@/components/ui/section-label";
import { getSamplesWorkspace, listPublishedModels } from "@/db/queries/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { formatDate } from "@/lib/format";

import { deleteSample } from "../../actions";
import { PromptForm, SampleForm } from "./sample-forms";

export const metadata: Metadata = { title: "Samples" };

export default function SamplesPage() {
  return (
    <>
      <SectionLabel tone="ink">Outputs</SectionLabel>
      <h1 className="mt-3 font-serif text-d2">Sample outputs</h1>
      <p className="mt-2 max-w-[62ch] text-ui-sm text-muted">
        Paste what a model returned for a task prompt. It appears on the task page&rsquo;s side-by-side viewer as soon as you save.
      </p>
      <Suspense fallback={<p className="mt-10 font-mono text-mono-sm text-muted">Pulling outputs.</p>}>
        <Workspace />
      </Suspense>
    </>
  );
}

async function Workspace() {
  await requireAdmin();
  const [{ tasks, samples }, published] = await Promise.all([getSamplesWorkspace(), listPublishedModels()]);
  const has = new Set(samples.map((s) => `${s.taskSlug}|${s.modelId}`));
  const perCell = (taskSlug: string, modelId: number) => samples.filter((s) => s.taskSlug === taskSlug && s.modelId === modelId).length;
  const missing = tasks.reduce((n, t) => n + t.shortlist.filter((m) => !has.has(`${t.slug}|${m.modelId}`)).length, 0);

  return (
    <div className="mt-10 space-y-16">
      <section aria-labelledby="add-output">
        <Rule weight="ink" label={<span id="add-output">§1 Add an output</span>} />
        <div className="mt-5">
          {published.length ? (
            <SampleForm tasks={tasks} models={published} today={new Date().toISOString().slice(0, 10)} />
          ) : (
            <p className="font-mono text-mono-sm text-muted">Publish a model in the drafts inbox first.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="coverage">
        <Rule weight="ink" label={<span id="coverage">§2 Coverage</span>} aside={`${missing} shortlist cells without an output`} />
        <table className="mt-4 w-full border-collapse">
          <caption className="sr-only">Which shortlisted models have outputs for each task. Filled squares have at least one output.</caption>
          <thead>
            <tr className="border-b border-fg">
              <th scope="col" className="label py-2 text-left font-normal text-muted">Task</th>
              <th scope="col" className="label py-2 text-left font-normal text-muted">Prompts</th>
              <th scope="col" className="label py-2 text-left font-normal text-muted">Shortlisted models</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.slug} className="border-b border-rule align-top">
                <th scope="row" className="py-2 pr-4 text-left text-ui-sm font-normal">{t.name}</th>
                <td className="py-2 pr-4 font-mono text-mono-sm">{t.prompts.length || <span className="text-muted">none</span>}</td>
                <td className="py-2">
                  {t.shortlist.length ? (
                    <ul className="flex flex-wrap gap-x-4 gap-y-1">
                      {t.shortlist.map((m) => {
                        const n = perCell(t.slug, m.modelId);
                        return (
                          <li key={m.modelId} className="flex items-center gap-1.5 font-mono text-mono-sm">
                            <span aria-hidden className={n ? "size-2 bg-fg" : "size-2 border border-fg"} />
                            <span className={n ? "" : "text-muted"}>{m.slug}</span>
                            <span className="sr-only">{n ? `${n} outputs` : "no output yet"}</span>
                            {n ? <span className="text-muted">×{n}</span> : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <span className="font-mono text-mono-sm text-muted">no shortlist yet</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="new-prompt">
        <Rule weight="ink" label={<span id="new-prompt">§3 New prompt</span>} />
        <div className="mt-5 max-w-3xl">
          <PromptForm tasks={tasks} />
        </div>
      </section>

      <section aria-labelledby="recent">
        <Rule weight="ink" label={<span id="recent">§4 Recent outputs</span>} aside={`${samples.length} total`} />
        {samples.length ? (
          <ul className="mt-4">
            {samples.slice(0, 40).map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule py-1.5 text-ui-sm">
                <span>
                  <span className="font-mono text-mono-sm">{s.slug}</span> <span className="text-muted">on</span> {s.promptKey}
                </span>
                <span className="flex items-baseline gap-4 text-muted">
                  {s.capturedVia}, <span className="font-mono text-mono-sm">{formatDate(s.generatedAt)}</span>
                  <form action={deleteSample}>
                    <input type="hidden" name="id" value={s.id} />
                    <button type="submit" className="label cursor-pointer hover:text-fg hover:underline">
                      Delete
                    </button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 font-mono text-mono-sm text-muted">No outputs yet.</p>
        )}
      </section>
    </div>
  );
}
