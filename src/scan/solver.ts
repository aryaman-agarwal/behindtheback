import lp from "javascript-lp-solver";
import type { Composition, LabelIngredient } from "./types";

/** Nutrients the solver can fit against. "water" is what the panel leaves over once everything else is counted. */
export const FIT_NUTRIENTS = ["water", "fat", "carbs", "sugars", "protein", "fibre", "salt"] as const;
export type FitNutrient = (typeof FIT_NUTRIENTS)[number];

/** Additives work in tiny doses, so a range never lets one exceed this share (fraction). Agreed as general food knowledge. */
export const ADDITIVE_MAX_SHARE = 0.02;

const ADDITIVE_NAME =
  /emulsif|lecithin|glyceride|flavou?r|colou?r|preserv|thicken|stabili[sz]|\bgums?\b|xanthan|guar|carrageenan|pectin|sweetener|aspartame|acesulfame|sucralose|stevia|steviol|benzoate|sorbate|citrate|phosphate|phosphoric|citric acid|ascorbic|tocopherol|antioxidant|raising agent|bicarbonate|caffeine|vanillin|annatto|\be ?\d{3}[a-z]?\b/i;

/** Whether an ingredient is a food additive: as the reader marked it, or by its name. */
export function isAdditive(ing: LabelIngredient): boolean {
  return ing.additive ?? ADDITIVE_NAME.test(ing.name);
}

/** A label value per 100g, with how far off it could be (rounding on the label, plus some slack). */
export type Target = { value: number; sigma: number };
export type Targets = Partial<Record<FitNutrient, Target>>;

export type SolveResult = {
  /** Fractions in label order, summing to 1. */
  shares: number[];
  /** Indices whose declared percentage was dropped because the label contradicted itself. */
  droppedDeclared: number[];
  /** Indices whose "less than X%" limit was dropped. */
  droppedMax: number[];
  /** Worst mismatch between the fitted and the label nutrients, in units of sigma. Null with no panel. */
  worstMisfit: number | null;
  /** For each ingredient, the nutrients it supplies most of. */
  drivers: FitNutrient[][];
  /** Plausible Range of each share (fractions): what the label's facts allow, never the typical-recipe guesses. */
  ranges: ShareRange[];
  /** The label's facts, kept so the range of a group of ingredients can be asked for too. */
  facts: LabelFacts;
};

export type ShareRange = { min: number; max: number; feasible?: boolean };

/** Everything a label proves about the shares: hard bounds, list order, and nutrient totals within tolerance. */
export type LabelFacts = {
  lo: number[];
  hi: number[];
  ordered: number[];
  /** Per fitted nutrient: reference values per ingredient (fractions), the label's total and how far off it may be. */
  nutrients: { per: number[]; total: number; tolerance: number }[];
};

/**
 * Find ingredient shares that sum to 100%, keep the label order, match declared percentages and limits,
 * and stay as close as the label allows to its nutrient totals, starting from the reader's typical shares.
 * Never fails: if the label contradicts itself, conflicting declared figures are dropped and reported.
 */
