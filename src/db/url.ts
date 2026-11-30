import { mkdirSync } from "node:fs";
import path from "node:path";

/**
 * Where the database lives:
 * 1. DATABASE_URL when set (file:… or a libsql:// URL).
 * 2. On Railway, a file on the attached volume (RAILWAY_VOLUME_MOUNT_PATH),
 *    so a volume works with no extra configuration.
 * 3. Otherwise local.db next to the app, for development.
 * For file databases the folder is created if it doesn't exist yet.
 */
export function databaseUrl(): string {
  const url =
    process.env.DATABASE_URL ??
    (process.env.RAILWAY_VOLUME_MOUNT_PATH
      ? `file:${path.posix.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "reel-crm.db")}`
      : "file:local.db");

  if (url.startsWith("file:")) {
    const dir = path.dirname(url.slice("file:".length));
    if (dir && dir !== ".") mkdirSync(dir, { recursive: true });
  }
  return url;
}
