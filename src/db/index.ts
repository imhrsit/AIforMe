import "server-only";

import { createDb, runtimeDatabaseUrl, type Db } from "./client";

let instance: Db | undefined;

/**
 * Lazily created so importing `@/db` never throws at build time; the error
 * surfaces on the first query instead, with a pointer to the fix.
 */
export function getDb(): Db {
  if (!instance) {
    const url = runtimeDatabaseUrl();
    if (!url) {
      throw new Error(
        "No database URL: set DATABASE_URL_POOLED (or DATABASE_URL) to the Neon connection string. See docs/neon-setup.md.",
      );
    }
    instance = createDb(url);
  }
  return instance;
}

export * as schema from "./schema";
