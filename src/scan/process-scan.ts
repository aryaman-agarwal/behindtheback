import { guessShape } from "./container-shape";
import { formatShare } from "./format";
import { familiarComparisons, nutrientProfile, round, targetsFromPanel } from "./nutrition";
import { BIG_LAYER_PERCENT, LOOK_ALIKE_DISTANCE, MERGE_MIN_PERCENT, displayPrecision, precisionOf } from "./precision";
import { FIT_NUTRIENTS, referenceValue, shareRange, solveShares, type FitNutrient, type SolveResult, type Targets } from "./solver";
import type {
  Confidence,
  EstimatedIngredient,
  Composition,
  LabelIngredient,
  LabelReading,
  Layer,
  Material,
  NarrationFacts,
  NutrientProfile,
  Reveal,
  ScanDeps,
  ScanPhotos,
  ScanResult,
  ShareCards,
} from "./types";

const MAX_OWN_LAYERS = 5;

/**
 * Turn a Scan's photos into a Reveal: Read → Solve → Narrate → Render.
 * Returns a retake reason instead if the label can't be read. Raw photos are always deleted at the end.
 */
export async function processScan(photos: ScanPhotos, deps: ScanDeps): Promise<ScanResult> {
  const progress = async (p: Parameters<NonNullable<ScanDeps["onProgress"]>>[0]) => deps.onProgress?.(p);
  try {
    await progress({ state: "reading" });
    const read = await deps.reader.read(photos);
    if (read.kind === "retake") {
      await progress({ state: "needs_retake", reason: read.reason });
      return { kind: "retake", reason: read.reason };
    }
    const reading = read.reading;

    await progress({ state: "solving" });
    const targets = reading.nutrition ? targetsFromPanel(reading.nutrition) : null;
    const solved = solveShares(reading.ingredients, targets);
    const estimated = estimatedIngredients(reading, solved, targets);
    const merges = lookAlikeMerges(reading, estimated);
    const ingredients = explainLookAlikes(reading, estimated, merges);
    const nutrients = nutrientProfile(reading.nutrition, reading.ingredients, solved.shares);
    const composition = isWholeFood(reading, solved.shares);
    const layers = composition ? compositionLayers(reading, nutrients) : ingredientLayers(reading, ingredients, solved, merges);
    for (const [index, layer] of layers.entries()) await progress({ state: "layer", index, layer });

    const { confidence: labelConfidence, notes: labelNotes } = overallConfidence(solved, targets);
    const confidence = badge(labelConfidence, layers);
    const notes = [...labelNotes, ...layers.filter((l) => l.merged).map(mergeNote)];
    if (layers.some((l) => l.precision === "approximate" && !l.merged)) {
      notes.push("Shares marked ~ are approximate: the label narrows them down but can't pin them exactly.");
    }
    const draft: Omit<Reveal, "summary" | "shareCards"> = {
      id: deps.newId(),
      createdAt: deps.now().toISOString(),
      product: {
        name: reading.productName,
        kind: reading.productKind,
        packaging: reading.packaging,
        containerShape: reading.containerShape ?? guessShape(reading.productKind, reading.packaging),
        netWeightGrams: reading.netWeightGrams,
        servingGrams: reading.servingGrams,
      },
      breakdown: { kind: composition ? "composition" : "ingredients", ingredients, layers, confidence, notes },
      nutrients,
      comparisons: {
        wholePack: familiarComparisons(nutrients.per100g, reading.netWeightGrams),
        perServing: familiarComparisons(nutrients.per100g, reading.servingGrams),
      },
      twin: twinFor(reading, ingredients),
    };

    await progress({ state: "narrating" });
    const facts: NarrationFacts = { ...draft, layers, confidence };
    const summary = await deps.narrator
      .narrate(facts)
      .then((text) => ({ text, source: "narrator" as const }))
      .catch(() => ({ text: templateSummary(facts), source: "template" as const }));

    await progress({ state: "rendering" });
    const withoutCards: Reveal = { ...draft, summary, shareCards: null };
    const shareCards: ShareCards | null = await deps.renderer.render(withoutCards, photos.front).catch(() => null);
    const reveal: Reveal = { ...withoutCards, shareCards };

    await deps.reveals.save(reveal);
    await progress({ state: "done", revealId: reveal.id });
    return { kind: "reveal", reveal };
  } finally {
    await deps.photos.delete(Object.values(photos).filter((p): p is string => Boolean(p)));
  }
}

