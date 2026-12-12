import type { Material } from "@/scan/types";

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
