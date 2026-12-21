/**
 * Seeds reference data only: the task taxonomy and the data sources.
 * Models, scores, prices and speeds come from ingestion with real as-of
 * dates; nothing numeric is invented here.
 *
 * Idempotent: re-running updates names and copy in place.
 *   pnpm db:seed
 */
import { config } from "dotenv";
import { sql } from "drizzle-orm";

import { createDb, directDatabaseUrl } from "./client";
import { sources, tasks } from "./schema";

config({ quiet: true });

const SOURCES: (typeof sources.$inferInsert)[] = [
  {
    slug: "artificial-analysis",
    name: "Artificial Analysis",
    url: "https://artificialanalysis.ai/",
    attributionRequired: true,
  },
  {
    slug: "aiforme",
    name: "AIforMe captures",
    url: "/",
    attributionRequired: false,
  },
  {
    slug: "vendor-pricing",
    name: "Official plan pages",
    url: "/models",
    attributionRequired: false,
  },
  {
    slug: "openrouter",
    name: "OpenRouter",
    url: "https://openrouter.ai/",
    attributionRequired: false,
  },
];

const TASKS: Omit<typeof tasks.$inferInsert, "sortOrder">[] = [
  {
    slug: "coding",
    name: "Coding",
    whatMatters: [
      { factor: "Correctness on real tasks", why: "Code that compiles but fails its tests costs more than no code; SWE-bench-style scores measure the fix, not the look." },
      { factor: "Instruction following", why: "Specs name libraries, versions and constraints; a model that drifts from them creates rework." },
      { factor: "Output speed", why: "Most coding is iterative; a fast model keeps you in the loop instead of waiting on it." },
    ],
    category: "Code",
    phrase: "write new code from a spec",
    summary: "Writing new code from a spec: functions, components, scripts, tests.",
  },
  {
    slug: "refactoring",
    name: "Refactoring",
    whatMatters: [
      { factor: "Context window", why: "A refactor touches many files at once; the model has to hold all of them to keep them consistent." },
      { factor: "Multi-file edit accuracy", why: "Changes must apply cleanly across files without breaking imports or types." },
      { factor: "Restraint", why: "Behaviour must not change; the best models change structure and leave logic alone." },
    ],
    category: "Code",
    phrase: "refactor a large codebase",
    summary: "Restructuring existing code without changing behaviour, often across many files.",
  },
  {
    slug: "debugging",
    name: "Debugging",
    whatMatters: [
      { factor: "Reasoning over evidence", why: "Stack traces and logs point at symptoms; the model has to work back to the cause." },
      { factor: "Long input handling", why: "Logs are long and noisy; the useful line is often deep in the middle." },
      { factor: "Calibration", why: "A model that says when it is unsure saves you from confident wrong fixes." },
    ],
    category: "Code",
    phrase: "debug a failing build",
    summary: "Finding the cause of a failure from code, stack traces and logs, then fixing it.",
  },
  {
    slug: "writing",
    name: "Writing",
    whatMatters: [
      { factor: "Style control", why: "Good drafts follow a brief and a house style instead of a model's default voice." },
      { factor: "Factual care", why: "Docs and posts carry claims; invented details are worse than gaps." },
      { factor: "Cost per draft", why: "Writing is high-volume; price per 1M output tokens adds up quickly." },
    ],
    category: "Writing",
    phrase: "draft docs, posts or emails",
    summary: "Drafting prose from a brief: docs, posts, emails, product copy.",
  },
  {
    slug: "editing",
    name: "Editing",
    whatMatters: [
      { factor: "Minimal changes", why: "An editor should fix what is wrong and keep the author's voice." },
      { factor: "Instruction following", why: "\"Shorten by a third\" or \"British spelling\" must be followed exactly." },
      { factor: "Speed", why: "Edits are short and frequent; latency matters more than raw capability." },
    ],
    category: "Writing",
    phrase: "edit text I already have",
    summary: "Tightening, correcting and restyling text you already have.",
  },
  {
    slug: "image-generation",
    name: "Image generation",
    whatMatters: [
      { factor: "Prompt adherence", why: "Counts, positions and text in the image should match what was asked." },
      { factor: "Text rendering", why: "Labels, signs and UI copy inside images are where weaker models fail." },
      { factor: "Price per image", why: "Image models are priced per image, not per token; compare like with like." },
    ],
    category: "Visual",
    phrase: "generate images",
    summary: "Producing images from a text prompt, or editing an image with one.",
  },
  {
    slug: "ui-design",
    name: "UI design",
    whatMatters: [
      { factor: "Front-end code quality", why: "Layouts must work as real components, not only as screenshots." },
      { factor: "Vision input", why: "Working from a screenshot or mock needs a model that reads images well." },
      { factor: "Design restraint", why: "The default output of many models is a generic template; the good ones follow your system." },
    ],
    category: "Visual",
    phrase: "design and build a UI",
    summary: "Turning a description or screenshot into layouts, components and working front-end code.",
  },
  {
    slug: "data-analysis",
    name: "Data analysis",
    whatMatters: [
      { factor: "SQL and pandas accuracy", why: "Queries must run and return the right rows; plausible-looking code is not enough." },
      { factor: "Numerical care", why: "Aggregates, percentages and units are where silent errors creep in." },
      { factor: "Context window", why: "Schemas and sample rows eat context before the question is asked." },
    ],
    category: "Data and agents",
    phrase: "analyse a dataset",
    summary: "Querying, cleaning and explaining tabular data; writing SQL and pandas.",
  },
  {
    slug: "long-documents",
    name: "Long documents",
    whatMatters: [
      { factor: "Usable context", why: "The advertised window is a ceiling; recall in the middle of long inputs is what counts." },
      { factor: "Citation", why: "Answers over long documents should point to where they came from." },
      { factor: "Input price", why: "Long inputs make input tokens the main cost, not output." },
    ],
    category: "Writing",
    phrase: "work through long documents",
    summary: "Reading, summarising and answering questions over inputs of 100K tokens and up.",
  },
  {
    slug: "agents",
    name: "Agents",
    whatMatters: [
      { factor: "Tool-use reliability", why: "Agents fail on malformed calls and wrong arguments more than on reasoning." },
      { factor: "Recovery", why: "Good agents notice a failed step and try another route instead of looping." },
      { factor: "Cost over many steps", why: "An agent run makes many calls; small per-call prices compound." },
    ],
    category: "Data and agents",
    phrase: "run an agent that uses tools",
    summary: "Multi-step tool use: planning, calling functions and recovering from errors without a human.",
  },
];

async function main() {
  const url = directDatabaseUrl();
  if (!url) {
    throw new Error("Set DATABASE_URL (the direct Neon connection string) in .env first.");
  }
  const db = createDb(url);

  await db.batch([
    db
      .insert(sources)
      .values(SOURCES)
      .onConflictDoUpdate({
        target: sources.slug,
        set: {
          name: sql`excluded.name`,
          url: sql`excluded.url`,
          attributionRequired: sql`excluded.attribution_required`,
        },
      }),
    db
      .insert(tasks)
      .values(TASKS.map((task, i) => ({ ...task, sortOrder: i + 1 })))
      .onConflictDoUpdate({
        target: tasks.slug,
        set: {
          name: sql`excluded.name`,
          summary: sql`excluded.summary`,
          category: sql`excluded.category`,
          phrase: sql`excluded.phrase`,
          whatMatters: sql`excluded.what_matters`,
          sortOrder: sql`excluded.sort_order`,
        },
      }),
  ]);

  console.log(`Seeded ${SOURCES.length} sources and ${TASKS.length} tasks.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
