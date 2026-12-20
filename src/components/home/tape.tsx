import { Ticker, type TickerItem } from "@/components/ui/ticker";

/** The ticker, or an empty tape that says so. */
export function Tape({ items }: { items: TickerItem[] }) {
  if (items.length > 0) return <Ticker items={items} />;

  return (
    <section aria-label="Model launches and price changes" className="flex items-stretch border-y border-fg">
      <div className="label flex shrink-0 items-center gap-2 border-r border-fg px-3 text-fg">
        <span aria-hidden className="size-1.5 bg-muted" />
        Tape
      </div>
      <p className="px-4 py-2.5 font-mono text-mono-sm text-muted">No launches or price moves recorded yet.</p>
    </section>
  );
}
