"use client";

import { useState } from "react";

type Format = "portrait" | "story";
const LABEL: Record<Format, string> = { portrait: "Feed (4:5)", story: "Story (9:16)" };

/** Share a Share Card straight to another app where the phone allows it (Instagram, WhatsApp…), otherwise download it. */
export function ShareCardActions({ id, title }: { id: string; title: string }) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function go(format: Format) {
    setBusy(format);
    setMessage(null);
    const url = `/r/${id}/card/${format}`;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error();
      const file = new File([await response.blob()], `behind-the-back-${id}-${format}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
      } else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(file);
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        setMessage("Saved to your downloads.");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setMessage("Couldn't get the image. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="share-card" aria-labelledby="share-card-title">
      <h2 id="share-card-title" className="share-card-title">
        Share Card
      </h2>
      {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG, already sized */}
      <img src={`/r/${id}/card/portrait`} alt="Share Card preview" width={1080} height={1350} loading="lazy" className="share-card-preview" />
      <div className="share-card-buttons">
        {(["portrait", "story"] as const).map((format) => (
          <button key={format} type="button" className="button" onClick={() => go(format)} disabled={busy !== null}>
            {busy === format ? "Preparing…" : LABEL[format]}
          </button>
        ))}
      </div>
      <p role="status" className="muted small">
        {message}
      </p>
    </section>
  );
}
