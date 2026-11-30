// Applies database migrations from ./drizzle. Runs before the app starts
// (see the "start" script), because Railway only mounts volumes at runtime.
// Plain JavaScript so it needs no build step or dev dependencies.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsFolder = path.join(root, "drizzle");

// Same rules as src/db/url.ts.
const url =
  process.env.DATABASE_URL ??
  (process.env.RAILWAY_VOLUME_MOUNT_PATH
    ? `file:${path.posix.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "reel-crm.db")}`
    : "file:local.db");
if (url.startsWith("file:")) {
  const dir = path.dirname(url.slice("file:".length));
  if (dir && dir !== ".") mkdirSync(dir, { recursive: true });
}

const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
const db = drizzle(client);

// A database first created with `drizzle-kit push` already has the tables but no
// migration history. Record the first migration as applied instead of re-running it.
async function baselineIfNeeded() {
  const has = async (name) =>
    (await client.execute({ sql: "select 1 from sqlite_master where type='table' and name=?", args: [name] })).rows
      .length > 0;
  if ((await has("__drizzle_migrations")) || !(await has("users"))) return;

  const journal = JSON.parse(readFileSync(path.join(migrationsFolder, "meta", "_journal.json"), "utf8"));
  const first = journal.entries[0];
  const sql = readFileSync(path.join(migrationsFolder, `${first.tag}.sql`), "utf8");
  await client.execute(
    'CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (id INTEGER PRIMARY KEY AUTOINCREMENT, hash text NOT NULL, created_at numeric)',
  );
  await client.execute({
    sql: 'INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)',
    args: [createHash("sha256").update(sql).digest("hex"), first.when],
  });
  console.log(`Existing database found; marked migration ${first.tag} as already applied.`);
}

const where = url.startsWith("file:") ? url : url.replace(/\/\/.*@/, "//");
try {
  await baselineIfNeeded();
  await migrate(db, { migrationsFolder });
  console.log(`Database ready (${where}).`);
} catch (err) {
  console.error("Database migration failed:", err);
  process.exit(1);
} finally {
  client.close();
}
