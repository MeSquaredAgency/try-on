import sharp from "sharp";
import type { ImageData, ImageEngine } from "@/lib/engines/types";

// Keeping her real face. Image models redraw the whole picture, so a small
// face in a full-length photo often comes back as a slightly different
// person. After a try-on we find her face in the original photo and in the
// result, check the head is in the same place, line the two up precisely on
// the head (face, hair and what's right around them), and blend her real face
// back in with soft edges that stop above the neckline. If anything doesn't
// line up, the result is left exactly as the AI made it.

/** A face box in Gemini's convention: [ymin, xmin, ymax, xmax] normalized to 0–1000. */
export interface FaceBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export const FACE_PROMPT =
  'Find the face of the main person in this photo. Return JSON {"box_2d": [ymin, xmin, ymax, xmax]} with integer ' +
  "coordinates normalized to 0-1000. The box should cover the face from the hairline to the chin and ear to ear, " +
  'without the neck. If there is no clear face, return {"box_2d": null}.';

/** Reads a face box from the model's JSON reply ({box_2d}, [{box_2d}] or a bare [4 numbers]). */
export function parseFaceBox(text: string | undefined): FaceBox | null {
  if (!text) return null;
  let value: unknown;
  try {
    value = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === "object") value = value[0];
  const raw = Array.isArray(value) ? value : (value as { box_2d?: unknown } | null)?.box_2d;
  if (!Array.isArray(raw) || raw.length !== 4 || !raw.every((n) => typeof n === "number" && Number.isFinite(n))) {
    return null;
  }
  const [ymin, xmin, ymax, xmax] = raw as number[];
  if (ymin < 0 || xmin < 0 || ymax > 1000 || xmax > 1000 || ymax <= ymin || xmax <= xmin) return null;
  const area = ((ymax - ymin) * (xmax - xmin)) / 1e6;
  if (area < 0.0004 || area > 0.5) return null; // a speck or most of the picture: not a usable face
  return { ymin, xmin, ymax, xmax };
}

interface PixelBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

function toPixels(b: FaceBox, width: number, height: number): PixelBox {
  const l = (b.xmin / 1000) * width;
  const r = (b.xmax / 1000) * width;
  const t = (b.ymin / 1000) * height;
  const bt = (b.ymax / 1000) * height;
  return { cx: (l + r) / 2, cy: (t + bt) / 2, w: r - l, h: bt - t };
}

/** True when two face boxes (same framing, any resolution) are about the same place and size. */
export function facesAgree(a: FaceBox, b: FaceBox): boolean {
  const wa = a.xmax - a.xmin;
  const wb = b.xmax - b.xmin;
  const ha = a.ymax - a.ymin;
  const hb = b.ymax - b.ymin;
  const dx = (a.xmin + a.xmax) / 2 - (b.xmin + b.xmax) / 2;
  const dy = (a.ymin + a.ymax) / 2 - (b.ymin + b.ymax) / 2;
  const size = Math.sqrt((wb / wa) * (hb / ha));
  return Math.hypot(dx, dy) <= 0.3 * Math.max(wa, wb) && size >= 0.8 && size <= 1.25;
}

const N = 64; // alignment works on a 64×64 view of the head
/** Largest mean squared grey-level difference still counted as "the same head" (RMS ≈ 42 of 255). */
export const MAX_ALIGN_ERROR = 1800;

interface Gray {
  data: Buffer;
  width: number;
  height: number;
}

