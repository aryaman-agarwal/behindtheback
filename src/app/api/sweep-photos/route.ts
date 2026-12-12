import { del, list } from "@vercel/blob";

const MAX_AGE_MS = 60 * 60 * 1000;

/**
 * Hourly backstop (Vercel Schedules): deletes any Scan photo older than an hour, e.g. from a run that
 * crashed before its own cleanup. Reveals and Share Cards are never touched. A path target, because the
 * Next.js builder doesn't yet pass schedule triggers to route functions, so it checks CRON_SECRET.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const cutoff = Date.now() - MAX_AGE_MS;
  let cursor: string | undefined;
  let deleted = 0;
  do {
    const page = await list({ prefix: "scans/", cursor, limit: 1000 });
    const stale = page.blobs.filter((b) => b.uploadedAt.getTime() < cutoff).map((b) => b.pathname);
    if (stale.length) await del(stale);
    deleted += stale.length;
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  console.log(JSON.stringify({ event: "photo_sweep", deleted }));
  return Response.json({ deleted });
}
