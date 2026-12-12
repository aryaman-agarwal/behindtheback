import { referenceValue, type Targets } from "./solver";
import type { FamiliarComparison, LabelIngredient, NutrientProfile, NutritionPanel } from "./types";

type Per100g = NutrientProfile["per100g"];
const NUTRIENTS = ["fat", "carbs", "sugars", "protein", "fibre", "salt"] as const;

/** Label values scaled to per 100g. Sodium becomes salt. Values the panel doesn't give are left out. */
export function panelPer100g(panel: NutritionPanel): Partial<Per100g> {
  const factor = panel.per.kind === "100g" ? 1 : 100 / panel.per.grams;
  const out: Partial<Per100g> = {};
  for (const k of NUTRIENTS) if (panel[k] !== undefined) out[k] = panel[k]! * factor;
  if (out.salt === undefined && panel.sodiumMg !== undefined) out.salt = (panel.sodiumMg / 1000) * 2.5 * factor;
  if (panel.energyKcal !== undefined) out.energyKcal = panel.energyKcal * factor;
  return out;
}

/**
 * What the solver should aim for, with how much each value could be off. Labels round to the nearest 0.5g
 * per serving (so a small serving size means big uncertainty per 100g). Sodium is given to the nearest 5mg.
 */
export function targetsFromPanel(panel: NutritionPanel): Targets {
  const factor = panel.per.kind === "100g" ? 1 : 100 / panel.per.grams;
  const values = panelPer100g(panel);
  const targets: Targets = {};
  for (const k of NUTRIENTS) {
    const value = values[k];
    if (value === undefined) continue;
    const rounding = k === "salt" && panel.salt === undefined ? 0.0125 * factor : (panel.per.kind === "100g" ? 0.05 : 0.5) * factor;
    targets[k] = { value, sigma: Math.max(0.1, rounding + 0.05 * value) };
  }
  if (values.fat !== undefined && values.carbs !== undefined && values.protein !== undefined) {
    const known = (["fat", "carbs", "protein", "fibre", "salt"] as const).reduce((s, k) => s + (values[k] ?? 0), 0);
    const spread = (["fat", "carbs", "protein"] as const).reduce((s, k) => s + targets[k]!.sigma, 0);
    // What's left is mostly water (plus minerals and acids, hence the extra slack).
    targets.water = { value: Math.max(0, 100 - known), sigma: 2 + spread };
  }
  return targets;
}

/** Full per-100g profile: the label's values where it has them, the rest estimated from the breakdown. */
export function nutrientProfile(panel: NutritionPanel | undefined, ingredients: LabelIngredient[], shares: number[]): NutrientProfile {
  const estimated = {} as Per100g;
  for (const k of NUTRIENTS) estimated[k] = round(ingredients.reduce((s, ing, i) => s + shares[i] * referenceValue(ing.reference, k), 0), 2);
  estimated.energyKcal = Math.round(9 * estimated.fat + 4 * estimated.carbs + 4 * estimated.protein + 2 * estimated.fibre);
  if (!panel) return { per100g: estimated, source: "estimated" };
  const fromLabel = panelPer100g(panel);
  const per100g = { ...estimated };
  for (const k of [...NUTRIENTS, "energyKcal"] as const) if (fromLabel[k] !== undefined) per100g[k] = round(fromLabel[k]!, 3);
  if (fromLabel.energyKcal === undefined) {
    per100g.energyKcal = Math.round(9 * per100g.fat + 4 * per100g.carbs + 4 * per100g.protein + 2 * per100g.fibre);
  }
  return { per100g, source: "label" };
}

const UNITS = {
  sugars: { grams: 4, thing: "teaspoons of sugar" },
  salt: { grams: 6, thing: "teaspoons of salt" },
  fat: { grams: 13.6, thing: "tablespoons of oil" },
  energy: { kcal: 105, thing: "bananas" },
} as const;

/** Sugar, salt, fat and energy in an amount of the product, as everyday things. */
export function familiarComparisons(per100g: Per100g, grams: number | undefined): FamiliarComparison[] | null {
  if (!grams) return null;
  const scale = grams / 100;
  const byWeight = (["sugars", "salt", "fat"] as const).map((nutrient) => {
    const amount = per100g[nutrient] * scale;
    return { nutrient, amount: round(amount, 1), unit: "g" as const, count: round(amount / UNITS[nutrient].grams, 1), thing: UNITS[nutrient].thing };
  });
  const kcal = per100g.energyKcal * scale;
  return [...byWeight, { nutrient: "energy", amount: Math.round(kcal), unit: "kcal", count: round(kcal / UNITS.energy.kcal, 1), thing: UNITS.energy.thing }];
}

export const round = (x: number, dp: number) => Math.round(x * 10 ** dp) / 10 ** dp;
