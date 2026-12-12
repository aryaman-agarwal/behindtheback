import type { LabelReading } from "@/scan/types";

/**
 * Showcase fixtures. `reading` is what the Label Reader returns for the product's photos: the label as printed,
 * plus the reference data and typical shares it proposed. `expectedLayers` is the hand-checked breakdown.
 * The reference set's numbers come from the "IT'S ONLY ___" posts, corrected where they contradict the printed label.
 * Nutella is worked out from its EU label.
 */
export type Fixture = {
  id: string;
  reading: LabelReading;
  /** Expected layers in order: the first ingredient (or component) each layer starts with, and its percent. */
  expectedLayers: { startsWith: string; percent: number }[];
  /** Percentages that must match exactly (declared on the label). */
  exact?: { name: string; percent: number }[];
};

const water = { water: 100 };
const oil = { fat: 100 };
const sugar = { carbs: 100, sugars: 100 };
const salt = { salt: 100 };
const additive = {}; // acids, flavourings, colours: no nutrients we track

export const pringles: Fixture = {
  id: "pringles-original",
  reading: {
    productName: "Pringles Original",
    productKind: "a potato chip",
    packaging: "tube",
    netWeightGrams: 147,
    servingGrams: 28,
    ingredients: [
      { name: "Dried potatoes", typicalPercent: 40, reference: { water: 6, fat: 0.4, carbs: 78, sugars: 3.4, protein: 8.3, fibre: 6.6, salt: 0.2 } },
      { name: "Vegetable oil", typicalPercent: 25, reference: oil },
      { name: "Corn flour", typicalPercent: 12, reference: { water: 11, fat: 1.4, carbs: 80, sugars: 0.6, protein: 6, fibre: 2 } },
      { name: "Cornstarch", typicalPercent: 10, reference: { water: 8, carbs: 91 } },
      { name: "Rice flour", typicalPercent: 6, reference: { water: 12, fat: 1.4, carbs: 80, protein: 6, fibre: 2.4 } },
      { name: "Maltodextrin", typicalPercent: 3, reference: { water: 5, carbs: 95, sugars: 4 } },
      { name: "Mono- and diglycerides", typicalPercent: 1.5, reference: oil },
      { name: "Salt", typicalPercent: 1.5, reference: salt },
      { name: "Wheat starch", typicalPercent: 1, reference: { water: 11, carbs: 88 } },
    ],
    nutrition: { per: { kind: "serving", grams: 28 }, energyKcal: 150, fat: 9, saturates: 2.5, carbs: 15, sugars: 0.5, protein: 1, fibre: 0.5, sodiumMg: 150 },
    twin: { kind: "promised", name: "A potato", ingredient: "Dried potatoes" },
  },
  expectedLayers: [
    { startsWith: "Dried potatoes", percent: 33 },
    { startsWith: "Vegetable oil", percent: 30 },
    { startsWith: "Corn flour", percent: 13 },
    { startsWith: "Cornstarch", percent: 11 },
    { startsWith: "Rice flour", percent: 7 },
    { startsWith: "Maltodextrin", percent: 6 },
  ],
};

const lessThan1 = (name: string, reference = additive, typicalPercent = 0.25) => ({
  name,
  maxPercent: 1,
  inAnyOrder: true,
  typicalPercent,
  reference,
});

