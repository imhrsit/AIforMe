/**
 * Datasheet tokens as data, for the styleguide and anything that needs a
 * value in TypeScript. The rendered values live in src/app/globals.css;
 * keep the two in sync.
 */

export type Edition = "paper" | "night";

export const EDITIONS: Record<Edition, { label: string }> = {
  paper: { label: "Paper" },
  night: { label: "Night edition" },
};

export type ColorRole = "bg" | "fg" | "muted" | "rule" | "signal" | "good";

export const COLOR_ROLES: {
  role: ColorRole;
  name: string;
  use: string;
  hex: Record<Edition, string>;
}[] = [
  {
    role: "bg",
    name: "Paper / Ink ground",
    use: "Page background",
    hex: { paper: "#F3F0E8", night: "#0E0E0C" },
  },
  {
    role: "fg",
    name: "Ink / Paper text",
    use: "Body text, ink rules, focus ring",
    hex: { paper: "#111111", night: "#F3F0E8" },
  },
  {
    role: "muted",
    name: "Graphite",
    use: "Secondary text, units",
    hex: { paper: "#6B6B6B", night: "#979690" },
  },
  {
    role: "rule",
    name: "Hairline",
    use: "1px rules, tracks",
    hex: { paper: "#D8D3C7", night: "#373734" },
  },
  {
    role: "signal",
    name: "Vermilion",
    use: "Verdict, new and live markers only",
    hex: { paper: "#E4572E", night: "#E4572E" },
  },
  {
    role: "good",
    name: "Green",
    use: "Free and good-price states only",
    hex: { paper: "#2F7D4F", night: "#2F7D4F" },
  },
];

export const TYPE_SCALE = [
  { token: "text-d1", family: "serif", size: 64, sample: "Orion, for the refactor." },
  { token: "text-d2", family: "serif", size: 48, sample: "The pick for agents" },
  { token: "text-d3", family: "serif", size: 36, sample: "Runner-up, by a nose" },
  { token: "text-ui", family: "sans", size: 15, sample: "Best for refactoring large TypeScript codebases." },
  { token: "text-ui-sm", family: "sans", size: 13, sample: "Updated daily. A human approves every change." },
  { token: "text-mono", family: "mono", size: 13, sample: "1,000,000 ctx  $3.00 / $15.00  82.4 tok/s" },
  { token: "text-mono-sm", family: "mono", size: 11, sample: "TTFT 0.41 s  RELEASED 2026-11-04" },
  { token: "label", family: "mono", size: 11, sample: "§2 Pricing" },
] as const;

export const SPACING_STEPS = [1, 2, 3, 4, 6, 8, 12, 16] as const;

export const MOTION = [
  { token: "--dur-fast", ms: 120, use: "Hover, press, focus" },
  { token: "--dur-base", ms: 160, use: "Row slide-in, popover" },
  { token: "--dur-slow", ms: 200, use: "Rule and bar draw" },
] as const;

/** WCAG 2 relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two #RRGGBB colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
