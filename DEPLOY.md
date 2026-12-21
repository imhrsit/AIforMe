# Deploying AIforMe

The launch checklist, in order. Everything here stays on free plans: Vercel
Hobby, Neon Free, the Artificial Analysis free API, and the OpenRouter and
Gemini free tiers. Tick each box as you go.

You'll need:

- The GitHub repo.
- A Vercel account (Hobby).
- The Neon project you've been using locally.
- The keys in your local `.env`.

## 1. Vercel project

- [ ] **Import the repo.** At vercel.com/new, import the GitHub repo. Vercel detects Next.js and pnpm (from `pnpm-lock.yaml` and `packageManager`); leave the build and output settings on their defaults.
- [ ] **Node 24.** In **Settings → Build and Deployment → Node.js Version**, choose **24.x**. `package.json` requires Node 24 or later.
- [ ] **Fluid compute.** In **Settings → Functions**, check that Fluid compute is on (the default for new projects). `/api/sync` declares `maxDuration = 300`, the Hobby ceiling with Fluid compute. A full sync takes about 60 s, or about 150 s when it drafts summaries.
- [ ] **Hold the first deploy.** Don't deploy yet if Vercel offers to. Without the env vars below, the build renders pages with no data.

## 2. Database: Neon through the Vercel Marketplace

Your Neon project already exists and already holds the data, so link it.
Don't create a new database.

- [ ] **Start the link from Neon.** In the Neon Console, open **Integrations**, then **Vercel → Add → Install from Vercel Marketplace**, and choose **Link Existing Neon Account**. This is Neon's "Neon-Managed" integration; billing stays with Neon on the Free plan. Vercel's own "Neon Postgres" native integration only creates new databases.
- [ ] **Choose what to connect.** In the **Integrate Neon** dialog, pick:
  - the Vercel project
  - the Neon project
  - the `main` branch, as the production branch
  - the database and role you use locally
- [ ] **Check the variables it set.** In Vercel's **Settings → Environment Variables** you should see:
  - `DATABASE_URL`: the pooled string, `-pooler` in the host.
  - `DATABASE_URL_UNPOOLED`: the direct string.

  The app reads `DATABASE_URL_POOLED` first and then `DATABASE_URL`, so these names work as they are.
- [ ] **Preview branches.** This integration gives every Git branch's preview its own Neon branch, `preview/<git-branch>`, copied from `main`.
  - Turn on **Automatically delete obsolete Neon branches**. The Free plan allows 10 branches per project.
  - Previews then read a copy of production data. Admin edits made on a preview don't reach production.

**Alternative, no integration:** add `DATABASE_URL_POOLED` by hand. Use the pooled string from Neon's **Connect** dialog, set for Production, Preview and Development. Previews then share the production database.

## 3. Environment variables

Add these in **Settings → Environment Variables**. The **Envs** column says which environments need each one. Copy the values from your `.env`; never commit them.

| Variable | Envs | Value |
| --- | --- | --- |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | all | Set by the Neon integration (step 2). Without it, set `DATABASE_URL_POOLED` instead. |
| `CRON_SECRET` | Production | A random string of 16+ characters. Vercel Cron sends it as `Authorization: Bearer …` to `/api/sync`. The same secret guards `/api/revalidate`. |
| `ADMIN_PASSWORD` | Production, Preview | The `/admin` password. Changing it signs everyone out. |
| `ARTIFICIAL_ANALYSIS_API_KEY` | Production | Free API key. The daily sync makes one request per 200 models (at most 10) of the 100 allowed a day. |
| `OPENROUTER_API_KEY` | Production | Drafts model summaries on a `:free` model and reads the model list. |
| `OPENROUTER_FREE_MODEL` | Production | Optional. Leave empty to use the newest free model. |
| `GEMINI_API_KEY` | Production | Fallback for drafting summaries when OpenRouter's free model fails. |
| `GEMINI_MODEL` | Production | Optional. Defaults to `gemini-3.5-flash-lite`. |
| `SITE_URL` | Production | Optional until you have a custom domain. Canonical URLs, the sitemap and share images fall back to the Vercel production domain. Set it to `https://your-domain` once the domain is live. |
| `NEXT_PUBLIC_ANALYTICS_EVENTS` | none | Leave unset. Custom analytics events need Vercel Pro (see step 8). |

Then deploy: **Deployments → Redeploy**, or push to `main`.

## 4. Migrations

Migrations run from your machine against the production database, never in
the build.

```bash
pnpm db:migrate        # applies drizzle/0000–0007; prints "No pending migrations" if up to date
```

`drizzle.config.ts` uses the direct string: `DATABASE_URL` in your `.env`, or
`DATABASE_URL_UNPOOLED` if you pulled the env with `vercel env pull`. If you're
deploying against the database you've used locally, everything is already
applied.

When you change the schema later:

```bash
pnpm db:generate       # write the migration
pnpm db:migrate        # apply it, then deploy the code that uses it
```

## 5. Seed

These are safe to re-run:

