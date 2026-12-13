import type { ContainerShapeChoice } from "./container-shape";
import type { Precision } from "./precision";
// Domain types for the Scan Processor. Vocabulary follows GLOSSARY.md.

/** Grams (or kcal for energy) per 100g, for each nutrient we track. */
export type Composition = {
  water?: number;
  fat?: number;
  /** Total carbohydrate, including sugars. */
  carbs?: number;
  sugars?: number;
  protein?: number;
  fibre?: number;
  salt?: number;
};

export type Packaging = "can" | "bottle" | "tube" | "tub" | "jar" | "bag" | "carton" | "box" | "other";

/** One ingredient as the Label Reader saw it, plus the reference data it proposed. */
export type LabelIngredient = {
  name: string;
  /** Percentage printed on the label (QUID), e.g. 13 for "hazelnuts (13%)". */
  declaredPercent?: number;
  /** Upper limit stated by the label, e.g. 2 for "contains 2% or less of". */
  maxPercent?: number;
  /** Ingredients in a "less than X%" group may appear in any order. */
  inAnyOrder?: boolean;
  /** A single whole food (milk, potato) rather than a processed ingredient. */
  wholeFood?: boolean;
  /** A food additive (emulsifier, flavouring, colour, preservative, thickener, sweetener…), used in tiny amounts. */
  additive?: boolean;
  /** Typical composition of this ingredient, per 100g. */
  reference: Composition;
  /** The reader's guess at this ingredient's share, used as the solver's starting point. */
  typicalPercent?: number;
};

/** The nutrition panel exactly as printed: values per 100g or per serving. */
export type NutritionPanel = {
  per: { kind: "100g" } | { kind: "serving"; grams: number };
  energyKcal?: number;
  fat?: number;
  saturates?: number;
  carbs?: number;
  sugars?: number;
  protein?: number;
  fibre?: number;
  salt?: number;
  sodiumMg?: number;
};

export type TwinProposal =
  | { kind: "promised"; name: string; ingredient: string }
  | { kind: "homemade"; name: string }
  | { kind: "none" };

/** Everything the Label Reader extracted from a Scan's photos (translated to English). */
export type LabelReading = {
  productName: string;
  /** Completes "IT'S ONLY ___", e.g. "a potato chip", "ranch". */
  productKind: string;
  packaging: Packaging;
  /** The clear container to draw the Reveal in. Missing means guessed from packaging or product type. */
  containerShape?: ContainerShapeChoice;
  netWeightGrams?: number;
  servingGrams?: number;
  ingredients: LabelIngredient[];
  nutrition?: NutritionPanel;
  twin: TwinProposal;
};

export type PhotoRef = string;
export type ScanPhotos = { ingredients: PhotoRef; nutrition?: PhotoRef; front?: PhotoRef };

export type ReadResult = { kind: "reading"; reading: LabelReading } | { kind: "retake"; reason: string };

// ---- Adapters (production: Gemini, Redis, Blob; tests: fakes) ----

export interface LabelReader {
  read(photos: ScanPhotos): Promise<ReadResult>;
}

export interface Narrator {
  narrate(facts: NarrationFacts): Promise<string>;
}

export interface CardRenderer {
  render(reveal: Reveal, frontPhoto?: PhotoRef): Promise<ShareCards>;
}

export interface RevealStore {
  save(reveal: Reveal): Promise<void>;
}

export interface PhotoStore {
  delete(refs: PhotoRef[]): Promise<void>;
}

// ---- Output ----

export type Confidence = "high" | "medium" | "low";

export type EstimatedIngredient = {
  name: string;
  percent: number;
  declared: boolean;
  confidence: Confidence;
  /** Plain-language explanation of how the share was estimated. */
  reasons: string[];
  /** Plausible Range in percent: what the label's facts allow. Missing on Reveals saved before ranges existed. */
  range?: { min: number; max: number };
  /** How firmly the label pins the share down. Missing means exact (Reveals saved before precision existed). */
  precision?: Precision;
};

/** What a Layer looks like it's made of, so the container can be drawn (and later textured) to match. */
export type Material =
  | "oil"
  | "water"
  | "sugar"
  | "salt"
  | "starch"
  | "protein"
  | "fibre"
  | "cocoa"
  | "dairy"
  | "nut"
  | "mineral"
  | "additive"
  | "mixed";

export type Layer = {
  label: string;
  percent: number;
  ingredientNames: string[];
  material: Material;
  /** "approximate" shares are shown with "~". Missing means exact. */
  precision?: "exact" | "approximate";
  /** Look-alike Ingredients shown as one Layer because the label can't separate them. */
  merged?: boolean;
};

export type NutrientProfile = {
  per100g: Required<Omit<Composition, "water">> & { energyKcal: number };
  source: "label" | "estimated";
};

export type FamiliarComparison = {
  nutrient: "sugars" | "salt" | "fat" | "energy";
  amount: number;
  unit: "g" | "kcal";
  count: number;
  thing: string;
};

export type ShareCards = { portraitUrl: string; storyUrl: string };

export type Reveal = {
  id: string;
  createdAt: string;
  product: {
    name: string;
    kind: string;
    packaging: Packaging;
    /** Missing on Reveals saved before Container Shapes existed: derive it from packaging. */
    containerShape?: ContainerShapeChoice;
    netWeightGrams?: number;
    servingGrams?: number;
  };
  breakdown: {
    /** "composition" when the product is essentially one whole food (milk, potato). */
    kind: "ingredients" | "composition";
    ingredients: EstimatedIngredient[];
    layers: Layer[];
    confidence: Confidence;
    notes: string[];
  };
  nutrients: NutrientProfile | null;
  comparisons: { wholePack: FamiliarComparison[] | null; perServing: FamiliarComparison[] | null };
  twin:
    | {
        kind: "promised";
        name: string;
        promisedIngredient: string;
        promisedPercent: number;
        /** "approximate" when the label can't pin the promised ingredient down. Missing means exact. */
        promisedPrecision?: "exact" | "approximate";
      }
    | { kind: "homemade"; name: string }
    | null;
  summary: { text: string; source: "narrator" | "template" };
  shareCards: ShareCards | null;
};

export type NarrationFacts = Pick<Reveal, "product" | "nutrients" | "comparisons" | "twin"> & {
  layers: Layer[];
  confidence: Confidence;
};

export type ScanProgress =
  | { state: "reading" }
  | { state: "solving" }
  | { state: "layer"; index: number; layer: Layer }
  | { state: "narrating" }
  | { state: "rendering" }
  | { state: "done"; revealId: string }
  | { state: "needs_retake"; reason: string };

export type ScanResult = { kind: "reveal"; reveal: Reveal } | { kind: "retake"; reason: string };

export type ScanDeps = {
  reader: LabelReader;
  narrator: Narrator;
  renderer: CardRenderer;
  reveals: RevealStore;
  photos: PhotoStore;
  newId: () => string;
  now: () => Date;
  onProgress?: (progress: ScanProgress) => void | Promise<void>;
};
