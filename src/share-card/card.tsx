import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { layerFills, layerShaded } from "@/reveal/materials";
import { layerTextures } from "./textures";
import { formatShare } from "@/scan/format";
import type { Packaging, Reveal } from "@/scan/types";

export type CardFormat = "portrait" | "story";
export const CARD_FORMATS: CardFormat[] = ["portrait", "story"];
export const CARD_SIZE: Record<CardFormat, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1350 }, // 4:5, for feeds
  story: { width: 1080, height: 1920 }, // 9:16, for Stories, Reels and TikTok
};

export const WATERMARK = "behindtheback.vercel.app";

let anton: Promise<Buffer> | undefined;
const antonFont = () => (anton ??= readFile(join(process.cwd(), "assets/fonts/Anton-Regular.ttf")));

/** A Share Card as PNG bytes. With a front-of-pack photo it sits beside the container; without one the container takes its place. */
export async function renderShareCard(reveal: Reveal, format: CardFormat, photoDataUrl?: string): Promise<Uint8Array> {
  const size = CARD_SIZE[format];
  const textures = await layerTextures(reveal.breakdown.layers.map((l) => l.material));
  const response = new ImageResponse(<Card reveal={reveal} format={format} photo={photoDataUrl} textures={textures} />, {
    ...size,
    fonts: [{ name: "Anton", data: await antonFont(), weight: 400, style: "normal" }],
  });
  return new Uint8Array(await response.arrayBuffer());
}

const ACCENT = "#3fd0ff";
const display = { fontFamily: "Anton", textTransform: "uppercase" as const };

function Card({ reveal, format, photo, textures }: { reveal: Reveal; format: CardFormat; photo?: string; textures: string[] }) {
  const story = format === "story";
  const { width, height } = CARD_SIZE[format];
  const headline = `It's only ${reveal.product.kind}.`;
  const headlineSize = headline.length > 26 ? (story ? 104 : 88) : story ? 132 : 112;
  const visualHeight = story ? 980 : 720;
  const twin = twinLine(reveal);

  return (
    <div style={{ width, height, display: "flex", flexDirection: "column", background: "#0b0b0d", color: "#f2f2f5", padding: story ? "120px 72px 96px" : "64px 72px 56px" }}>
      <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, color: "#9b9ba6", textTransform: "uppercase" }}>Behind the Back</div>
      <div style={{ display: "flex", ...display, fontSize: headlineSize, lineHeight: 0.95, marginTop: 16 }}>{headline}</div>
      <div style={{ display: "flex", fontSize: 28, color: "#b9b9c2", marginTop: 16 }}>{reveal.product.name} · estimated share by weight</div>

      <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 40, marginTop: 24, height: visualHeight }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser
          <img src={photo} alt="" width={story ? 330 : 300} height={visualHeight - 40} style={{ objectFit: "cover", borderRadius: 28, border: "2px solid rgba(255,255,255,0.15)" }} />
        )}
        <Container reveal={reveal} height={visualHeight - 40} narrow={!!photo} textures={textures} />
      </div>

      {twin && (
        <div style={{ display: "flex", fontSize: 34, marginTop: 20, padding: "22px 28px", borderRadius: 24, background: "#16161a", border: "1px solid rgba(255,255,255,0.12)" }}>
          {twin}
        </div>
      )}
      {story && (
        <div style={{ display: "flex", fontSize: 36, lineHeight: 1.35, marginTop: 32, color: "#d8d8de" }}>{reveal.summary.text}</div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 28, fontSize: 24, color: "#9b9ba6" }}>
        <span>{WATERMARK}</span>
        <span>Estimates, not lab results</span>
      </div>
    </div>
  );
}

function twinLine(reveal: Reveal): string | null {
  const twin = reveal.twin;
  if (twin?.kind === "promised") return `${twin.name} on the front: ${formatShare(twin.promisedPercent, twin.promisedPrecision)} of what's inside.`;
  if (twin?.kind === "homemade") return `Real Food Twin: ${twin.name}.`;
  return null;
}

/** The layered container, drawn as a simple package of the right shape (never the brand's artwork). */
export function Container({ reveal, height, narrow, textures }: { reveal: Reveal; height: number; narrow: boolean; textures: string[] }) {
  const layers = reveal.breakdown.layers;
  const fills = layerFills(layers);
  const shaded = layerShaded(layers);
  const shape = packageShape(reveal.product.packaging, narrow);
  const body = height - shape.capHeight;
  const minPx = 12;
  const tiny = layers.filter((l) => (l.percent / 100) * body < minPx).length;
  const bigTotal = layers.reduce((s, l) => ((l.percent / 100) * body < minPx ? s : s + l.percent), 0) || 1;
  const heights = layers.map((l) => ((l.percent / 100) * body < minPx ? minPx : (l.percent / bigTotal) * (body - tiny * minPx)));
  const shown = layers.slice(0, 7);

  return (
    <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 36 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {shape.capHeight > 0 && (
          <div style={{ display: "flex", width: shape.capWidth, height: shape.capHeight, background: "#3a3a40", borderRadius: "12px 12px 4px 4px", border: "2px solid rgba(255,255,255,0.35)" }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", width: shape.width, height: body, borderRadius: shape.radius, overflow: "hidden", border: "4px solid rgba(255,255,255,0.6)" }}>
          {layers.map((l, i) => (
            <div key={l.label} style={{ display: "flex", position: "relative", height: heights[i], background: fills[i], borderTop: i ? "1px solid rgba(0,0,0,0.35)" : "none", overflow: "hidden" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser */}
              <img src={textures[i]} alt="" width={shape.width} height={Math.max(heights[i], shape.width)} style={{ position: "absolute", left: 0, top: 0, width: shape.width, height: Math.max(heights[i], shape.width), objectFit: "cover" }} />
              {shaded[i] && <div style={{ display: "flex", position: "absolute", left: 0, top: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.16)" }} />}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
        {shown.map((l, i) => (
          <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- rendered by Satori, not the browser */}
            <img src={textures[i]} alt="" width={26} height={26} style={{ borderRadius: 7, border: "1px solid rgba(255,255,255,0.4)", objectFit: "cover" }} />
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", ...display, fontSize: 54, lineHeight: 1, color: ACCENT }}>{formatShare(l.percent, l.precision)}</div>
              <div style={{ display: "flex", fontSize: 22, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: "#e9e9ee", maxWidth: narrow ? 260 : 420 }}>
                {l.label.length > 34 ? `${l.label.slice(0, 32)}…` : l.label}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function packageShape(packaging: Packaging, narrow: boolean) {
  const w = narrow ? 0.8 : 1;
  switch (packaging) {
    case "tube":
    case "can":
      return { width: 210 * w, radius: "10px 10px 40px 40px", capHeight: 34, capWidth: 240 * w };
    case "jar":
    case "tub":
      return { width: 290 * w, radius: "16px 16px 44px 44px", capHeight: 46, capWidth: 300 * w };
    case "bottle":
      return { width: 220 * w, radius: "70px 70px 40px 40px", capHeight: 40, capWidth: 90 * w };
    default:
      return { width: 250 * w, radius: "8px 8px 40px 40px", capHeight: 0, capWidth: 0 };
  }
}
