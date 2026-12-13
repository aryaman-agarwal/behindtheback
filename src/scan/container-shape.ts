import type { Packaging } from "./types";

/**
 * The library of clear containers a Reveal can be drawn in, each resembling a kind of real packaging
 * without any of its branding. Drawing them is a UI concern; the Label Reading only names one.
 */
export const CONTAINER_SHAPES = [
  "squat-jar",
  "tall-jar",
  "can",
  "slim-can",
  "pet-bottle",
  "glass-bottle",
  "squeeze-bottle",
  "crisp-tube",
  "milk-jug",
  "carton",
  "tub",
  "pouch",
  "bag",
  "box",
  "glass",
] as const;
export type ContainerShape = (typeof CONTAINER_SHAPES)[number];

/** Which shape a Reveal uses, and whether it was seen in a photo or guessed. */
export type ContainerShapeChoice = { shape: ContainerShape; seen: boolean };

export function isContainerShape(value: unknown): value is ContainerShape {
  return typeof value === "string" && (CONTAINER_SHAPES as readonly string[]).includes(value);
}

/** The usual container for a kind of product, when no photo shows it. Checked in order; the first match wins. */
const BY_KIND: [RegExp, ContainerShape][] = [
  [/spread|jam|marmalade|honey|nut butter|peanut butter|pesto|salsa|pickle/, "squat-jar"],
  [/baby food|puree|smoothie pouch/, "pouch"],
  [/ketchup|mayo|mustard|dressing|sauce|syrup/, "squeeze-bottle"],
  [/cola|soda|soft drink|energy drink|tonic|lemonade|beer|seltzer/, "can"],
  [/creamer|juice|water|iced tea|sports drink|drinking yog|kefir|milkshake/, "pet-bottle"],
  [/milk/, "milk-jug"],
  [/oil|vinegar|wine|spirit/, "glass-bottle"],
  [/stacked|crisps in a tube/, "crisp-tube"],
  [/crisp|chip|popcorn|pretzel|sweets|candy|gumm|jerky|trail mix|nuts/, "bag"],
  [/yog|ice cream|margarine|cream cheese|hummus|dip|tub/, "tub"],
  [/cereal|cracker|biscuit|cookie|granola|bar|pasta|rice|mix|tea/, "box"],
  [/soup|stock|broth|plant milk|oat drink|carton/, "carton"],
];

export function shapeForProductKind(kind: string): ContainerShape | null {
  const k = kind.toLowerCase();
  return BY_KIND.find(([pattern]) => pattern.test(k))?.[1] ?? null;
}

const FROM_PACKAGING: Record<Packaging, ContainerShape> = {
  can: "can",
  bottle: "pet-bottle",
  tube: "crisp-tube",
  tub: "tub",
  jar: "squat-jar",
  bag: "bag",
  carton: "carton",
  box: "box",
  other: "glass",
};

export function shapeForPackaging(packaging: Packaging): ContainerShape {
  return FROM_PACKAGING[packaging];
}

const TO_PACKAGING: Record<ContainerShape, Packaging> = {
  "squat-jar": "jar",
  "tall-jar": "jar",
  can: "can",
  "slim-can": "can",
  "pet-bottle": "bottle",
  "glass-bottle": "bottle",
  "squeeze-bottle": "bottle",
  "crisp-tube": "tube",
  "milk-jug": "bottle",
  carton: "carton",
  tub: "tub",
  pouch: "bag",
  bag: "bag",
  box: "box",
  glass: "other",
};

export function packagingForShape(shape: ContainerShape): Packaging {
  return TO_PACKAGING[shape];
}

/** A guessed shape: from the packaging if it's known, otherwise from the product type, otherwise a plain glass. */
export function guessShape(kind: string, packaging: Packaging): ContainerShapeChoice {
  const shape = packaging !== "other" ? shapeForPackaging(packaging) : (shapeForProductKind(kind) ?? "glass");
  return { shape, seen: false };
}
