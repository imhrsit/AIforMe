import { ImageResponse } from "next/og";

import { getHomeData } from "@/db/queries/home";
import { Label, OG_COLORS, OG_SIZE, ogFonts, Sheet } from "@/lib/og";

export const alt = "AIforMe: which AI model to use, task by task.";
export const size = OG_SIZE;
export const contentType = "image/png";

/** The front page: wordmark, the promise, and the tasks it covers. Used by pages without their own image. */
export default async function Image() {
  const home = await getHomeData();
  const tasks = home.tasks.map((t) => t.name);

  return new ImageResponse(
    (
      <Sheet section="Which model and why" asOf={home.printedAt} sources="Benchmarks: artificialanalysis.ai · Prices: OpenRouter">
        <div style={{ display: "flex", fontFamily: "Serif", fontSize: 96, lineHeight: 1.02, letterSpacing: -1, maxWidth: 1000 }}>
          Which AI model to use, task by task.
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Label>Tasks covered</Label>
          <div style={{ display: "flex", flexWrap: "wrap", marginTop: 14, borderTop: `2px solid ${OG_COLORS.ink}` }}>
            {tasks.map((t) => (
              <div key={t} style={{ display: "flex", width: "20%", padding: "10px 16px 10px 0", borderBottom: `1px solid ${OG_COLORS.rule}`, fontFamily: "Mono", fontSize: 20 }}>
                {t}
              </div>
            ))}
          </div>
        </div>
      </Sheet>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
