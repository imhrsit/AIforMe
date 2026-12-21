/**
 * App plans and the models they include, from each vendor's official
 * pricing page, read on 21 Dec 2026. Every figure here was stated on the
 * linked page; where a page gave no USD (or no INR) price the field is null,
 * never a conversion. Where two official pages disagreed, the note says so.
 *
 * Insert-only: plans that already exist are left alone, so edits made in
 * /admin/plans survive a re-run. Model links are made only for models in our
 * database; missing ones are listed.
 *   pnpm db:seed:plans
 */
import { config } from "dotenv";
import { inArray } from "drizzle-orm";

import { createDb, directDatabaseUrl } from "./client";
import { appPlanModels, appPlans, apps, models } from "./schema";

config({ quiet: true });

const AS_OF = "2026-12-21";

type PlanSeed = {
  name: string;
  usd: number | null;
  inr: number | null;
  url: string;
  notes: string;
  models: string[];
};

type AppSeed = { slug: string; name: string; url: string; plans: PlanSeed[] };

// Claude's pricing page names model families only ("Opus", "Sonnet"); the help
// center names the current versions (Opus 5.5, Sonnet 5.5). Haiku 5.5 and
// Fable 5.2 are the newest of those families in our data.
const CLAUDE_CORE = ["anthropic/claude-opus-5.5", "anthropic/claude-sonnet-5.5", "anthropic/claude-haiku-5.5"];

const CHATGPT_PLUS = [
  "openai/gpt-6.3-astra",
  "openai/gpt-6.2-sol",
  "openai/gpt-5.6-sol",
  "openai/gpt-6-sol",
  "openai/gpt-6-astra",
  "openai/gpt-6.1-sol",
  "openai/gpt-6.1-terra",
  "openai/gpt-5.6-terra",
  "openai/gpt-6-luna",
];

// GitHub Copilot docs table (Pro / Pro+ / Max columns), read with medium confidence.
const COPILOT_PRO = [
  "anthropic/claude-haiku-4.5",
  "anthropic/claude-haiku-5.5",
  "anthropic/claude-sonnet-4.6",
  "anthropic/claude-sonnet-5",
  "anthropic/claude-sonnet-5.5",
  "google/gemini-4-hydrogen",
  "google/gemini-helium",
  "openai/gpt-5.3-codex",
  "openai/gpt-5.6-luna",
  "openai/gpt-6-luna",
  "openai/gpt-6.1-terra",
  "x-ai/grok-4.5",
];
const COPILOT_PRO_PLUS_EXTRA = [
  "anthropic/claude-opus-4.8",
  "anthropic/claude-opus-5.5",
  "anthropic/claude-fable-5.1",
  "anthropic/claude-fable-5.2",
  "google/gemini-4-carbon",
  "google/gemini-4-neon",
  "openai/gpt-5.4-nano",
  "openai/gpt-5.6-sol",
  "openai/gpt-6-astra",
  "openai/gpt-6-sol",
  "openai/gpt-6.1-sol",
  "openai/gpt-6.2-astra",
  "openai/gpt-6.2-sol",
  "openai/gpt-6.3-astra",
];
const NOT_ON_COPILOT_MAX = new Set(["anthropic/claude-haiku-4.5", "anthropic/claude-opus-4.8", "anthropic/claude-sonnet-4.6"]);

