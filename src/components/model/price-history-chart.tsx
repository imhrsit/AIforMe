import { formatDate, formatUsd } from "@/lib/format";
import { stepChart, type PriceReading } from "@/lib/price-chart";

const BOX = { width: 640, height: 176, padLeft: 52, padRight: 12, padTop: 12, padBottom: 28 };

/**
 * Price per 1M tokens over time as step lines: output in ink, input in
 * graphite, dashed. Hand-built SVG; the readings are also in a table for
 * screen readers.
 */
export function PriceHistoryChart({ readings, until, source }: { readings: PriceReading[]; until: string; source?: string }) {
  if (readings.length < 2) {
    const only = readings[0];
    return (
      <p className="border-t border-rule pt-3 font-mono text-mono-sm text-muted">
        {only
          ? `One reading so far, ${formatDate(only.asOf)}: ${only.input === null ? "—" : formatUsd(only.input)} / ${only.output === null ? "—" : formatUsd(only.output)}. The chart starts with the next change.`
          : "No price readings yet. Data pending."}
      </p>
    );
  }

  const chart = stepChart(readings, until, BOX);
  const first = readings[0];
  const last = readings[readings.length - 1];
  const summary = `Output price ${last.output === null ? "unknown" : `${formatUsd(last.output)}`} per 1M tokens on ${formatDate(last.asOf)}, ${readings.length} readings since ${formatDate(first.asOf)}.`;

  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-ui-sm text-muted">
        <span className="flex items-center gap-1.5">
          <svg aria-hidden width="18" height="6">
            <line x1="0" y1="3" x2="18" y2="3" stroke="var(--fg)" strokeWidth="1.5" />
          </svg>
          Output
        </span>
        <span className="flex items-center gap-1.5">
          <svg aria-hidden width="18" height="6">
            <line x1="0" y1="3" x2="18" y2="3" stroke="var(--muted)" strokeWidth="1" strokeDasharray="3 2" />
          </svg>
          Input
        </span>
        <span className="font-mono text-mono-sm">USD per 1M tok{source ? ` · ${source}` : ""}</span>
      </figcaption>
      <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} role="img" aria-label={summary} className="block h-auto w-full">
        {chart.yTicks.map((t) => (
          <g key={t.value}>
            <line
              x1={BOX.padLeft}
              x2={BOX.width - BOX.padRight}
              y1={t.y}
              y2={t.y}
              stroke="var(--rule)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
            <text x={BOX.padLeft - 8} y={t.y + 3.5} textAnchor="end" fill="var(--muted)" className="font-mono text-[11px]">
              {formatUsd(t.value)}
            </text>
          </g>
        ))}
        {chart.xTicks.map((t, i) => (
          <text
            key={t.date}
            x={t.x}
            y={BOX.height - 8}
            textAnchor={i === 0 ? "start" : "end"}
            fill="var(--muted)"
            className="font-mono text-[11px]"
          >
            {formatDate(t.date)}
          </text>
        ))}
        {chart.input ? (
          <path
            d={chart.input}
            fill="none"
            stroke="var(--muted)"
            strokeWidth="1"
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
        {chart.output ? (
          <path d={chart.output} fill="none" stroke="var(--fg)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ) : null}
      </svg>
      {/* sr-only on the wrapper: a <table> ignores the 1px width and would widen the page. */}
      <div className="sr-only">
        <table>
          <caption>Price readings</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Input, USD per 1M tokens</th>
              <th scope="col">Output, USD per 1M tokens</th>
            </tr>
          </thead>
          <tbody>
            {readings.map((r) => (
              <tr key={r.asOf}>
                <td>{formatDate(r.asOf)}</td>
                <td>{r.input === null ? "unknown" : formatUsd(r.input)}</td>
                <td>{r.output === null ? "unknown" : formatUsd(r.output)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
