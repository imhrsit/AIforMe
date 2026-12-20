# AIforMe

Tells you which AI model to use for a specific job and why. The product brief and design rules are in [CLAUDE.md](CLAUDE.md).

## Stack

Next.js 16 (App Router, Cache Components), TypeScript strict, Tailwind CSS 4, Drizzle ORM 0.45 on Neon Postgres (HTTP driver), Vercel Hobby, pnpm. Node 24+.

## Setup

```sh
pnpm install
cp .env.example .env         # add your Neon connection strings
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Creating the Neon database, the connection strings and the Vercel env vars are covered in [docs/neon-setup.md](docs/neon-setup.md).

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Dev server on http://localhost:3000 |
| `pnpm build` / `pnpm start` | Production build / serve it |
| `pnpm typecheck` | Generates route types, then `tsc --noEmit` |
| `pnpm lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `pnpm check` | typecheck, lint and build, in that order. Run before finishing any task |
| `pnpm db:generate` | Writes a SQL migration to `drizzle/` from changes in `src/db/schema.ts` |
| `pnpm db:migrate` | Applies pending migrations (uses the direct `DATABASE_URL`) |
| `pnpm db:push` | Applies the schema without migration files. Throwaway branches only |
| `pnpm db:studio` | Drizzle Studio, a table browser |
| `pnpm db:seed` | Loads tasks and data sources. Idempotent |

## Layout

```
drizzle/              generated SQL migrations + snapshots (commit these)
docs/                 setup guides
src/app/              routes (App Router)
src/db/schema.ts      every table, enum and relation
src/db/client.ts      createDb(): Drizzle over Neon HTTP, safe for scripts
src/db/index.ts       getDb() for app code (server-only)
src/db/queries/       all data access used by pages; no SQL in components
src/db/seed.ts        reference data seed
```

## Data model in brief

- **Reference data:** `tasks`, `sources`, `providers`, `models`, `benchmarks`, plus `task_benchmarks` (which benchmarks count for a task, and their weights).
- **Observations:** `benchmark_scores`, `prices`, `speeds`. One row per model, per source, per as-of date. Rows are never overwritten, so every number has a source and a date.
- **Editorial:** `verdicts` (pick / runner-up / budget pick per task), `samples` (side-by-side outputs), `ticker_events`.
- **Review gate:** every row that ingestion writes starts as `review_status = 'pending'`. Pages show `approved` rows only.
- `ingestion_runs` logs each daily job.
