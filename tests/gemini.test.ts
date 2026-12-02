import { describe, expect, it } from "vitest";
import type { GenerateContentResponse } from "@google/genai";
import { extractImage } from "@/lib/engines/gemini";
import { EngineError } from "@/lib/engines/types";

const resp = (r: unknown) => r as GenerateContentResponse;
const png = Buffer.from("fake-image").toString("base64");

describe("extractImage", () => {
  it("returns the last non-thought image", () => {
    const out = extractImage(
      resp({
        candidates: [
          {
            content: {
              parts: [
                { inlineData: { mimeType: "image/png", data: Buffer.from("thought").toString("base64") }, thought: true },
                { text: "here you go" },
                { inlineData: { mimeType: "image/png", data: png } },
              ],
            },
          },
        ],
      }),
      "m",
    );
    expect(out.data.toString()).toBe("fake-image");
    expect(out.model).toBe("m");
  });

  it("falls back to the last thought image when no final image is flagged", () => {
    const out = extractImage(
      resp({
        candidates: [
          {
            content: {
              parts: [
                { inlineData: { mimeType: "image/png", data: Buffer.from("draft").toString("base64") }, thought: true },
                { inlineData: { mimeType: "image/png", data: png }, thought: true },
              ],
            },
          },
        ],
      }),
      "m",
    );
    expect(out.data.toString()).toBe("fake-image");
  });

  it("maps prompt blocks and safety finish reasons to 'blocked'", () => {
    const blocked = () => extractImage(resp({ promptFeedback: { blockReason: "PROHIBITED_CONTENT" } }), "m");
    expect(blocked).toThrowError(EngineError);
    try {
      extractImage(resp({ candidates: [{ finishReason: "IMAGE_SAFETY", content: { parts: [] } }] }), "m");
    } catch (e) {
      expect((e as EngineError).code).toBe("blocked");
      expect((e as EngineError).status).toBe(422);
    }
  });

  it("surfaces the model's text when no image comes back", () => {
    try {
      extractImage(resp({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "I can't do that" }] } }] }), "m");
      throw new Error("should have thrown");
    } catch (e) {
      expect((e as EngineError).code).toBe("no_image");
      expect((e as EngineError).userMessage).toMatch(/I can't do that/);
    }
  });
});
