import Link from "next/link";

import { Rule } from "@/components/ui/rule";
import { ThemeToggle } from "@/components/ui/theme-toggle";

import { PaletteButton } from "./command-palette";

/** The inner pages' masthead: a smaller wordmark, the main links, palette and edition. */
export function SiteHeader() {
  return (
    <header className="pt-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-3">
        <Link href="/" className="font-serif text-d3 leading-none">
          AIforMe
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <ul className="flex gap-5 text-ui-sm">
            <li>
              <Link href="/#finder" className="hover:underline">
                Finder
              </Link>
            </li>
            <li>
              <Link href="/models" className="hover:underline">
                Models
              </Link>
            </li>
            <li>
              <Link href="/compare" className="hover:underline">
                Compare
              </Link>
            </li>
          </ul>
          <PaletteButton className="hidden sm:inline-flex" />
          <ThemeToggle />
        </nav>
      </div>
      <Rule weight="ink" />
    </header>
  );
}