export const ranch: Fixture = {
  id: "ranch",
  reading: {
    productName: "Ranch dressing",
    productKind: "ranch",
    packaging: "bottle",
    netWeightGrams: 473,
    servingGrams: 30,
    ingredients: [
      { name: "Vegetable oil", typicalPercent: 45, reference: oil },
      { name: "Water", typicalPercent: 30, reference: water },
      { name: "Buttermilk", typicalPercent: 15, reference: { water: 90, fat: 1, carbs: 4.8, sugars: 4.8, protein: 3.3, salt: 0.3 } },
      { name: "Sugar", typicalPercent: 3, reference: sugar },
      { name: "Salt", typicalPercent: 2, reference: salt },
      lessThan1("Dried garlic", { water: 6, carbs: 66, protein: 17, fibre: 9 }),
      lessThan1("Dried onion", { water: 5, carbs: 75, sugars: 7, protein: 9, fibre: 9 }),
      lessThan1("Vinegar", { water: 95, carbs: 1 }),
      lessThan1("Xanthan gum", { carbs: 80 }),
      lessThan1("Modified food starch", { water: 10, carbs: 90 }),
      lessThan1("Monosodium glutamate", { salt: 30 }),
      lessThan1("Spices", { water: 10, carbs: 60, protein: 10, fibre: 20 }),
      lessThan1("Egg yolk", { water: 52, fat: 27, protein: 16, carbs: 3.6 }),
    ],
    nutrition: { per: { kind: "serving", grams: 30 }, energyKcal: 130, fat: 13, saturates: 2, carbs: 2, sugars: 1, protein: 0.5, sodiumMg: 260 },
    twin: { kind: "homemade", name: "Homemade ranch" },
  },
  expectedLayers: [
    { startsWith: "Vegetable oil", percent: 44 },
    { startsWith: "Water", percent: 34 },
    { startsWith: "Buttermilk", percent: 15 },
    { startsWith: "Sugar", percent: 3 },
    { startsWith: "Salt", percent: 2 },
    { startsWith: "", percent: 2 },
  ],
};

const lessThan2 = (name: string, reference = additive, typicalPercent = 0.4) => ({
  name,
  maxPercent: 2,
  inAnyOrder: true,
  typicalPercent,
  reference,
});

export const coffeeMate: Fixture = {
  id: "coffee-mate-french-vanilla",
  reading: {
    productName: "Coffee-mate French Vanilla",
    productKind: "coffee creamer",
    packaging: "bottle",
    netWeightGrams: 946,
    servingGrams: 15,
    ingredients: [
      { name: "Water", typicalPercent: 60, reference: water },
      { name: "Sugar", typicalPercent: 25, reference: sugar },
      { name: "Soybean oil", typicalPercent: 10, reference: oil },
      lessThan2("Sodium caseinate", { water: 6, protein: 90, salt: 3 }),
      lessThan2("Mono- and diglycerides", oil),
      lessThan2("Dipotassium phosphate"),
      lessThan2("Natural and artificial flavors"),
      lessThan2("Carrageenan", { carbs: 60, fibre: 30 }),
    ],
    nutrition: { per: { kind: "serving", grams: 15 }, energyKcal: 35, fat: 1.5, saturates: 0, carbs: 5, sugars: 5, protein: 0, sodiumMg: 5 },
    twin: { kind: "promised", name: "Milk", ingredient: "Sodium caseinate" },
  },
  // The post says 61% water / 29% sugar / 8% oil, but the label prints 5g sugar and 1.5g fat per 15ml serving
  // (≈33% sugar, ≈10% fat), which leaves room for only ~57% water. These figures follow the label.
  expectedLayers: [
    { startsWith: "Water", percent: 57 },
    { startsWith: "Sugar", percent: 32 },
    { startsWith: "Soybean oil", percent: 10 },
    { startsWith: "Sodium caseinate", percent: 2 },
  ],
};

export const cokeZero: Fixture = {
  id: "coke-zero",
  reading: {
    productName: "Coca-Cola Zero Sugar",
    productKind: "Coke Zero",
    packaging: "can",
    netWeightGrams: 355,
    servingGrams: 355,
    ingredients: [
      { name: "Carbonated water", typicalPercent: 99, reference: water },
      { name: "Caramel color", typicalPercent: 0.4, reference: { water: 30, carbs: 70 } },
      { name: "Phosphoric acid", typicalPercent: 0.2, reference: { water: 25 } },
      { name: "Aspartame", typicalPercent: 0.06, reference: additive },
      { name: "Potassium benzoate", typicalPercent: 0.05, reference: additive },
      { name: "Natural flavors", typicalPercent: 0.1, reference: additive },
      { name: "Potassium citrate", typicalPercent: 0.1, reference: additive },
      { name: "Acesulfame potassium", typicalPercent: 0.03, reference: additive },
      { name: "Caffeine", typicalPercent: 0.01, reference: additive },
    ],
    nutrition: { per: { kind: "serving", grams: 355 }, energyKcal: 0, fat: 0, carbs: 0, sugars: 0, protein: 0, sodiumMg: 40 },
    twin: { kind: "none" },
  },
  expectedLayers: [
    { startsWith: "Carbonated water", percent: 99 },
    { startsWith: "Caramel color", percent: 0.4 },
    { startsWith: "Phosphoric acid", percent: 0.2 },
    { startsWith: "Aspartame", percent: 0.1 },
    { startsWith: "Potassium benzoate", percent: 0.1 },
    { startsWith: "Natural flavors", percent: 0.2 },
  ],
};

