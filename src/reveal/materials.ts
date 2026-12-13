import type { Layer, Material } from "@/scan/types";

/** Flat colour per material: shown while its texture loads, and used for swatches. */
export const materialFill: Record<Material, string> = {
  oil: "#d8a41f",
  water: "rgba(150, 196, 230, 0.28)",
  sugar: "#f5f2ea",
  salt: "#dfe3e8",
  starch: "#eedcae",
  protein: "#d6b083",
  fibre: "#8f6c48",
  cocoa: "#5b3a24",
  dairy: "#f8f4e6",
  nut: "#a8743e",
  mineral: "#a3acb6",
  additive: "#9a8fba",
  mixed: "#7b768a",
};

/** Fill for each layer. Neighbours of the same material alternate shades so they stay distinguishable. */
export function layerFills(layers: Layer[]): string[] {
  let run = 0;
  return layers.map((layer, i) => {
    run = i > 0 && layers[i - 1].material === layer.material ? run + 1 : 0;
    const base = materialFill[layer.material];
    return run % 2 === 1 ? shade(base, 0.86) : base;
  });
}

function shade(hex: string, factor: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const channel = (shift: number) => Math.round(((n >> shift) & 255) * factor);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}

/** Photoreal texture per material (generated once with Gemini, see docs/adr/0004). Paths under /public. */
export const materialTexture = (material: Material) => `/textures/${material}.jpg`;

/** Same-material neighbours alternate: every second one in a run is drawn slightly darker. */
export function layerShaded(layers: Layer[]): boolean[] {
  let run = 0;
  return layers.map((layer, i) => {
    run = i > 0 && layers[i - 1].material === layer.material ? run + 1 : 0;
    return run % 2 === 1;
  });
}
