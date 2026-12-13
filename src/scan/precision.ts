/** How firmly the label pins a share down. Cut-offs are half-widths of the Plausible Range, in percentage points. */
export type Precision = "exact" | "approximate" | "unknowable";

/** Within ± this many points, a share is shown as a plain number. */
export const EXACT_HALF_WIDTH = 5;
/** Within ± this many points, a share is shown with "~". Wider ones are merged with their Look-alike Ingredients. */
export const APPROXIMATE_HALF_WIDTH = 15;
/** Ingredients smaller than this never merge into a Look-alike Layer. */
export const MERGE_MIN_PERCENT = 5;
/** Layers at least this big decide the confidence badge. */
export const BIG_LAYER_PERCENT = 10;

export function precisionOf(range: { min: number; max: number } | undefined, declared = false): Precision {
  if (declared || !range) return "exact";
  const half = (range.max - range.min) / 2;
  return half <= EXACT_HALF_WIDTH ? "exact" : half <= APPROXIMATE_HALF_WIDTH ? "approximate" : "unknowable";
}

/** What a Layer shows: a merged or unknowable share is still shown as approximate. */
export function displayPrecision(p: Precision | undefined): "exact" | "approximate" {
  return p === undefined || p === "exact" ? "exact" : "approximate";
}
