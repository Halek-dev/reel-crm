# Reel CRM

Daily reel assignment and tracking for an agency that runs several Instagram accounts per model.
Every evening (18:00 UK time by default) it plans the next day: each account gets its reels to make and
post (2 by default, editable per account per day, or a day off). Tasks go Assigned → Made → Posted, the
board shows who posted what, and repeat rules stop an account getting the same reel twice.

## Run it locally

```bash
npm install
npm run db:migrate   # creates local.db with the tables
npm run demo:seed    # optional: demo models, accounts, reels and 3 days of history
npm run dev
```

Open http://localhost:3000. The first visit asks you to create the first Admin account.

## How assignment works

- Reels are walked top to bottom: active lists in order, then reels in order within each list.
- A reel tagged for a variant (e.g. Nova · Guitar) only goes to accounts of that variant; an "Any" reel can go anywhere.
  Both kinds are mixed in list order.
- When several accounts can take a reel, the one with the fewest reels so far that morning gets it (ties: account order).
- Repeat rules (Settings): no repeats within the same account (default), variant or model, or allow repeats;
  optionally allow a repeat after N days; same reel on two accounts on one day is allowed but fresh reels
  come first (or forbid it within a model, or entirely); optional cap on accounts per reel per day.
- Reels per account: default 2; an account can have its own number; the board's **Day plan** (Admins only) sets
  1, 2, 3 or a day off for a single day.
- Anyone can **swap** a not-yet-made reel for the next allowed one or pick one from the allowed list.
- Tasks not posted by the end of their day become **Missed** and their reel goes back into the pool.
- Accounts left without a reel raise an alert for Admins.
- Adding an account or reels, resuming an account or changing settings fills empty slots on days already
  planned straight away. Pausing an account (or moving it to another variant) removes its unstarted reels.
- A reel link can only be in the library once. Different spellings of the same Instagram link (www,
  `/p/` vs `/reel/`, tracking codes) count as the same reel; imports skip them and say how many.

The rules live in `src/lib/assign.ts` (pure function, unit-tested in `src/lib/assign.test.ts`).
The database side is `src/lib/generate.ts`.

## When reels are planned

- Tomorrow is planned automatically on the first page load after the planning time (Settings, default
  18:00 UK). Today is assigned on the first load of the day if it wasn't planned the evening before.
- Optionally from a scheduler: call `GET /api/cron` with header `Authorization: Bearer $CRON_SECRET`.
  It only runs once per UK day.
- Admins can press "Plan now" / "Fill empty slots" on the board, or "Fill empty slots" on Alerts.

## Deploying to Railway

The app is one Railway service plus one **Volume** (a persistent disk) that holds the SQLite database
file. No other storage is needed: reels are stored as links, nothing is uploaded.

On start, `scripts/start.mjs` (what `npm start` runs) first applies database migrations (`scripts/migrate.mjs`),
then starts Next.js. It also turns a normal stop (Railway replacing the old copy on redeploy) into a clean exit.
On Railway, set the start command to `node scripts/start.mjs` (step 2): npm itself exits with an error when
it is stopped, so starting through npm makes every redeploy look like a crash.
Migrations run at start rather than in a pre-deploy command because Railway only attaches volumes to the
running service. When a volume is attached, the database lives at `<volume mount path>/reel-crm.db`
automatically (Railway sets `RAILWAY_VOLUME_MOUNT_PATH`), so no database variable is needed.

1. **Put the code on GitHub.** This folder (`app/`) is the project. If the GitHub repository contains the
   parent folder instead, set the service's **Root Directory** to `/app` in step 2.
2. **Create the service.** In Railway: New Project → Deploy from GitHub repo → pick the repository.
   Railway detects Node.js and runs `npm run build` (Node 24 from `engines`). In the service's
   Settings → Deploy, set **Custom Start Command** to `node scripts/start.mjs`.
3. **Add the volume.** Right-click the service (or Settings) → Attach Volume, mount path `/data`.
   The database is tiny; the smallest size is plenty.
4. **Health check.** Service Settings → Deploy → Healthcheck Path: `/api/health`.
5. **Public URL.** Settings → Networking → Generate Domain.
6. **Backups.** Open the volume's Backups tab and turn on the Daily schedule (optionally Weekly too).
7. **First login.** Open the URL; the setup page creates the first Admin. Add the team in Settings.

Good to know:

- A service with a volume runs as a single copy (Railway doesn't allow replicas with volumes), and each
  redeploy has a few seconds of downtime. That is fine for an internal tool.
- Railway runs on UTC; the app always works in UK time (Europe/London), including summer time.

### Optional: run the morning job even if nobody opens the app

The morning run already happens on the first page load after 06:00 UK. To make it run on schedule
regardless:

1. Add a variable `CRON_SECRET` (a long random string) to the app service.
2. Add a second service from the same repository with:
   start command `npm run cron:ping`, Cron Schedule `*/15 17-18 * * *` (Railway cron is in UTC; this window
   covers 18:00 UK in both winter and summer), and variables `APP_URL` (the app's public URL) and
   `CRON_SECRET` (same value). The job runs once per UK day; extra calls do nothing.
   If you move the run time in Settings, widen the hours in the schedule to match.

### Changing the database schema later

Edit `src/db/schema.ts`, run `npm run db:generate` to create a new migration in `drizzle/`, commit it, and
deploy. The next start applies it.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run unit tests |
| `npm run db:migrate` | Create or update the database tables (also runs on `npm start`) |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run demo:seed` | Add demo data (models, accounts, reels, 3 days of history) to an empty database |
| `npm run demo:clear -- --yes` | Delete all models, accounts, reels, tasks (with their activity) and alerts; keeps logins and settings |
| `npm run build` / `npm start` | Production build, then migrate and serve |
| `npm run cron:ping` | Call `/api/cron` once (for a Railway cron service) |
| `npm run user:login -- email "password" "Name"` | Create an Admin, or reset that person's password |

## License

MIT, see [LICENSE](LICENSE).
