import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

/**
 * Drizzle over Neon's HTTP driver: one round trip per query, no socket to
 * keep alive, which suits serverless functions. It supports `db.batch()` but
 * not interactive `db.transaction()`; switch that call site to
 * `drizzle-orm/neon-serverless` (WebSocket Pool) if one ever needs it.
 *
 * Kept free of `server-only` so scripts (seed, ingestion) can import it.
 * App code imports `db` from `@/db` instead.
 */
export function createDb(connectionString: string) {
  return drizzle({ client: neon(connectionString), schema, casing: "snake_case" });
}

export type Db = ReturnType<typeof createDb>;
