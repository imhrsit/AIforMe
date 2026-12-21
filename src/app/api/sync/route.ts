import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { closeStaleRuns, runSync } from "@/db/sync/run";
import { isCronAuthorised } from "@/lib/secret";

/** Hobby functions run for up to 300 s with Fluid compute. */
export const maxDuration = 300;

/**
 * Daily sync, called by Vercel Cron (see vercel.json) with
 * "Authorization: Bearer <CRON_SECRET>". ?dry=1 fetches and returns the diff
 * without writing anything.
 */
export async function GET(request: NextRequest) {
  if (!isCronAuthorised(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRun = request.nextUrl.searchParams.get("dry") === "1";
  try {
    if (!dryRun) await closeStaleRuns();
    const report = await runSync({ dryRun, trigger: "cron" });
    if (!dryRun) {
      // Published models' prices and speeds may have moved; drafts are invisible anyway.
      revalidateTag("models", "max");
      revalidateTag("home", "max");
      revalidatePath("/", "layout");
    }
    return NextResponse.json(report, { status: report.status === "failed" ? 500 : 200 });
  } catch (error) {
    // Reached only if the run could not even start (e.g. the database is down).
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
