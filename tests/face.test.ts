import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { facesAgree, headCrop, parseFaceBox, restoreFace, type FaceBox } from "@/lib/face";

// A textured scene with a person's head. `faceColor` stands in for her face;
// `shift`/`scale` move the head the way an AI redraw sometimes does.
async function scene(opts: { faceColor: string; scale?: number; shiftX?: number; shiftY?: number; res?: number }) {
  const r = opts.res ?? 1;
  const W = 600 * r;
  const H = 800 * r;
  let rects = "";
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 400; i++) {
    const g = Math.round(90 + rnd() * 120);
    rects += `<rect x="${rnd() * W}" y="${rnd() * H}" width="${(10 + rnd() * 50) * r}" height="${(6 + rnd() * 30) * r}" fill="rgb(${g},${g + 10},${g + 25})"/>`;
  }
  const s = (opts.scale ?? 1) * r;
  const cx = (300 + (opts.shiftX ?? 0)) * r;
  const cy = (250 + (opts.shiftY ?? 0)) * r;
  const head = `<g transform="translate(${cx} ${cy}) scale(${s})">
    <ellipse cx="0" cy="-30" rx="70" ry="85" fill="#1b1b22"/>
    <ellipse cx="62" cy="-20" rx="22" ry="30" fill="#141418"/>
    <rect x="-28" y="55" width="56" height="70" fill="#c9a58a"/>
    <rect x="-160" y="110" width="320" height="200" fill="#e8d34a"/>
    <ellipse cx="0" cy="0" rx="45" ry="60" fill="${opts.faceColor}"/>
    <ellipse cx="-16" cy="-12" rx="7" ry="4" fill="#222"/><ellipse cx="16" cy="-12" rx="7" ry="4" fill="#222"/>
    <rect x="-14" y="26" width="28" height="6" fill="#7a3040"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#6a8fb0"/>${rects}${head}</svg>`;
  return { data: await sharp(Buffer.from(svg)).jpeg({ quality: 95 }).toBuffer(), mimeType: "image/jpeg" };
}

// The face (ellipse rx 45, ry 60 around 300,250 on 600×800) as a detector would report it.
const boxFor = (shiftX = 0, shiftY = 0, scale = 1, jitter = 0): FaceBox => ({
  ymin: Math.round(((250 + shiftY - 60 * scale) / 800) * 1000) + jitter,
  xmin: Math.round(((300 + shiftX - 45 * scale) / 600) * 1000) - jitter,
  ymax: Math.round(((250 + shiftY + 60 * scale) / 800) * 1000) + jitter,
  xmax: Math.round(((300 + shiftX + 45 * scale) / 600) * 1000) + jitter,
});

async function pixel(image: { data: Buffer }, x: number, y: number) {
  const { data, info } = await sharp(image.data).extract({ left: x, top: y, width: 1, height: 1 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { r: data[0], g: data[1], b: data[2], channels: info.channels };
}

describe("parseFaceBox", () => {
  it("reads the shapes Gemini replies with", () => {
    expect(parseFaceBox('{"box_2d": [116, 431, 242, 568]}')).toEqual({ ymin: 116, xmin: 431, ymax: 242, xmax: 568 });
    expect(parseFaceBox('[{"box_2d": [116, 431, 242, 568]}]')?.xmin).toBe(431);
    expect(parseFaceBox("```json\n[116, 431, 242, 568]\n```")?.ymax).toBe(242);
  });
  it("rejects missing, malformed or implausible boxes", () => {
    for (const text of [undefined, "", "nope", '{"box_2d": null}', '{"box_2d": [1,2,3]}', '{"box_2d": [500, 500, 400, 600]}', '{"box_2d": [0, 0, 1000, 1000]}', '{"box_2d": [100, 100, 101, 101]}']) {
      expect(parseFaceBox(text)).toBeNull();
    }
  });
});

describe("facesAgree", () => {
  it("accepts small detector differences and rejects a moved or resized head", () => {
    expect(facesAgree(boxFor(), boxFor(4, -3, 1.03, 4))).toBe(true);
    expect(facesAgree(boxFor(), boxFor(60, 0))).toBe(false);
    expect(facesAgree(boxFor(), boxFor(0, 0, 1.4))).toBe(false);
  });
});

describe("restoreFace", () => {
  it("puts her original face back where the AI moved the head slightly, at a higher resolution", async () => {
    const original = await scene({ faceColor: "#d0482f" }); // her face: red
    const result = await scene({ faceColor: "#2f5fd0", shiftX: 4, shiftY: 3, scale: 0.98, res: 2 }); // AI face: blue, 2× res
    const out = await restoreFace({ original, originalBox: boxFor(), result, resultBox: boxFor(6, 1, 0.97, 3) });
    expect(out.status).toBe("restored");
    if (out.status !== "restored") return;
    const meta = await sharp(out.image.data).metadata();
    expect([meta.width, meta.height]).toEqual([1200, 1600]);
    // Face centre (on the cheek, away from the eyes) is her colour again.
    const cheek = await pixel(out.image, (304 + 25) * 2, (253 + 10) * 2);
    expect(cheek.r).toBeGreaterThan(150);
    expect(cheek.b).toBeLessThan(110);
    // Far away and below the chin (the outfit) stay exactly as the AI made them.
    for (const [x, y] of [[40, 60], [560, 760], [304 * 2, (253 + 140) * 2]]) {
      const before = await pixel(result, x, y);
      const after = await pixel(out.image, x, y);
      expect(Math.abs(before.r - after.r) + Math.abs(before.g - after.g) + Math.abs(before.b - after.b)).toBeLessThan(12);
    }
  });

  it("leaves the result alone when the head isn't in the same place", async () => {
    const original = await scene({ faceColor: "#d0482f" });
    const moved = await scene({ faceColor: "#2f5fd0", shiftX: 120 });
    expect((await restoreFace({ original, originalBox: boxFor(), result: moved, resultBox: boxFor(120) })).status).toBe("moved");
  });

  it("refuses when the boxes agree but the pictures don't (a different scene)", async () => {
    const original = await scene({ faceColor: "#d0482f" });
    const flat = { data: await sharp({ create: { width: 600, height: 800, channels: 3, background: "#ffffff" } }).jpeg().toBuffer(), mimeType: "image/jpeg" };
    expect((await restoreFace({ original, originalBox: boxFor(), result: flat, resultBox: boxFor() })).status).toBe("moved");
  });
});

describe("headCrop", () => {
  it("crops around her head and keeps it small", async () => {
    const original = await scene({ faceColor: "#d0482f", res: 2 });
    const crop = await headCrop(original, boxFor());
    const meta = await sharp(crop.data).metadata();
    expect(meta.width).toBeLessThanOrEqual(768);
    expect(meta.height).toBeLessThanOrEqual(768);
    // Taller than wide (face plus hair), and nowhere near the whole picture.
    expect(meta.height!).toBeGreaterThan(meta.width!);
  });
});
