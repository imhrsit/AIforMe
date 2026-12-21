"use server";

import { and, count, eq, inArray, lt, notInArray, sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getDb } from "@/db";
import { rebuildStarterShortlists } from "@/db/editorial/starter";
import { appPlanModels, appPlans, apps, benchmarkScores, models, prices, samples, speeds, taskPrompts, tasks, taskVerdicts } from "@/db/schema";
import { closeStaleRuns, runSync, type SyncReport } from "@/db/sync/run";
import { requireAdmin } from "@/lib/admin-auth";
import { createSessionToken, passwordMatches, SESSION_COOKIE, SESSION_TTL_MS } from "@/lib/admin-session";

export type ActionState = { ok: boolean; message: string } | null;

const today = () => new Date().toISOString().slice(0, 10);
const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const lines = (value: string) =>
  value
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 6);

/** Bust every cache entry a model appears in, so the site shows the change on the next request. */
function refreshModel(slug: string) {
  updateTag("models");
  updateTag(`model:${slug}`);
  updateTag("home");
  revalidatePath(`/models/${slug}`);
  revalidatePath("/models");
  revalidatePath("/", "layout");
}

function refreshTask(slug: string) {
  updateTag("tasks");
  updateTag(`task:${slug}`);
  updateTag("home");
  updateTag("models");
  revalidatePath(`/tasks/${slug}`);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Session

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return { ok: false, message: "ADMIN_PASSWORD is not set on the server." };
  if (!passwordMatches(text(form, "password"), password)) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { ok: false, message: "Wrong password." };
  }
  (await cookies()).set(SESSION_COOKIE, createSessionToken(password, Date.now()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: SESSION_TTL_MS / 1000,
  });
  const next = text(form, "next");
  redirect(next.startsWith("/admin") && !next.startsWith("/admin/login") ? next : "/admin");
}

export async function logout() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/admin" });
  redirect("/admin/login");
}

// ---------------------------------------------------------------------------
// Drafts inbox

async function saveModelFields(form: FormData) {
  const id = Number(form.get("id"));
  if (!Number.isInteger(id)) throw new Error("Missing model id.");
  const name = text(form, "name");
  if (!name) throw new Error("Name can't be empty.");
  const aaSlug = text(form, "aaSlug");
  const [row] = await getDb()
    .update(models)
    .set({
      name,
      summary: text(form, "summary") || null,
      strengths: lines(text(form, "strengths")),
      weaknesses: lines(text(form, "weaknesses")),
      aaSlug: aaSlug || null,
    })
    .where(eq(models.id, id))
    .returning({ slug: models.slug, status: models.reviewStatus });
  if (!row) throw new Error("That model no longer exists.");
  return { id, ...row };
}

export async function saveModel(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const model = await saveModelFields(form);
    if (model.status === "approved") refreshModel(model.slug);
    return { ok: true, message: "Saved." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not save." };
  }
}

/** Saves the form, publishes the model, and approves its pending figures with it. */
export async function publishModel(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const model = await saveModelFields(form);
    const db = getDb();
    const now = new Date();
    const approve = { reviewStatus: "approved" as const, reviewedAt: now };
    await db.batch([
      db.update(models).set({ ...approve, deprecatedAt: null }).where(eq(models.id, model.id)),
      db.update(prices).set(approve).where(and(eq(prices.modelId, model.id), eq(prices.reviewStatus, "pending"))),
      db.update(speeds).set(approve).where(and(eq(speeds.modelId, model.id), eq(speeds.reviewStatus, "pending"))),
      db
        .update(benchmarkScores)
        .set(approve)
        .where(and(eq(benchmarkScores.modelId, model.id), eq(benchmarkScores.reviewStatus, "pending"))),
    ]);
    refreshModel(model.slug);
    return { ok: true, message: "Published. The site has it now." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not publish." };
  }
}

export async function retireModel(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const model = await saveModelFields(form);
    await getDb()
      .update(models)
      .set({
        reviewStatus: "rejected",
        reviewedAt: new Date(),
        deprecatedAt: model.status === "approved" ? today() : null,
      })
      .where(eq(models.id, model.id));
    if (model.status === "approved") refreshModel(model.slug);
    return { ok: true, message: model.status === "approved" ? "Retired and removed from the site." : "Retired." };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not retire." };
  }
}

export async function reopenModel(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(form.get("id"));
  await getDb().update(models).set({ reviewStatus: "pending", reviewedAt: null }).where(eq(models.id, id));
  return { ok: true, message: "Moved back to drafts." };
}

/** Clears the first-run backlog: retire every draft released before a date. */
export async function retireDraftsBefore(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const before = text(form, "before");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(before)) return { ok: false, message: "Pick a date." };
  if (form.get("confirm") !== "on") return { ok: false, message: "Tick the box to confirm." };
  const rows = await getDb()
    .update(models)
    .set({ reviewStatus: "rejected", reviewedAt: new Date() })
    .where(and(eq(models.reviewStatus, "pending"), lt(models.releasedAt, before)))
    .returning({ id: models.id });
  return { ok: true, message: `Retired ${rows.length} drafts released before ${before}.` };
}

