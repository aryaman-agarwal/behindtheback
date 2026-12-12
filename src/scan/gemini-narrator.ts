import { ThinkingLevel } from "@google/genai";
import { gemini } from "./gemini";
import { formatPercent } from "./format";
import type { NarrationFacts, Narrator } from "./types";

export const NARRATE_MODEL = process.env.GEMINI_NARRATE_MODEL ?? "gemini-3.8-flash";

export function narrationPrompt(facts: NarrationFacts): string {
  const layers = facts.layers.map((l) => `- ${l.label}: ${formatPercent(l.percent)}`).join("\n");
  const twin =
    facts.twin?.kind === "promised"
      ? `The pack promises ${facts.twin.promisedIngredient}, which is ${formatPercent(facts.twin.promisedPercent)} of it.`
      : "";
  return `Write the one- or two-sentence summary for a "Behind the Back" Reveal of ${facts.product.name}, which is "only ${facts.product.kind}".

Estimated share by weight:
${layers}
${twin}

Rules: dry, witty and factual, like the examples. Use only the numbers above (rounded is fine). No grades, scores, health advice, moralising, or words like "unhealthy", "junk" or "toxic". At most 220 characters. Return just the summary.

Examples:
- "A third potato, nearly a third oil, and the rest is a flour blend from three different plants. The potato is doing its best."
- "Half sugar, a fifth palm oil. The hazelnuts on the jar? 13%."
- "99% fizzy water. Everything that makes it taste like Coke fits in the last 1%."`;
}

/** Production Narrator: Gemini Flash writes the summary from the solved numbers (never from the photo). */
export function geminiNarrator(ai = gemini()): Narrator {
  return {
    async narrate(facts) {
      const response = await ai.models.generateContent({
        model: NARRATE_MODEL,
        contents: narrationPrompt(facts),
        config: { temperature: 0.8, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
      });
      const text = response.text?.trim().replace(/^["“]|["”]$/g, "");
      if (!text || text.length > 300) throw new Error("Narrator returned an unusable summary");
      return text;
    },
  };
}
