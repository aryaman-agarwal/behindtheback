import { Redis } from "@upstash/redis";
import { put, get, del } from "@vercel/blob";

type Check = { ok: true } | { ok: false; error: string };

// Slice 1 smoke check: proves Redis and Blob are wired up by doing a real round trip on each.
export async function GET() {
  const [redis, blob] = await Promise.all([checkRedis(), checkBlob()]);
  const gemini: Check = process.env.GEMINI_API_KEY
    ? { ok: true }
    : { ok: false, error: "GEMINI_API_KEY is not set" };
  const ok = redis.ok && blob.ok && gemini.ok;
  return Response.json({ ok, redis, blob, gemini }, { status: ok ? 200 : 503 });
}

async function checkRedis(): Promise<Check> {
  try {
    const redis = Redis.fromEnv();
    const key = `health:${crypto.randomUUID()}`;
    await redis.set(key, "ping", { ex: 60 });
    const value = await redis.get<string>(key);
    await redis.del(key);
    return value === "ping" ? { ok: true } : { ok: false, error: `read back ${String(value)}` };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

async function checkBlob(): Promise<Check> {
  try {
    const pathname = `health/${crypto.randomUUID()}.txt`;
    await put(pathname, "ping", { access: "private", addRandomSuffix: false });
    const result = await get(pathname, { access: "private", useCache: false });
    const text = result ? await new Response(result.stream).text() : null;
    await del(pathname);
    return text === "ping" ? { ok: true } : { ok: false, error: `read back ${String(text)}` };
  } catch (e) {
    return { ok: false, error: message(e) };
  }
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
