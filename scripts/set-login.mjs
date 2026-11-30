// Creates an Admin login, or sets a new password for an existing one.
// Usage:  npm run user:login -- you@example.com "your password" "Your Name"
// Works on whichever database the app uses (local.db locally, the volume on Railway).
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";

const [email, password, name] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: npm run user:login -- you@example.com "your password" "Your Name"');
  process.exit(1);
}
if (password.length < 8) {
  console.error("The password must be at least 8 characters.");
  process.exit(1);
}

const url =
  process.env.DATABASE_URL ??
  (process.env.RAILWAY_VOLUME_MOUNT_PATH
    ? `file:${path.posix.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, "reel-crm.db")}`
    : "file:local.db");
if (url.startsWith("file:")) {
  const dir = path.dirname(url.slice("file:".length));
  if (dir && dir !== ".") mkdirSync(dir, { recursive: true });
}

const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN });
const hash = await bcrypt.hash(password, 12);
const lower = email.trim().toLowerCase();
const existing = await db.execute({ sql: "select id from users where email = ?", args: [lower] });

if (existing.rows.length) {
  await db.execute({
    sql: "update users set password_hash = ?, active = 1 where email = ?",
    args: [hash, lower],
  });
  await db.execute({ sql: "delete from sessions where user_id = ?", args: [existing.rows[0].id] });
  console.log(`Password updated for ${lower}.`);
} else {
  await db.execute({
    sql: "insert into users (name, email, password_hash, role, receives_alerts, active) values (?, ?, ?, 'admin', 1, 1)",
    args: [name || lower.split("@")[0], lower, hash],
  });
  console.log(`Admin created: ${lower}.`);
}
db.close();
