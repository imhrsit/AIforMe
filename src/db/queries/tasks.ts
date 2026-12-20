import { asc } from "drizzle-orm";

import { getDb } from "@/db";
import { tasks } from "@/db/schema";

/** Every task, in display order. */
export async function listTasks() {
  return getDb().select().from(tasks).orderBy(asc(tasks.sortOrder));
}
