/** Geometry for the price history step chart. Pure. */
import { daysBetween } from "./format";

export type PriceReading = { asOf: string; input: number | null; output: number | null };

export type ChartBox = { width: number; height: number; padLeft: number; padRight: number; padTop: number; padBottom: number };

export type StepChart = {
  /** SVG path data, or null when the series has no values. */
  input: string | null;
  output: string | null;
  yTicks: { value: number; y: number }[];
  xTicks: { date: string; x: number }[];
};

/** Rounds up to a tidy axis maximum: 1, 2, 2.5, 5 or 10 times a power of ten. */
export function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (value <= step * power) return step * power;
  return 10 * power;
}

/**
 * Step-after lines for input and output price over time. Each reading holds
 * until the next one; the last holds until `until` (the edition date).
 */
export function stepChart(readings: PriceReading[], until: string, box: ChartBox): StepChart {
  const points = [...readings].sort((a, b) => a.asOf.localeCompare(b.asOf));
  const first = points[0]?.asOf ?? until;
  const end = until > (points[points.length - 1]?.asOf ?? until) ? until : points[points.length - 1].asOf;
  const span = Math.max(1, daysBetween(first, end));
  const values = points.flatMap((p) => [p.input, p.output]).filter((v): v is number => v !== null);
  const yMax = niceCeiling(Math.max(0, ...values));

  const plotW = box.width - box.padLeft - box.padRight;
  const plotH = box.height - box.padTop - box.padBottom;
  const x = (date: string) => box.padLeft + (daysBetween(first, date) / span) * plotW;
  const y = (v: number) => box.padTop + plotH - (v / yMax) * plotH;
  const round = (n: number) => Math.round(n * 10) / 10;

  const path = (pick: (p: PriceReading) => number | null): string | null => {
    const series = points.filter((p) => pick(p) !== null);
    if (!series.length) return null;
    let d = `M${round(x(series[0].asOf))},${round(y(pick(series[0])!))}`;
    for (let i = 1; i < series.length; i++) {
      d += ` H${round(x(series[i].asOf))} V${round(y(pick(series[i])!))}`;
    }
    d += ` H${round(x(end))}`;
    return d;
  };

  return {
    input: path((p) => p.input),
    output: path((p) => p.output),
    yTicks: [0, yMax / 2, yMax].map((value) => ({ value, y: round(y(value)) })),
    xTicks: (first === end ? [first] : [first, end]).map((date) => ({ date, x: round(x(date)) })),
  };
}
