import { describe, expect, it } from "vitest";
import { materialFor, processScan } from "./process-scan";
import { narrationPrompt } from "./gemini-narrator";
import type { LabelReading, ReadResult, Reveal, ScanDeps, ScanPhotos, ScanProgress } from "./types";
import { cokeZero, nutella, pringles, referenceSet, type Fixture } from "@/showcase/catalog";

const photos: ScanPhotos = { ingredients: "scan-1/ingredients.jpg", nutrition: "scan-1/nutrition.jpg", front: "scan-1/front.jpg" };

function harness(read: ReadResult, overrides: Partial<ScanDeps> = {}) {
  const saved: Reveal[] = [];
  const deleted: string[] = [];
  const progress: ScanProgress[] = [];
  const deps: ScanDeps = {
    reader: { read: async () => read },
    narrator: { narrate: async (facts) => `It's only ${facts.product.kind}.` },
    renderer: { render: async (reveal) => ({ portraitUrl: `cards/${reveal.id}-4x5.png`, storyUrl: `cards/${reveal.id}-9x16.png` }) },
    reveals: { save: async (r) => void saved.push(r) },
    photos: { delete: async (refs) => void deleted.push(...refs) },
    newId: () => "reveal-1",
    now: () => new Date("2026-12-13T00:00:00Z"),
    onProgress: (p) => void progress.push(p),
    ...overrides,
  };
  return { deps, saved, deleted, progress };
}

const reading = (r: LabelReading): ReadResult => ({ kind: "reading", reading: r });

async function revealFor(fixture: Fixture | LabelReading, overrides: Partial<ScanDeps> = {}) {
  const r = "reading" in fixture ? fixture.reading : fixture;
  const h = harness(reading(r), overrides);
  const result = await processScan(photos, h.deps);
  if (result.kind !== "reveal") throw new Error(`expected a reveal, got retake: ${result.reason}`);
  return { reveal: result.reveal, ...h };
}

const tolerance = (expected: number) => (expected >= 10 ? 5 : 2);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("processScan: reference set", () => {
  it.each(referenceSet.map((f) => [f.id, f] as const))("%s matches the hand-checked breakdown", async (_id, fixture) => {
    const { reveal } = await revealFor(fixture);
    const layers = reveal.breakdown.layers;
    expect(layers).toHaveLength(fixture.expectedLayers.length);
    fixture.expectedLayers.forEach((expected, i) => {
      const actual = layers[i];
      const first = actual.ingredientNames[0] ?? actual.label;
      expect(first.startsWith(expected.startsWith), `layer ${i} is "${first}", expected "${expected.startsWith}"`).toBe(true);
      expect(Math.abs(actual.percent - expected.percent), `${first}: ${actual.percent}% vs expected ${expected.percent}%`).toBeLessThanOrEqual(
        tolerance(expected.percent),
      );
    });
    for (const { name, percent } of fixture.exact ?? []) {
      const ing = reveal.breakdown.ingredients.find((i) => i.name === name)!;
      expect(Math.abs(ing.percent - percent)).toBeLessThanOrEqual(0.5);
      expect(ing.declared).toBe(true);
    }
  });

  it.each(referenceSet.map((f) => [f.id, f] as const))("%s: shares add up to 100% and follow the label order", async (_id, fixture) => {
    const { reveal } = await revealFor(fixture);
    const ingredients = reveal.breakdown.ingredients;
    expect(sum(ingredients.map((i) => i.percent))).toBeCloseTo(100, 1);
    expect(sum(reveal.breakdown.layers.map((l) => l.percent))).toBeCloseTo(100, 1);
    const ordered = ingredients.filter((_, i) => !fixture.reading.ingredients[i].inAnyOrder);
    for (let i = 1; i < ordered.length; i++) {
      expect(ordered[i].percent, `${ordered[i].name} should not exceed ${ordered[i - 1].name}`).toBeLessThanOrEqual(ordered[i - 1].percent + 0.05);
    }
    for (const ing of ingredients) expect(ing.reasons.length).toBeGreaterThan(0);
  });
});

