import { ensureGenerated } from "@/lib/generate";

/**
 * Optional scheduler hook. Runs also happen on page loads, so this is only
 * needed if you want them even when nobody opens the app. Call it every
 * 15 minutes or so with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const runs = await ensureGenerated();
  return Response.json({ ran: runs.length > 0, runs });
}