function sample(g: Gray, x: number, y: number): number {
  const x0 = Math.max(0, Math.min(g.width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(g.height - 1, Math.floor(y)));
  const x1 = Math.min(g.width - 1, x0 + 1);
  const y1 = Math.min(g.height - 1, y0 + 1);
  const fx = Math.max(0, Math.min(1, x - x0));
  const fy = Math.max(0, Math.min(1, y - y0));
  const top = g.data[y0 * g.width + x0] * (1 - fx) + g.data[y0 * g.width + x1] * fx;
  const bottom = g.data[y1 * g.width + x0] * (1 - fx) + g.data[y1 * g.width + x1] * fx;
  return top * (1 - fy) + bottom * fy;
}

export type RestoreResult =
  | { status: "restored"; image: ImageData; error: number }
  | { status: "moved" | "edge"; error?: number };

/**
 * Blend her face from `original` into `result`. Boxes come from the face
 * detector. Returns "moved" when the head isn't in the same place (pose or
 * framing changed) and "edge" when the face is too close to the border.
 */
export async function restoreFace(opts: {
  original: ImageData;
  originalBox: FaceBox;
  result: ImageData;
  resultBox: FaceBox;
}): Promise<RestoreResult> {
  const { original, result } = opts;
  if (!facesAgree(opts.originalBox, opts.resultBox)) return { status: "moved" };

  const om = await sharp(original.data).metadata();
  const rm = await sharp(result.data).metadata();
  const OW = om.width ?? 0;
  const OH = om.height ?? 0;
  const RW = rm.width ?? 0;
  const RH = rm.height ?? 0;
  const o = toPixels(opts.originalBox, OW, OH);
  const v = toPixels(opts.resultBox, RW, RH);
  const k0 = Math.sqrt((v.w / o.w) * (v.h / o.h)); // result pixels per original pixel, around the face

  // The head region we compare: 1.7× the face box, nudged up to take in the hair.
  const hw = o.w * 1.7;
  const hh = o.h * 1.7;
  const hx = o.cx;
  const hy = o.cy - o.h * 0.1;
  const refRect = { left: Math.round(hx - hw / 2), top: Math.round(hy - hh / 2), width: Math.round(hw), height: Math.round(hh) };
  if (refRect.left < 0 || refRect.top < 0 || refRect.left + refRect.width > OW || refRect.top + refRect.height > OH) {
    return { status: "edge" };
  }
  const ref = await sharp(original.data).extract(refRect).resize(N, N, { fit: "fill" }).greyscale().raw().toBuffer();

  // One grey copy of the result around the head, at the same detail level as `ref`.
  const maxShift = 0.08 * v.w;
  const span = Math.max(hw, hh) * k0 * 1.15 + 2 * maxShift;
  const area = {
    left: Math.max(0, Math.round(v.cx - span / 2)),
    top: Math.max(0, Math.round(v.cy - o.h * 0.1 * k0 - span / 2)),
  };
  const areaW = Math.min(RW - area.left, Math.round(span));
  const areaH = Math.min(RH - area.top, Math.round(span));
  const f = N / (hw * k0); // downscale so the head is about N pixels across
  const grayW = Math.max(8, Math.round(areaW * f));
  const grayH = Math.max(8, Math.round(areaH * f));
  const g: Gray = {
    data: await sharp(result.data)
      .extract({ left: area.left, top: area.top, width: areaW, height: areaH })
      .resize(grayW, grayH, { fit: "fill" })
      .greyscale()
      .raw()
      .toBuffer(),
    width: grayW,
    height: grayH,
  };
  const fx = grayW / areaW;
  const fy = grayH / areaH;

  // Try small changes of scale and position; keep the one that matches best.
  const step = Math.max(1, 0.01 * v.w);
  let best = { error: Infinity, k: k0, dx: 0, dy: 0 };
  for (let s = -0.06; s <= 0.0601; s += 0.015) {
    const k = k0 * (1 + s);
    for (let dy = -maxShift; dy <= maxShift + 1e-6; dy += step) {
      for (let dx = -maxShift; dx <= maxShift + 1e-6; dx += step) {
        let err = 0;
        for (let j = 0; j < N; j++) {
          const yo = hy - hh / 2 + ((j + 0.5) * hh) / N;
          const yr = (v.cy + dy + (yo - o.cy) * k - area.top) * fy;
          for (let i = 0; i < N; i++) {
            const xo = hx - hw / 2 + ((i + 0.5) * hw) / N;
            const xr = (v.cx + dx + (xo - o.cx) * k - area.left) * fx;
            const d = ref[j * N + i] - sample(g, xr, yr);
            err += d * d;
          }
        }
        err /= N * N;
        if (err < best.error) best = { error: err, k, dx, dy };
      }
    }
  }
  if (best.error > MAX_ALIGN_ERROR) return { status: "moved", error: best.error };

  // Her face from the original, scaled and placed where the aligned head is.
  const PW = Math.round(o.w * 1.6);
  const PH = Math.round(o.h * 1.5);
  const PL = Math.round(o.cx - PW / 2);
  const PT = Math.round(o.cy - PH / 2);
  const tw = Math.round(PW * best.k);
  const th = Math.round(PH * best.k);
  const left = Math.round(v.cx + best.dx - tw / 2);
  const top = Math.round(v.cy + best.dy - th / 2);
  if (PL < 0 || PT < 0 || PL + PW > OW || PT + PH > OH || left < 0 || top < 0 || left + tw > RW || top + th > RH) {
    return { status: "edge" };
  }
  const patch = await sharp(original.data).extract({ left: PL, top: PT, width: PW, height: PH }).resize(tw, th).removeAlpha().toBuffer();

  // Soft oval over the face, fading out just below the chin so necklines and necklaces stay as made.
  const fw = o.w * best.k;
  const fh = o.h * best.k;
  const chin = th / 2 + fh / 2;
  const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="${th}"><defs>
<filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(fw * 0.07).toFixed(2)}"/></filter>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="${th}" gradientUnits="userSpaceOnUse">
<stop offset="${((chin - fh * 0.06) / th).toFixed(4)}" stop-color="#fff"/><stop offset="${Math.min(1, (chin + fh * 0.03) / th).toFixed(4)}" stop-color="#000"/></linearGradient>
<mask id="m"><rect width="100%" height="100%" fill="url(#g)"/></mask></defs>
<rect width="100%" height="100%" fill="#000"/>
<g mask="url(#m)"><ellipse cx="${tw / 2}" cy="${(th / 2 - fh * 0.02).toFixed(2)}" rx="${(fw * 0.56).toFixed(2)}" ry="${(fh * 0.56).toFixed(2)}" fill="#fff" filter="url(#b)"/></g></svg>`;
  const mask = await sharp(Buffer.from(maskSvg)).resize(tw, th).greyscale().raw().toBuffer();
  const overlay = await sharp(patch)
    .joinChannel(mask, { raw: { width: tw, height: th, channels: 1 } })
    .png()
    .toBuffer();
  const data = await sharp(result.data).composite([{ input: overlay, left, top }]).png().toBuffer();
  return { status: "restored", image: { data, mimeType: "image/png" }, error: best.error };
}

/**
 * A close-up of her head (face and hair) to send with tweaks, instead of her
 * whole original photo: the model can't copy her old outfit or background
 * from it, only her face and hair.
 */
export async function headCrop(image: ImageData, box: FaceBox): Promise<ImageData> {
  const meta = await sharp(image.data).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  const p = toPixels(box, W, H);
  const w = p.w * 2.2;
  const h = p.h * 2.3;
  const left = Math.max(0, Math.round(p.cx - w / 2));
  const top = Math.max(0, Math.round(p.cy - p.h * 0.15 - h / 2));
  const width = Math.min(W - left, Math.round(w));
  const height = Math.min(H - top, Math.round(h));
  const data = await sharp(image.data)
    .extract({ left, top, width, height })
    .resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();
  return { data, mimeType: "image/jpeg" };
}

// ---- used by the API routes ---------------------------------------------------

/** Face restore is on unless FACE_RESTORE=off. */
export function faceRestoreEnabled(): boolean {
  return process.env.FACE_RESTORE !== "off";
}

/** Her face box, or null if the engine can't tell, it's switched off, or anything fails. */
export async function findFace(engine: ImageEngine, image: ImageData): Promise<FaceBox | null> {
  if (!engine.detectFace || !faceRestoreEnabled()) return null;
  try {
    return await engine.detectFace(image);
  } catch {
    return null;
  }
}

export type KeepFaceStatus = "restored" | "moved" | "edge" | "no-face" | "off" | "error";

/** `result` with her face from `original` blended back in when it lines up, else `result` unchanged. */
export async function keepHerFace(
  engine: ImageEngine,
  original: ImageData,
  originalBox: FaceBox | null,
  result: ImageData,
): Promise<{ image: ImageData; face: KeepFaceStatus }> {
  if (!faceRestoreEnabled() || !engine.detectFace) return { image: result, face: "off" };
  if (!originalBox) return { image: result, face: "no-face" };
  const resultBox = await findFace(engine, result);
  if (!resultBox) return { image: result, face: "no-face" };
  try {
    const out = await restoreFace({ original, originalBox, result, resultBox });
    return out.status === "restored" ? { image: out.image, face: "restored" } : { image: result, face: out.status };
  } catch (err) {
    console.error("[face] restore failed:", err);
    return { image: result, face: "error" };
  }
}
