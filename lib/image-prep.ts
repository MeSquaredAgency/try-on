// Client-side image prep: redraw through a canvas so EXIF (including GPS) is
// dropped, orientation is baked in, and big phone photos shrink before upload.

export function fitWithin(width: number, height: number, maxEdge: number) {
  if (width <= maxEdge && height <= maxEdge) return { width, height };
  const scale = maxEdge / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function loadImage(blob: Blob): Promise<{ img: HTMLImageElement; release: () => void }> {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = "async";
  return new Promise((resolve, reject) => {
    img.onload = () => resolve({ img, release: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image. Try a JPEG or PNG."));
    };
    img.src = url;
  });
}

export async function prepImage(
  file: Blob,
  maxEdge = 1536,
  quality = 0.9,
): Promise<{ blob: Blob; width: number; height: number }> {
  const { img, release } = await loadImage(file);
  try {
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, maxEdge);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas not available");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't encode image"))), "image/jpeg", quality),
    );
    // iOS keeps canvas memory around; release it explicitly.
    canvas.width = 0;
    canvas.height = 0;
    return { blob, width, height };
  } finally {
    release();
  }
}

export async function imageSize(blob: Blob): Promise<{ width: number; height: number }> {
  const { img, release } = await loadImage(blob);
  release();
  return { width: img.naturalWidth, height: img.naturalHeight };
}