export function solveShares(ingredients: LabelIngredient[], targets: Targets | null): SolveResult {
  const n = ingredients.length;
  const ordered = ingredients.map((_, i) => i).filter((i) => !ingredients[i].inAnyOrder);
  const declared = new Set(ingredients.map((ing, i) => (ing.declaredPercent !== undefined ? i : -1)).filter((i) => i >= 0));
  const capped = new Set(ingredients.map((ing, i) => (ing.maxPercent !== undefined ? i : -1)).filter((i) => i >= 0));

  const droppedDeclared: number[] = [];
  const droppedMax: number[] = [];
  let { lo, hi } = bounds(ingredients, declared, capped);
  while (!feasible(lo, hi, ordered)) {
    const lastDeclared = [...declared].pop();
    if (lastDeclared !== undefined) {
      declared.delete(lastDeclared);
      droppedDeclared.push(lastDeclared);
    } else {
      const lastCapped = [...capped].pop()!;
      capped.delete(lastCapped);
      droppedMax.push(lastCapped);
    }
    ({ lo, hi } = bounds(ingredients, declared, capped));
  }

  const prior = priorShares(ingredients);
  const rows = targets ? FIT_NUTRIENTS.filter((k) => targets[k] !== undefined) : [];
  const R = rows.map((k) => ingredients.map((ing) => referenceValue(ing.reference, k) / 100));
  const t = rows.map((k) => targets![k]!.value / 100);
  const w = rows.map((k) => 1 / (targets![k]!.sigma / 100) ** 2);
  // How far each starting guess may move: in proportion to its size, so tiny additives stay tiny.
  const v = prior.map((p) => 1 / (0.005 + 0.4 * p) ** 2);

  const project = (x: number[]) => dykstra(x, lo, hi, ordered);
  const grad = (s: number[]) => {
    const g = s.map((si, i) => 2 * v[i] * (si - prior[i]));
    R.forEach((row, k) => {
      const r = dot(row, s) - t[k];
      row.forEach((rik, i) => (g[i] += 2 * w[k] * r * rik));
    });
    return g;
  };
  const L = 2 * (largestEigen(R, w, n) + Math.max(...v));

  // FISTA: accelerated projected gradient on a convex quadratic.
  let x = project(prior);
  let y = x;
  let tk = 1;
  for (let iter = 0; iter < 4000; iter++) {
    const g = grad(y);
    const next = project(y.map((yi, i) => yi - g[i] / L));
    const tNext = (1 + Math.sqrt(1 + 4 * tk * tk)) / 2;
    const step = Math.max(...next.map((xi, i) => Math.abs(xi - x[i])));
    y = next.map((xi, i) => xi + ((tk - 1) / tNext) * (xi - x[i]));
    x = next;
    tk = tNext;
    if (step < 1e-10 && iter > 50) break;
  }
  const shares = reportDeclaredAsPrinted(
    x.map((xi, i) => clamp(xi, lo[i], hi[i])),
    ingredients,
    declared,
  );

  const worstMisfit = rows.length
    ? Math.max(...rows.map((k, idx) => Math.abs(dot(R[idx], shares) * 100 - targets![k]!.value) / targets![k]!.sigma))
    : null;

  const drivers: FitNutrient[][] = ingredients.map(() => []);
  rows.forEach((k, idx) => {
    if (targets![k]!.value < 2) return;
    const contributions = R[idx].map((rik, i) => rik * shares[i]);
    const total = contributions.reduce((a, b) => a + b, 0);
    contributions.forEach((c, i) => {
      if (total > 0 && c / total >= 0.6) drivers[i].push(k);
    });
  });

  // The label's facts: nutrient totals may be off by their rounding tolerance, widened only as far as needed
  // for the fitted answer to count (reference compositions are themselves approximate).
  const facts: LabelFacts = {
    lo,
    hi,
    ordered,
    nutrients: rows.map((k, idx) => ({
      per: R[idx],
      total: t[idx],
      tolerance: Math.max(targets![k]!.sigma / 100, Math.abs(dot(R[idx], x) - t[idx]), Math.abs(dot(R[idx], shares) - t[idx])) + 1e-6,
    })),
  };
  // General food knowledge on top of the label: additives stay tiny. Dropped if it contradicts the label.
  const additiveCapped: LabelFacts = { ...facts, hi: facts.hi.map((h, i) => (isAdditive(ingredients[i]) && !declared.has(i) ? Math.min(h, Math.max(ADDITIVE_MAX_SHARE, shares[i])) : h)) };
  const rangeFacts = shareRange(additiveCapped, [0]).feasible ? additiveCapped : facts;
  const ranges = shares.map((share, i) => {
    const r = shareRange(rangeFacts, [i]);
    return { min: Math.min(r.min, share), max: Math.max(r.max, share) };
  });

  return { shares, droppedDeclared, droppedMax, worstMisfit, drivers, ranges, facts: rangeFacts };
}