// ---------------------------------------------------------------------------
// Task verdicts

export type VerdictRowInput = { modelId: number; reason: string; headline: string; tradeoffs: string };

export async function saveVerdicts(taskSlug: string, rows: VerdictRowInput[]): Promise<ActionState> {
  await requireAdmin();
  const db = getDb();
  const [task] = await db.select({ slug: tasks.slug }).from(tasks).where(eq(tasks.slug, taskSlug));
  if (!task) return { ok: false, message: "Unknown task." };
  if (rows.length > 10) return { ok: false, message: "Keep the shortlist to 10 models or fewer." };
  const ids = rows.map((r) => r.modelId);
  if (new Set(ids).size !== ids.length) return { ok: false, message: "A model is listed twice." };
  if (rows.some((r) => !r.reason.trim())) return { ok: false, message: "Every ranked model needs a reason." };
  if (ids.length) {
    const published = await db.select({ id: models.id }).from(models).where(and(inArray(models.id, ids), eq(models.reviewStatus, "approved")));
    if (published.length !== ids.length) return { ok: false, message: "Only published models can be ranked." };
  }

  const now = new Date();
  const removeOthers = db
    .delete(taskVerdicts)
    .where(ids.length ? and(eq(taskVerdicts.taskSlug, taskSlug), notInArray(taskVerdicts.modelId, ids)) : eq(taskVerdicts.taskSlug, taskSlug));
  const upserts = rows.map((r, i) => {
    const values = {
      rank: i + 1,
      reason: r.reason.trim().slice(0, 300),
      headline: r.headline.trim().slice(0, 120) || null,
      tradeoffs: r.tradeoffs.trim().slice(0, 300) || null,
      asOf: today(),
      reviewStatus: "approved" as const,
      reviewedAt: now,
    };
    return db
      .insert(taskVerdicts)
      .values({ taskSlug, modelId: r.modelId, ...values })
      .onConflictDoUpdate({ target: [taskVerdicts.taskSlug, taskVerdicts.modelId], set: values });
  });
  await db.batch([removeOthers, ...upserts]);
  refreshTask(taskSlug);
  return { ok: true, message: `Saved ${rows.length} ranked ${rows.length === 1 ? "model" : "models"}. The site has it now.` };
}

// ---------------------------------------------------------------------------
// Sample outputs

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

export async function createPrompt(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const taskSlug = text(form, "taskSlug");
  const title = text(form, "title");
  const body = text(form, "body");
  if (!taskSlug || !title || !body) return { ok: false, message: "Task, title and prompt text are all needed." };
  const db = getDb();
  const [{ n }] = await db.select({ n: count() }).from(taskPrompts).where(eq(taskPrompts.taskSlug, taskSlug));
  const base = `${taskSlug}-${slugify(title)}`;
  const taken = await db.select({ key: taskPrompts.key }).from(taskPrompts).where(sql`${taskPrompts.key} like ${base + "%"}`);
  const key = taken.some((t) => t.key === base) ? `${base}-${taken.length + 1}` : base;
  await db.insert(taskPrompts).values({ key, taskSlug, title: title.slice(0, 120), body: body.slice(0, 8000), sortOrder: n });
  refreshTask(taskSlug);
  return { ok: true, message: `Added prompt "${title}".` };
}

const FORMATS = ["markdown", "code", "text", "image_url"] as const;

export async function saveSample(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const taskSlug = text(form, "taskSlug");
  const promptKey = text(form, "promptKey");
  const modelId = Number(form.get("modelId"));
  const output = String(form.get("output") ?? "").replace(/\r\n/g, "\n").trim();
  const format = text(form, "format") as (typeof FORMATS)[number];
  const sourceKind = text(form, "sourceKind") === "api" ? "api" : "app";
  const planName = text(form, "planName").slice(0, 80);
  const capturedOn = text(form, "capturedOn") || today();
  const tokensRaw = text(form, "outputTokens");
  const outputTokens = tokensRaw ? Number(tokensRaw) : null;

  if (!output) return { ok: false, message: "Paste the output first." };
  if (output.length > 100_000) return { ok: false, message: "That output is over 100,000 characters." };
  if (!FORMATS.includes(format)) return { ok: false, message: "Pick a format." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn)) return { ok: false, message: "The capture date must be YYYY-MM-DD." };
  if (outputTokens !== null && (!Number.isInteger(outputTokens) || outputTokens < 0)) return { ok: false, message: "Output tokens must be a whole number." };
  if (sourceKind === "app" && !planName) return { ok: false, message: 'Name the app plan, e.g. "Claude Free".' };

  const db = getDb();
  const [prompt] = await db
    .select({ key: taskPrompts.key, body: taskPrompts.body })
    .from(taskPrompts)
    .where(and(eq(taskPrompts.key, promptKey), eq(taskPrompts.taskSlug, taskSlug)));
  if (!prompt) return { ok: false, message: "That prompt doesn't belong to this task." };
  const [model] = await db.select({ id: models.id, name: models.name }).from(models).where(and(eq(models.id, modelId), eq(models.reviewStatus, "approved")));
  if (!model) return { ok: false, message: "Pick a published model." };

  const capturedVia = sourceKind === "app" ? `${planName} app` : planName ? `${planName} API` : "API";
  const values = {
    prompt: prompt.body,
    output,
    outputFormat: format,
    capturedVia,
    sourceKind,
    planName,
    outputTokens,
    generatedAt: new Date(`${capturedOn}T12:00:00Z`),
    asOf: capturedOn,
    reviewStatus: "approved" as const,
    reviewedAt: new Date(),
  };
  await db
    .insert(samples)
    .values({ taskSlug, promptKey, modelId, sourceSlug: "aiforme", ...values })
    .onConflictDoUpdate({ target: [samples.promptKey, samples.modelId], set: values });
  refreshTask(taskSlug);
  return { ok: true, message: `Saved ${model.name}'s output. The task page has it now.` };
}

