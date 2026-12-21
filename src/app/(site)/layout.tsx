import type { ReactNode } from "react";

import { SiteFooter } from "@/components/home/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getHomeData } from "@/db/queries/home";

/** Inner pages: compact masthead, then the page, then sources. */
export default async function SiteLayout({ children }: { children: ReactNode }) {
  const { sources, printedAt } = await getHomeData();

  return (
    <div className="mx-auto max-w-[90rem] px-4 md:px-8">
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter sources={sources} printedAt={printedAt} />
    </div>
  );
}
