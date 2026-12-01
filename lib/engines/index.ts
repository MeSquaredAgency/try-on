import { createGeminiEngine } from "./gemini";
import { createMockEngine } from "./mock";
import { EngineError, type ImageEngine } from "./types";

export * from "./types";

/** ENGINE=mock for free UI testing; otherwise Gemini (needs GEMINI_API_KEY). */
export function getEngine(): ImageEngine {
  if (process.env.ENGINE === "mock") return createMockEngine();
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new EngineError("config", "The app isn't set up yet: GEMINI_API_KEY is missing.");
  }
  return createGeminiEngine(key);
}
