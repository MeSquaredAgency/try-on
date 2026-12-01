import sharp from "sharp";
import type { ImageData } from "@/lib/engines/types";

export const MAX_EDGE = 1536;
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;

export class BadInputError extends Error {}

/**
 * Re-encode any incoming image: apply EXIF rotation, strip metadata (incl. GPS),
 * cap the long edge and convert to JPEG. Keeps requests to the model small and
 * consistent no matter what the phone or Shortcut sent.
 */
export async function normalizeImage(
  input: Blob | Buffer,
  maxEdge = MAX_EDGE,
): Promise<ImageData & { width: number; height: number }> {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(await input.arrayBuffer());
  if (buf.length === 0) throw new BadInputError("The image was empty.");
  if (buf.length > MAX_UPLOAD_BYTES) throw new BadInputError("That image is too large (max 12 MB).");
  try {
    const { data, info } = await sharp(buf, { failOn: "error" })
      .rotate()
      .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    return { data, mimeType: "image/jpeg", width: info.width, height: info.height };
  } catch {
    throw new BadInputError("That file doesn't look like a supported image.");
  }
}

/** Model output (often PNG) → compact JPEG so responses stay well under Vercel's 4.5 MB limit. */
export async function toJpeg(img: ImageData): Promise<Buffer> {
  return sharp(img.data).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}

export async function dimensions(img: ImageData): Promise<{ width: number; height: number }> {
  const meta = await sharp(img.data).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0 };
}

export function formFile(form: FormData, name: string): Blob | null {
  const v = form.get(name);
  return v && typeof v !== "string" ? v : null;
}
