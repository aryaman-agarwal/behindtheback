import type { Layer, Material } from "@/scan/types";

/** Flat colours per material, until the photoreal textures replace them (slice 3). */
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

/** Subtle texture so neighbouring layers of the same colour stay distinguishable. */
export const materialPattern: Partial<Record<Material, "bubbles" | "grain" | "sheen">> = {
  water: "bubbles",
  oil: "sheen",
  starch: "grain",
  sugar: "grain",
  salt: "grain",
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
