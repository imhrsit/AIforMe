import { Kbd } from "@/components/ui/kbd";
import { Rule } from "@/components/ui/rule";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { daysBetween, formatDate, formatWeekday } from "@/lib/format";
import { LAUNCH_DATE } from "@/lib/site";

/** Wordmark, edition line, shortcuts and the edition toggle, over a 3px rule. */
export function Masthead({ printedAt }: { printedAt: string }) {
  const edition = Math.max(1, daysBetween(LAUNCH_DATE, printedAt) + 1);

  return (
    <header className="pt-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-3">
        <div className="flex items-baseline gap-4">
          <h1 className="font-serif text-d3 leading-none md:text-d2">AIforMe</h1>
          <p className="label hidden text-muted md:block">Which model, and why</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="font-mono text-mono-sm">
            <time dateTime={printedAt}>
              {formatWeekday(printedAt)} {formatDate(printedAt)}
            </time>
            <span className="text-muted"> · </span>
            Edition No. {edition}
          </p>
          <p className="hidden items-center gap-1 text-ui-sm text-muted sm:flex">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
            <span className="sr-only">or</span>
            <span aria-hidden>/</span>
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
            <span className="ml-1">find a model</span>
          </p>
          <ThemeToggle />
        </div>
      </div>
      <Rule weight="ink" />
    </header>
  );
}
