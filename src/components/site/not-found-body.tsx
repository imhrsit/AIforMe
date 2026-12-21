import Link from "next/link";

import { Kbd } from "@/components/ui/kbd";
import { SectionLabel } from "@/components/ui/section-label";

const GRID = "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6";

/** The 404, set like an erratum: what happened, and where to go instead. */
export function NotFoundBody() {
  return (
    <article className={`${GRID} gap-y-8 pt-12 pb-8 md:pt-16`}>
      <div className="col-span-4 md:col-span-8">
        <SectionLabel tone="ink">Err. 404 · Not in this edition</SectionLabel>
        <h1 className="mt-4 font-serif text-d2 md:text-d1">No such page.</h1>
        <p className="mt-4 max-w-[56ch] text-ui text-pretty">
          Nothing is filed at this address. A model page goes when the model is retired or renamed upstream; tasks keep their addresses.
        </p>
      </div>
      <nav aria-label="Where to go instead" className="col-span-4 border-t border-fg md:col-span-4 md:self-end">
        <ul>
          {[
            ["/#finder", "The finder", "Pick a task, get a model"],
            ["/models", "Every model", "Price, speed, context"],
            ["/compare", "Compare", "Up to three side by side"],
          ].map(([href, title, note]) => (
            <li key={href} className="border-b border-rule">
              <Link href={href} className="flex items-baseline justify-between gap-4 py-2 hover:underline">
                <span className="text-ui">{title}</span>
                <span className="font-mono text-mono-sm text-muted">{note}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex items-center gap-2 text-ui-sm text-muted">
          Or search: <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </p>
      </nav>
    </article>
  );
}
