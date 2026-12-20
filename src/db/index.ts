import "server-only";

import { createDb, type Db } from "./client";

let instance: Db | undefined;

/**
 * Lazily created so importing `@/db` never throws at build time; the error
 * surfaces on the first query instead, with a pointer to the fix.
 */
export function getDb(): Db {
  if (!instance) {
    const url = process.env.DATABASE_URL_POOLED;
    if (!url) {
      throw new Error(
        "DATABASE_URL_POOLED is not set. Copy .env.example to .env and add the pooled Neon connection string (see docs/neon-setup.md).",
      );
    }
    instance = createDb(url);
  }
  return instance;
}

export * as schema from "./schema";