function estimatedIngredients(reading: LabelReading, solved: SolveResult, targets: Targets | null): EstimatedIngredient[] {
  const percents = roundToHundred(solved.shares.map((s) => s * 100), 2);
  const { confidence: overall } = overallConfidence(solved, targets);
  const orderedNames: string[] = [];
  return reading.ingredients.map((ing, i) => {
    const reasons: string[] = [];
    const declaredKept = ing.declaredPercent !== undefined && !solved.droppedDeclared.includes(i);
    if (declaredKept) reasons.push(`Declared on the label as ${ing.declaredPercent}%.`);
    if (solved.droppedDeclared.includes(i)) {
      reasons.push(`The label says ${ing.declaredPercent}%, but that doesn't fit its other figures, so this is our estimate.`);
    }
    const range = {
      min: Math.min(percents[i], Math.floor(solved.ranges[i].min * 1000) / 10),
      max: Math.max(percents[i], Math.ceil(solved.ranges[i].max * 1000) / 10),
    };
    const precision = precisionOf(range, declaredKept);
    if (precision === "exact") for (const k of solved.drivers[i]) reasons.push(driverReason(k, targets![k]!.value));
    if (!ing.inAnyOrder) {
      const position = orderedNames.length;
      if (!declaredKept) {
        reasons.push(
          position === 0
            ? "Listed first, so it's the largest ingredient."
            : `Listed ${ordinal(position + 1)}, so there's no more of it than of ${orderedNames[position - 1].toLowerCase()}.`,
        );
      }
      orderedNames.push(ing.name);
    }
    if (ing.maxPercent !== undefined && !solved.droppedMax.includes(i)) reasons.push(`The label puts it under ${ing.maxPercent}%.`);
    if (!declaredKept && solved.drivers[i].length === 0 && ing.typicalPercent !== undefined) {
      reasons.push(`Typical recipes use about ${ing.typicalPercent}%.`);
    }

    const confidence: Confidence = declaredKept
      ? "high"
      : overall === "low"
        ? "low"
        : precision === "exact" && overall === "high"
          ? "high"
          : "medium";
    return { name: ing.name, percent: percents[i], declared: declaredKept, confidence, reasons, range, precision };
  });
}

function driverReason(k: FitNutrient, value: number): string {
  const grams = value >= 10 ? Math.round(value) : round(value, 1);
  return k === "water"
    ? `The label's figures leave about ${grams}g per 100g that must be water, and most of it comes from this.`
    : `The label's ${grams}g of ${k === "carbs" ? "carbohydrate" : k} per 100g comes mostly from this.`;
}

function overallConfidence(solved: SolveResult, targets: Targets | null): { confidence: Confidence; notes: string[] } {
  const notes: string[] = [];
  if (solved.droppedDeclared.length || solved.droppedMax.length) {
    notes.push("The label's percentages don't add up, so we treated some of them as estimates.");
  }
  if (solved.worstMisfit !== null && solved.worstMisfit > 4) {
    notes.push("The label's nutrition figures don't quite match its ingredients, so treat these shares as rough.");
  }
  if (!targets) notes.push("No nutrition panel was photographed, so these shares rest on the ingredient order alone.");
  const confidence: Confidence =
    solved.droppedDeclared.length || solved.droppedMax.length || (solved.worstMisfit ?? 0) > 4 ? "low" : !targets ? "medium" : "high";
  return { confidence, notes };
}

/** High only when every big Layer is pinned down by the label; an approximate or merged big Layer makes it medium. */
function badge(label: Confidence, layers: Layer[]): Confidence {
  if (label !== "high") return label;
  const unsure = layers.some((l) => l.percent >= BIG_LAYER_PERCENT && (l.precision === "approximate" || l.merged));
  return unsure ? "medium" : "high";
}

