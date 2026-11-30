"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { alerts } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";

export async function dismissAlert(id: number) {
  const user = await requireAdmin();
  await db.update(alerts).set({ resolvedAt: new Date(), resolvedById: user.id }).where(eq(alerts.id, id));
  revalidatePath("/", "layout");
}
