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

/*
 * Two naming schemes meet here. This project's .env: DATABASE_URL is the
 * direct string and DATABASE_URL_POOLED the pooled one. Neon's Vercel
 * integrations: DATABASE_URL is pooled and DATABASE_URL_UNPOOLED direct.
 * Both strings work over the HTTP driver, so each lookup takes either.
 */

/** For the app at runtime: the pooled string when there is one. */
export const runtimeDatabaseUrl = () => process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || undefined;

/** For migrations and scripts: the direct string. */
export const directDatabaseUrl = () => process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || undefined;
