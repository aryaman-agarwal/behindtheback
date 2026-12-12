import { put } from "@vercel/blob";
import { Redis } from "@upstash/redis";
import { start } from "workflow/api";
import { stripJpegMetadata } from "@/scan/jpeg";
import { queuedStatus } from "@/scan/scan-status";
import { writeStatus } from "@/scan/stores";
import type { ScanPhotos } from "@/scan/types";
import { scanWorkflow } from "@/workflows/scan";

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const SCANS_PER_IP_PER_DAY = 30;
const PHOTO_FIELDS = ["ingredients", "nutrition", "front"] as const;

/** Start a Scan: takes the resized photos, stores them privately, and kicks off the pipeline. */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return error(400, "Send the photos as form data.");

  const photos: Partial<Record<(typeof PHOTO_FIELDS)[number], Uint8Array>> = {};
  for (const field of PHOTO_FIELDS) {
    const file = form.get(field);
    if (!(file instanceof File) || file.size === 0) continue;
    if (file.size > MAX_PHOTO_BYTES) return error(413, "That photo is too large. Please try again.");
    const clean = stripJpegMetadata(new Uint8Array(await file.arrayBuffer()));
    if (!clean) return error(415, "Photos must be JPEGs.");
    photos[field] = clean;
  }
  if (!photos.ingredients) return error(400, "A photo of the ingredients list is required.");

  if (!(await withinDailyLimit(request))) {
    return error(429, "You've scanned a lot today. Come back tomorrow for more.");
  }

  const scanId = newScanId();
  const refs: Partial<ScanPhotos> = {};
  await Promise.all(
    Object.entries(photos).map(async ([field, bytes]) => {
      const blob = await put(`scans/${scanId}/${field}.jpg`, Buffer.from(bytes), {
        access: "private",
        contentType: "image/jpeg",
        addRandomSuffix: false,
      });
      refs[field as keyof ScanPhotos] = blob.pathname;
    }),
  );
  await writeStatus(scanId, queuedStatus());
  await start(scanWorkflow, [scanId, refs as ScanPhotos]);
  return Response.json({ scanId }, { status: 202 });
}

/** A first guardrail until slice 8 adds per-device limits and the spend cap. */
async function withinDailyLimit(request: Request): Promise<boolean> {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const key = `limit:ip:${ip}:${new Date().toISOString().slice(0, 10)}`;
  const redis = Redis.fromEnv();
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 60 * 60 * 26);
  return count <= SCANS_PER_IP_PER_DAY;
}

function newScanId(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");
}

function error(status: number, message: string) {
  return Response.json({ error: message }, { status });
}
