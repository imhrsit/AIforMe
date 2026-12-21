import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ quiet: true });

// Migrations use the direct connection (DATABASE_URL), not the pooled one:
// Neon's PgBouncer runs in transaction mode, which breaks the session-level
// work migrations do.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  // Must match the `casing` passed to drizzle() in src/db/client.ts.
  casing: "snake_case",
  // DATABASE_URL_UNPOOLED is the direct string when the env came from Neon's Vercel integration (`vercel env pull`).
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "" },
  strict: true,
  verbose: true,
});
