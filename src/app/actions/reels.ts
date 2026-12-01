"use server";

import { and, asc, count, eq, gt, max, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { models, reelLists, reels, tasks, variants } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { topUpPlannedDays } from "@/lib/generate";
import { linkKey, looksLikeLink, parseReelImport } from "@/lib/import";
import type { FormState } from "./auth";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

function variantFromForm(fd: FormData): number | null {
  const v = Number(str(fd, "variantId"));
  return Number.isInteger(v) && v > 0 ? v : null;
}

async function nextPosition(listId: number) {
  const [{ p }] = await db.select({ p: max(reels.position) }).from(reels).where(eq(reels.listId, listId));
  return (p ?? 0) + 1;
}

/** Rewrites positions 1..n in the current order (keeps ordering tidy). */
async function renumber(listId: number) {
  const rows = await db
    .select({ id: reels.id })
    .from(reels)
    .where(eq(reels.listId, listId))
    .orderBy(asc(reels.position), asc(reels.id));
  for (let i = 0; i < rows.length; i++) {
    await db.update(reels).set({ position: i + 1 }).where(eq(reels.id, rows[i].id));
  }
  return rows.map((r) => r.id);
}

// ---- Lists ----------------------------------------------------------------

export async function createList(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Enter a list name." };
  const [{ p }] = await db.select({ p: max(reelLists.position) }).from(reelLists);
  const [list] = await db
    .insert(reelLists)
    .values({ name, position: (p ?? 0) + 1 })
    .returning({ id: reelLists.id });
  refresh();
  redirect(`/reels?list=${list.id}`);
}

export async function renameList(id: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = str(fd, "name");
  if (!name) return { error: "Enter a list name." };
  await db.update(reelLists).set({ name }).where(eq(reelLists.id, id));
  refresh();
  return undefined;
}

export async function setListActive(id: number, active: boolean) {
  await requireAdmin();
  await db.update(reelLists).set({ active }).where(eq(reelLists.id, id));
  if (active) await topUpPlannedDays();
  refresh();
}

export async function moveList(id: number, dir: -1 | 1) {
  await requireAdmin();
  const lists = await db.select().from(reelLists).orderBy(asc(reelLists.position), asc(reelLists.id));
  const i = lists.findIndex((l) => l.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= lists.length) return;
  [lists[i], lists[j]] = [lists[j], lists[i]];
  for (let k = 0; k < lists.length; k++) {
    await db.update(reelLists).set({ position: k + 1 }).where(eq(reelLists.id, lists[k].id));
  }
  refresh();
}

export async function deleteList(id: number): Promise<FormState> {
  await requireAdmin();
  const [{ n }] = await db.select({ n: count() }).from(reels).where(eq(reels.listId, id));
  if (n) return { error: "Only empty lists can be deleted. Archive the list (turn it off) instead." };
  await db.delete(reelLists).where(eq(reelLists.id, id));
  refresh();
  redirect("/reels");
}

// ---- Reels ----------------------------------------------------------------

/** Library reels by link key, so the same reel is never added twice. */
async function existingLinks() {
  const rows = await db
    .select({ id: reels.id, link: reels.referenceLink, archived: reels.archived, listName: reelLists.name })
    .from(reels)
    .innerJoin(reelLists, eq(reels.listId, reelLists.id));
  return new Map(rows.map((r) => [linkKey(r.link), r]));
}

function duplicateMessage(r: { archived: boolean; listName: string }) {
  return r.archived
    ? `That reel is already in the library (archived, in the ${r.listName} list). Restore it instead.`
    : `That reel is already in the library (${r.listName} list).`;
}

export async function createReel(listId: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const referenceLink = str(fd, "referenceLink");
  if (!looksLikeLink(referenceLink)) return { error: "Enter a reference link starting with http." };
  const dup = (await existingLinks()).get(linkKey(referenceLink));
  if (dup) return { error: duplicateMessage(dup) };
  await db.insert(reels).values({
    listId,
    referenceLink,
    title: str(fd, "title") || null,
    variantId: variantFromForm(fd),
    position: await nextPosition(listId),
  });
  await topUpPlannedDays();
  refresh();
  return undefined;
}

export async function updateReel(id: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const referenceLink = str(fd, "referenceLink");
  if (!looksLikeLink(referenceLink)) return { error: "Enter a reference link starting with http." };
  const [reel] = await db.select().from(reels).where(eq(reels.id, id)).limit(1);
  if (!reel) return { error: "Reel not found." };
  const dup = (await existingLinks()).get(linkKey(referenceLink));
  if (dup && dup.id !== id) return { error: duplicateMessage(dup) };
  const variantId = variantFromForm(fd);

  // Re-tagging a reel that has open tasks would leave those tasks on the wrong variant.
  if (variantId !== reel.variantId) {
    const [{ n }] = await db
      .select({ n: count() })
      .from(tasks)
      .where(and(eq(tasks.reelId, id), ne(tasks.status, "missed"), ne(tasks.status, "posted")));
    if (n) return { error: "This reel has open tasks. Change its tag after they are posted or missed." };
  }
  await db.update(reels).set({ referenceLink, title: str(fd, "title") || null, variantId }).where(eq(reels.id, id));

  const pos = Number(str(fd, "position"));
  if (Number.isInteger(pos) && pos > 0 && pos !== reel.position) await placeReel(reel.listId, id, pos);
  refresh();
  return undefined;
}

async function placeReel(listId: number, id: number, pos: number) {
  const ids = (await renumber(listId)).filter((x) => x !== id);
  ids.splice(Math.min(pos - 1, ids.length), 0, id);
  for (let i = 0; i < ids.length; i++) {
    await db.update(reels).set({ position: i + 1 }).where(eq(reels.id, ids[i]));
  }
}

export async function moveReel(id: number, dir: -1 | 1) {
  await requireAdmin();
  const [reel] = await db.select().from(reels).where(eq(reels.id, id)).limit(1);
  if (!reel) return;
  const ids = await renumber(reel.listId);
  const i = ids.indexOf(id);
  await placeReel(reel.listId, id, Math.max(1, i + 1 + dir));
  refresh();
}

export async function setReelArchived(id: number, archived: boolean) {
  await requireAdmin();
  await db.update(reels).set({ archived }).where(eq(reels.id, id));
  if (!archived) await topUpPlannedDays();
  refresh();
}

export async function importReels(listId: number, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  let text = str(fd, "text");
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) return { error: "That file is too large (2 MB max)." };
    text = `${text}\n${await file.text()}`.trim();
  }
  if (!text) return { error: "Paste some reels or choose a CSV file." };

  const variantRows = await db
    .select({ id: variants.id, name: variants.name, modelName: models.name })
    .from(variants)
    .innerJoin(models, eq(variants.modelId, models.id));
  const { reels: parsed, errors } = parseReelImport(text, variantRows);
  if (errors.length) {
    return { error: `Nothing imported. Fix these lines and try again:\n${errors.slice(0, 10).join("\n")}` };
  }
  if (!parsed.length) return { error: "No reels found." };

  // Skip links already in the library, and repeats within the paste.
  const seen = await existingLinks();
  const fresh = parsed.filter((r) => {
    const key = linkKey(r.referenceLink);
    if (seen.has(key)) return false;
    seen.set(key, { id: 0, link: r.referenceLink, archived: false, listName: "" });
    return true;
  });
  const skipped = parsed.length - fresh.length;
  const skippedNote = skipped ? ` Skipped ${skipped} already in the library.` : "";
  if (!fresh.length) return { ok: `Nothing new to import.${skippedNote}` };

  let pos = await nextPosition(listId);
  await db.insert(reels).values(fresh.map((r) => ({ ...r, listId, position: pos++ })));
  await topUpPlannedDays();
  refresh();
  return { ok: `Imported ${fresh.length} reel${fresh.length === 1 ? "" : "s"}.${skippedNote}` };
}

/** Deletes a reel that was never given to any account (otherwise archive it, to keep the history). */
export async function deleteReel(id: number): Promise<FormState> {
  await requireAdmin();
  const [{ n }] = await db.select({ n: count() }).from(tasks).where(eq(tasks.reelId, id));
  if (n) return { error: "This reel has been given to an account before, so it’s kept for the history. Archive it instead." };
  const [gone] = await db.delete(reels).where(eq(reels.id, id)).returning({ listId: reels.listId, position: reels.position });
  // Close the gap so the list stays numbered 1, 2, 3…
  if (gone) {
    await db
      .update(reels)
      .set({ position: sql`${reels.position} - 1` })
      .where(and(eq(reels.listId, gone.listId), gt(reels.position, gone.position)));
  }
  refresh();
  return undefined;
}
