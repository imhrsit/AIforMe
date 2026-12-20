# Neon setup

How to create the database, connect it locally and on Vercel, and apply migrations. It takes about ten minutes. Everything here stays on Neon's Free plan.

## 1. Create the project

1. Sign up at https://neon.com and create a project on the **Free** plan.
2. Choose a region and match your Vercel function region to it (this project uses **AWS us-east-2**; see step 5).
3. Leave the default database (`neondb`) and role as they are.

## 2. Get both connection strings

Open **Connect** on the project dashboard and copy two strings:

| Env var | Connection pooling | Host looks like | Used by |
| --- | --- | --- | --- |
| `DATABASE_URL` | off | `ep-xxx.us-east-2.aws.neon.tech` | `drizzle-kit` and the seed script |
| `DATABASE_URL_POOLED` | on | `ep-xxx-pooler.us-east-2.aws.neon.tech` | the app at runtime |

Migrations need the direct string because Neon's PgBouncer runs in transaction mode.

## 3. Local environment

```sh
cp .env.example .env
# paste both strings into .env
```

`.env` is gitignored. Next.js, `drizzle.config.ts` and `src/db/seed.ts` all read it.

## 4. Create the tables and seed

```sh
pnpm db:migrate   # applies drizzle/*.sql and records them in drizzle.__drizzle_migrations
pnpm db:seed      # loads the 10 tasks and the 2 data sources; safe to re-run
pnpm db:studio    # optional: browse the tables
```

## 5. Vercel

1. In the Vercel project go to **Settings → Environment Variables** and add `DATABASE_URL_POOLED` for Production, Preview and Development. The app never reads `DATABASE_URL` (the direct string), so leave it out of Vercel unless you later run migrations there.
2. If you connect the database with Neon's Vercel integration instead, check the variable names it creates. It may set `DATABASE_URL` to the pooled string, which doesn't match this project. The app reads `DATABASE_URL_POOLED`.
3. The database is in AWS us-east-2 (Ohio). Vercel's default function region is `iad1` (Washington, D.C.). For lower latency, set the function region to `cle1` (Cleveland) under **Settings → Functions**.
4. Migrations are **not** part of `pnpm build`, so a preview deploy can't alter the production schema. Run `pnpm db:migrate` from your machine before deploying a change that needs it.

## Changing the schema

```sh
# edit src/db/schema.ts
pnpm db:generate --name short_description   # writes drizzle/NNNN_short_description.sql
# read the SQL, then
pnpm db:migrate
```

Commit the generated SQL and the files in `drizzle/meta/`. `pnpm db:push` skips migration files and applies the schema directly. Use it only on a throwaway branch database.

## Free plan limits

From https://neon.com/pricing, as of 2026-12-14:

| Limit | Free plan |
| --- | --- |
| Storage | 1 GB per project, 20 GB across the account |
| Compute | 100 CU-hours per project |
| Autoscaling | up to 2 CU (8 GB RAM) |
| Scale to zero | after 5 min idle, always on |
| Branches | 10 per project |
| Projects | 100 |
| Point-in-time history | 6 hours |
| Public egress | 5 GB per project |

If you go over the compute allowance, compute is suspended until the next billing period. If you go over the storage limit, writes are blocked. Free projects are not paused for inactivity. The daily ingestion writes a few hundred small rows per day, which is far below these limits.

## Driver choice

`src/db/client.ts` uses Neon's HTTP driver (`drizzle-orm/neon-http`). It makes one round trip per query, keeps no open socket, and supports `db.batch()`. It does not support interactive `db.transaction()`. If a code path needs one, use the WebSocket `Pool` from `@neondatabase/serverless` with `drizzle-orm/neon-serverless` for that path only.
