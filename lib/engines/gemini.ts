import { ApiError, GoogleGenAI, type GenerateContentResponse, type Part } from "@google/genai";
import sharp from "sharp";
import { FACE_PROMPT, parseFaceBox } from "@/lib/face";
import { buildEditPrompt, buildTryOnPrompt } from "@/lib/prompts";
import {
  EngineError,
  type EditRequest,
  type EngineResult,
  type ImageData,
  type ImageEngine,
  type Quality,
  type TryOnRequest,
} from "./types";

// Model IDs are configurable because Google renames and retires image models
// often. Check https://ai.google.dev/gemini-api/docs/models when updating.
export const DEFAULT_MODEL = "gemini-nano-banana-2.1"; // "Nano Banana 2.1" (about 3-4¢ per 1K image)
export const DEFAULT_HQ_MODEL = "gemini-3-pro-image"; // "Nano Banana Pro" (about 13¢ per image)
// A fast model that reads images and answers in text, used to find her face.
export const DEFAULT_VISION_MODEL = "gemini-3.5-flash";
// 2K keeps a small face in a full-length photo detailed enough to stay hers.
export const DEFAULT_IMAGE_SIZE = "2K";

function modelFor(quality: Quality | undefined): string {
  return quality === "hq"
    ? process.env.GEMINI_IMAGE_MODEL_HQ || DEFAULT_HQ_MODEL
    : process.env.GEMINI_IMAGE_MODEL || DEFAULT_MODEL;
}

function imagePart(img: ImageData): Part {
  return { inlineData: { mimeType: img.mimeType, data: img.data.toString("base64") } };
}

const BLOCKED_MESSAGE =
  "Google's safety filter declined this one. Try a different photo or outfit, or rephrase the tweak.";

export function extractImage(response: GenerateContentResponse, model: string): EngineResult {
  const blockReason = response.promptFeedback?.blockReason;
  if (blockReason) throw new EngineError("blocked", BLOCKED_MESSAGE, `prompt blocked: ${blockReason}`);

  const candidate = response.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  // With "thinking" image models, interim thought images are flagged with
  // `thought: true`. Take the last non-thought image. Google's docs say the last
  // thinking image is also the final render, so if a response only carries
  // thought-flagged images, use the last of those rather than failing.
  const withImage = parts.filter((p) => p.inlineData?.data);
  const finals = withImage.filter((p) => !p.thought);
  const img = (finals.length > 0 ? finals : withImage).at(-1)?.inlineData;
  if (img?.data) {
    return { data: Buffer.from(img.data, "base64"), mimeType: img.mimeType ?? "image/png", model };
  }

  const reason = String(candidate?.finishReason ?? "");
  if (/SAFETY|PROHIBITED|BLOCK|RECITATION/i.test(reason)) {
    throw new EngineError("blocked", BLOCKED_MESSAGE, `finishReason ${reason}`);
  }
  const text = parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join(" ")
    .trim();
  throw new EngineError(
    "no_image",
    text
      ? `The AI didn't return an image. It said: "${text.slice(0, 240)}"`
      : "The AI didn't return an image this time. Please try again.",
    `no image; finishReason ${reason || "none"}`,
  );
}

function mapError(err: unknown): never {
  if (err instanceof EngineError) throw err;
  if (err instanceof ApiError) {
    if (err.status === 429) {
      throw new EngineError("rate_limited", "The AI is busy or the usage limit was hit. Wait a minute and try again.", err.message);
    }
    if (err.status === 401 || err.status === 403) {
      throw new EngineError("config", "The Gemini API key is missing or invalid. Check GEMINI_API_KEY.", err.message);
    }
    if (err.status === 404) {
      throw new EngineError("config", "The configured Gemini image model wasn't found. Check GEMINI_IMAGE_MODEL.", err.message);
    }
    if (err.status === 400 && /safety|prohibit|block/i.test(err.message)) {
      throw new EngineError("blocked", BLOCKED_MESSAGE, err.message);
    }
    throw new EngineError("upstream", "The AI service had a problem. Please try again.", `${err.status} ${err.message}`);
  }
  throw new EngineError("upstream", "Couldn't reach the AI service. Please try again.", String(err));
}

export function createGeminiEngine(apiKey: string): ImageEngine {
  const ai = new GoogleGenAI({ apiKey });

  async function run(parts: Part[], quality: Quality | undefined, aspectRatio: string | undefined) {
    const model = modelFor(quality);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          responseModalities: ["IMAGE"],
          imageConfig: {
            ...(aspectRatio ? { aspectRatio } : {}),
            imageSize: process.env.GEMINI_IMAGE_SIZE || DEFAULT_IMAGE_SIZE,
          },
        },
      });
      return extractImage(response, model);
    } catch (err) {
      mapError(err);
    }
  }

  return {
    name: "gemini",
    tryOn(req: TryOnRequest) {
      // Images first, then the instructions that refer to them by number.
      const parts = [imagePart(req.person), imagePart(req.outfit), { text: buildTryOnPrompt(req.notes) }];
      return run(parts, req.quality, req.aspectRatio);
    },
    edit(req: EditRequest) {
      const parts: Part[] = [imagePart(req.image)];
      if (req.person) parts.push(imagePart(req.person));
      if (req.outfit) parts.push(imagePart(req.outfit));
      parts.push({
        text: buildEditPrompt({
          instruction: req.instruction,
          hasPersonRef: Boolean(req.person),
          hasOutfitRef: Boolean(req.outfit),
        }),
      });
      return run(parts, req.quality, req.aspectRatio);
    },
    async detectFace(image: ImageData) {
      const model = process.env.GEMINI_VISION_MODEL || DEFAULT_VISION_MODEL;
      try {
        // A smaller copy is plenty to find a face, and quicker to send.
        const small = await sharp(image.data)
          .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: [imagePart({ data: small, mimeType: "image/jpeg" }), { text: FACE_PROMPT }] }],
          config: { responseMimeType: "application/json" },
        });
        return parseFaceBox(response.text);
      } catch (err) {
        console.warn(`[face] detection failed (${model}):`, err instanceof Error ? err.message : err);
        return null;
      }
    },
  };
}