describe("processScan: explanations and confidence", () => {
  it("explains declared shares and gives them high confidence", async () => {
    const { reveal } = await revealFor(nutella);
    const hazelnuts = reveal.breakdown.ingredients.find((i) => i.name === "Hazelnuts")!;
    expect(hazelnuts.confidence).toBe("high");
    expect(hazelnuts.reasons.join(" ")).toMatch(/declared on the label/i);
  });

  it("ties the oil share to the label's fat", async () => {
    const { reveal } = await revealFor(pringles);
    const oil = reveal.breakdown.ingredients.find((i) => i.name === "Vegetable oil")!;
    expect(oil.reasons.join(" ")).toMatch(/fat/i);
  });

  it("relaxes a self-contradicting label instead of failing, and says so", async () => {
    const contradictory: LabelReading = {
      ...nutella.reading,
      ingredients: [
        { name: "Tomatoes", declaredPercent: 70, reference: { water: 94, carbs: 3.9, sugars: 2.6, protein: 0.9, fibre: 1.2 } },
        { name: "Onion", declaredPercent: 40, reference: { water: 89, carbs: 9, sugars: 4, protein: 1.1, fibre: 1.7 } },
        { name: "Olive oil", typicalPercent: 5, reference: { fat: 100 } },
        { name: "Salt", typicalPercent: 1, reference: { salt: 100 } },
      ],
      nutrition: { per: { kind: "100g" }, energyKcal: 70, fat: 5, carbs: 5, sugars: 3, protein: 1, salt: 1 },
      twin: { kind: "none" },
    };
    const { reveal } = await revealFor(contradictory);
    expect(reveal.breakdown.confidence).toBe("low");
    expect(reveal.breakdown.notes.join(" ")).toMatch(/don't add up/i);
    expect(sum(reveal.breakdown.ingredients.map((i) => i.percent))).toBeCloseTo(100, 1);
  });

  it("still produces a Reveal from the ingredients list alone, with estimated nutrients", async () => {
    const { reveal } = await revealFor({ ...pringles.reading, nutrition: undefined });
    expect(reveal.breakdown.confidence).not.toBe("high");
    expect(reveal.nutrients?.source).toBe("estimated");
    expect(reveal.nutrients!.per100g.fat).toBeGreaterThan(10);
    expect(reveal.comparisons.wholePack).not.toBeNull();
  });
});

describe("processScan: Familiar Comparisons", () => {
  it("covers the whole pack, with per serving scaled down", async () => {
    const { reveal } = await revealFor(pringles);
    const whole = Object.fromEntries(reveal.comparisons.wholePack!.map((c) => [c.nutrient, c]));
    const serving = Object.fromEntries(reveal.comparisons.perServing!.map((c) => [c.nutrient, c]));
    // 147g tube at 9g fat per 28g serving ≈ 47g fat ≈ 3.5 tablespoons of oil
    expect(whole.fat.amount).toBeCloseTo(47.3, 0);
    expect(whole.fat.thing).toMatch(/tablespoon/);
    expect(whole.fat.count).toBeCloseTo(47.3 / 13.6, 1);
    expect(whole.energy.thing).toMatch(/banana/);
    expect(serving.fat.amount).toBeCloseTo(9, 1);
    expect(serving.salt.thing).toMatch(/teaspoon/);
  });

  it("tags each layer with what it looks like", async () => {
    const { reveal } = await revealFor(pringles);
    expect(reveal.breakdown.layers.map((l) => l.material)).toEqual(["starch", "oil", "starch", "starch", "starch", "mixed"]);
  });

  it("uses the label's nutrients as given", async () => {
    const { reveal } = await revealFor(nutella);
    expect(reveal.nutrients).toMatchObject({ source: "label", per100g: { sugars: 56.3, fat: 30.9 } });
  });
});

describe("processScan: Real Food Twin", () => {
  it("reports the promised ingredient's actual share", async () => {
    const { reveal } = await revealFor(nutella);
    expect(reveal.twin).toMatchObject({ kind: "promised", name: "Hazelnuts", promisedIngredient: "Hazelnuts" });
    expect(reveal.twin && "promisedPercent" in reveal.twin && reveal.twin.promisedPercent).toBeCloseTo(13, 0);
  });

  it("has no twin when nothing sensible fits", async () => {
    const { reveal } = await revealFor(cokeZero);
    expect(reveal.twin).toBeNull();
  });
});

describe("processScan: lifecycle", () => {
  it("reports progress layer by layer, saves the Reveal and deletes the photos", async () => {
    const { reveal, saved, deleted, progress } = await revealFor(pringles);
    const states = progress.map((p) => p.state);
    expect(states[0]).toBe("reading");
    expect(states[1]).toBe("solving");
    expect(states.filter((s) => s === "layer")).toHaveLength(reveal.breakdown.layers.length);
    expect(states.slice(-3)).toEqual(["narrating", "rendering", "done"]);
    expect(progress.at(-1)).toEqual({ state: "done", revealId: "reveal-1" });
    expect(saved).toEqual([reveal]);
    expect(deleted.sort()).toEqual(Object.values(photos).sort());
    expect(reveal.shareCards).toEqual({ portraitUrl: "cards/reveal-1-4x5.png", storyUrl: "cards/reveal-1-9x16.png" });
    expect(reveal.summary).toEqual({ text: "It's only a potato chip.", source: "narrator" });
  });

  it("asks for a retake when the label can't be read, and still deletes the photos", async () => {
    const h = harness({ kind: "retake", reason: "We can't read the ingredients. Try holding the camera closer." });
    const result = await processScan(photos, h.deps);
    expect(result).toEqual({ kind: "retake", reason: "We can't read the ingredients. Try holding the camera closer." });
    expect(h.progress.at(-1)).toEqual({ state: "needs_retake", reason: "We can't read the ingredients. Try holding the camera closer." });
    expect(h.saved).toEqual([]);
    expect(h.deleted.sort()).toEqual(Object.values(photos).sort());
  });

  it("falls back to a template summary when narration fails", async () => {
    const { reveal } = await revealFor(pringles, { narrator: { narrate: async () => Promise.reject(new Error("model down")) } });
    expect(reveal.summary.source).toBe("template");
    expect(reveal.summary.text).toMatch(/dried potatoes/i);
    expect(reveal.summary.text).toMatch(/\d+%/);
  });

  it("still saves the Reveal when the Share Card can't be rendered", async () => {
    const { reveal, saved } = await revealFor(pringles, { renderer: { render: async () => Promise.reject(new Error("render failed")) } });
    expect(reveal.shareCards).toBeNull();
    expect(saved).toHaveLength(1);
  });
});

describe("processScan: Plausible Ranges", () => {
  it.each(referenceSet.map((f) => [f.id, f] as const))("%s: every share sits inside its range, within 0–100", async (_id, fixture) => {
    const { reveal } = await revealFor(fixture);
    for (const ing of reveal.breakdown.ingredients) {
      expect(ing.range, ing.name).toBeDefined();
      expect(ing.range!.min, ing.name).toBeGreaterThanOrEqual(0);
      expect(ing.range!.max, ing.name).toBeLessThanOrEqual(100);
      expect(ing.range!.min, ing.name).toBeLessThanOrEqual(ing.percent + 1e-6);
      expect(ing.range!.max, ing.name).toBeGreaterThanOrEqual(ing.percent - 1e-6);
    }
  });

  it("keeps declared shares within their printed rounding", async () => {
    const { reveal } = await revealFor(nutella);
    const hazelnuts = reveal.breakdown.ingredients.find((i) => i.name === "Hazelnuts")!;
    expect(hazelnuts.range!.min).toBeGreaterThanOrEqual(12.5);
    expect(hazelnuts.range!.max).toBeLessThanOrEqual(13.5);
  });

  it("shows that the label can't pin down how look-alike starches divide", async () => {
    const { reveal } = await revealFor(pringles);
    const potatoes = reveal.breakdown.ingredients.find((i) => i.name === "Dried potatoes")!;
    expect(potatoes.range!.max - potatoes.range!.min).toBeGreaterThan(10);
  });

  it("pins down an ingredient the nutrition panel fixes", async () => {
    const { reveal } = await revealFor(pringles);
    const oil = reveal.breakdown.ingredients.find((i) => i.name === "Vegetable oil")!;
    expect(oil.range!.max - oil.range!.min).toBeLessThan(10);
  });

  it("uses only what the label proves: the reader's typical guesses don't change a range", async () => {
    const guessed = { ...pringles.reading, ingredients: pringles.reading.ingredients.map((i) => ({ ...i, typicalPercent: undefined })) };
    const [{ reveal: a }, { reveal: b }] = await Promise.all([revealFor(pringles), revealFor(guessed)]);
    a.breakdown.ingredients.forEach((ing, i) => {
      const other = b.breakdown.ingredients[i];
      expect(Math.abs(ing.range!.min - other.range!.min), ing.name).toBeLessThan(0.6);
      expect(Math.abs(ing.range!.max - other.range!.max), ing.name).toBeLessThan(0.6);
    });
  });

  it("still gives ranges for a Scan with no nutrition panel", async () => {
    const { reveal } = await revealFor({ ...pringles.reading, nutrition: undefined });
    for (const ing of reveal.breakdown.ingredients) expect(ing.range, ing.name).toBeDefined();
  });
});

describe("processScan: precision", () => {
  const ingredient = (r: Reveal, name: string) => r.breakdown.ingredients.find((i) => i.name === name)!;
  const layer = (r: Reveal, name: string) => r.breakdown.layers.find((l) => l.ingredientNames.includes(name))!;

  it("marks shares the label pins down as exact", async () => {
    const { reveal } = await revealFor(pringles);
    expect(ingredient(reveal, "Vegetable oil").precision).toBe("exact");
    expect(layer(reveal, "Vegetable oil").precision).toBe("exact");
  });

  it("marks shares the label can't pin down as approximate", async () => {
    const { reveal } = await revealFor(pringles);
    expect(ingredient(reveal, "Dried potatoes").precision).not.toBe("exact");
    expect(layer(reveal, "Dried potatoes").precision).toBe("approximate");
  });

  it("keeps declared shares exact", async () => {
    const { reveal } = await revealFor(nutella);
    expect(ingredient(reveal, "Hazelnuts").precision).toBe("exact");
    for (const l of reveal.breakdown.layers) expect(l.precision, l.label).toBe("exact");
  });

  it("never claims a nutrient comes from an ingredient whose share isn't pinned down", async () => {
    const { reveal } = await revealFor(pringles);
    expect(ingredient(reveal, "Dried potatoes").reasons.join(" ")).not.toMatch(/comes mostly from this/);
    expect(ingredient(reveal, "Dried potatoes").confidence).not.toBe("high");
  });

  it("gives whole-food composition layers as exact", async () => {
    const { reveal } = await revealFor(wholeMilkReading());
    for (const l of reveal.breakdown.layers) expect(l.precision, l.label).toBe("exact");
  });
});

function wholeMilkReading() {
  return referenceSet.find((f) => f.id === "whole-milk")!.reading;
}

describe("processScan: Look-alike Ingredients", () => {
  const starchMix: LabelReading = {
    productName: "Crispy coating mix",
    productKind: "coating mix",
    packaging: "other",
    ingredients: [
      { name: "Cornstarch", typicalPercent: 50, reference: { water: 8, carbs: 91 } },
      { name: "Tapioca starch", typicalPercent: 30, reference: { water: 11, carbs: 88 } },
      { name: "Potato starch", typicalPercent: 10, reference: { water: 9, carbs: 90 } },
      { name: "Rice flour", typicalPercent: 5, reference: { water: 12, fat: 1.4, carbs: 80, protein: 6, fibre: 2.4 } },
      { name: "Sugar", typicalPercent: 3, reference: { carbs: 100, sugars: 100 } },
      { name: "Salt", typicalPercent: 1.5, reference: { salt: 100 } },
      { name: "Xanthan gum", typicalPercent: 0.5, reference: { carbs: 80, fibre: 80 } },
    ],
    nutrition: { per: { kind: "100g" }, energyKcal: 350, fat: 0.3, carbs: 86, sugars: 3, protein: 1, fibre: 0.5, salt: 1.5 },
    twin: { kind: "none" },
  };

  it("merges look-alikes the label can't separate into one Layer it can stand behind", async () => {
    const { reveal } = await revealFor(starchMix);
    const merged = reveal.breakdown.layers[0];
    expect(merged.label).toBe("Cornstarch & starches");
    expect(merged.ingredientNames).toEqual(["Cornstarch", "Tapioca starch", "Potato starch"]);
    expect(merged.material).toBe("starch");
    expect(merged.precision).toBe("exact");
    const members = reveal.breakdown.ingredients.filter((i) => merged.ingredientNames.includes(i.name));
    expect(Math.abs(merged.percent - sum(members.map((m) => m.percent)))).toBeLessThan(0.05);
  });

  it("explains the merge: who the look-alikes are, and that the split is from typical recipes", async () => {
    const { reveal } = await revealFor(starchMix);
    const cornstarch = reveal.breakdown.ingredients.find((i) => i.name === "Cornstarch")!;
    expect(cornstarch.reasons.join(" ")).toMatch(/can't tell this apart from tapioca starch and potato starch/);
    expect(cornstarch.reasons.join(" ")).toMatch(/typical recipes/);
    expect(reveal.breakdown.notes.join(" ")).toMatch(/Cornstarch & starches/);
  });

  it("keeps pinned-down and small ingredients as their own Layers", async () => {
    const { reveal } = await revealFor(starchMix);
    expect(reveal.breakdown.layers.map((l) => l.label)).toContain("Rice flour");
  });

  it("never merges unlike ingredients", async () => {
    for (const fixture of [...referenceSet.map((f) => f.reading), starchMix]) {
      const { reveal } = await revealFor(fixture);
      for (const l of reveal.breakdown.layers.filter((l) => l.material !== "mixed" && l.ingredientNames.length > 1)) {
        const materials = new Set(l.ingredientNames.map((n) => {
          const ing = fixture.ingredients.find((i) => i.name === n)!;
          return materialFor(ing.name, ing.reference);
        }));
        expect([...materials], l.label).toEqual([l.material]);
      }
    }
    const { reveal } = await revealFor(pringles);
    const oilLayer = reveal.breakdown.layers.find((l) => l.ingredientNames.includes("Vegetable oil"))!;
    expect(oilLayer.ingredientNames).toEqual(["Vegetable oil"]);
  });
});

describe("processScan: confidence badge", () => {
  const badge = async (r: Fixture | LabelReading) => (await revealFor(r)).reveal.breakdown.confidence;
  const byId = (id: string) => referenceSet.find((f) => f.id === id)!;

  it("is high when every big Layer is pinned down", async () => {
    expect(await badge(nutella)).toBe("high");
    expect(await badge(cokeZero)).toBe("high");
    expect(await badge(byId("whole-milk"))).toBe("high");
  });

  it("is medium when a big Layer is only approximate", async () => {
    expect(await badge(pringles)).toBe("medium");
  });

  it("is medium without a nutrition panel", async () => {
    expect(await badge({ ...nutella.reading, nutrition: undefined })).toBe("medium");
  });

  it("is medium when a big Layer is merged Look-alikes, even if their total is pinned down", async () => {
    const mix: LabelReading = {
      productName: "Crispy coating mix",
      productKind: "coating mix",
      packaging: "other",
      ingredients: [
        { name: "Cornstarch", typicalPercent: 50, reference: { water: 8, carbs: 91 } },
        { name: "Tapioca starch", typicalPercent: 30, reference: { water: 11, carbs: 88 } },
        { name: "Potato starch", typicalPercent: 10, reference: { water: 9, carbs: 90 } },
        { name: "Rice flour", typicalPercent: 5, reference: { water: 12, fat: 1.4, carbs: 80, protein: 6, fibre: 2.4 } },
        { name: "Sugar", typicalPercent: 3, reference: { carbs: 100, sugars: 100 } },
        { name: "Salt", typicalPercent: 1.5, reference: { salt: 100 } },
      ],
      nutrition: { per: { kind: "100g" }, energyKcal: 350, fat: 0.3, carbs: 86, sugars: 3, protein: 1, fibre: 0.5, salt: 1.5 },
      twin: { kind: "none" },
    };
    expect(await badge(mix)).toBe("medium");
  });
});

describe("processScan: honest narration", () => {
  const failingNarrator = { narrator: { narrate: async () => Promise.reject(new Error("model down")) } };

  it("marks approximate numbers in the template summary", async () => {
    const { reveal } = await revealFor(pringles, failingNarrator);
    expect(reveal.summary.text).toMatch(/~\d+% dried potatoes/i);
    expect(reveal.summary.text).toMatch(/[^~]\d+% vegetable oil/i);
  });

  it("gives the Real Food Twin's share the same precision as its ingredient", async () => {
    const { reveal } = await revealFor(pringles, failingNarrator);
    expect(reveal.twin).toMatchObject({ kind: "promised", promisedPrecision: "approximate" });
    expect(reveal.summary.text).toMatch(/on the front\? ~\d+%/);
    const { reveal: spread } = await revealFor(nutella);
    expect(spread.twin).toMatchObject({ kind: "promised", promisedPrecision: "exact" });
  });

  it("tells the Narrator which numbers are approximate and how to say them", async () => {
    let prompt = "";
    await revealFor(pringles, { narrator: { narrate: async (facts) => ((prompt = narrationPrompt(facts)), "ok") } });
    expect(prompt).toMatch(/Dried potatoes: ~\d+% \(approximate\)/);
    expect(prompt).toMatch(/Vegetable oil: \d+%\n/);
    expect(prompt).toMatch(/"about"/);
  });
});

describe("processScan: Container Shape", () => {
  it("carries the reader's Container Shape onto the Reveal", async () => {
    const { reveal } = await revealFor({ ...nutella.reading, containerShape: { shape: "squat-jar", seen: true } });
    expect(reveal.product.containerShape).toEqual({ shape: "squat-jar", seen: true });
  });

  it("derives a shape from the packaging when the reading has none, marked as a guess", async () => {
    const { reveal } = await revealFor(pringles);
    expect(reveal.product.containerShape).toEqual({ shape: "crisp-tube", seen: false });
  });
});
