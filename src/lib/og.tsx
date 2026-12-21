import { readFile } from "node:fs/promises";
import { join } from "node:path";

import type { ReactNode } from "react";

import { formatDate } from "./format";
import { SITE_URL } from "./site-url";

/**
 * Share images in the Datasheet style: paper, ink, hairlines, one vermilion
 * marker. Rendered by next/og (Satori), which takes inline styles, flexbox
 * only and TTF fonts. No gradients, shadows or rounded corners.
 */

export const OG_SIZE = { width: 1200, height: 630 };

const C = { paper: "#F3F0E8", ink: "#111111", graphite: "#6B6B6B", rule: "#D8D3C7", signal: "#E4572E" };

const font = (file: string) => readFile(join(process.cwd(), "src/assets/og", file));

/** Read once per server instance; every image route shares them. */
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500; style: "normal" }[]> | undefined;
export function ogFonts() {
  fonts ??= Promise.all([
    font("InstrumentSerif-Regular.ttf").then((data) => ({ name: "Serif", data, weight: 400 as const, style: "normal" as const })),
    font("Geist-Regular.ttf").then((data) => ({ name: "Sans", data, weight: 400 as const, style: "normal" as const })),
    font("JetBrainsMono-Regular.ttf").then((data) => ({ name: "Mono", data, weight: 400 as const, style: "normal" as const })),
    font("JetBrainsMono-Medium.ttf").then((data) => ({ name: "Mono", data, weight: 500 as const, style: "normal" as const })),
  ]);
  return fonts;
}

/** Small-caps mono label, like the site's `.label`. */
export function Label({ children, color = C.graphite, size = 18 }: { children: ReactNode; color?: string; size?: number }) {
  return <div style={{ display: "flex", fontFamily: "Mono", fontSize: size, letterSpacing: 1.5, textTransform: "uppercase", color }}>{children}</div>;
}

/** The model slug boxed like a component part number: vendor in graphite, part in ink. */
export function PartNumber({ slug, size = 30 }: { slug: string; size?: number }) {
  const cut = slug.indexOf("/");
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", border: `2px solid ${C.ink}`, padding: "8px 14px", fontFamily: "Mono", fontSize: size, lineHeight: 1 }}>
      {cut > 0 ? <span style={{ color: C.graphite }}>{slug.slice(0, cut + 1)}</span> : null}
      <span style={{ color: C.ink, fontWeight: 500 }}>{cut > 0 ? slug.slice(cut + 1) : slug}</span>
    </div>
  );
}

/** A row of spec cells divided by hairlines, values right-aligned in mono. */
export function SpecStrip({ specs }: { specs: { label: string; value: string; unit?: string }[] }) {
  return (
    <div style={{ display: "flex", borderTop: `2px solid ${C.ink}`, borderBottom: `1px solid ${C.rule}` }}>
      {specs.map((s, i) => (
        <div
          key={s.label}
          style={{ display: "flex", flexDirection: "column", flex: 1, padding: "14px 20px 16px", borderLeft: i ? `1px solid ${C.rule}` : "none", paddingLeft: i ? 20 : 0 }}
        >
          <Label size={16}>{s.label}</Label>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "flex-end", marginTop: 10, fontFamily: "Mono", fontSize: s.value.length > 10 ? 32 : 40, color: C.ink }}>
            {s.value}
            {s.unit ? <span style={{ marginLeft: 10, fontSize: 22, color: C.graphite }}>{s.unit}</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Masthead strip, 3px ink rule, body, and a footer naming the sources and
 * date, so a shared card carries its provenance like every page does.
 */
export function Sheet({ section, asOf, sources, children }: { section: string; asOf: string; sources: string; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: C.paper, color: C.ink, padding: "44px 64px 36px", fontFamily: "Sans" }}>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", paddingBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <div style={{ fontFamily: "Serif", fontSize: 46, lineHeight: 1 }}>AIforMe</div>
          <Label>{section}</Label>
        </div>
        <Label color={C.ink}>{formatDate(asOf)}</Label>
      </div>
      <div style={{ display: "flex", height: 3, background: C.ink }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", paddingTop: 34 }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
        <Label size={15}>{sources}</Label>
        <Label size={15}>{new URL(SITE_URL).host}</Label>
      </div>
    </div>
  );
}

/** Satori lays a fragment's children out as a row; pass a sheet's top and bottom blocks through this instead. */
export function Stack({ children }: { children: ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>{children}</div>;
}

/** The verdict marker: a vermilion square and kicker over a vermilion 3px rule. */
export function Kicker({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", height: 3, background: C.signal, marginBottom: 14 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", width: 14, height: 14, background: C.signal }} />
        <Label color={C.ink}>{children}</Label>
      </div>
    </div>
  );
}

export const OG_COLORS = C;
