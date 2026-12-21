import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Rule } from "@/components/ui/rule";
import { ThemeToggle } from "@/components/ui/theme-toggle";

import { logout } from "../actions";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · AIforMe" },
  robots: { index: false, follow: false },
};

const LINKS = [
  ["/admin", "Drafts"],
  ["/admin/verdicts", "Verdicts"],
  ["/admin/plans", "Plans"],
  ["/admin/samples", "Samples"],
  ["/admin/sync", "Sync log"],
] as const;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[90rem] px-4 pb-24 md:px-8">
      <header className="pt-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-3">
          <p className="flex items-baseline gap-3">
            <Link href="/" className="font-serif text-d3 leading-none">
              AIforMe
            </Link>
            <span className="label text-muted">Desk</span>
          </p>
          <nav aria-label="Admin" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <ul className="flex flex-wrap gap-5 text-ui-sm">
              {LINKS.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <form action={logout}>
              <button type="submit" className="label cursor-pointer text-muted hover:text-fg hover:underline">
                Sign out
              </button>
            </form>
            <ThemeToggle />
          </nav>
        </div>
        <Rule weight="ink" />
      </header>
      <main id="main" tabIndex={-1} className="pt-10 outline-none">
        {children}
      </main>
    </div>
  );
}
