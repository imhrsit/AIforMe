import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { SectionLabel } from "@/components/ui/section-label";
import { listModelsForReview, PAGE_SIZE, type DraftStatus } from "@/db/queries/admin";
import { requireAdmin } from "@/lib/admin-auth";
import { cn } from "@/lib/cn";

import { DraftCard } from "./draft-card";
import { RetireBefore } from "./retire-before";

export const metadata: Metadata = { title: "Drafts" };

const TABS: [DraftStatus, string][] = [
  ["pending", "Drafts"],
  ["approved", "Published"],
  ["rejected", "Retired"],
];

export default function DraftsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <>
      <SectionLabel tone="ink">Inbox</SectionLabel>
      <h1 className="mt-3 font-serif text-d2">Drafts</h1>
      <p className="mt-2 max-w-[62ch] text-ui-sm text-muted">
        New models from the daily sync, with the fetched data and an AI-drafted summary. Edit, then publish or retire. Publishing also approves the
        model&rsquo;s pending prices, speeds and scores.
      </p>
      <Suspense fallback={<p className="mt-10 font-mono text-mono-sm text-muted">Pulling drafts.</p>}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Inbox({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (TABS.find(([s]) => s === sp.status)?.[0] ?? "pending") as DraftStatus;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const { models, total, counts } = await listModelsForReview({ status, q, page });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (patch: Record<string, string | number>) => {
    const params = new URLSearchParams({ status, ...(q ? { q } : {}), page: String(page), ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, String(v)])) });
    return `/admin?${params}`;
  };

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-fg pb-2">
        <nav aria-label="Status" className="flex gap-5">
          {TABS.map(([s, label]) => (
            <Link
              key={s}
              href={`/admin?status=${s}`}
              aria-current={s === status ? "page" : undefined}
              className={cn("label py-1", s === status ? "border-b-2 border-fg text-fg" : "text-muted hover:text-fg")}
            >
              {label} <span className="font-mono">{counts[s] ?? 0}</span>
            </Link>
          ))}
        </nav>
        <form className="flex items-center gap-2" action="/admin">
          <input type="hidden" name="status" value={status} />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search name or slug"
            data-slash-target
            className="h-8 rounded-input border border-fg bg-bg px-2 text-ui-sm text-fg"
          />
        </form>
      </div>

      {status === "pending" && (counts.pending ?? 0) > 0 ? (
        <div className="mt-4">
          <RetireBefore />
        </div>
      ) : null}

      {models.length === 0 ? (
        <p className="mt-8 font-mono text-mono text-muted">
          {q ? `Nothing matches "${q}".` : status === "pending" ? "Inbox empty. New models arrive with the next sync." : "None."}
        </p>
      ) : (
        <div className="mt-8 space-y-12">
          {models.map((m) => (
            <DraftCard key={`${m.id}-${m.reviewStatus}`} model={m} />
          ))}
        </div>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-10 flex items-center gap-4 border-t border-rule pt-3 font-mono text-mono-sm">
          {page > 1 ? <Link href={href({ page: page - 1 })}>← Newer</Link> : null}
          <span className="text-muted">
            Page {page} of {pages} · {total} models
          </span>
          {page < pages ? <Link href={href({ page: page + 1 })}>Older →</Link> : null}
        </nav>
      ) : null}
    </div>
  );
}
