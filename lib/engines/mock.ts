import sharp from "sharp";
import { parseFaceBox } from "@/lib/face";
import type { EditRequest, EngineResult, ImageEngine, TryOnRequest } from "./types";

// A free stand-in engine for building and testing the UI (ENGINE=mock).
// "Try-on" pastes the outfit as a framed inset on her photo; "edit" tints the
// image and stamps the instruction, so every step is visibly different.

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function escapeXml(s: string) {
  return s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

async function label(width: number, text: string) {
  const h = Math.round(width * 0.09);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}">
    <rect width="100%" height="100%" fill="rgba(20,16,14,0.62)"/>
    <text x="${Math.round(width * 0.04)}" y="${Math.round(h * 0.64)}" font-family="sans-serif"
      font-size="${Math.round(h * 0.42)}" fill="#fff">${escapeXml(text.slice(0, 48))}</text>
  </svg>`;
  return { input: Buffer.from(svg), gravity: "south" as const };
}

export function createMockEngine(): ImageEngine {
  return {
    name: "mock",
    async tryOn(req: TryOnRequest): Promise<EngineResult> {
      await delay(Number(process.env.MOCK_DELAY_MS ?? 900));
      const base = sharp(req.person.data).rotate();
      const { width = 768 } = await base.metadata();
      const insetW = Math.round(width * 0.38);
      const inset = await sharp(req.outfit.data)
        .rotate()
        .resize({ width: insetW })
        .extend({ top: 6, bottom: 6, left: 6, right: 6, background: "#ffffff" })
        .toBuffer();
      const data = await base
        .composite([{ input: inset, gravity: "northeast" }, await label(width, "MOCK try-on")])
        .jpeg({ quality: 88 })
        .toBuffer();
      return { data, mimeType: "image/jpeg", model: "mock" };
    },
    async edit(req: EditRequest): Promise<EngineResult> {
      await delay(Number(process.env.MOCK_DELAY_MS ?? 900));
      const base = sharp(req.image.data).rotate();
      const { width = 768 } = await base.metadata();
      const data = await base
        .modulate({ brightness: 1.04, hue: 12 })
        .composite([await label(width, `MOCK: ${req.instruction}`)])
        .jpeg({ quality: 88 })
        .toBuffer();
      return { data, mimeType: "image/jpeg", model: "mock" };
    },
    // For local testing of face restore: MOCK_FACE_BOX="ymin,xmin,ymax,xmax" (0-1000).
    async detectFace() {
      return parseFaceBox(process.env.MOCK_FACE_BOX ? `[${process.env.MOCK_FACE_BOX}]` : undefined);
    },
  };
}