export async function deleteSample(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const [row] = await getDb().delete(samples).where(eq(samples.id, id)).returning({ taskSlug: samples.taskSlug });
  if (row) refreshTask(row.taskSlug);
}

// ---------------------------------------------------------------------------
// Sync

export type SyncActionState = { report: SyncReport } | { error: string } | null;

export async function runSyncNow(_: SyncActionState, form: FormData): Promise<SyncActionState> {
  await requireAdmin();
  const dryRun = form.get("mode") === "dry";
  try {
    if (!dryRun) await closeStaleRuns();
    const report = await runSync({ dryRun, trigger: "manual" });
    if (!dryRun) {
      updateTag("models");
      updateTag("home");
      revalidatePath("/", "layout");
    }
    return { report };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

// ---------------------------------------------------------------------------
// Apps and plans

function refreshPlans() {
  updateTag("home");
  updateTag("models");
  revalidatePath("/", "layout");
}

const money = (form: FormData, key: string): number | null | "bad" => {
  const raw = text(form, key).replace(/[,$₹\s]/g, "");
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : "bad";
};

export async function saveApp(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = text(form, "name");
  const url = text(form, "url");
  const slug = slugify(text(form, "slug") || name);
  if (!name || !slug) return { ok: false, message: "Give the app a name." };
  if (!/^https?:\/\//.test(url)) return { ok: false, message: "The URL must start with http(s)://." };
  await getDb().insert(apps).values({ slug, name, url }).onConflictDoUpdate({ target: apps.slug, set: { name, url } });
  refreshPlans();
  return { ok: true, message: `Saved ${name}.` };
}

export async function savePlan(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = form.get("id") ? Number(form.get("id")) : null;
  const appSlug = text(form, "appSlug");
  const name = text(form, "name");
  const usd = money(form, "usd");
  const inr = money(form, "inr");
  const url = text(form, "url") || null;
  const notes = text(form, "notes").slice(0, 300) || null;
  const asOf = text(form, "asOf");
  const modelIds = [...new Set(form.getAll("modelIds").map(Number).filter(Number.isInteger))];

  if (!appSlug || !name) return { ok: false, message: "App and plan name are needed." };
  if (usd === "bad" || inr === "bad") return { ok: false, message: "Prices must be numbers (leave blank if not published)." };
  if (usd === null && inr === null) return { ok: false, message: "Enter the USD or the INR price as published (0 for free)." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return { ok: false, message: "As-of must be the date you read the pricing page." };
  if (url && !/^https?:\/\//.test(url)) return { ok: false, message: "The URL must start with http(s)://." };

  const db = getDb();
  const values = { appSlug, name, usdPerMonth: usd, inrPerMonth: inr, url, notes, asOf, reviewStatus: "approved" as const, reviewedAt: new Date() };
  let planId = id;
  try {
    if (planId) {
      await db.update(appPlans).set(values).where(eq(appPlans.id, planId));
    } else {
      const [row] = await db.insert(appPlans).values({ ...values, sourceSlug: "vendor-pricing" }).returning({ id: appPlans.id });
      planId = row.id;
    }
  } catch {
    return { ok: false, message: `${name} already exists for this app.` };
  }
  await db.batch([
    db.delete(appPlanModels).where(modelIds.length ? and(eq(appPlanModels.planId, planId), notInArray(appPlanModels.modelId, modelIds)) : eq(appPlanModels.planId, planId)),
    ...(modelIds.length ? [db.insert(appPlanModels).values(modelIds.map((modelId) => ({ planId: planId!, modelId }))).onConflictDoNothing()] : []),
  ]);
  refreshPlans();
  return { ok: true, message: `Saved ${name} with ${modelIds.length} ${modelIds.length === 1 ? "model" : "models"}. The site has it now.` };
}

export async function deletePlan(form: FormData) {
  await requireAdmin();
  await getDb().delete(appPlans).where(eq(appPlans.id, Number(form.get("id"))));
  refreshPlans();
}

/** Replaces every task's ranking with a data-only starter list (see lib/starter). */
export async function rebuildStarters(): Promise<ActionState> {
  await requireAdmin();
  const done = await rebuildStarterShortlists(getDb());
  for (const t of done) refreshTask(t.task);
  return { ok: true, message: `Rebuilt ${done.length} task rankings from the current data.` };
}
