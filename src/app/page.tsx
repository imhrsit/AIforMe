import Link from "next/link";

import { buttonClasses } from "@/components/ui/button";
import { Rule } from "@/components/ui/rule";

/** Placeholder until the task finder is built. */
export default function Home() {
  return (
    <main className="mx-auto max-w-[90rem] px-4 py-24 md:px-8">
      <Rule weight="ink" label="AIforMe" aside="In production" />
      <h1 className="mt-10 max-w-[18ch] font-serif text-d3 md:text-d1">Which model, and why.</h1>
      <p className="mt-5 max-w-[52ch] text-ui text-muted">
        The task finder is being typeset. The design system is ready for review.
      </p>
      <p className="mt-8">
        <Link href="/styleguide" className={buttonClasses("solid")}>
          Open the styleguide
        </Link>
      </p>
    </main>
  );
}
