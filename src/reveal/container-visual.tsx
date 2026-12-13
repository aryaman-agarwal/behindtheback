import type { Layer, Packaging } from "@/scan/types";
import { formatShare } from "@/scan/format";
import { layerFills, layerShaded, materialTexture } from "./materials";

type Shape = { outline: string; top: number; bottom: number; cap?: { x: number; y: number; w: number; h: number } };

const W = 340;
const H = 420;
const RIGHT_EDGE = 146;

/** Clear containers, one per packaging family, drawn in a 340×420 box. */
const shapes: Record<"glass" | "tube" | "bottle" | "jar", Shape> = {
  glass: { outline: "M32 40 V386 Q32 402 48 402 H124 Q140 402 140 386 V40 Z", top: 58, bottom: 400 },
  tube: { outline: "M40 40 V388 Q40 404 56 404 H118 Q134 404 134 388 V40 Z", top: 46, bottom: 402, cap: { x: 34, y: 24, w: 106, h: 18 } },
  bottle: {
    outline: "M70 34 V78 Q70 92 56 104 Q32 124 32 152 V386 Q32 402 48 402 H124 Q140 402 140 386 V152 Q140 124 116 104 Q102 92 102 78 V34 Z",
    top: 96,
    bottom: 400,
    cap: { x: 66, y: 16, w: 40, h: 20 },
  },
  jar: { outline: "M24 132 V384 Q24 402 42 402 H130 Q148 402 148 384 V132 Z", top: 140, bottom: 400, cap: { x: 20, y: 112, w: 132, h: 22 } },
};

const shapeFor = (p: Packaging): Shape =>
  p === "tube" ? shapes.tube : p === "bottle" ? shapes.bottle : p === "jar" || p === "tub" ? shapes.jar : shapes.glass;

/** Visual heights: every layer stays visible (≥ minHeight), the rest share the space in proportion. */
function layerHeights(layers: Layer[], total: number, minHeight = 6): number[] {
  const tiny = layers.map((l) => (l.percent / 100) * total < minHeight);
  const reserved = tiny.filter(Boolean).length * minHeight;
  const bigTotal = layers.reduce((s, l, i) => (tiny[i] ? s : s + l.percent), 0) || 1;
  return layers.map((l, i) => (tiny[i] ? minHeight : (l.percent / bigTotal) * (total - reserved)));
}

/** Spread label positions so they never overlap, staying as close as possible to their layer. */
function labelPositions(centres: number[], heights: number[], min: number, max: number): number[] {
  const ys = [...centres];
  for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], i === 0 ? min : ys[i - 1] + heights[i - 1]);
  for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], i === ys.length - 1 ? max : ys[i + 1] - heights[i]);
  return ys;
}

function wrap(text: string, max = 20): string[] {
  const words = text.toUpperCase().split(/\s+/);
  const lines: string[] = [""];
  for (const w of words) {
    const line = lines[lines.length - 1];
    if (line && (line + " " + w).length > max) {
      if (lines.length === 2) {
        lines[1] = (lines[1] + "…").slice(0, max);
        break;
      }
      lines.push(w);
    } else lines[lines.length - 1] = line ? `${line} ${w}` : w;
  }
  return lines;
}

type Props = {
  id: string;
  layers: Layer[];
  packaging: Packaging;
  animate?: boolean;
  /** While a Scan is running: layers so far sit at the bottom, filling only their share of the container. */
  partial?: boolean;
};

