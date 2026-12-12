import { Redis } from "@upstash/redis";
import { del, get } from "@vercel/blob";
import { revealKey } from "@/reveal/reveal-key";
import { scanStatusKey, type ScanStatus } from "./scan-status";
import type { Counters } from "./limits";
import type { PhotoRef, PhotoStore, RevealStore } from "./types";

const STATUS_TTL_SECONDS = 60 * 60 * 24;

/** Reveals are kept forever (ADR 0003). */
export const redisRevealStore = (redis = Redis.fromEnv()): RevealStore => ({
  save: async (reveal) => {
    await redis.set(revealKey(reveal.id), reveal);
  },
});

export const blobPhotoStore: PhotoStore = {
  delete: async (refs) => {
    if (refs.length) await del(refs);
  },
};

export async function loadPhoto(ref: PhotoRef): Promise<{ mimeType: string; base64: string }> {
  const result = await get(ref, { access: "private", useCache: false });
  if (!result) throw new Error(`Photo ${ref} is missing`);
  const bytes = Buffer.from(await new Response(result.stream).arrayBuffer());
  return { mimeType: "image/jpeg", base64: bytes.toString("base64") };
}

export async function writeStatus(scanId: string, status: ScanStatus, redis = Redis.fromEnv()) {
  await redis.set(scanStatusKey(scanId), status, { ex: STATUS_TTL_SECONDS });
}

export async function readStatus(scanId: string, redis = Redis.fromEnv()): Promise<ScanStatus | null> {
  return redis.get<ScanStatus>(scanStatusKey(scanId));
}

export const redisCounters = (redis = Redis.fromEnv()): Counters => ({
  get: async (key) => Number((await redis.get<number>(key)) ?? 0),
  incr: async (key, ttlSeconds) => {
    const [count] = await redis.pipeline().incr(key).expire(key, ttlSeconds, "NX").exec<[number, number]>();
    return count;
  },
});
