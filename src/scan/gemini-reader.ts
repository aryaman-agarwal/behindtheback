import { CONTAINER_SHAPES, guessShape, isContainerShape, packagingForShape } from "./container-shape";
import { ThinkingLevel } from "@google/genai";
import { gemini } from "./gemini";
import type {
  Composition,
  LabelIngredient,
  LabelReader,
  LabelReading,
  NutritionPanel,
  Packaging,
  PhotoRef,
  ReadResult,
  ScanPhotos,
  TwinProposal,
} from "./types";

export const READ_MODEL = process.env.GEMINI_READ_MODEL ?? "gemini-3.1-pro-preview";
/** Reading a label is transcription plus a little food knowledge; low thinking keeps a Scan near 20s. */
const READ_THINKING = ThinkingLevel.LOW;

const PACKAGING: Packaging[] = ["can", "bottle", "tube", "tub", "jar", "bag", "carton", "box", "other"];
const COMPOSITION_KEYS = ["water", "fat", "carbs", "sugars", "protein", "fibre", "salt"] as const;

const grams = { type: "number", minimum: 0, maximum: 100 } as const;
const composition = {
  type: "object",
  properties: Object.fromEntries(COMPOSITION_KEYS.map((k) => [k, grams])),
  required: [...COMPOSITION_KEYS],
};

/** Structured output schema: the solver's inputs, plus a retake reason when the photo can't be read. */
export const readingSchema = {
  type: "object",
  properties: {
    readable: { type: "boolean" },
    retakeReason: { type: "string", description: "Why the photos can't be read, written to the shopper. Only when readable is false." },
    productName: { type: "string" },
    productKind: { type: "string" },
    packaging: { type: "string", enum: PACKAGING },
    containerShape: { type: "string", enum: [...CONTAINER_SHAPES] },
    containerShapeSeen: { type: "boolean" },
    netWeightGrams: { type: "number" },
    servingGrams: { type: "number" },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          declaredPercent: { type: "number" },
          maxPercent: { type: "number" },
          inAnyOrder: { type: "boolean" },
          wholeFood: { type: "boolean" },
          additive: { type: "boolean" },
          typicalPercent: { type: "number" },
          reference: composition,
        },
        required: ["name", "reference", "typicalPercent"],
      },
    },
    nutrition: {
      type: "object",
      properties: {
        per: { type: "string", enum: ["100g", "serving"] },
        servingGrams: { type: "number" },
        energyKcal: { type: "number" },
        fat: { type: "number" },
        saturates: { type: "number" },
        carbs: { type: "number" },
        sugars: { type: "number" },
        protein: { type: "number" },
        fibre: { type: "number" },
        salt: { type: "number" },
        sodiumMg: { type: "number" },
      },
      required: ["per"],
    },
    twin: {
      type: "object",
      properties: {
        kind: { type: "string", enum: ["promised", "homemade", "none"] },
        name: { type: "string" },
        ingredient: { type: "string" },
      },
      required: ["kind"],
    },
  },
  required: ["readable"],
};

