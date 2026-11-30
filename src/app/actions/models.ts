"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { accounts, models, reels, tasks, variants } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { clearOpenTasks, topUpPlannedDays } from "@/lib/generate";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

function normalizeHandle(raw: string) {
  return raw.trim().replace(/^@+/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").toLowerCase();
}

function parsePerDay(raw: string): number | null | "invalid" {
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 50 ? n : "invalid";
}

// ---- Models ---------------------------------------------------------------

export async function createModel(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Enter a model name." };
  await db.insert(models).values({ name });
  refresh();
  return { ok: `Added ${name}.` };
}

export async function renameModel(id: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Enter a model name." };
  await db.update(models).set({ name }).where(eq(models.id, id));
  refresh();
  return undefined;
}

export async function deleteModel(id: number): Promise<FormState> {
  await requireAdmin();
  const vs = await db.select({ id: variants.id }).from(variants).where(eq(variants.modelId, id));
  for (const v of vs) {
    const blocked = await variantBlocker(v.id);
    if (blocked) return { error: blocked };
  }
  await db.delete(models).where(eq(models.id, id));
  refresh();
  return undefined;
}

// ---- Variants -------------------------------------------------------------

async function variantBlocker(variantId: number): Promise<string | null> {
  const [{ n: accountCount }] = await db.select({ n: count() }).from(accounts).where(eq(accounts.variantId, variantId));
  if (accountCount) return "Remove or move its accounts first.";
  const [{ n: reelCount }] = await db.select({ n: count() }).from(reels).where(eq(reels.variantId, variantId));
  if (reelCount) return "Some reels are tagged for this variant. Re-tag them in the Reel library first.";
  return null;
}

export async function createVariant(modelId: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Enter a variant name." };
  await db.insert(variants).values({ modelId, name });
  refresh();
  return undefined;
}

export async function renameVariant(id: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Enter a variant name." };
  await db.update(variants).set({ name }).where(eq(variants.id, id));
  refresh();
  return undefined;
}

export async function deleteVariant(id: number): Promise<FormState> {
  await requireAdmin();
  const blocked = await variantBlocker(id);
  if (blocked) return { error: blocked };
  await db.delete(variants).where(eq(variants.id, id));
  refresh();
  return undefined;
}

// ---- Accounts -------------------------------------------------------------

async function handleTaken(handle: string, exceptId?: number) {
  const rows = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(exceptId ? and(eq(accounts.handle, handle), ne(accounts.id, exceptId)) : eq(accounts.handle, handle))
    .limit(1);
  return rows.length > 0;
}

export async function createAccount(variantId: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  // A blank handle makes a pending account: it gets reels before the Instagram account exists.
  const handle = normalizeHandle(str(fd, "handle")) || null;
  const perDay = parsePerDay(str(fd, "reelsPerDay"));
  if (perDay === "invalid") return { error: "Reels per day must be a whole number from 0 to 50." };
  if (handle && (await handleTaken(handle))) return { error: `@${handle} is already added.` };
  await db.insert(accounts).values({ handle, variantId, reelsPerDay: perDay });
  await topUpPlannedDays(); // a new account gets its reels for days already planned
  refresh();
  return undefined;
}

export async function updateAccount(id: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const handle = normalizeHandle(str(fd, "handle")) || null;
  const perDay = parsePerDay(str(fd, "reelsPerDay"));
  const variantId = Number(str(fd, "variantId"));
  if (perDay === "invalid") return { error: "Reels per day must be a whole number from 0 to 50." };
  if (!Number.isInteger(variantId) || variantId <= 0) return { error: "Choose a variant." };
  if (handle && (await handleTaken(handle, id))) return { error: `@${handle} is already added.` };
  const [before] = await db
    .select({ handle: accounts.handle, variantId: accounts.variantId })
    .from(accounts)
    .where(eq(accounts.id, id))
    .limit(1);
  if (!before) return { error: "Account not found." };
  // A new handle replaces the old one (e.g. after a ban): keep the old one on record.
  const replaced = before.handle && before.handle !== handle ? { previousHandle: before.handle } : {};
  await db
    .update(accounts)
    .set({ handle, variantId, reelsPerDay: perDay, ...replaced })
    .where(eq(accounts.id, id));
  // Moved to another variant: its unstarted reels may be for the old variant, so re-pick them.
  if (variantId !== before.variantId) await clearOpenTasks(id);
  await topUpPlannedDays();
  refresh();
  return undefined;
}

export async function setAccountActive(id: number, active: boolean) {
  await requireAdmin();
  await db.update(accounts).set({ active }).where(eq(accounts.id, id));
  // Paused: take its unstarted reels off the board. Either way, refill the planned days.
  if (!active) await clearOpenTasks(id);
  await topUpPlannedDays();
  refresh();
}

export async function deleteAccount(id: number): Promise<FormState> {
  await requireAdmin();
  const [{ n }] = await db.select({ n: count() }).from(tasks).where(eq(tasks.accountId, id));
  if (n) return { error: "This account has task history. Pause it instead so the history is kept." };
  await db.delete(accounts).where(eq(accounts.id, id));
  refresh();
  return undefined;
}
