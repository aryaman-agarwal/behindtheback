import { processScan } from "@/scan/process-scan";
import type { Reveal } from "@/scan/types";
import { referenceSet, type Fixture } from "./catalog";

/** Hand-written summaries for the Showcase Products: witty, factual, no grades. */
const summaries: Record<string, string> = {
  "pringles-original":
    "About a third potato, nearly a third oil, and the rest is a flour blend from three different plants. The potato is doing its best.",
  ranch: "Nearly half of this bottle is vegetable oil. The buttermilk on the label is a supporting act, somewhere around 15%.",
  "coffee-mate-french-vanilla":
    "Mostly water, a third sugar and a splash of soybean oil. The milk it stands in for? A pinch of milk protein, under 1%.",
  "coke-zero": "99% fizzy water. Everything that makes it taste like Coke fits in the last 1%.",
  "whole-milk": "Nearly 90% water. The milky part (sugar, fat and protein) is about one sip in ten.",
  potato: "Four-fifths water, the rest mostly starch. No oil, no flour blend, no maltodextrin.",
  nutella: "Half sugar, a fifth palm oil. The hazelnuts on the jar? 13%.",
};

export const showcaseIds = referenceSet.map((f) => f.id);

/** Showcase Reveals are built from their hand-checked readings with the same pipeline as user Scans. */
export async function showcaseReveal(id: string): Promise<Reveal | null> {
  const fixture = referenceSet.find((f) => f.id === id);
  return fixture ? buildReveal(fixture) : null;
}

async function buildReveal(fixture: Fixture): Promise<Reveal> {
  const result = await processScan(
    { ingredients: `showcase/${fixture.id}` },
    {
      reader: { read: async () => ({ kind: "reading", reading: fixture.reading }) },
      narrator: { narrate: async () => summaries[fixture.id] ?? Promise.reject(new Error("no summary")) },
      renderer: { render: async () => Promise.reject(new Error("Share Cards arrive in slice 5")) },
      reveals: { save: async () => {} },
      photos: { delete: async () => {} },
      newId: () => fixture.id,
      now: () => new Date("2026-12-01T00:00:00Z"),
    },
  );
  if (result.kind !== "reveal") throw new Error(`Showcase ${fixture.id} needs a retake: ${result.reason}`);
  return result.reveal;
}
