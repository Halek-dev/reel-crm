"use server";

import { and, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { accounts, alerts, dayPlans, reels, runs, taskEvents, tasks, variants, type TaskEventKind } from "@/db/schema";
import { eligibleReels } from "@/lib/assign";
import { requireAdmin, requireUser } from "@/lib/auth";
import { libraryReels, rulesFrom, runAssignment, usageFor } from "@/lib/generate";
import { getSettings } from "@/lib/settings";
import { addDays, ukToday } from "@/lib/uktime";
import type { FormState } from "./auth";

const refresh = () => revalidatePath("/", "layout");

/** Records what someone did to a task, for the activity list. */
async function logEvent(taskId: number, userId: number, kind: TaskEventKind, detail: string | null = null) {
  await db.insert(taskEvents).values({ taskId, userId, kind, detail });
}

/** Only today and tomorrow can be planned or re-run. */
function plannableDate(date: string) {
  const today = ukToday();
  return date === today || date === addDays(today, 1);
}

export async function takeTask(taskId: number) {
  const user = await requireUser();
  const changed = await db
    .update(tasks)
    .set({ takenById: user.id })
    .where(and(eq(tasks.id, taskId), isNull(tasks.takenById)))
    .returning({ id: tasks.id });
  if (changed.length) await logEvent(taskId, user.id, "taken");
  refresh();
}

export async function releaseTask(taskId: number) {
  const user = await requireUser();
  const cond = user.role === "admin" ? eq(tasks.id, taskId) : and(eq(tasks.id, taskId), eq(tasks.takenById, user.id));
  const changed = await db
    .update(tasks)
    .set({ takenById: null })
    .where(and(cond, isNotNull(tasks.takenById)))
    .returning({ id: tasks.id });
  if (changed.length) await logEvent(taskId, user.id, "released");
  refresh();
}

/** Assigned → Made → Posted. Takes the task if nobody has; records who posted it. */
export async function advanceTask(taskId: number) {
  const user = await requireUser();
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task || task.status === "missed" || task.status === "posted") return;
  const next =
    task.status === "assigned"
      ? { status: "made" as const, madeAt: new Date() }
      : { status: "posted" as const, postedAt: new Date(), postedById: user.id };
  const changed = await db
    .update(tasks)
    .set({ ...next, takenById: task.takenById ?? user.id })
    .where(and(eq(tasks.id, taskId), eq(tasks.status, task.status)))
    .returning({ id: tasks.id });
  if (changed.length) await logEvent(taskId, user.id, next.status);
  refresh();
}

/** One step back, for mistakes: Posted → Made → Assigned. */
export async function revertTask(taskId: number) {
  const user = await requireUser();
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) return;
  if (task.status === "posted") {
    await db.update(tasks).set({ status: "made", postedAt: null, postedById: null }).where(eq(tasks.id, taskId));
    await logEvent(taskId, user.id, "undone", "Made");
  } else if (task.status === "made") {
    await db.update(tasks).set({ status: "assigned", madeAt: null }).where(eq(tasks.id, taskId));
    await logEvent(taskId, user.id, "undone", "To make");
  }
  refresh();
}

