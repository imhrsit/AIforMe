import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Rule } from "@/components/ui/rule";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export const metadata: Metadata = {
  title: { default: "Sign in", template: "%s · Admin · AIforMe" },
  robots: { index: false, follow: false },
};

/** Signed-out chrome: wordmark and edition toggle only. */
export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-24 md:px-8">
      <header className="pt-4">
        <div className="flex items-end justify-between gap-6 pb-3">
          <p className="flex items-baseline gap-3">
            <Link href="/" className="font-serif text-d3 leading-none">
              AIforMe
            </Link>
            <span className="label text-muted">Desk</span>
          </p>
          <ThemeToggle />
        </div>
        <Rule weight="ink" />
      </header>
      <main id="main" tabIndex={-1} className="pt-10 outline-none">
        {children}
      </main>
    </div>
  );
}