```bash
pnpm db:seed           # sources and the 10 tasks; upserts, so edits to tasks are overwritten from seed.ts
pnpm db:seed:plans     # 16 app plans as of 21 Dec 2026; insert-only, so /admin/plans edits survive
```

Then the outputs you've captured:

```bash
pnpm import:outputs --dry
pnpm import:outputs
```

With `SITE_URL` and `CRON_SECRET` in your local `.env`, the import refreshes
the live task pages straight away. Otherwise they update within the hour. The
file format is in `content/outputs/README.md`.

## 6. Cron

- [ ] **Check the job.** `vercel.json` schedules `GET /api/sync` daily at `0 5 * * *`. After the first production deploy, **Settings → Cron Jobs** lists it. Hobby runs a cron once a day, and the exact minute within that hour can vary.
- [ ] **Check the secret.** `CRON_SECRET` must be set for Production before the first run, or the run gets a 401. Vercel adds the header itself.
- [ ] **Know where to look.** Each run is logged in `/admin/sync` and in the `sync_runs` table. A run that fails shows there with its errors. Runs left `running` for over 15 minutes are closed as failed by the next run.

## 7. First manual sync

Don't wait for 05:00 UTC. Use the production URL:

```bash
export SITE=https://<your-project>.vercel.app
export CRON_SECRET=<the value from step 3>

# What would change, writing nothing:
curl -s -H "Authorization: Bearer $CRON_SECRET" "$SITE/api/sync?dry=1" | head -c 2000

# The real run (takes 1–3 minutes):
curl -s -H "Authorization: Bearer $CRON_SECRET" "$SITE/api/sync" | head -c 2000
```

Or sign in at `/admin` and use **Sync log → Run sync now**. Then:

- [ ] **Review drafts.** In `/admin`, review new models: publish or retire each one. Nothing new is public until you do.
- [ ] **Check the verdicts.** In `/admin/verdicts`, check each task's ranking. **Rebuild starter shortlists** rewrites every task from the data, so only use it before you've edited any ranking by hand.

## 8. Analytics

- [ ] **Enable it.** In Vercel, open **Analytics** for the project and click **Enable**, then redeploy. The `<Analytics />` component is already in the root layout and sends nothing until this is on.
- [ ] **Know what Hobby counts.** Hobby includes 50,000 events a month, page views and custom events together. If you go over, collection pauses for 7 days after a 3-day grace period; you're never charged. `/admin` page views are dropped before they're sent.
- [ ] **Custom events need Pro.** The events are:
  - `Finder change` (field, value)
  - `See outputs` (task)
  - `Compare add` (model)

  They're wired up but only send when `NEXT_PUBLIC_ANALYTICS_EVENTS=1`, and Vercel counts custom events on Pro only. Leave the variable unset on Hobby.

## 9. Smoke tests

Run these against the production URL after the first sync.

| Check | Expect |
| --- | --- |
| `/` | Masthead and tape. The finder shows a pick, a runner-up and a budget pick under $20. The index and sources have as-of dates. |
| `/tasks/coding` | Verdict, What matters, Outputs (or "No prompts for this task yet"), Full ranking. |
| `/tasks/image-generation` | "No verdict yet for this task. Data pending." Expected until image models are ranked. |
| `/models/anthropic/claude-opus-5.5` | Datasheet with footnoted sources and dates, price history, apps and plans. |
| `/models` | Every published model; filters and sort work; `c` on a row adds it to compare. |
| `/compare?models=anthropic%2Fclaude-opus-5.5,openai%2Fgpt-6.3-astra` | Two columns, with ticks on the better values. |
| `/nope` | The Datasheet 404 ("No such page."), status 404. |
| `/` then press `/`, then Cmd/Ctrl+K | `/` focuses the task slot; Cmd/Ctrl+K opens the palette with results. |
| `/robots.txt` | Disallows `/admin`, `/api/`, `/styleguide`. The sitemap line uses the production domain. |
| `/sitemap.xml` | About 200 URLs: home, models index, 10 tasks, every published model. |
| `/opengraph-image`, `/tasks/coding` share card, `/og/models/anthropic/claude-opus-5.5` | 1200×630 PNGs in paper and ink. |
| View source on a task page | `<link rel="canonical">` on the production domain, `og:image`, and an `application/ld+json` ItemList. |
| `curl -I $SITE/api/sync` | 401 without the secret. |
| `curl -X POST $SITE/api/revalidate` | 401 without the secret. |
| `/admin` | Redirects to the login; the password from step 3 signs in. |
| Night edition | The toggle switches the whole page with no flash on reload. |

Then:

- [ ] **Check share cards.** Paste a task URL into a link-preview checker (or a chat app) and check the card.
- [ ] **Search Console.** Optional: add the domain in Google Search Console and submit `/sitemap.xml`.

## Later: a custom domain

1. In **Settings → Domains**, add the domain and set the DNS records Vercel shows.
2. Set `SITE_URL=https://<domain>` for Production and redeploy, so canonical URLs, the sitemap and share images use it.
3. Update your local `.env` `SITE_URL` too, so `pnpm import:outputs` refreshes the right site.
