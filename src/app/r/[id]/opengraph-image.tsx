import { ImageResponse } from "next/og";
import { getReveal } from "@/reveal/get-reveal";
import { showcaseIds } from "@/showcase";
import { layerFills } from "@/reveal/materials";
import { formatPercent } from "@/scan/format";

export const alt = "Estimated share by weight of what's inside";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  return showcaseIds.map((id) => ({ id }));
}

/** Link preview: the punchline plus the layered breakdown. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const reveal = await getReveal(id);
  const layers = reveal?.breakdown.layers ?? [];
  const fills = layerFills(layers);
  const minPx = 10;
  const total = 470;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b0d", color: "#fff", padding: 64, gap: 56 }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ fontSize: 26, letterSpacing: 4, color: "#8a8a93", textTransform: "uppercase" }}>Behind the Back</div>
          <div style={{ fontSize: 84, fontWeight: 900, lineHeight: 1, marginTop: 20, textTransform: "uppercase" }}>
            {reveal ? `It's only ${reveal.product.kind}.` : "What's really inside?"}
          </div>
          <div style={{ fontSize: 28, color: "#b9b9c2", marginTop: 24 }}>{reveal ? `${reveal.product.name} · estimated share by weight` : ""}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", width: 150, height: total, borderRadius: 18, overflow: "hidden", border: "3px solid rgba(255,255,255,0.6)" }}>
            {layers.map((l, i) => (
              <div key={l.label} style={{ display: "flex", height: Math.max(minPx, (l.percent / 100) * total), background: fills[i] }} />
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {layers.slice(0, 6).map((l) => (
              <div key={l.label} style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ fontSize: 34, fontWeight: 800, color: "#3fd0ff" }}>{formatPercent(l.percent)}</div>
                <div style={{ fontSize: 18, textTransform: "uppercase", color: "#e9e9ee" }}>{l.label.slice(0, 26)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
