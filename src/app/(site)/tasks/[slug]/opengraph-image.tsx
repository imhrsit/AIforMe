import { ImageResponse } from "next/og";

import { getHomeData } from "@/db/queries/home";
import { formatTokens, formatUsd } from "@/lib/format";
import { Kicker, OG_COLORS, OG_SIZE, ogFonts, PartNumber, Sheet, SpecStrip, Stack } from "@/lib/og";
import { recommend } from "@/lib/recommend";
import { searchTerm } from "@/lib/seo";

export const alt = "The AIforMe verdict for this task: the pick, its part number, context window, price and speed.";
export const size = OG_SIZE;
export const contentType = "image/png";

/** The task's verdict as a newspaper headline, with the pick's part number and three specs. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const home = await getHomeData();
  const task = home.tasks.find((t) => t.slug === slug);
  const { pick } = task ? recommend({ candidates: task.candidates, priority: "quality", budget: "no-limit" }) : { pick: null };
  const sources = [...new Set([pick?.priceProvenance?.source, pick?.speedProvenance?.source].filter(Boolean))]
    .map((s) => home.sources.find((x) => x.slug === s)?.name ?? s)
    .join(", ");

  return new ImageResponse(
    (
      <Sheet section={task ? `${task.category} · Task` : "Task"} asOf={pick?.verdictAsOf ?? home.printedAt} sources={sources ? `Data: ${sources}` : "AIforMe"}>
        {task && pick ? (
          <Stack>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Kicker>The pick for {searchTerm(task)}</Kicker>
              <div style={{ display: "flex", marginTop: 18, fontFamily: "Serif", fontSize: 88, lineHeight: 1.02, letterSpacing: -1, maxWidth: 1040 }}>
                {pick.headline ?? `Use ${pick.name} for this.`}
              </div>
              <div style={{ display: "flex", marginTop: 26 }}>
                <PartNumber slug={pick.slug} />
              </div>
            </div>
            <SpecStrip
              specs={[
                { label: "Context window", value: pick.contextWindow !== null ? formatTokens(pick.contextWindow) : "—", unit: pick.contextWindow !== null ? "tok" : undefined },
                {
                  label: "Price in / out, per 1M",
                  value: pick.inputUsdPerMtok !== null && pick.outputUsdPerMtok !== null ? `${formatUsd(pick.inputUsdPerMtok)} / ${formatUsd(pick.outputUsdPerMtok)}` : "—",
                },
                {
                  label: "Output speed",
                  value: pick.outputTokensPerSecond !== null ? String(Math.round(pick.outputTokensPerSecond)) : "—",
                  unit: pick.outputTokensPerSecond !== null ? "tok/s" : undefined,
                },
              ]}
            />
          </Stack>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontFamily: "Serif", fontSize: 88, lineHeight: 1.02 }}>{task ? task.name : "Task"}</div>
            <div style={{ display: "flex", marginTop: 24, fontFamily: "Mono", fontSize: 30, color: OG_COLORS.graphite }}>No verdict yet. Data pending.</div>
          </div>
        )}
      </Sheet>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
