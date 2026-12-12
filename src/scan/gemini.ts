import { GoogleGenAI } from "@google/genai";

/** Preview models are only served on v1beta. */
export const gemini = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