const APPS: AppSeed[] = [
  {
    slug: "claude",
    name: "Claude",
    url: "https://claude.com/pricing",
    plans: [
      {
        name: "Free",
        usd: 0,
        inr: null,
        url: "https://claude.com/pricing",
        notes: "Sonnet and Haiku. Limited usage every 5 hours and every week. No Claude Code.",
        models: ["anthropic/claude-sonnet-5.5", "anthropic/claude-haiku-5.5"],
      },
      {
        name: "Pro",
        usd: 20,
        inr: null,
        url: "https://claude.com/pricing",
        notes: "Claude Code included. Fable only on paid usage credits. $17/mo billed annually. INR not published.",
        models: CLAUDE_CORE,
      },
      {
        name: "Max",
        usd: 100,
        inr: null,
        url: "https://claude.com/pricing",
        notes: "5x Pro usage. Fable up to half the weekly limit. Claude Code and $100/mo of API credits included.",
        models: [...CLAUDE_CORE, "anthropic/claude-fable-5.2"],
      },
      {
        name: "Ultra",
        usd: 200,
        inr: null,
        url: "https://claude.com/pricing",
        notes: "10x Pro weekly usage, no 5-hour limit. Fable up to half the weekly limit. $200/mo of API credits.",
        models: [...CLAUDE_CORE, "anthropic/claude-fable-5.2"],
      },
    ],
  },
  {
    slug: "chatgpt",
    name: "ChatGPT",
    url: "https://chatgpt.com/pricing",
    plans: [
      {
        name: "Free",
        usd: 0,
        inr: 0,
        url: "https://chatgpt.com/pricing",
        notes: "GPT-6 Luna by default. Limited Codex on desktop.",
        models: ["openai/gpt-6-luna"],
      },
      {
        name: "Go",
        usd: null,
        inr: 399,
        url: "https://chatgpt.com/pricing",
        notes: "May include ads. OpenAI's help articles disagree on GPT-6 Luna vs GPT-5.6 Luna for Think.",
        models: ["openai/gpt-6-luna"],
      },
      {
        name: "Plus",
        usd: 20,
        inr: 1999,
        url: "https://chatgpt.com/pricing",
        notes: "Codex included on web, CLI, IDE and mobile; ChatGPT and Codex share one allowance with 5-hour and weekly limits.",
        models: CHATGPT_PLUS,
      },
      {
        name: "Pro 100",
        usd: null,
        inr: 10699,
        url: "https://help.openai.com/en/articles/9793128",
        notes: "Longer ChatGPT and Codex sessions; weekly allowance shared with Codex, no 5-hour limit.",
        models: [...CHATGPT_PLUS, "openai/gpt-6.2-astra"],
      },
      {
        name: "Pro 200",
        usd: null,
        inr: 19900,
        url: "https://help.openai.com/en/articles/9793128",
        notes: "As Pro 100 with more usage; Ultrafast for GPT-6.2 Sol Work.",
        models: [...CHATGPT_PLUS, "openai/gpt-6.2-astra"],
      },
      {
        name: "Pro 500",
        usd: null,
        inr: 52900,
        url: "https://help.openai.com/en/articles/9793128",
        notes: "As Pro 200 with the most usage; Ultrafast for up to 3 more models.",
        models: [...CHATGPT_PLUS, "openai/gpt-6.2-astra"],
      },
    ],
  },
  {
    slug: "google-ai",
    name: "Google AI",
    url: "https://gemini.google/subscriptions/",
    plans: [
      {
        name: "Plus",
        usd: null,
        inr: 399,
        url: "https://gemini.google/subscriptions/",
        notes: "Gemini Helium. Google's pages disagree on Gemini Helium vs Gemini 4 Hydrogen. USD not published on the pages read.",
        models: ["google/gemini-helium"],
      },
      {
        name: "Pro",
        usd: null,
        inr: 1950,
        url: "https://gemini.google/subscriptions/",
        notes: "Gemini Neon and Helium; Gemini Carbon in Search AI Mode. 5 TB storage. USD not published on the pages read.",
        models: ["google/gemini-4-neon", "google/gemini-helium"],
      },
      {
        name: "Ultra",
        usd: null,
        inr: 6500,
        url: "https://gemini.google/subscriptions/",
        notes: "Higher access to Gemini Carbon and Neon. From ₹6,500/mo; the 20x tier is ₹19,500/mo.",
        models: ["google/gemini-4-carbon", "google/gemini-4-neon", "google/gemini-helium"],
      },
    ],
  },
  {
    slug: "github-copilot",
    name: "GitHub Copilot",
    url: "https://github.com/features/copilot/plans",
    plans: [
      {
        name: "Pro",
        usd: 10,
        inr: null,
        url: "https://docs.github.com/en/copilot/about-github-copilot/plans-for-github-copilot",
        notes: "1,500 AI credits a month (1 credit = $0.01). INR not published.",
        models: COPILOT_PRO,
      },
      {
        name: "Pro+",
        usd: 39,
        inr: null,
        url: "https://docs.github.com/en/copilot/about-github-copilot/plans-for-github-copilot",
        notes: "7,000 AI credits a month. Every model in Copilot.",
        models: [...COPILOT_PRO, ...COPILOT_PRO_PLUS_EXTRA],
      },
      {
        name: "Max",
        usd: 100,
        inr: null,
        url: "https://docs.github.com/en/copilot/about-github-copilot/plans-for-github-copilot",
        notes: "20,000 AI credits a month.",
        models: [...COPILOT_PRO, ...COPILOT_PRO_PLUS_EXTRA].filter((m) => !NOT_ON_COPILOT_MAX.has(m)),
      },
    ],
  },
];

async function main() {
  const url = directDatabaseUrl();
  if (!url) throw new Error("Set DATABASE_URL in .env first.");
  const db = createDb(url);

  const slugs = [...new Set(APPS.flatMap((a) => a.plans.flatMap((p) => p.models)))];
  const found = await db.select({ id: models.id, slug: models.slug }).from(models).where(inArray(models.slug, slugs));
  const idBySlug = new Map(found.map((m) => [m.slug, m.id]));
  const missing = slugs.filter((s) => !idBySlug.has(s));

  let created = 0;
  let kept = 0;
  for (const app of APPS) {
    await db.insert(apps).values({ slug: app.slug, name: app.name, url: app.url }).onConflictDoNothing();
    for (const plan of app.plans) {
      const [row] = await db
        .insert(appPlans)
        .values({
          appSlug: app.slug,
          name: plan.name,
          usdPerMonth: plan.usd,
          inrPerMonth: plan.inr,
          url: plan.url,
          notes: plan.notes,
          sourceSlug: "vendor-pricing",
          asOf: AS_OF,
          reviewStatus: "approved",
          reviewedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: appPlans.id });
      if (!row) {
        kept++;
        continue;
      }
      created++;
      const links = plan.models.flatMap((slug) => (idBySlug.has(slug) ? [{ planId: row.id, modelId: idBySlug.get(slug)! }] : []));
      if (links.length) await db.insert(appPlanModels).values(links).onConflictDoNothing();
    }
  }

  console.log(`Plans: ${created} created, ${kept} already present (left as edited).`);
  if (missing.length) console.log(`Not in the database, not linked: ${missing.join(", ")}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
