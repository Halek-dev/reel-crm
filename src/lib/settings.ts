import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Settings = typeof settings.$inferSelect;

/** Reads the single settings row, creating it with defaults on first use. */
export async function getSettings(conn: typeof db | Tx = db): Promise<Settings> {
  const rows = await conn.select().from(settings).where(eq(settings.id, 1)).limit(1);
  if (rows[0]) return rows[0];
  await conn.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const created = await conn.select().from(settings).where(eq(settings.id, 1)).limit(1);
  return created[0];
}
