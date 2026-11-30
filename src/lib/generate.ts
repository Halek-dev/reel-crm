import { and, asc, eq, gt, gte, inArray, isNull, lt, ne, notInArray, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { accounts, alerts, dayPlans, reelLists, reels, runs, tasks, variants } from "@/db/schema";
import { assignReels, usageKey, type DayUse, type RepeatRules } from "./assign";
import { getSettings, type Settings } from "./settings";
import { addDays, isPastTime, ukToday } from "./uktime";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Conn = typeof db | Tx;

export interface RunSummary {
  date: string;
  assigned: number;
  missed: number;
  emptyAccounts: number;
}

export function rulesFrom(settings: Settings): RepeatRules {
  return {
    scope: settings.usageScope,
    sameDay: settings.sameDayRule,
    maxPerReelPerDay: settings.maxAccountsPerReelPerDay,
  };
}

/**
 * Day-change housekeeping: tasks from days before today that weren't posted
 * become "missed", and empty-slot alerts for those days are closed.
 */
async function markMissed(conn: Conn) {
  const today = ukToday();
  const rows = await conn
    .update(tasks)
    .set({ status: "missed" })
    .where(and(lt(tasks.date, today), inArray(tasks.status, ["assigned", "made"])))
    .returning({ id: tasks.id });
  await conn
    .update(alerts)
    .set({ resolvedAt: new Date() })
    .where(and(lt(alerts.date, today), isNull(alerts.resolvedAt)));
  return rows.length;
}

/** Active accounts with their model, in assignment order. */
export async function activeAccounts(conn: Conn) {
  return conn
    .select({
      id: accounts.id,
      handle: accounts.handle,
      variantId: accounts.variantId,
      modelId: variants.modelId,
      reelsPerDay: accounts.reelsPerDay,
    })
    .from(accounts)
    .innerJoin(variants, eq(accounts.variantId, variants.id))
    .where(eq(accounts.active, true))
    .orderBy(asc(variants.modelId), asc(accounts.variantId), asc(accounts.id));
}

/** Reels each account should get on `date`: day plan, else account setting, else default. */
export async function slotsFor(conn: Conn, date: string, settings: Settings) {
  const plans = await conn.select().from(dayPlans).where(eq(dayPlans.date, date));
  const planned = new Map(plans.map((p) => [p.accountId, p.reels]));
  return (acc: { id: number; reelsPerDay: number | null }) =>
    planned.get(acc.id) ?? acc.reelsPerDay ?? settings.defaultReelsPerDay;
}

/** The reel library in hand-out order. */
export async function libraryReels(conn: Conn) {
  return conn
    .select({ id: reels.id, variantId: reels.variantId })
    .from(reels)
    .innerJoin(reelLists, eq(reels.listId, reelLists.id))
    .where(and(eq(reels.archived, false), eq(reelLists.active, true)))
    .orderBy(asc(reelLists.position), asc(reelLists.id), asc(reels.position), asc(reels.id));
}

/**
 * What the repeat rules need to know for `date`: the usage keys that still
 * count (honouring "repeat after N days") and the reels already on the day.
 * `excludeTaskId` leaves one task out (when swapping its reel).
 */
export async function usageFor(conn: Conn, date: string, settings: Settings, excludeTaskId?: number) {
  const rows = await conn
    .select({
      id: tasks.id,
      date: tasks.date,
      reelId: tasks.reelId,
      accountId: tasks.accountId,
      variantId: accounts.variantId,
      modelId: variants.modelId,
    })
    .from(tasks)
    .innerJoin(accounts, eq(tasks.accountId, accounts.id))
    .innerJoin(variants, eq(accounts.variantId, variants.id))
    .where(
      and(
        ne(tasks.status, "missed"),
        settings.repeatAfterDays ? gt(tasks.date, addDays(date, -settings.repeatAfterDays)) : undefined,
      ),
    );
  const live = rows.filter((r) => r.id !== excludeTaskId);
  const used = live
    .map((u) => usageKey(settings.usageScope, { id: u.accountId, modelId: u.modelId, variantId: u.variantId }, u.reelId))
    .filter((k): k is string => k !== null);
  const dayUse: DayUse[] = live
    .filter((u) => u.date === date)
    .map((u) => ({ reelId: u.reelId, accountId: u.accountId, modelId: u.modelId }));
  return { used, dayUse };
}

/**
 * Assigns reels for `date` (today, or tomorrow when planning ahead):
 * 1. Tasks from earlier days that were not posted become "missed"; their
 *    reels return to the pool.
 * 2. Every active account's open slots for the day are filled from the
 *    reel library under the repeat rules (see assign.ts).
 * 3. Accounts left with empty slots get an alert for Admins.
 *
 * Safe to call again: it only fills slots that are still open, so Admins can
 * re-run it after adding reels or changing the day plan.
 */
export async function runAssignment(date = ukToday()): Promise<RunSummary> {
  return db.transaction(async (tx) => {
    const settings = await getSettings(tx);
    const missed = await markMissed(tx);

    const accountRows = await activeAccounts(tx);
    const slots = await slotsFor(tx, date, settings);
    const counts = await tx
      .select({ accountId: tasks.accountId, n: sql<number>`count(*)` })
      .from(tasks)
      .where(and(eq(tasks.date, date), ne(tasks.status, "missed")))
      .groupBy(tasks.accountId);
    const countByAccount = new Map(counts.map((r) => [r.accountId, Number(r.n)]));

    const assignAccounts = accountRows.map((a) => ({
      id: a.id,
      modelId: a.modelId,
      variantId: a.variantId,
      openSlots: slots(a) - (countByAccount.get(a.id) ?? 0),
    }));

    const { used, dayUse } = await usageFor(tx, date, settings);
    const result = assignReels({
      accounts: assignAccounts,
      reels: await libraryReels(tx),
      used,
      dayUse,
      rules: rulesFrom(settings),
    });

    if (result.assignments.length > 0) {
      await tx.insert(tasks).values(result.assignments.map((a) => ({ date, accountId: a.accountId, reelId: a.reelId })));
    }

    // Alerts: one open alert per empty account per day (older days were closed by markMissed).
    const emptyIds = result.empty.map((e) => e.accountId);
    await tx
      .delete(alerts)
      .where(
        and(
          eq(alerts.date, date),
          isNull(alerts.resolvedAt),
          emptyIds.length ? notInArray(alerts.accountId, emptyIds) : undefined,
        ),
      );
    for (const e of result.empty) {
      await tx
        .insert(alerts)
        .values({ date, accountId: e.accountId, emptySlots: e.emptySlots })
        .onConflictDoUpdate({
          target: [alerts.date, alerts.accountId],
          set: { emptySlots: e.emptySlots, resolvedAt: null, resolvedById: null },
        });
    }

    await tx
      .insert(runs)
      .values({ date, ranAt: new Date(), assigned: result.assignments.length, missed })
      .onConflictDoUpdate({
        target: runs.date,
        set: {
          ranAt: new Date(),
          assigned: sql`${runs.assigned} + ${result.assignments.length}`,
          missed: sql`${runs.missed} + ${missed}`,
        },
      });

    return { date, assigned: result.assignments.length, missed, emptyAccounts: result.empty.length };
  });
}

/** Runs the assignment for `date` once, claiming the day first so two page loads don't both run. */
async function runOnce(date: string, now: Date): Promise<RunSummary | null> {
  const existing = await db.select({ date: runs.date }).from(runs).where(eq(runs.date, date)).limit(1);
  if (existing.length > 0) return null;
  const claim = await db
    .insert(runs)
    .values({ date, ranAt: now, assigned: 0, missed: 0 })
    .onConflictDoNothing()
    .returning({ date: runs.date });
  if (claim.length === 0) return null;
  try {
    return await runAssignment(date);
  } catch (err) {
    await db.delete(runs).where(eq(runs.date, date)); // release the claim so the next load retries
    throw err;
  }
}

/**
 * Called on page loads and by the cron endpoint:
 * - today is assigned if it isn't yet (normally done the evening before);
 * - from the planning time onwards, tomorrow is planned once.
 * Also marks yesterday's unposted tasks as missed.
 */
export async function ensureGenerated(now = new Date()): Promise<RunSummary[]> {
  const settings = await getSettings();
  const today = ukToday(now);
  const done: RunSummary[] = [];
  const todayRun = await runOnce(today, now);
  if (todayRun) done.push(todayRun);
  if (isPastTime(settings.generationTime, now)) {
    const tomorrowRun = await runOnce(addDays(today, 1), now);
    if (tomorrowRun) done.push(tomorrowRun);
  }
  if (!todayRun) await markMissed(db);
  return done;
}

/**
 * Fills open slots on the days that are already planned (today, and tomorrow
 * once it has been planned). Called after changes that can open slots or make
 * reels available: new or resumed accounts, new reels, settings changes.
 * Days that aren't planned yet are left alone; the next plan covers them.
 */
export async function topUpPlannedDays() {
  const today = ukToday();
  const planned = await db
    .select({ date: runs.date })
    .from(runs)
    .where(inArray(runs.date, [today, addDays(today, 1)]));
  for (const { date } of planned) await runAssignment(date);
}

/**
 * Removes an account's not-yet-made tasks from today onwards (when it is
 * paused or moved to another variant), so they don't sit on the board.
 */
export async function clearOpenTasks(accountId: number) {
  await db
    .delete(tasks)
    .where(and(eq(tasks.accountId, accountId), eq(tasks.status, "assigned"), gte(tasks.date, ukToday())));
}

/**
 * Per-request version for server components: the layout and the page render
 * in parallel, so both await this same promise before reading tasks.
 */
export const ensureGeneratedForRequest = cache(async () => {
  try {
    await ensureGenerated();
  } catch (err) {
    console.error("Assignment run failed", err);
  }
});

/** How many more days each account can be filled before its library runs dry. */
export async function libraryRunway() {
  const settings = await getSettings();
  const date = ukToday();
  const accountRows = await activeAccounts(db);
  const slots = await slotsFor(db, date, settings);
  const reelRows = await libraryReels(db);
  const { used } = await usageFor(db, date, settings);
  const usedSet = new Set(used);

  return accountRows.map((a) => {
    const remaining = reelRows.filter((r) => {
      if (r.variantId !== null && r.variantId !== a.variantId) return false;
      const key = usageKey(settings.usageScope, a, r.id);
      return !key || !usedSet.has(key);
    }).length;
    const perDay = Math.max(1, slots(a) || a.reelsPerDay || settings.defaultReelsPerDay);
    return { accountId: a.id, remaining, perDay, days: Math.floor(remaining / perDay) };
  });
}
