import { NotFoundBody } from "@/components/site/not-found-body";
import { SiteHeader } from "@/components/site/site-header";

/** Any other unmatched address. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-[90rem] px-4 md:px-8">
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <NotFoundBody />
      </main>
    </div>
  );
}
