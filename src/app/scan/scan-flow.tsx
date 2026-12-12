"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ContainerVisual } from "@/reveal/container-visual";
import type { ScanStatus } from "@/scan/scan-status";
import { resizePhoto } from "./resize";

type Kind = "ingredients" | "nutrition" | "front";

const SHOTS: { kind: Kind; title: string; hint: string; optional: boolean }[] = [
  { kind: "ingredients", title: "The ingredients list", hint: "Fill the frame with the whole list, in good light.", optional: false },
  { kind: "nutrition", title: "The nutrition panel", hint: "Optional, but it makes the estimate much sharper.", optional: true },
  { kind: "front", title: "The front of the pack", hint: "Optional. Helps us name it and spot what it promises.", optional: true },
];

const STATE_TEXT: Record<ScanStatus["state"], string> = {
  queued: "Sending your photos…",
  reading: "Reading the label…",
  solving: "Working out the shares…",
  layering: "Filling the container…",
  narrating: "Writing it up…",
  rendering: "Almost there…",
  done: "Done.",
  needs_retake: "We need another photo.",
  failed: "Something went wrong.",
};

type Phase =
  | { name: "capture"; step: number }
  | { name: "sending" }
  | { name: "running"; scanId: string; status: ScanStatus }
  | { name: "problem"; message: string }
  | { name: "closed"; message: string };

export function ScanFlow() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ name: "capture", step: 0 });
  const [photos, setPhotos] = useState<Partial<Record<Kind, { blob: Blob; url: string }>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check today's limits before any photos are taken.
  useEffect(() => {
    fetch("/api/scans", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { open: true }))
      .then((gate: { open: boolean; message?: string }) => {
        if (!gate.open) setPhase({ name: "closed", message: gate.message ?? "Scanning is closed for today." });
      })
      .catch(() => {});
  }, []);

  // Poll the Scan's progress until it ends.
  const scanId = phase.name === "running" ? phase.scanId : null;
  useEffect(() => {
    if (!scanId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const response = await fetch(`/api/scans/${scanId}`, { cache: "no-store" });
        if (response.ok) {
          const status: ScanStatus = await response.json();
          if (stopped) return;
          if (status.state === "done" && status.revealId) {
            router.replace(`/r/${status.revealId}`);
            return;
          }
          if (status.state === "needs_retake" || status.state === "failed") {
            setPhase({ name: "problem", message: status.reason ?? STATE_TEXT[status.state] });
            return;
          }
          setPhase((p) => (p.name === "running" ? { ...p, status } : p));
        }
      } catch {
        // A dropped poll is fine: try again on the next tick.
      }
      if (!stopped) timer = setTimeout(poll, 700);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [scanId, router]);

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || phase.name !== "capture") return;
    setBusy(true);
    setError(null);
    try {
      const blob = await resizePhoto(file);
      const kind = SHOTS[phase.step].kind;
      setPhotos((p) => {
        if (p[kind]) URL.revokeObjectURL(p[kind].url);
        return { ...p, [kind]: { blob, url: URL.createObjectURL(blob) } };
      });
      setPhase({ name: "capture", step: Math.min(phase.step + 1, SHOTS.length) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't use that photo. Try another.");
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    if (!photos.ingredients) return;
    setPhase({ name: "sending" });
    const form = new FormData();
    for (const { kind } of SHOTS) {
      const photo = photos[kind];
      if (photo) form.append(kind, photo.blob, `${kind}.jpg`);
    }
    try {
      const response = await fetch("/api/scans", { method: "POST", body: form });
      const body = await response.json().catch(() => ({}));
      if (body.limited) {
        setPhase({ name: "closed", message: body.error });
        return;
      }
      if (!response.ok) throw new Error(body.error ?? "Couldn't start the scan.");
      setPhase({ name: "running", scanId: body.scanId, status: { state: "queued", layers: [] } });
    } catch (e) {
      setPhase({ name: "problem", message: e instanceof Error ? e.message : "Couldn't start the scan." });
    }
  }

  function restart() {
    Object.values(photos).forEach((p) => p && URL.revokeObjectURL(p.url));
    setPhotos({});
    setError(null);
    setPhase({ name: "capture", step: 0 });
  }

  if (phase.name === "sending" || phase.name === "running") {
    const status = phase.name === "running" ? phase.status : null;
    return (
      <section className="scan-running">
        <h1 className="headline">{status?.product ? `It's only ${status.product.kind}…` : "What's inside?"}</h1>
        <ContainerVisual id="scan" layers={status?.layers ?? []} packaging={status?.product?.packaging ?? "other"} partial />
        <p role="status" className="scan-status">
          {STATE_TEXT[status?.state ?? "queued"]}
        </p>
      </section>
    );
  }

  if (phase.name === "closed") {
    return (
      <section className="scan-problem">
        <h1 className="headline">Come back tomorrow</h1>
        <p className="summary">{phase.message}</p>
        <Link href="/" className="button button-primary">
          Browse the Showcase
        </Link>
      </section>
    );
  }

  if (phase.name === "problem") {
    return (
      <section className="scan-problem">
        <h1 className="headline">Let&apos;s try that again</h1>
        <p className="summary">{phase.message}</p>
        <button type="button" className="button button-primary" onClick={restart}>
          Take new photos
        </button>
      </section>
    );
  }

  const shot = SHOTS[phase.step];
  return (
    <section className="scan-capture">
      <ol className="scan-shots" aria-label="Photos">
        {SHOTS.map((s, i) => {
          const photo = photos[s.kind];
          return (
            <li key={s.kind} aria-current={i === phase.step ? "step" : undefined}>
              <button type="button" className="scan-thumb" onClick={() => setPhase({ name: "capture", step: i })} disabled={i > 0 && !photos.ingredients}>
                {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
                {photo ? <img src={photo.url} alt="" /> : <span aria-hidden="true">{i + 1}</span>}
                <span className="visually-hidden">
                  {s.title}
                  {photo ? " (taken)" : s.optional ? " (optional)" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {shot ? (
        <div className="scan-step">
          <h1 className="headline">{shot.title}</h1>
          <p className="muted">{shot.hint}</p>
          <label className={`button button-primary scan-take${busy ? " is-busy" : ""}`}>
            {busy ? "Preparing photo…" : photos[shot.kind] ? "Retake photo" : "Take photo"}
            <input type="file" accept="image/*" capture="environment" onChange={onPick} disabled={busy} className="visually-hidden" />
          </label>
          {shot.optional && (
            <button type="button" className="button" onClick={() => setPhase({ name: "capture", step: phase.step + 1 })}>
              Skip
            </button>
          )}
          {error && (
            <p role="alert" className="scan-error">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="scan-step">
          <h1 className="headline">Ready?</h1>
          <p className="muted">
            {Object.keys(photos).length} photo{Object.keys(photos).length === 1 ? "" : "s"}. They&apos;re deleted as soon as your Reveal is made.
          </p>
          <button type="button" className="button button-primary" onClick={start}>
            Reveal what&apos;s inside
          </button>
        </div>
      )}
    </section>
  );
}
