import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

import { isCronAuthorised } from "@/lib/secret";

const TASK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Refreshes task pages after content is written outside the app, e.g. by
 * `pnpm import:outputs`. Same bearer secret as the cron. Body: { "tasks": ["debugging"] }.
 */
export async function POST(request: NextRequest) {
  if (!isCronAuthorised(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const tasks = (body as { tasks?: unknown } | null)?.tasks;
  if (!Array.isArray(tasks) || !tasks.every((t) => typeof t === "string" && TASK.test(t))) {
    return NextResponse.json({ error: 'Send { "tasks": ["<task slug>", …] }.' }, { status: 400 });
  }
  // The importer runs once, by hand: the next visit should see the new outputs, not a stale page.
  for (const t of tasks) revalidateTag(`task:${t}`, { expire: 0 });
  for (const tag of ["tasks", "home", "models"]) revalidateTag(tag, { expire: 0 });
  revalidatePath("/", "layout");
  return NextResponse.json({ revalidated: tasks });
}
