import { ImageResponse } from "next/og";

import { getHomeData } from "@/db/queries/home";
import { getModelDetail } from "@/db/queries/models";
import { formatDate, formatTokens, formatUsd } from "@/lib/format";
import { Label, OG_COLORS, OG_SIZE, ogFonts, PartNumber, Sheet, SpecStrip, Stack } from "@/lib/og";


/**
 * The model page's share image: its datasheet header (name, part number, the
 * provider/dates table) and a spec strip. A route handler rather than an
 * opengraph-image file, because model URLs end in a catch-all segment; the
 * model page's metadata points here.
 */
export async function GET(_request: Request, { params }: RouteContext<"/og/models/[...slug]">) {
  const slug = (await params).slug.map(decodeURIComponent).join("/");
  const [model, home] = await Promise.all([getModelDetail(slug), getHomeData()]);
  const sourceName = (s: string | undefined) => (s ? (home.sources.find((x) => x.slug === s)?.name ?? s) : null);
  const sources = [...new Set([sourceName(model?.priceProvenance?.source), sourceName(model?.speedProvenance?.source)].filter(Boolean))].join(", ");

  return new ImageResponse(
    (
      <Sheet section={model ? `Component datasheet · ${model.provider}` : "Component datasheet"} asOf={model?.printedAt ?? home.printedAt} sources={sources ? `Data: ${sources}` : "AIforMe"}>
        {model ? (
          <Stack>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 48 }}>
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                <div style={{ display: "flex", fontFamily: "Serif", fontSize: model.name.length > 22 ? 80 : 104, lineHeight: 1, letterSpacing: -1 }}>{model.name}</div>
                <div style={{ display: "flex", marginTop: 26 }}>
                  <PartNumber slug={model.slug} />
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", width: 340, borderTop: `2px solid ${OG_COLORS.ink}` }}>
                {[
                  ["Provider", model.provider],
                  ["Released", model.releasedAt ? formatDate(model.releasedAt) : "—"],
                  ["First seen", formatDate(model.firstSeen)],
                  ["Weights", model.openWeights ? "Open" : model.openWeights === false ? "Closed" : "—"],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "12px 0", borderBottom: `1px solid ${OG_COLORS.rule}` }}>
                    <Label size={16}>{k}</Label>
                    <div style={{ display: "flex", fontFamily: "Mono", fontSize: 22 }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
            <SpecStrip
              specs={[
                { label: "Context window", value: model.contextWindow !== null ? formatTokens(model.contextWindow) : "—", unit: model.contextWindow !== null ? "tok" : undefined },
                { label: "Input, per 1M", value: model.inputUsdPerMtok !== null ? formatUsd(model.inputUsdPerMtok) : "—" },
                { label: "Output, per 1M", value: model.outputUsdPerMtok !== null ? formatUsd(model.outputUsdPerMtok) : "—" },
                {
                  label: "Output speed",
                  value: model.outputTokensPerSecond !== null ? String(Math.round(model.outputTokensPerSecond)) : "—",
                  unit: model.outputTokensPerSecond !== null ? "tok/s" : undefined,
                },
              ]}
            />
          </Stack>
        ) : (
          <div style={{ display: "flex", fontFamily: "Serif", fontSize: 88 }}>Model not found</div>
        )}
      </Sheet>
    ),
    {
      ...OG_SIZE,
      fonts: await ogFonts(),
      status: model ? 200 : 404,
      // Prices and speeds move at most daily; let the CDN serve it for a day.
      headers: { "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