/** Main-list ingredients get their own layer (up to five). Everything else, including "less than X%" groups, shares one. */
function ingredientLayers(reading: LabelReading, ingredients: EstimatedIngredient[], solved: SolveResult, merges: number[][]): Layer[] {
  const layers: Layer[] = [];
  const rest: EstimatedIngredient[] = [];
  const mergedAt = new Map(merges.map((run) => [run[0], run]));
  const inMerge = new Set(merges.flat());
  ingredients.forEach((ing, i) => {
    const run = mergedAt.get(i);
    if (inMerge.has(i) && !run) return;
    if (reading.ingredients[i].inAnyOrder || layers.length >= MAX_OWN_LAYERS) {
      rest.push(...(run ?? [i]).map((j) => ingredients[j]));
      return;
    }
    const material = materialFor(reading.ingredients[i].name, reading.ingredients[i].reference);
    if (!run) {
      layers.push({ label: ing.name, percent: ing.percent, ingredientNames: [ing.name], material, precision: displayPrecision(ing.precision) });
      return;
    }
    const percent = round(run.reduce((s, j) => s + ingredients[j].percent, 0), 2);
    const range = shareRange(solved.facts, run);
    layers.push({
      label: `${ing.name} & ${FAMILY[material]}`,
      percent,
      ingredientNames: run.map((j) => ingredients[j].name),
      material,
      precision: displayPrecision(precisionOf({ min: Math.min(percent, range.min * 100), max: Math.max(percent, range.max * 100) })),
      merged: true,
    });
  });
  if (rest.length) {
    const names = rest.map((r) => r.name);
    const pair = names.length === 2 ? `${names[0]} & ${names[1].toLowerCase()}` : `${names[0]}, ${names[1]?.toLowerCase()} + more`;
    const label = names.length === 1 ? names[0] : pair.length <= 28 ? pair : `${names[0]} + more`;
    const percent = round(rest.reduce((s, r) => s + r.percent, 0), 2);
    const indices = rest.map((r) => ingredients.indexOf(r));
    const range = shareRange(solved.facts, indices);
    const precision = displayPrecision(precisionOf({ min: Math.min(percent, range.min * 100), max: Math.max(percent, range.max * 100) }));
    layers.push({ label, percent, ingredientNames: names, material: "mixed", precision });
  }
  return layers;
}

/** The family word a merged Layer is named with ("Dried potatoes & starches"). Only these Materials merge. */
const FAMILY: Partial<Record<Material, string>> = {
  starch: "starches",
  sugar: "sugars",
  oil: "oils",
  dairy: "dairy",
  protein: "proteins",
  nut: "nuts",
  fibre: "fibres",
  cocoa: "cocoa",
};

function lookAlike(a: LabelIngredient, b: LabelIngredient): boolean {
  const material = materialFor(a.name, a.reference);
  if (!FAMILY[material] || material !== materialFor(b.name, b.reference)) return false;
  const distance = FIT_NUTRIENTS.reduce((s, k) => s + Math.abs(referenceValue(a.reference, k) - referenceValue(b.reference, k)), 0);
  return distance <= LOOK_ALIKE_DISTANCE;
}

/**
 * Runs of neighbouring Look-alike Ingredients the label can't separate: each run becomes one Layer.
 * Only ingredients of 5% or more that the label doesn't pin down take part, and a run needs one whose range is unknowable.
 */
function lookAlikeMerges(reading: LabelReading, ingredients: EstimatedIngredient[]): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  const flush = () => {
    if (run.length >= 2 && run.some((i) => ingredients[i].precision === "unknowable")) runs.push(run);
    run = [];
  };
  ingredients.forEach((ing, i) => {
    const source = reading.ingredients[i];
    const eligible = !source.inAnyOrder && !ing.declared && ing.percent >= MERGE_MIN_PERCENT && ing.precision !== "exact";
    if (!eligible) return flush();
    if (run.length && !lookAlike(reading.ingredients[run[0]], source)) flush();
    run.push(i);
  });
  flush();
  return runs;
}

/** Says which ingredients the label can't tell apart, and that a merged Layer's split comes from typical recipes. */
function explainLookAlikes(reading: LabelReading, ingredients: EstimatedIngredient[], merges: number[][]): EstimatedIngredient[] {
  return ingredients.map((ing, i) => {
    if (ing.precision === "exact" || ing.precision === undefined) return ing;
    const run = merges.find((r) => r.includes(i));
    const others = run
      ? run.filter((j) => j !== i)
      : reading.ingredients.flatMap((other, j) => (j !== i && !ingredients[j].declared && lookAlike(reading.ingredients[i], other) ? [j] : []));
    if (!others.length) return ing;
    const names = others.map((j) => ingredients[j].name.toLowerCase());
    const shown = names.length > 3 ? [...names.slice(0, 3), "others"] : names;
    const list = shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}` : shown[0];
    const reasons = [...ing.reasons, `The label can't tell this apart from ${list}: they have almost the same nutrition.`];
    if (run) reasons.push("How they divide between them is estimated from typical recipes.");
    return { ...ing, reasons };
  });
}

function mergeNote(layer: Layer): string {
  return `${layer.label}: the label pins down ${formatShare(layer.percent, layer.precision)} together, but not how it divides between ${layer.ingredientNames.map((n) => n.toLowerCase()).join(", ")}.`;
}