export const READ_PROMPT = `You read food packaging for "Behind the Back", which shows what a packaged food is really made of.
The photos are: an ingredients list (always), and optionally a nutrition panel and the front of the pack.
Labels can be in any language: translate everything you return into plain English.

If the ingredients list can't be read (blurry, cut off, glare, not a food label), set readable to false and give a short, friendly retakeReason, e.g. "The ingredients list is cut off on the right. Try again with the whole list in the frame." Otherwise set readable to true and fill in:

- productName: brand and product as printed, e.g. "Pringles Original".
- productKind: completes the sentence "IT'S ONLY ___". Lower case, plain and slightly deflating, with "a"/"an" for countable things: "a potato chip", "ranch", "hazelnut spread", "fizzy water", "a chocolate bar".
- packaging: the container it comes in.
- containerShape: the closest of these clear container shapes to its real pack: squat-jar (spreads), tall-jar, can (standard drink can), slim-can, pet-bottle (plastic drink bottle), glass-bottle, squeeze-bottle (sauces), crisp-tube (stacked crisps), milk-jug, carton, tub, pouch, bag, box, glass. containerShapeSeen: true when a photo shows the pack's shape, false when you're guessing from the kind of product.
- netWeightGrams / servingGrams: as printed (ml counts as grams for drinks). Omit when not visible.
- ingredients: every top-level ingredient in label order. Keep compound ingredients as one entry, e.g. "milk chocolate (sugar, cocoa butter…)" becomes "Milk chocolate". name is the short ingredient name in sentence case, without its bracketed sub-ingredients or percentage: "Vegetable oil", not "Vegetable oil (corn, sunflower)".
  - declaredPercent: only when the label prints a percentage for that ingredient (e.g. "hazelnuts 13%").
  - maxPercent and inAnyOrder: for ingredients after phrases like "contains 2% or less of", set maxPercent to that number and inAnyOrder to true.
  - wholeFood: true only for a single unprocessed food (milk, potato, an apple), not for flours, oils, sugars or blends.
  - additive: true for food additives used in tiny amounts: emulsifiers, flavourings, colours, preservatives, acids and acidity regulators, thickeners and gums, sweeteners, antioxidants, raising agents, caffeine, added vitamins and minerals. Not for salt, sugars, starches, maltodextrin or oils.
  - reference: the typical composition of this ingredient per 100g, in grams of water, fat, carbs (total, including sugars), sugars, protein, fibre and salt. Use standard food-composition values for the ingredient as it goes into the recipe (e.g. dried potato flakes, not fresh potato; skimmed milk powder, not milk). Additives and flavourings at tiny amounts can be all zeros except what they really contain.
  - typicalPercent: your best estimate of this ingredient's share of the product by weight, in percent, from typical recipes for this kind of product. These must follow label order (non-increasing) and add up to about 100.
- nutrition: copy the panel exactly as printed. Set per to "100g" when there is a per-100g (or per-100ml) column, otherwise "serving" with servingGrams. Omit nutrients that aren't printed; give salt or sodium (in mg) as printed. Omit nutrition entirely when there's no panel photo.
- twin: the Real Food Twin.
  - "promised" only when the product's name or the front-of-pack photo names a hero ingredient (e.g. hazelnut spread promises hazelnuts, strawberry yoghurt promises strawberries). name is the whole food ("Hazelnuts") and ingredient is that ingredient's name exactly as in your ingredients list.
  - "homemade" when there's no single hero but a simple homemade version exists (ranch → "Homemade ranch").
  - "none" for things like fizzy drinks, or when the product already is the whole food.

Never guess numbers that should be printed: omit them instead. Return only the JSON.`;

type Raw = Record<string, unknown>;

/** Turn the model's JSON into a LabelReading, or a retake when it can't be trusted. Pure, so it can be tested. */
export function parseReading(raw: unknown): ReadResult {
  const r = (raw ?? {}) as Raw;
  if (r.readable !== true) {
    return { kind: "retake", reason: text(r.retakeReason) ?? "We couldn't read that label. Try again closer, with the whole ingredients list in frame." };
  }
  const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : []).map(ingredient).filter((i) => i !== null);
  if (ingredients.length === 0) {
    return { kind: "retake", reason: "We couldn't find an ingredients list. Try again with the list in frame." };
  }
  const productKind = text(r.productKind)?.toLowerCase() ?? "food";
  const statedPackaging = PACKAGING.includes(r.packaging as Packaging) ? (r.packaging as Packaging) : "other";
  const containerShape = isContainerShape(r.containerShape)
    ? { shape: r.containerShape, seen: r.containerShapeSeen === true }
    : guessShape(productKind, statedPackaging);
  const reading: LabelReading = {
    productName: text(r.productName) ?? "Unnamed product",
    productKind,
    packaging: statedPackaging === "other" ? packagingForShape(containerShape.shape) : statedPackaging,
    containerShape,
    netWeightGrams: positive(r.netWeightGrams),
    servingGrams: positive(r.servingGrams),
    ingredients,
    nutrition: nutrition(r.nutrition),
    twin: twin(r.twin, ingredients),
  };
  return { kind: "reading", reading };
}