export async function saveStats(taskId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const num = (k: string) => {
    const v = String(fd.get(k) ?? "").replace(/[,\s]/g, "");
    if (v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
  };
  await db
    .update(tasks)
    .set({ views: num("views"), likes: num("likes") })
    .where(and(eq(tasks.id, taskId), ne(tasks.status, "missed")));
  refresh();
  return { ok: "Saved." };
}

/** Admin: assign or fill empty slots for today or tomorrow now. */
export async function runNow(date: string) {
  await requireAdmin();
  if (!plannableDate(date)) return;
  await runAssignment(date);
  refresh();
}

/** Admin: fill empty slots on every day that is already planned (today, tomorrow). */
export async function fillPlannedDays() {
  await requireAdmin();
  const today = ukToday();
  for (const date of [today, addDays(today, 1)]) {
    const [run] = await db.select().from(runs).where(eq(runs.date, date)).limit(1);
    if (run || date === today) await runAssignment(date);
  }
  refresh();
}

/**
 * Sets how many reels an account gets on a day (0 = day off). Extra reels
 * that nobody has started are removed; missing ones are filled straight away
 * if that day has already been planned.
 */
export async function setDayPlan(date: string, accountId: number, reels: number): Promise<FormState> {
  await requireAdmin();
  if (!plannableDate(date)) return { error: "Only today and tomorrow can be changed." };
  if (!Number.isInteger(reels) || reels < 0 || reels > 10) return { error: "Choose 0 to 10 reels." };

  const current = await db
    .select({ id: tasks.id, status: tasks.status, takenById: tasks.takenById })
    .from(tasks)
    .where(and(eq(tasks.date, date), eq(tasks.accountId, accountId), ne(tasks.status, "missed")))
    .orderBy(desc(tasks.id));
  const started = current.filter((t) => t.status !== "assigned").length;
  if (reels < started) {
    return { error: `${started} reel${started === 1 ? " is" : "s are"} already made or posted for this account today.` };
  }

  await db
    .insert(dayPlans)
    .values({ date, accountId, reels })
    .onConflictDoUpdate({ target: [dayPlans.date, dayPlans.accountId], set: { reels } });

  // Remove extras, unclaimed ones first.
  const extra = current.length - reels;
  if (extra > 0) {
    const removable = current
      .filter((t) => t.status === "assigned")
      .sort((a, b) => Number(a.takenById !== null) - Number(b.takenById !== null))
      .slice(0, extra)
      .map((t) => t.id);
    if (removable.length) await db.delete(tasks).where(inArray(tasks.id, removable));
  }

  const [run] = await db.select().from(runs).where(eq(runs.date, date)).limit(1);
  if (run && reels > current.length) {
    await runAssignment(date); // fills the new slots and refreshes alerts
  } else {
    // Keep this account's empty-slot alert in step with the new number.
    const have = Math.min(current.length, reels);
    if (reels - have <= 0) {
      await db
        .delete(alerts)
        .where(and(eq(alerts.date, date), eq(alerts.accountId, accountId), isNull(alerts.resolvedAt)));
    } else if (run) {
      await db
        .update(alerts)
        .set({ emptySlots: reels - have })
        .where(and(eq(alerts.date, date), eq(alerts.accountId, accountId)));
    }
  }
  refresh();
  return undefined;
}

/**
 * Gives a not-yet-started task a different reel: the one chosen, or the next
 * one the repeat rules allow. The rules always apply.
 */
export async function swapTaskReel(taskId: number, _prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const [task] = await db
    .select({
      id: tasks.id,
      date: tasks.date,
      status: tasks.status,
      reelId: tasks.reelId,
      accountId: tasks.accountId,
      variantId: accounts.variantId,
      modelId: variants.modelId,
    })
    .from(tasks)
    .innerJoin(accounts, eq(tasks.accountId, accounts.id))
    .innerJoin(variants, eq(accounts.variantId, variants.id))
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!task) return { error: "Task not found." };
  if (task.status !== "assigned") return { error: "Only reels that haven’t been made yet can be swapped." };

  const settings = await getSettings();
  const { used, dayUse } = await usageFor(db, task.date, settings, task.id);
  const options = eligibleReels({
    account: { id: task.accountId, modelId: task.modelId, variantId: task.variantId },
    reels: await libraryReels(db),
    used,
    dayUse,
    rules: rulesFrom(settings),
  }).filter((r) => r.id !== task.reelId);

  const wanted = Number(fd.get("reelId") ?? "");
  const pick = wanted ? options.find((r) => r.id === wanted) : options[0];
  if (!pick) {
    return {
      error: wanted
        ? "That reel isn’t allowed for this account under the repeat rules."
        : "No other reel is available for this account. Add reels to the library.",
    };
  }
  const [old] = await db
    .select({ title: reels.title, link: reels.referenceLink })
    .from(reels)
    .where(eq(reels.id, task.reelId))
    .limit(1);
  await db.update(tasks).set({ reelId: pick.id }).where(eq(tasks.id, taskId));
  await logEvent(taskId, user.id, "swapped", old ? old.title || old.link : null);
  refresh();
  return undefined;
}