export const wholeMilk: Fixture = {
  id: "whole-milk",
  reading: {
    productName: "Whole milk",
    productKind: "whole milk",
    packaging: "carton",
    netWeightGrams: 3785,
    servingGrams: 240,
    ingredients: [
      { name: "Milk", wholeFood: true, typicalPercent: 99.9, reference: { water: 88, fat: 3.3, carbs: 4.8, sugars: 4.8, protein: 3.3, salt: 0.1 } },
      { name: "Vitamin D3", maxPercent: 1, inAnyOrder: true, typicalPercent: 0.001, reference: additive },
    ],
    nutrition: { per: { kind: "serving", grams: 240 }, energyKcal: 150, fat: 8, saturates: 5, carbs: 12, sugars: 12, protein: 8, sodiumMg: 120 },
    twin: { kind: "none" },
  },
  expectedLayers: [
    { startsWith: "Water", percent: 88 },
    { startsWith: "Sugars", percent: 5 },
    { startsWith: "Fat", percent: 3 },
    { startsWith: "Protein", percent: 3 },
    { startsWith: "Minerals", percent: 1 },
  ],
};

export const potato: Fixture = {
  id: "potato",
  reading: {
    productName: "Potato",
    productKind: "a potato",
    packaging: "other",
    netWeightGrams: 213,
    ingredients: [
      { name: "Potato", wholeFood: true, typicalPercent: 100, reference: { water: 79, fat: 0.1, carbs: 15.3, sugars: 0.8, protein: 2, fibre: 2.2, salt: 0.015 } },
    ],
    twin: { kind: "none" },
  },
  expectedLayers: [
    { startsWith: "Water", percent: 79 },
    { startsWith: "Starch & carbs", percent: 17 },
    { startsWith: "Protein", percent: 2 },
    { startsWith: "Fibre", percent: 1 },
    { startsWith: "Minerals", percent: 1 },
  ],
};

export const nutella: Fixture = {
  id: "nutella",
  reading: {
    productName: "Nutella",
    productKind: "hazelnut spread",
    packaging: "jar",
    netWeightGrams: 400,
    servingGrams: 15,
    ingredients: [
      { name: "Sugar", typicalPercent: 55, reference: sugar },
      { name: "Palm oil", typicalPercent: 18, reference: oil },
      { name: "Hazelnuts", declaredPercent: 13, reference: { water: 5, fat: 61, carbs: 7, sugars: 4.3, protein: 15, fibre: 10 } },
      { name: "Skimmed milk powder", declaredPercent: 8.7, reference: { water: 4, fat: 1, carbs: 52, sugars: 52, protein: 35, salt: 1.3 } },
      { name: "Fat-reduced cocoa", declaredPercent: 7.4, reference: { water: 3, fat: 11, carbs: 14, sugars: 1, protein: 23, fibre: 33 } },
      { name: "Lecithins (soya)", typicalPercent: 0.4, reference: oil },
      { name: "Vanillin", typicalPercent: 0.05, reference: additive },
    ],
    nutrition: { per: { kind: "100g" }, energyKcal: 539, fat: 30.9, saturates: 10.6, carbs: 57.5, sugars: 56.3, protein: 6.3, salt: 0.107 },
    twin: { kind: "promised", name: "Hazelnuts", ingredient: "Hazelnuts" },
  },
  expectedLayers: [
    { startsWith: "Sugar", percent: 50 },
    { startsWith: "Palm oil", percent: 21 },
    { startsWith: "Hazelnuts", percent: 13 },
    { startsWith: "Skimmed milk powder", percent: 8.7 },
    { startsWith: "Fat-reduced cocoa", percent: 7.4 },
    { startsWith: "Lecithins", percent: 0.5 },
  ],
  exact: [
    { name: "Hazelnuts", percent: 13 },
    { name: "Skimmed milk powder", percent: 8.7 },
    { name: "Fat-reduced cocoa", percent: 7.4 },
  ],
};

export const referenceSet = [pringles, ranch, coffeeMate, cokeZero, wholeMilk, potato, nutella];