function ingredient(raw: unknown): LabelIngredient | null {
  const r = (raw ?? {}) as Raw;
  // Keep layer labels short: drop bracketed sub-ingredients and percentages, e.g. "Vegetable oil (corn, soy)".
  const name = text(text(r.name)?.replace(/\s*[([][^)\]]*[)\]]/g, ""));
  if (!name) return null;
  const ref = (r.reference ?? {}) as Raw;
  const reference: Composition = {};
  for (const k of COMPOSITION_KEYS) {
    const v = number(ref[k]);
    if (v !== undefined) reference[k] = Math.min(100, Math.max(0, v));
  }
  return {
    name,
    declaredPercent: percent(r.declaredPercent),
    maxPercent: percent(r.maxPercent),
    inAnyOrder: r.inAnyOrder === true || undefined,
    wholeFood: r.wholeFood === true || undefined,
    additive: r.additive === true || undefined,
    typicalPercent: percent(r.typicalPercent),
    reference,
  };
}

function nutrition(raw: unknown): NutritionPanel | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Raw;
  const servingGrams = positive(r.servingGrams);
  const per: NutritionPanel["per"] =
    r.per === "serving" && servingGrams ? { kind: "serving", grams: servingGrams } : { kind: "100g" };
  const panel: NutritionPanel = { per };
  for (const k of ["energyKcal", "fat", "saturates", "carbs", "sugars", "protein", "fibre", "salt", "sodiumMg"] as const) {
    const v = number(r[k]);
    if (v !== undefined && v >= 0) panel[k] = v;
  }
  const printed = Object.keys(panel).length > 1;
  return printed ? panel : undefined;
}

function twin(raw: unknown, ingredients: LabelIngredient[]): TwinProposal {
  const r = (raw ?? {}) as Raw;
  const name = text(r.name);
  if (r.kind === "promised" && name) {
    const wanted = text(r.ingredient)?.toLowerCase();
    const match = ingredients.find((i) => i.name.toLowerCase() === wanted) ?? ingredients.find((i) => wanted && i.name.toLowerCase().includes(wanted));
    return match ? { kind: "promised", name, ingredient: match.name } : { kind: "none" };
  }
  if (r.kind === "homemade" && name) return { kind: "homemade", name };
  return { kind: "none" };
}

const number = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const positive = (v: unknown) => {
  const n = number(v);
  return n !== undefined && n > 0 ? n : undefined;
};
const percent = (v: unknown) => {
  const n = number(v);
  return n !== undefined && n > 0 && n <= 100 ? n : undefined;
};
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

/** Production Label Reader: Gemini Pro with structured output. */
export function geminiLabelReader(
  loadPhoto: (ref: PhotoRef) => Promise<{ mimeType: string; base64: string }>,
  ai = gemini(),
): LabelReader {
  return {
    async read(photos: ScanPhotos): Promise<ReadResult> {
      const labelled: [string, PhotoRef | undefined][] = [
        ["Ingredients list:", photos.ingredients],
        ["Nutrition panel:", photos.nutrition],
        ["Front of pack:", photos.front],
      ];
      const parts = [];
      for (const [label, ref] of labelled) {
        if (!ref) continue;
        const photo = await loadPhoto(ref);
        parts.push({ text: label }, { inlineData: { mimeType: photo.mimeType, data: photo.base64 } });
      }
      parts.push({ text: READ_PROMPT });
      const response = await ai.models.generateContent({
        model: READ_MODEL,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: readingSchema,
          temperature: 0.2,
          thinkingConfig: { thinkingLevel: READ_THINKING },
        },
      });
      return parseReading(JSON.parse(response.text ?? "{}"));
    },
  };
}
