import { processScan } from "@/scan/process-scan";
import { geminiLabelReader } from "@/scan/gemini-reader";
import { geminiNarrator } from "@/scan/gemini-narrator";
import { applyProgress, type ScanStatus } from "@/scan/scan-status";
import { blobPhotoStore, loadPhoto, readStatus, redisRevealStore, writeStatus } from "@/scan/stores";
import type { ReadResult, ScanPhotos } from "@/scan/types";
import { blobCardRenderer } from "@/share-card/card-store";

/**
 * One Scan, durably: Read → (Solve, Narrate, Render, save). Each step retries twice; if a step
 * still fails, the photos are deleted and the phone is told to try again (ADR 0003).
 */
export async function scanWorkflow(scanId: string, photos: ScanPhotos) {
  "use workflow";
  try {
    const read = await readLabel(scanId, photos);
    await finishScan(scanId, photos, read);
  } catch {
    await failScan(scanId, photos);
  }
}

/** Read: the expensive Gemini Pro call, in its own step so a later retry never pays for it twice. */
async function readLabel(scanId: string, photos: ScanPhotos): Promise<ReadResult> {
  "use step";
  await writeStatus(scanId, { state: "reading", layers: [] });
  return timed(scanId, "read", () => geminiLabelReader(loadPhoto).read(photos));
}
readLabel.maxRetries = 2;

/** Solve, Narrate, Render and save, reporting each layer as it's decided. The Reveal's id is the Scan's id, so a retry overwrites rather than duplicates. */
async function finishScan(scanId: string, photos: ScanPhotos, read: ReadResult) {
  "use step";
  let status: ScanStatus = (await readStatus(scanId)) ?? { state: "reading", layers: [] };
  if (read.kind === "reading") {
    const { productName, productKind, packaging } = read.reading;
    status = { ...status, product: { name: productName, kind: productKind, packaging } };
  }
  await timed(scanId, "finish", () => processScan(photos, {
    reader: { read: async () => read },
    narrator: geminiNarrator(),
    renderer: blobCardRenderer(loadPhoto),
    reveals: redisRevealStore(),
    photos: blobPhotoStore,
    newId: () => scanId,
    now: () => new Date(),
    onProgress: async (progress) => {
      status = applyProgress(status, progress);
      await writeStatus(scanId, status);
    },
  }));
}
finishScan.maxRetries = 2;

async function failScan(scanId: string, photos: ScanPhotos) {
  "use step";
  console.error(JSON.stringify({ event: "scan_failed", scanId }));
  const refs = [photos.ingredients, photos.nutrition, photos.front].filter((r) => r !== undefined);
  await blobPhotoStore.delete(refs).catch(() => {}); // the hourly sweep catches anything left behind
  const status = (await readStatus(scanId)) ?? { state: "failed", layers: [] };
  await writeStatus(scanId, { ...status, state: "failed", reason: "Something went wrong reading that label. Please try again." });
}

/** One log line per step attempt, with its duration and outcome, for Vercel's logs. */
async function timed<T>(scanId: string, step: string, run: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    const result = await run();
    const outcome = (result as { kind?: string })?.kind ?? "ok";
    console.log(JSON.stringify({ event: "scan_step", scanId, step, ms: Date.now() - started, outcome }));
    return result;
  } catch (e) {
    console.error(JSON.stringify({ event: "scan_step", scanId, step, ms: Date.now() - started, outcome: "error", error: e instanceof Error ? e.message : String(e) }));
    throw e;
  }
}
