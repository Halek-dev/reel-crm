// Demo data for trying the app out, and a way to remove it again.
//
//   npm run demo:seed            add demo models, accounts, reels and 3 days of history
//   npm run demo:clear -- --yes  delete ALL models, accounts, reels, tasks and alerts
//
// Logins (users) and Settings are never touched. Works on whichever database
// the app uses: local.db locally, the volume on Railway (run it there with
// `railway ssh`). Plain JavaScript so it also runs in production, where dev
// tools like tsx are not installed.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";

const command = process.argv[2];
if (command !== "seed" && command !== "clear") {
  console.error("Usage: node scripts/demo-data.mjs seed | clear --yes");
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

const one = async (sql, args = []) => (await db.execute({ sql, args })).rows[0];
const insertId = async (sql, args) => Number((await db.execute({ sql, args })).lastInsertRowid);

/** UK calendar day, YYYY-MM-DD, `offset` days from today. */
function ukDay(offset = 0) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

async function clear() {
  if (!process.argv.includes("--yes")) {
    console.error("This deletes every model, account, reel, task and alert (logins and settings are kept).");
    console.error("Run again with --yes to do it:  npm run demo:clear -- --yes");
    process.exit(1);
  }
  const tables = ["alerts", "task_events", "tasks", "day_plans", "runs", "reels", "reel_lists", "accounts", "variants", "models"];
  await db.batch(tables.map((t) => `delete from ${t}`), "write");
  console.log(`Cleared ${tables.join(", ")}. Logins and settings kept.`);
}

async function seed() {
  if (await one("select id from models limit 1")) {
    console.log("Models already exist; demo seed skipped. Clear first with: npm run demo:clear -- --yes");
    return;
  }
  const admin = await one("select id from users where role = 'admin' order by id limit 1");
  const adminId = admin ? Number(admin.id) : null;

  // Models and variants.
  const model = {};
  for (const name of ["Nova", "Ana", "Lena"]) model[name] = await insertId("insert into models (name) values (?)", [name]);
  const variant = {};
  for (const [m, v] of [
    ["Nova", "Guitar"],
    ["Nova", "Cosplay"],
    ["Nova", "V2"],
    ["Ana", "Fitness"],
    ["Lena", "Travel"],
  ]) {
    variant[`${m} ${v}`] = await insertId("insert into variants (model_id, name) values (?, ?)", [model[m], v]);
  }

  // Accounts: normal ones, one with its own reels per day, a pending one,
  // a replaced one (previous handle) and a paused one.
  const accountRows = [
    ["nova.guitar.a", "Nova Guitar"],
    ["nova.guitar.b", "Nova Guitar"],
    ["nova.guitar.c", "Nova Guitar"],
    ["nova.cosplay.a", "Nova Cosplay"],
    ["nova.cosplay.b", "Nova Cosplay"],
    ["nova.v2", "Nova V2", { reelsPerDay: 1 }],
    ["ana.fit.a", "Ana Fitness"],
    ["ana.fit.b", "Ana Fitness", { previousHandle: "ana.fit.old" }],
    ["lena.travel.a", "Lena Travel"],
    [null, "Lena Travel"],
    ["lena.travel.paused", "Lena Travel", { active: false }],
  ];
  const accounts = [];
  for (const [handle, v, extra = {}] of accountRows) {
    const id = await insertId(
      "insert into accounts (handle, previous_handle, variant_id, reels_per_day, active) values (?, ?, ?, ?, ?)",
      [handle, extra.previousHandle ?? null, variant[v], extra.reelsPerDay ?? null, extra.active === false ? 0 : 1],
    );
    accounts.push({ id, handle, variantId: variant[v], active: extra.active !== false });
  }

  // Reel lists: Main, Winter, and an inactive Old ideas list.
  const lists = [
    { name: "Main", active: 1, tags: ["Nova Guitar", "Nova Guitar", null, "Ana Fitness", "Nova Cosplay", null, "Nova V2", "Lena Travel", null, "Nova Guitar", "Ana Fitness", null, "Nova Cosplay", null, "Lena Travel", "Nova Guitar", null, "Ana Fitness", "Nova V2", null, "Nova Cosplay", null, "Nova Guitar", "Lena Travel", null, "Ana Fitness", null, "Nova Guitar", "Nova Cosplay", null] },
    { name: "Winter", active: 1, tags: [null, "Nova Guitar", "Ana Fitness", null, "Nova Cosplay", null, "Lena Travel", null, "Nova V2", null] },
    { name: "Old ideas", active: 0, tags: [null, "Nova Guitar", null] },
  ];
  const reels = [];
  let n = 0;
  for (const [i, list] of lists.entries()) {
    const listId = await insertId("insert into reel_lists (name, position, active) values (?, ?, ?)", [list.name, i + 1, list.active]);
    for (const [p, tag] of list.tags.entries()) {
      n += 1;
      const code = `demo${String(n).padStart(3, "0")}`;
      const archived = list.name === "Main" && p === 5 ? 1 : 0;
      const id = await insertId(
        "insert into reels (list_id, title, reference_link, variant_id, position, archived) values (?, ?, ?, ?, ?, ?)",
        [listId, `${tag ?? "Any"} idea ${n}`, `https://www.instagram.com/reel/${code}/`, tag ? variant[tag] : null, p + 1, archived],
      );
      if (list.active && !archived) reels.push({ id, variantId: tag ? variant[tag] : null });
    }
  }

  // Three past days: each live account got 2 reels (nova.v2 got 1), walking the
  // library in order without repeats per account. Most were posted, a few missed.
  const used = new Map(accounts.map((a) => [a.id, new Set()]));
  const sec = (day, hour) => Math.floor(new Date(`${day}T${String(hour).padStart(2, "0")}:00:00Z`).getTime() / 1000);
  let taskCount = 0;
  for (const offset of [-3, -2, -1]) {
    const day = ukDay(offset);
    let assigned = 0;
    for (const a of accounts.filter((x) => x.handle && x.active)) {
      const perDay = a.handle === "nova.v2" ? 1 : 2;
      const picks = reels.filter((r) => (r.variantId === null || r.variantId === a.variantId) && !used.get(a.id).has(r.id)).slice(0, perDay);
      for (const [k, r] of picks.entries()) {
        used.get(a.id).add(r.id);
        taskCount += 1;
        assigned += 1;
        const isMissed = (offset === -1 && a.handle === "ana.fit.b" && k === 1) || (offset === -2 && a.handle === "nova.cosplay.b" && k === 0);
        if (isMissed) {
          used.get(a.id).delete(r.id); // a missed reel goes back into the pool
          await db.execute({ sql: "insert into tasks (date, account_id, reel_id, status) values (?, ?, ?, 'missed')", args: [day, a.id, r.id] });
          continue;
        }
        const views = 800 + ((taskCount * 937) % 9000);
        await db.execute({
          sql: `insert into tasks (date, account_id, reel_id, status, taken_by_id, posted_by_id, made_at, posted_at, views, likes)
                values (?, ?, ?, 'posted', ?, ?, ?, ?, ?, ?)`,
          args: [day, a.id, r.id, adminId, adminId, sec(day, 10 + k), sec(day, 14 + k), views, Math.round(views * 0.07)],
        });
      }
    }
    // The day was planned the evening before.
    await db.execute({
      sql: "insert into runs (date, ran_at, assigned, missed) values (?, ?, ?, 0)",
      args: [day, sec(ukDay(offset - 1), 18), assigned],
    });
  }

  // A day planned while the database was still empty (e.g. on the first visit)
  // counts as planned with nothing in it, and the app would not plan it again.
  // Forget those so today and tomorrow are planned with the demo accounts.
  await db.execute({
    sql: "delete from runs where date >= ? and not exists (select 1 from tasks where tasks.date = runs.date)",
    args: [ukDay(0)],
  });

  console.log(
    `Demo data added:3 models, 5 variants, ${accounts.length} accounts (1 pending, 1 paused), ` +
      `${n} reels in 3 lists, ${taskCount} past tasks over 3 days.`,
  );
  console.log("Open the app: today's reels are assigned on the first page load.");
}

try {
  await (command === "seed" ? seed() : clear());
} finally {
  db.close();
}
