import { and, asc, desc, eq, gte, inArray, isNull, lte, ne, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db";
import { accounts, alerts, models, reelLists, reels, taskEvents, tasks, users, variants, type TaskStatus } from "@/db/schema";
import { eligibleReels } from "./assign";
import { libraryReels, rulesFrom, slotsFor, usageFor } from "./generate";
import { getSettings } from "./settings";

const takenBy = alias(users, "taken_by");
const postedBy = alias(users, "posted_by");

export type TaskRow = Awaited<ReturnType<typeof getTasks>>[number];

export async function getTasks(filter: {
  date?: string;
  from?: string;
  to?: string;
  modelId?: number;
  variantId?: number;
  status?: TaskStatus;
  /** Matches who took it or who posted it. */
  personId?: number;
  accountId?: number;
  newestFirst?: boolean;
}) {
  const where: SQL[] = [];
  if (filter.date) where.push(eq(tasks.date, filter.date));
  if (filter.from) where.push(gte(tasks.date, filter.from));
  if (filter.to) where.push(lte(tasks.date, filter.to));
  if (filter.modelId) where.push(eq(variants.modelId, filter.modelId));
  if (filter.variantId) where.push(eq(accounts.variantId, filter.variantId));
  if (filter.status) where.push(eq(tasks.status, filter.status));
  if (filter.personId) where.push(or(eq(tasks.takenById, filter.personId), eq(tasks.postedById, filter.personId))!);
  if (filter.accountId) where.push(eq(tasks.accountId, filter.accountId));

  return db
    .select({
      id: tasks.id,
      date: tasks.date,
      status: tasks.status,
      views: tasks.views,
      likes: tasks.likes,
      madeAt: tasks.madeAt,
      postedAt: tasks.postedAt,
      accountId: accounts.id,
      handle: accounts.handle,
      variantId: variants.id,
      variantName: variants.name,
      modelId: models.id,
      modelName: models.name,
      createdAt: tasks.createdAt,
      reelId: reels.id,
      reelTitle: reels.title,
      referenceLink: reels.referenceLink,
      reelVariantId: reels.variantId,
      reelPosition: reels.position,
      listName: reelLists.name,
      takenById: tasks.takenById,
      takenByName: takenBy.name,
      postedById: tasks.postedById,
      postedByName: postedBy.name,
    })
    .from(tasks)
    .innerJoin(accounts, eq(tasks.accountId, accounts.id))
    .innerJoin(variants, eq(accounts.variantId, variants.id))
    .innerJoin(models, eq(variants.modelId, models.id))
    .innerJoin(reels, eq(tasks.reelId, reels.id))
    .innerJoin(reelLists, eq(reels.listId, reelLists.id))
    .leftJoin(takenBy, eq(tasks.takenById, takenBy.id))
    .leftJoin(postedBy, eq(tasks.postedById, postedBy.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(
      filter.newestFirst ? desc(tasks.date) : asc(tasks.date),
      asc(models.name),
      asc(variants.name),
      asc(accounts.handle),
      asc(tasks.id),
    );
}

/** Accounts with empty slots (open alerts) for a day, with their model. */
export async function getEmptySlots(date: string) {
  return db
    .select({
      alertId: alerts.id,
      accountId: accounts.id,
      handle: accounts.handle,
      emptySlots: alerts.emptySlots,
      variantId: variants.id,
      variantName: variants.name,
      modelId: models.id,
      modelName: models.name,
    })
    .from(alerts)
    .innerJoin(accounts, eq(alerts.accountId, accounts.id))
    .innerJoin(variants, eq(accounts.variantId, variants.id))
    .innerJoin(models, eq(variants.modelId, models.id))
    .where(and(eq(alerts.date, date), isNull(alerts.resolvedAt)))
    .orderBy(asc(models.name), asc(variants.name), asc(accounts.handle));
}

export type EmptySlotRow = Awaited<ReturnType<typeof getEmptySlots>>[number];

export async function getModelTree() {
  const ms = await db.select().from(models).orderBy(asc(models.name));
  const vs = await db.select().from(variants).orderBy(asc(variants.name));
  return ms.map((m) => ({ ...m, variants: vs.filter((v) => v.modelId === m.id) }));
}

export async function getActiveUsers() {
  return db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.active, true))
    .orderBy(asc(users.name));
}

/** Short display name for a reel: its title, else the link's host + path. */
export function reelLabel(r: { reelTitle?: string | null; title?: string | null; referenceLink: string }) {
  const title = r.reelTitle ?? r.title;
  if (title) return title;
  try {
    const u = new URL(r.referenceLink);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname}`.slice(0, 48);
  } catch {
    return r.referenceLink.slice(0, 48);
  }
}

/** Every active account with its planned reel count for a day (0 = day off). */
export async function getDayPlan(date: string) {
  const settings = await getSettings();
  const [rows, slots, started] = await Promise.all([
    db
      .select({
        accountId: accounts.id,
        handle: accounts.handle,
        reelsPerDay: accounts.reelsPerDay,
        variantId: variants.id,
        variantName: variants.name,
        modelId: models.id,
        modelName: models.name,
      })
      .from(accounts)
      .innerJoin(variants, eq(accounts.variantId, variants.id))
      .innerJoin(models, eq(variants.modelId, models.id))
      .where(eq(accounts.active, true))
      .orderBy(asc(models.name), asc(variants.name), asc(accounts.handle)),
    slotsFor(db, date, settings),
    db
      .select({ accountId: tasks.accountId, status: tasks.status })
      .from(tasks)
      .where(and(eq(tasks.date, date), ne(tasks.status, "missed"))),
  ]);
  return rows.map((r) => ({
    ...r,
    reels: slots({ id: r.accountId, reelsPerDay: r.reelsPerDay }),
    started: started.filter((s) => s.accountId === r.accountId && s.status !== "assigned").length,
  }));
}

export type DayPlanRow = Awaited<ReturnType<typeof getDayPlan>>[number];

/** Reels a not-yet-started task could switch to under the repeat rules. */
export async function getReelChoices(task: TaskRow, limit = 60) {
  const settings = await getSettings();
  const { used, dayUse } = await usageFor(db, task.date, settings, task.id);
  const options = eligibleReels({
    account: { id: task.accountId, modelId: task.modelId, variantId: task.variantId },
    reels: await libraryReels(db),
    used,
    dayUse,
    rules: rulesFrom(settings),
  })
    .filter((r) => r.id !== task.reelId)
    .slice(0, limit);
  if (!options.length) return [];
  const details = await db
    .select({ id: reels.id, title: reels.title, referenceLink: reels.referenceLink, variantId: reels.variantId })
    .from(reels)
    .where(inArray(reels.id, options.map((o) => o.id)));
  const byId = new Map(details.map((d) => [d.id, d]));
  const onDay = new Set(dayUse.map((d) => d.reelId));
  return options.map((o) => {
    const d = byId.get(o.id)!;
    return { id: o.id, label: reelLabel(d), any: d.variantId === null, usedToday: onDay.has(o.id) };
  });
}

/** Every account (paused ones too) for filters. */
export async function getAccountOptions() {
  const rows = await db
    .select({ id: accounts.id, handle: accounts.handle, modelName: models.name, variantName: variants.name })
    .from(accounts)
    .innerJoin(variants, eq(accounts.variantId, variants.id))
    .innerJoin(models, eq(variants.modelId, models.id))
    .orderBy(asc(models.name), asc(variants.name), asc(accounts.handle));
  return rows.map((r) => ({
    value: String(r.id),
    label: `${r.handle ? `@${r.handle}` : "Pending account"} · ${r.modelName} ${r.variantName}`,
  }));
}

/** What people did to one task, newest first (for the task panel's activity list). */
export async function getTaskEvents(taskId: number) {
  return db
    .select({ id: taskEvents.id, kind: taskEvents.kind, detail: taskEvents.detail, at: taskEvents.at, userName: users.name })
    .from(taskEvents)
    .leftJoin(users, eq(taskEvents.userId, users.id))
    .where(eq(taskEvents.taskId, taskId))
    .orderBy(desc(taskEvents.at), desc(taskEvents.id));
}

export type TaskEventRow = Awaited<ReturnType<typeof getTaskEvents>>[number];
