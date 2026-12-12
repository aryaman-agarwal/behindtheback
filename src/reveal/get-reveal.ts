import { cacheLife } from "next/cache";
import { Redis } from "@upstash/redis";
import { showcaseReveal } from "@/showcase";
import type { Reveal } from "@/scan/types";

export const revealKey = (id: string) => `reveal:${id}`;

/** A Reveal by id: a Showcase Product, or a user's Scan from the Reveal Store. Reveals never change, so cache them for good. */
export async function getReveal(id: string): Promise<Reveal | null> {
  "use cache";
  cacheLife("max");
  const showcase = await showcaseReveal(id);
  if (showcase) return showcase;
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return null;
  return (await Redis.fromEnv().get<Reveal>(revealKey(id))) ?? null;
}
