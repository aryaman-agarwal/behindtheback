import { describe, expect, it } from "vitest";
import { parseReading } from "./gemini-reader";
import { isJpeg, stripJpegMetadata } from "./jpeg";
import { applyProgress, queuedStatus } from "./scan-status";
import type { Layer } from "./types";

const segment = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 255, ...payload];
const exif = [..."Exif"].map((c) => c.charCodeAt(0)).concat([0, 0, 1, 2, 3]);

describe("stripJpegMetadata", () => {
  it("removes EXIF and comments but keeps the image", () => {
    const jfif = segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]);
    const quant = segment(0xdb, [0, 1, 2]);
    const scan = [0xff, 0xda, 0, 2, 9, 9, 9, 0xff, 0xd9];
    const input = new Uint8Array([0xff, 0xd8, ...jfif, ...segment(0xe1, exif), ...segment(0xfe, [65, 66]), ...quant, ...scan]);
    const out = stripJpegMetadata(input)!;
    expect(Array.from(out)).toEqual([0xff, 0xd8, ...jfif, ...quant, ...scan]);
    expect(isJpeg(out)).toBe(true);
  });

  it("rejects anything that isn't a JPEG", () => {
    expect(stripJpegMetadata(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toBeNull();
    expect(stripJpegMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff]))).toBeNull();
  });
});

describe("parseReading", () => {
  it("asks for a retake when the model can't read the label", () => {
    expect(parseReading({ readable: false, retakeReason: "Too blurry." })).toEqual({ kind: "retake", reason: "Too blurry." });
    expect(parseReading({ readable: true, ingredients: [] }).kind).toBe("retake");
  });

  it("cleans up names, numbers and the twin", () => {
    const result = parseReading({
      readable: true,
      productName: "Choco Spread",
      productKind: "Hazelnut Spread",
      packaging: "pot",
      ingredients: [
        { name: "Sugar", typicalPercent: 55, reference: { carbs: 100, sugars: 100 } },
        { name: "Hazelnuts (13%)", declaredPercent: 13, typicalPercent: 13, reference: { fat: 61, protein: 15, carbs: 17, sugars: 4, water: 5, fibre: 10, salt: 0 } },
        { name: "", typicalPercent: 1, reference: {} },
      ],
      nutrition: { per: "serving", servingGrams: 15, sugars: 8.5, fat: -1 },
      twin: { kind: "promised", name: "Hazelnuts", ingredient: "hazelnuts" },
    });
    expect(result.kind).toBe("reading");
    if (result.kind !== "reading") return;
    const { reading } = result;
    expect(reading.productKind).toBe("hazelnut spread");
    expect(reading.packaging).toBe("jar");
    expect(reading.ingredients.map((i) => i.name)).toEqual(["Sugar", "Hazelnuts"]);
    expect(reading.ingredients[1].declaredPercent).toBe(13);
    expect(reading.nutrition).toEqual({ per: { kind: "serving", grams: 15 }, sugars: 8.5 });
    expect(reading.twin).toEqual({ kind: "promised", name: "Hazelnuts", ingredient: "Hazelnuts" });
  });

  it("passes through a Container Shape the reader saw", () => {
    const result = parseReading({
      readable: true,
      productKind: "cola",
      packaging: "can",
      containerShape: "slim-can",
      containerShapeSeen: true,
      ingredients: [{ name: "Water", typicalPercent: 100, reference: { water: 100 } }],
    });
    expect(result.kind === "reading" && result.reading.containerShape).toEqual({ shape: "slim-can", seen: true });
  });

  it("guesses the Container Shape from the product type when it's unknown, and derives packaging from it", () => {
    const result = parseReading({
      readable: true,
      productKind: "hazelnut spread",
      containerShape: "amphora",
      ingredients: [{ name: "Sugar", typicalPercent: 100, reference: { carbs: 100, sugars: 100 } }],
    });
    expect(result.kind === "reading" && result.reading.containerShape).toEqual({ shape: "squat-jar", seen: false });
    expect(result.kind === "reading" && result.reading.packaging).toBe("jar");
  });

  it("falls back to a plain glass when nothing hints at the shape", () => {
    const result = parseReading({
      readable: true,
      productKind: "mystery product",
      ingredients: [{ name: "Sugar", typicalPercent: 100, reference: { carbs: 100, sugars: 100 } }],
    });
    expect(result.kind === "reading" && result.reading.containerShape).toEqual({ shape: "glass", seen: false });
  });

  it("keeps the reader's additive flag", () => {
    const result = parseReading({
      readable: true,
      ingredients: [
        { name: "Water", typicalPercent: 99, reference: { water: 100 } },
        { name: "E330", additive: true, typicalPercent: 1, reference: {} },
      ],
    });
    expect(result.kind === "reading" && result.reading.ingredients.map((i) => i.additive)).toEqual([undefined, true]);
  });

  it("drops a promised twin whose ingredient isn't on the list", () => {
    const result = parseReading({
      readable: true,
      ingredients: [{ name: "Water", typicalPercent: 100, reference: { water: 100 } }],
      twin: { kind: "promised", name: "Strawberries", ingredient: "strawberries" },
    });
    expect(result.kind === "reading" && result.reading.twin).toEqual({ kind: "none" });
  });
});

describe("applyProgress", () => {
  const layer = (label: string): Layer => ({ label, percent: 50, ingredientNames: [label], material: "mixed" });

  it("collects layers in order and ends with the Reveal", () => {
    let status = queuedStatus();
    status = applyProgress(status, { state: "solving" });
    status = applyProgress(status, { state: "layer", index: 0, layer: layer("A") });
    status = applyProgress(status, { state: "layer", index: 1, layer: layer("B") });
    status = applyProgress(status, { state: "layer", index: 1, layer: layer("B") }); // a retried step repeats itself
    expect(status.layers.map((l) => l.label)).toEqual(["A", "B"]);
    status = applyProgress(status, { state: "done", revealId: "abc" });
    expect(status).toMatchObject({ state: "done", revealId: "abc" });
  });
});
