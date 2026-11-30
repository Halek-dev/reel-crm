"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { SAME_DAY_RULES, sessions, settings, USAGE_SCOPES, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { topUpPlannedDays } from "@/lib/generate";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/password";
import { getSettings } from "@/lib/settings";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

export async function saveSettings(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  await getSettings(); // make sure the row exists
  const scope = str(fd, "usageScope");
  const sameDay = str(fd, "sameDayRule");
  const perDay = Number(str(fd, "defaultReelsPerDay"));
  const time = str(fd, "generationTime");
  // Blank = never / no limit.
  const optionalInt = (k: string) => (str(fd, k) === "" ? null : Number(str(fd, k)));
  const repeatAfter = optionalInt("repeatAfterDays");
  const maxPerReel = optionalInt("maxAccountsPerReelPerDay");

  if (!(USAGE_SCOPES as readonly string[]).includes(scope)) return { error: "Choose where repeats are blocked." };
  if (!(SAME_DAY_RULES as readonly string[]).includes(sameDay)) return { error: "Choose a same-day rule." };
  if (!Number.isInteger(perDay) || perDay < 0 || perDay > 10)
    return { error: "Reels per account per day must be a whole number from 0 to 10." };
  if (repeatAfter !== null && (!Number.isInteger(repeatAfter) || repeatAfter < 1 || repeatAfter > 3650))
    return { error: "“Allow a repeat after” must be a number of days (1 or more), or blank for never." };
  if (maxPerReel !== null && (!Number.isInteger(maxPerReel) || maxPerReel < 1 || maxPerReel > 1000))
    return { error: "“Most accounts per reel per day” must be 1 or more, or blank for no limit." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "Enter the time as HH:MM, e.g. 18:00." };
  await db
    .update(settings)
    .set({
      usageScope: scope as (typeof USAGE_SCOPES)[number],
      sameDayRule: sameDay as (typeof SAME_DAY_RULES)[number],
      repeatAfterDays: scope === "none" ? null : repeatAfter,
      maxAccountsPerReelPerDay: maxPerReel,
      defaultReelsPerDay: perDay,
      generationTime: time,
      trackStats: fd.get("trackStats") === "on",
    })
    .where(eq(settings.id, 1));
  await topUpPlannedDays(); // looser rules or more reels per day can fill empty slots now
  refresh();
  return { ok: "Settings saved." };
}

async function otherActiveAdmins(userId: number) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(users)
    .where(and(eq(users.role, "admin"), eq(users.active, true), ne(users.id, userId)));
  return n;
}

export async function createUser(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const role = str(fd, "role") === "admin" ? "admin" : "member";
  if (!name || !email) return { error: "Name and email are required." };
  if (password.length < MIN_PASSWORD_LENGTH)
    return { error: `The starting password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length) return { error: "Someone with that email is already a user." };
  await db.insert(users).values({
    name,
    email,
    role,
    receivesAlerts: role === "admin",
    passwordHash: await hashPassword(password),
  });
  refresh();
  return { ok: `Added ${name}. Share the email and starting password with them directly.` };
}

export async function updateUser(id: number, _p: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const role = str(fd, "role") === "admin" ? "admin" : "member";
  const active = fd.get("active") === "on";
  const receivesAlerts = fd.get("receivesAlerts") === "on";
  const password = String(fd.get("password") ?? "");

  if ((role !== "admin" || !active) && (await otherActiveAdmins(id)) === 0) {
    return { error: "There must always be at least one active Admin." };
  }
  if (id === me.id && !active) return { error: "You can't deactivate your own account." };
  if (password && password.length < MIN_PASSWORD_LENGTH)
    return { error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` };

  await db
    .update(users)
    .set({
      role,
      active,
      receivesAlerts,
      ...(password ? { passwordHash: await hashPassword(password) } : {}),
    })
    .where(eq(users.id, id));
  // Sign the person out everywhere when deactivated or their password changes.
  if (!active || password) await db.delete(sessions).where(eq(sessions.userId, id));
  refresh();
  return { ok: "Saved." };
}