/** The lowest and highest combined share the label's facts allow for these ingredients (two small linear programs). */
export function shareRange(facts: LabelFacts, indices: number[]): ShareRange {
  const members = new Set(indices);
  const constraints: Record<string, { min?: number; max?: number }> = { total: { min: 1 - 1e-9, max: 1 + 1e-9 } };
  const variables: Record<string, Record<string, number>> = {};
  facts.lo.forEach((lo, i) => {
    constraints[`box${i}`] = { min: lo, max: facts.hi[i] };
    variables[`s${i}`] = { total: 1, [`box${i}`]: 1, objective: members.has(i) ? 1 : 0 };
  });
  for (let k = 1; k < facts.ordered.length; k++) {
    const [before, after] = [facts.ordered[k - 1], facts.ordered[k]];
    constraints[`order${k}`] = { min: -1e-9 };
    variables[`s${before}`][`order${k}`] = 1;
    variables[`s${after}`][`order${k}`] = -1;
  }
  facts.nutrients.forEach((nutrient, k) => {
    constraints[`nutrient${k}`] = { min: nutrient.total - nutrient.tolerance, max: nutrient.total + nutrient.tolerance };
    nutrient.per.forEach((value, i) => {
      if (value !== 0) variables[`s${i}`][`nutrient${k}`] = value;
    });
  });
  const solve = (opType: "min" | "max") => {
    const result = lp.Solve({ optimize: "objective", opType, constraints, variables }) as { feasible: boolean; result: number };
    return result.feasible ? clamp(result.result, 0, 1) : null;
  };
  const min = solve("min");
  const max = solve("max");
  if (min === null || max === null) {
    const box = indices.reduce((acc, i) => ({ min: acc.min + facts.lo[i], max: Math.min(1, acc.max + facts.hi[i]) }), { min: 0, max: 0 });
    return { ...box, feasible: false };
  }
  return { min, max, feasible: true };
}

/** Declared shares are shown exactly as printed. The other shares fill the rest, keeping their proportions. */
function reportDeclaredAsPrinted(x: number[], ingredients: LabelIngredient[], declared: Set<number>): number[] {
  const fixed = [...declared].reduce((s, i) => s + ingredients[i].declaredPercent! / 100, 0);
  const free = x.reduce((s, xi, i) => (declared.has(i) ? s : s + xi), 0);
  if (fixed > 1 || (free === 0 && fixed < 1)) return normalise(x);
  return x.map((xi, i) => (declared.has(i) ? ingredients[i].declaredPercent! / 100 : (xi / free) * (1 - fixed)));
}

export function referenceValue(c: Composition, k: FitNutrient): number {
  return c[k] ?? 0;
}

function bounds(ingredients: LabelIngredient[], declared: Set<number>, capped: Set<number>) {
  const lo = ingredients.map(() => 0);
  const hi = ingredients.map(() => 1);
  ingredients.forEach((ing, i) => {
    if (declared.has(i)) {
      const d = ing.declaredPercent!;
      const halfStep = 0.5 * 10 ** -decimals(d);
      lo[i] = Math.max(0, d - halfStep) / 100;
      hi[i] = Math.min(100, d + halfStep) / 100;
    } else if (capped.has(i)) {
      hi[i] = ing.maxPercent! / 100;
    }
  });
  return { lo, hi };
}

function feasible(lo: number[], hi: number[], ordered: number[]): boolean {
  const orderedSet = new Set(ordered);
  let minSum = 0;
  let maxSum = 0;
  ordered.forEach((idx, k) => {
    const L = Math.max(...ordered.slice(k).map((j) => lo[j]));
    const U = Math.min(...ordered.slice(0, k + 1).map((j) => hi[j]));
    if (L > U + 1e-12) minSum = Infinity;
    minSum += L;
    maxSum += U;
  });
  lo.forEach((l, i) => {
    if (!orderedSet.has(i)) {
      minSum += l;
      maxSum += hi[i];
    }
  });
  return minSum <= 1 + 1e-9 && maxSum >= 1 - 1e-9;
}