function isWholeFood(reading: LabelReading, shares: number[]): boolean {
  return Boolean(reading.ingredients[0]?.wholeFood) && shares[0] >= 0.95;
}

/** For a single whole food, the layers are what it's made of: water, carbs, fat, protein, fibre, minerals. */
function compositionLayers(reading: LabelReading, nutrients: NutrientProfile): Layer[] {
  const ref = reading.ingredients[0].reference;
  const p = nutrients.per100g;
  const refMinerals = Math.max(
    0,
    100 - (["water", "fat", "carbs", "protein", "fibre", "salt"] as const).reduce((s, k) => s + (ref[k] ?? 0), 0),
  );
  const carbsLabel = p.carbs > 0 && p.sugars >= 0.8 * p.carbs ? "Sugars" : "Starch & carbs";
  const parts: [string, number][] = [
    [carbsLabel, p.carbs],
    ["Fat", p.fat],
    ["Protein", p.protein],
    ["Fibre", p.fibre],
  ];
  let minerals = refMinerals + p.salt;
  const water = Math.max(0, 100 - parts.reduce((s, [, v]) => s + v, 0) - minerals);
  const kept = parts.filter(([, v]) => {
    if (v >= 0.5) return true;
    minerals += v;
    return false;
  });
  const values = roundToHundred([water, ...kept.map(([, v]) => v), minerals], 2);
  const labels = ["Water", ...kept.map(([l]) => l), "Minerals & more"];
  const materials: Record<string, Material> = {
    Water: "water",
    Sugars: "sugar",
    "Starch & carbs": "starch",
    Fat: "oil",
    Protein: "protein",
    Fibre: "fibre",
    "Minerals & more": "mineral",
  };
  return labels.map((label, i) => ({ label, percent: values[i], ingredientNames: [], material: materials[label], precision: "exact" as const }));
}

/** Guess what an ingredient looks like from its name and composition. */
export function materialFor(name: string, ref: Composition): Material {
  const n = name.toLowerCase();
  if (/cocoa|chocolate|caramel|coffee/.test(n)) return "cocoa";
  if (/nut|almond|peanut|cashew|pistachio/.test(n)) return "nut";
  if (/milk|cream|butter|cheese|yog/.test(n) && (ref.fat ?? 0) < 80) return "dairy";
  if ((ref.fat ?? 0) >= 80) return "oil";
  if ((ref.salt ?? 0) >= 80) return "salt";
  if ((ref.sugars ?? 0) >= 80) return "sugar";
  if ((ref.water ?? 0) >= 80) return "water";
  if ((ref.protein ?? 0) >= 30) return "protein";
  if ((ref.fibre ?? 0) >= 25) return "fibre";
  if ((ref.carbs ?? 0) >= 50) return "starch";
  return "additive";
}

function twinFor(reading: LabelReading, ingredients: EstimatedIngredient[]): Reveal["twin"] {
  const twin = reading.twin;
  if (twin.kind === "none") return null;
  if (twin.kind === "homemade") return { kind: "homemade", name: twin.name };
  const match = ingredients.find((i) => i.name.toLowerCase() === twin.ingredient.toLowerCase());
  if (!match) return { kind: "homemade", name: twin.name };
  return {
    kind: "promised",
    name: twin.name,
    promisedIngredient: match.name,
    promisedPercent: match.percent,
    promisedPrecision: displayPrecision(match.precision),
  };
}

export function templateSummary(facts: NarrationFacts): string {
  const [first, second] = facts.layers;
  const pct = (l: Layer) => `${formatShare(l.percent, l.precision)} ${l.label.toLowerCase()}`;
  let text = `It's only ${facts.product.kind}: ${pct(first)}${second ? ` and ${pct(second)}` : ""}.`;
  if (facts.twin?.kind === "promised" && facts.twin.promisedPercent < 50) {
    text += ` The ${facts.twin.promisedIngredient.toLowerCase()} on the front? ${formatShare(facts.twin.promisedPercent, facts.twin.promisedPrecision)}.`;
  }
  return text;
}

/** Round to `dp` decimals while keeping the total at exactly 100 (largest remainder). */
function roundToHundred(values: number[], dp: number): number[] {
  const unit = 10 ** dp;
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const scaled = values.map((v) => (v / total) * 100 * unit);
  const floored = scaled.map(Math.floor);
  let short = 100 * unit - floored.reduce((a, b) => a + b, 0);
  const order = scaled.map((v, i) => [v - floored[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (short <= 0) break;
    floored[i] += 1;
    short -= 1;
  }
  return floored.map((v) => v / unit);
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
