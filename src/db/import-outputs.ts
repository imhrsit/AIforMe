/**
 * Imports captured outputs from content/outputs into task_prompts and samples.
 *   pnpm import:outputs          validate everything, then write
 *   pnpm import:outputs --dry    validate and report, write nothing
 *
 * All or nothing: if any file has a problem, every problem is listed and
 * nothing is written. Re-running is safe: prompts upsert on their key and
 * outputs on (prompt, model), so an edited file replaces its earlier import.
 * Files and folders starting with "_" or "." are skipped.
 *
 * Writes go to the direct DATABASE_URL (or DATABASE_URL_UNPOOLED). If SITE_URL and CRON_SECRET are set, the live
 * site's task pages are refreshed afterwards; otherwise they refresh within
 * the hour.
 */
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import { config } from "dotenv";
import { and, eq, notInArray } from "drizzle-orm";

import { parseOutputFile, parsePromptFile, resolveModel, type OutputFile, type PromptFile } from "@/lib/content-import";

import { createDb, directDatabaseUrl } from "./client";
import { models, samples, taskPrompts, tasks } from "./schema";

config({ quiet: true });

const ROOT = join(process.cwd(), "content", "outputs");
const dryRun = process.argv.includes("--dry");

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const visible = (name: string) => !name.startsWith("_") && !name.startsWith(".");

async function dirs(path: string): Promise<string[]> {
  return (await readdir(path, { withFileTypes: true })).filter((e) => e.isDirectory() && visible(e.name)).map((e) => e.name).sort();
}

type Planned = { prompt: PromptFile; outputs: (OutputFile & { modelId: number; slug: string; file: string })[] };

async function main() {
  const url = directDatabaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set in .env.");
  const db = createDb(url);

  const [taskRows, modelRows] = await db.batch([
    db.select({ slug: tasks.slug }).from(tasks),
    db.select({ id: models.id, slug: models.slug }).from(models).where(eq(models.reviewStatus, "approved")),
  ]);
  const taskSlugs = new Set(taskRows.map((t) => t.slug));

  const problems: string[] = [];
  const planned: Planned[] = [];
  const at = (path: string) => relative(process.cwd(), path);

  for (const task of await dirs(ROOT)) {
    if (!taskSlugs.has(task)) {
      problems.push(`${at(join(ROOT, task))}: no task is called "${task}"`);
      continue;
    }
    for (const promptSlug of await dirs(join(ROOT, task))) {
      const folder = join(ROOT, task, promptSlug);
      const files = (await readdir(folder)).filter((f) => visible(f) && f.endsWith(".md"));
      if (!files.includes("prompt.md")) {
        problems.push(`${at(folder)}: no prompt.md`);
        continue;
      }
      const prompt = parsePromptFile(task, promptSlug, await readFile(join(folder, "prompt.md"), "utf8"));
      if ("error" in prompt) {
        problems.push(`${at(join(folder, "prompt.md"))}: ${prompt.error}`);
        continue;
      }
      const entry: Planned = { prompt, outputs: [] };
      for (const file of files.filter((f) => f !== "prompt.md").sort()) {
        const path = join(folder, file);
        const out = parseOutputFile(file.slice(0, -3), await readFile(path, "utf8"));
        if ("error" in out) {
          problems.push(`${at(path)}: ${out.error}`);
          continue;
        }
        const model = resolveModel(out.modelRef, modelRows);
        if ("error" in model) {
          problems.push(`${at(path)}: ${model.error}`);
          continue;
        }
        const twin = entry.outputs.find((o) => o.modelId === model.id);
        if (twin) {
          problems.push(`${at(path)}: ${model.slug} already has an output for this prompt in ${twin.file}`);
          continue;
        }
        entry.outputs.push({ ...out, modelId: model.id, slug: model.slug, file });
      }
      planned.push(entry);
    }
  }

  const outputCount = planned.reduce((n, p) => n + p.outputs.length, 0);
  if (problems.length) {
    console.error(`Nothing imported. Fix these ${problems.length} problems and run it again:\n`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
  for (const p of planned) {
    console.log(`${p.prompt.key}  "${p.prompt.title}"`);
    for (const o of p.outputs) console.log(`  ${o.slug.padEnd(40)} ${o.capturedVia}, ${o.capturedOn}`);
  }
  if (!planned.length) {
    console.log("No prompt folders found in content/outputs. See content/outputs/README.md.");
    return;
  }
  if (dryRun) {
    console.log(`\nDry run: ${plural(planned.length, "prompt")} and ${plural(outputCount, "output")} are valid. Nothing written.`);
    return;
  }

  const reviewedAt = new Date();
  for (const { prompt, outputs } of planned) {
    const keep = outputs.map((o) => o.modelId);
    await db.batch([
      db
        .insert(taskPrompts)
        .values(prompt)
        .onConflictDoUpdate({ target: taskPrompts.key, set: { title: prompt.title, body: prompt.body, sortOrder: prompt.sortOrder } }),
      ...outputs.map((o) => {
        const values = {
          prompt: prompt.body,
          output: o.output,
          outputFormat: o.format,
          capturedVia: o.capturedVia,
          sourceKind: o.sourceKind,
          planName: o.planName,
          outputTokens: o.outputTokens,
          generatedAt: new Date(`${o.capturedOn}T12:00:00Z`),
          asOf: o.capturedOn,
          // The editor captured and filed these by hand; that is the human approval.
          reviewStatus: "approved" as const,
          reviewedAt,
        };
        return db
          .insert(samples)
          .values({ taskSlug: prompt.taskSlug, promptKey: prompt.key, modelId: o.modelId, sourceSlug: "aiforme", ...values })
          .onConflictDoUpdate({ target: [samples.promptKey, samples.modelId], set: values });
      }),
      // An output whose file was deleted goes too: the folder is the source of truth for its prompt.
      db
        .delete(samples)
        .where(keep.length ? and(eq(samples.promptKey, prompt.key), notInArray(samples.modelId, keep)) : eq(samples.promptKey, prompt.key)),
    ]);
  }
  console.log(`\nImported ${plural(planned.length, "prompt")} and ${plural(outputCount, "output")}.`);

  const site = process.env.SITE_URL?.replace(/\/$/, "");
  const secret = process.env.CRON_SECRET;
  const touched = [...new Set(planned.map((p) => p.prompt.taskSlug))];
  if (!site || !secret) {
    console.log("SITE_URL or CRON_SECRET not set: the live task pages pick this up within the hour.");
    return;
  }
  const res = await fetch(`${site}/api/revalidate`, {
    method: "POST",
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
    body: JSON.stringify({ tasks: touched }),
  }).catch((error: unknown) => ({ ok: false, status: String(error) }) as const);
  console.log(res.ok ? `Refreshed ${touched.join(", ")} on ${site}.` : `Could not refresh ${site} (${res.status}); the pages update within the hour.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