/** The reader's typical shares (declared ones as printed), with gaps filled by a decaying guess, summing to 1. */
function priorShares(ingredients: LabelIngredient[]): number[] {
  const given = ingredients.map((ing) => ing.declaredPercent ?? ing.typicalPercent);
  const known = given.reduce<number>((a, g) => a + (g ?? 0), 0);
  const missing = given.filter((g) => g === undefined).length;
  let remaining = Math.max(100 - known, missing * 0.5);
  const fill = given.map((g) => {
    if (g !== undefined) return g;
    const share = remaining / 2;
    remaining -= share;
    return share;
  });
  return normalise(fill.map((g) => g / 100));
}

/** Projection onto {sum = 1, s >= 0} ∩ box ∩ {non-increasing along `ordered`}. */
function dykstra(x0: number[], lo: number[], hi: number[], ordered: number[]): number[] {
  let x = x0.slice();
  const n = x.length;
  let p = new Array(n).fill(0);
  let q = new Array(n).fill(0);
  let r = new Array(n).fill(0);
  for (let cycle = 0; cycle < 300; cycle++) {
    const a = projectSimplex(x.map((xi, i) => xi + p[i]));
    p = x.map((xi, i) => xi + p[i] - a[i]);
    const b = a.map((ai, i) => clamp(ai + q[i], lo[i], hi[i]));
    q = a.map((ai, i) => ai + q[i] - b[i]);
    const c = projectNonIncreasing(b.map((bi, i) => bi + r[i]), ordered);
    r = b.map((bi, i) => bi + r[i] - c[i]);
    const change = Math.max(...c.map((ci, i) => Math.abs(ci - x[i])));
    x = c;
    if (change < 1e-12) break;
  }
  return x;
}

function projectSimplex(y: number[]): number[] {
  const u = [...y].sort((a, b) => b - a);
  let cumulative = 0;
  let theta = 0;
  for (let i = 0; i < u.length; i++) {
    cumulative += u[i];
    const candidate = (cumulative - 1) / (i + 1);
    if (u[i] - candidate > 0) theta = candidate;
  }
  return y.map((yi) => Math.max(0, yi - theta));
}

/** Pool-adjacent-violators: closest non-increasing sequence over the `ordered` positions. */
function projectNonIncreasing(y: number[], ordered: number[]): number[] {
  const blocks: { sum: number; count: number }[] = [];
  for (const idx of ordered) {
    blocks.push({ sum: y[idx], count: 1 });
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const prev = blocks[blocks.length - 2];
      if (last.sum / last.count <= prev.sum / prev.count) break;
      prev.sum += last.sum;
      prev.count += last.count;
      blocks.pop();
    }
  }
  const out = y.slice();
  let k = 0;
  for (const block of blocks) {
    const mean = block.sum / block.count;
    for (let j = 0; j < block.count; j++) out[ordered[k++]] = mean;
  }
  return out;
}

/** Largest eigenvalue of RᵀWR by power iteration. */
function largestEigen(R: number[][], w: number[], n: number): number {
  if (!R.length) return 0;
  let x = new Array(n).fill(1 / Math.sqrt(n));
  let lambda = 0;
  for (let it = 0; it < 100; it++) {
    const Rx = R.map((row) => dot(row, x));
    const y = new Array(n).fill(0);
    R.forEach((row, k) => row.forEach((rik, i) => (y[i] += rik * w[k] * Rx[k])));
    const norm = Math.sqrt(dot(y, y));
    if (norm === 0) return 0;
    lambda = norm;
    x = y.map((yi) => yi / norm);
  }
  return lambda;
}

const dot = (a: number[], b: number[]) => a.reduce((s, ai, i) => s + ai * b[i], 0);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const decimals = (x: number) => (Number.isInteger(x) ? 0 : (x.toString().split(".")[1]?.length ?? 0));

function normalise(xs: number[]): number[] {
  const total = xs.reduce((a, b) => a + b, 0);
  return total > 0 ? xs.map((x) => x / total) : xs.map(() => 1 / xs.length);
}