export function ContainerVisual({ id, layers, packaging, animate = true, partial = false }: Props) {
  const shape = shapeFor(packaging);
  const full = shape.bottom - shape.top;
  const used = partial ? Math.min(full, (layers.reduce((s, l) => s + l.percent, 0) / 100) * full) : full;
  const heights = layerHeights(layers, used);
  const tops: number[] = [];
  heights.reduce((y, h, i) => ((tops[i] = y), y + h), shape.bottom - heights.reduce((a, b) => a + b, 0));
  const names = layers.map((l) => wrap(l.label));
  const labelHeights = names.map((n) => 24 + n.length * 13);
  const ys = labelPositions(
    tops.map((t, i) => t + heights[i] / 2 - 10),
    labelHeights,
    24,
    H - labelHeights[labelHeights.length - 1] + 6,
  );
  const fills = layerFills(layers);
  const shaded = layerShaded(layers);
  const clipId = `clip-${id}`;
  const description = layers.map((l) => `${formatShare(l.percent, l.precision)} ${l.label}`).join(", ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Estimated share by weight: ${description}`} className="container-visual">
      <defs>
        <clipPath id={clipId}>
          <path d={shape.outline} />
        </clipPath>
        <linearGradient id={`depth-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="rgba(0,0,0,0.45)" />
          <stop offset="0.14" stopColor="rgba(0,0,0,0)" />
          <stop offset="0.82" stopColor="rgba(0,0,0,0)" />
          <stop offset="1" stopColor="rgba(0,0,0,0.5)" />
        </linearGradient>
        <linearGradient id={`highlight-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0)" />
          <stop offset="0.5" stopColor="rgba(255,255,255,0.32)" />
          <stop offset="1" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
        <linearGradient id={`glass-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="rgba(255,255,255,0.16)" />
          <stop offset="0.18" stopColor="rgba(255,255,255,0.04)" />
          <stop offset="0.8" stopColor="rgba(255,255,255,0.02)" />
          <stop offset="1" stopColor="rgba(255,255,255,0.12)" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {layers.map((layer, i) => {
          const delay = `${(layers.length - 1 - i) * 220}ms`;
          const width = RIGHT_EDGE + 10;
          const height = heights[i] + 0.5;
          return (
            <g key={layer.label} className={animate ? "fill-layer" : undefined} style={{ animationDelay: delay }}>
              <svg x="0" y={tops[i]} width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
                <rect width={width} height={height} fill={fills[i]} />
                <image href={materialTexture(layer.material)} width={width} height={height} preserveAspectRatio="xMidYMid slice" />
                {shaded[i] && <rect width={width} height={height} fill="rgba(0,0,0,0.16)" />}
              </svg>
              {i > 0 && <line x1="0" x2={width} y1={tops[i]} y2={tops[i]} stroke="rgba(0,0,0,0.35)" strokeWidth="0.75" />}
            </g>
          );
        })}
        <rect x="0" y="0" width={W} height={H} fill={`url(#depth-${id})`} />
        <rect x={RIGHT_EDGE * 0.14} y="0" width={RIGHT_EDGE * 0.09} height={H} fill={`url(#highlight-${id})`} opacity="0.7" />
        <rect x="0" y="0" width={W} height={H} fill={`url(#glass-${id})`} />
      </g>
      <path d={shape.outline} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
      {shape.cap && <rect {...shape.cap} width={shape.cap.w} height={shape.cap.h} rx="5" fill="#3a3a40" stroke="rgba(255,255,255,0.35)" />}

      {layers.map((layer, i) => {
        const centre = tops[i] + heights[i] / 2;
        const y = ys[i];
        return (
          <g key={`label-${layer.label}`} className={animate ? "fill-label" : undefined} style={{ animationDelay: `${layers.length * 220 + i * 70}ms` }}>
            <path d={`M${RIGHT_EDGE - 4} ${centre} H${RIGHT_EDGE + 8} L${RIGHT_EDGE + 22} ${y + 8} H${RIGHT_EDGE + 30}`} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
            <circle cx={RIGHT_EDGE - 4} cy={centre} r="2" fill="#fff" />
            <text x={RIGHT_EDGE + 34} y={y + 15} className="label-percent">
              {formatShare(layer.percent, layer.precision)}
            </text>
            {names[i].map((line, j) => (
              <text key={j} x={RIGHT_EDGE + 34} y={y + 30 + j * 13} className="label-name">
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}
