import { put } from "@vercel/blob";
import { cookies } from "next/headers";
import { start } from "workflow/api";
import { stripJpegMetadata } from "@/scan/jpeg";
import { queuedStatus } from "@/scan/scan-status";
import { claimScan, scanGate } from "@/scan/limits";
import { redisCounters, writeStatus } from "@/scan/stores";
import type { ScanPhotos } from "@/scan/types";
import { scanWorkflow } from "@/workflows/scan";

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const DEVICE_COOKIE = "btb_device";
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

  const { ip, device } = await requester(request);
  const gate = await claimScan(redisCounters(), ip, device);
  if (!gate.open) return Response.json({ error: gate.message, limited: true }, { status: 429 });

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
  console.log(JSON.stringify({ event: "scan_started", scanId, photos: Object.keys(photos) }));
  return Response.json({ scanId }, { status: 202 });
}

/** Who's asking: the client IP and a long-lived, anonymous device cookie. */
async function requester(request: Request) {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const jar = await cookies();
  let device = jar.get(DEVICE_COOKIE)?.value;
  if (!device || !/^[A-Za-z0-9_-]{16,32}$/.test(device)) {
    device = newScanId();
    jar.set(DEVICE_COOKIE, device, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 400, path: "/" });
  }
  return { ip, device };
}

/** Is Scanning open for this device today? Checked before any photos are taken. */
export async function GET(request: Request) {
  const { ip, device } = await requester(request);
  const gate = await scanGate(redisCounters(), ip, device);
  return Response.json(gate, { headers: { "Cache-Control": "no-store" } });
}

function newScanId(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url");
}

function error(status: number, message: string) {
  return Response.json({ error: message }, { status });
}
