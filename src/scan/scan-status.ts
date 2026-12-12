import type { Layer, Packaging, ScanProgress } from "./types";

/** What the phone sees while a Scan runs: polled from GET /api/scans/[id]. */
export type ScanStatus = {
  state: "queued" | "reading" | "solving" | "layering" | "narrating" | "rendering" | "done" | "needs_retake" | "failed";
  product?: { name: string; kind: string; packaging: Packaging };
  /** Layers revealed so far, bottom first, so the container can fill as they arrive. */
  layers: Layer[];
  revealId?: string;
  reason?: string;
};

export const scanStatusKey = (scanId: string) => `scan:${scanId}`;

export const queuedStatus = (): ScanStatus => ({ state: "queued", layers: [] });

/** Fold one progress event from the Scan Processor into the status the phone polls. */
export function applyProgress(status: ScanStatus, progress: ScanProgress): ScanStatus {
  switch (progress.state) {
    case "layer":
      return { ...status, state: "layering", layers: [...status.layers.slice(0, progress.index), progress.layer] };
    case "done":
      return { ...status, state: "done", revealId: progress.revealId };
    case "needs_retake":
      return { ...status, state: "needs_retake", reason: progress.reason };
    default:
      return { ...status, state: progress.state };
  }
}
