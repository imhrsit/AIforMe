const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/**
 * "2026-12-20" -> "20 DEC 2026". Parsed by hand rather than through Date so
 * server and browser always agree, whatever their time zone.
 */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** "AA Intelligence Index" already says "index"; don't print the unit after it again. */
export const unitRepeatsName = (name: string, unit: string) => name.toLowerCase().endsWith(unit.toLowerCase());

/** USD with two decimals; up to three below $1 and four below $0.10, so $0.125 and $0.0375 stay exact. */
export function formatUsd(value: number): string {
  const max = value > 0 && value < 0.1 ? 4 : value > 0 && value < 1 ? 3 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: max,
  }).format(value);
}

/** Indian rupees with Indian digit grouping: "₹1,950", "₹1,95,000". */
export function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** A plan's monthly price as published: USD first, else INR, else not published. */
export function formatPlanPrice(p: { usdPerMonth: number | null; inrPerMonth?: number | null }): string {
  if (p.usdPerMonth === 0 || p.inrPerMonth === 0) return "Free";
  if (p.usdPerMonth !== null) return `${formatUsd(p.usdPerMonth)}/mo`;
  if (p.inrPerMonth != null) return `${formatInr(p.inrPerMonth)}/mo`;
  return "price not published";
}

/** Fraction digits formatUsd uses for this value. */
export function usdFractionDigits(value: number): number {
  const text = formatUsd(value);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}

/** 1000000 -> "1M", 1048576 -> "1M", 200000 -> "200K", 131072 -> "131K". */
export function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1)).toString().replace(/\.0$/, "")}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/** "2026-12-20" -> "SUN". UTC, so server and browser agree. */
export function formatWeekday(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

/** Whole days from `from` to `to`, both ISO dates. */
export function daysBetween(from: string, to: string): number {
  const ms = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(to) - ms(from)) / 86_400_000);
}

export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
