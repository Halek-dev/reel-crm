// Optional Railway cron service: calls the app's /api/cron endpoint so the
// morning run happens even if nobody opens the app. Needs APP_URL and
// CRON_SECRET. Exits when done, as Railway cron services must.
const base = process.env.APP_URL;
const secret = process.env.CRON_SECRET;
if (!base || !secret) {
  console.error("Set APP_URL and CRON_SECRET.");
  process.exit(1);
}

const res = await fetch(new URL("/api/cron", base), { headers: { authorization: `Bearer ${secret}` } });
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
