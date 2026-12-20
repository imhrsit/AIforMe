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

import { createDb } from "./client";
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
    category: "Code",
    phrase: "write new code from a spec",
    summary: "Writing new code from a spec: functions, components, scripts, tests.",
  },
  {
    slug: "refactoring",
    name: "Refactoring",
    category: "Code",
    phrase: "refactor a large codebase",
    summary: "Restructuring existing code without changing behaviour, often across many files.",
  },
  {
    slug: "debugging",
    name: "Debugging",
    category: "Code",
    phrase: "debug a failing build",
    summary: "Finding the cause of a failure from code, stack traces and logs, then fixing it.",
  },
  {
    slug: "writing",
    name: "Writing",
    category: "Writing",
    phrase: "draft docs, posts or emails",
    summary: "Drafting prose from a brief: docs, posts, emails, product copy.",
  },
  {
    slug: "editing",
    name: "Editing",
    category: "Writing",
    phrase: "edit text I already have",
    summary: "Tightening, correcting and restyling text you already have.",
  },
  {
    slug: "image-generation",
    name: "Image generation",
    category: "Visual",
    phrase: "generate images",
    summary: "Producing images from a text prompt, or editing an image with one.",
  },
  {
    slug: "ui-design",
    name: "UI design",
    category: "Visual",
    phrase: "design and build a UI",
    summary: "Turning a description or screenshot into layouts, components and working front-end code.",
  },
  {
    slug: "data-analysis",
    name: "Data analysis",
    category: "Data and agents",
    phrase: "analyse a dataset",
    summary: "Querying, cleaning and explaining tabular data; writing SQL and pandas.",
  },
  {
    slug: "long-documents",
    name: "Long documents",
    category: "Writing",
    phrase: "work through long documents",
    summary: "Reading, summarising and answering questions over inputs of 100K tokens and up.",
  },
  {
    slug: "agents",
    name: "Agents",
    category: "Data and agents",
    phrase: "run an agent that uses tools",
    summary: "Multi-step tool use: planning, calling functions and recovering from errors without a human.",
  },
];

async function main() {
  const url = process.env.DATABASE_URL;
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
