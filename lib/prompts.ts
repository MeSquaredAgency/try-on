// Prompt text for the image model. Kept in one place so it is easy to tune.
// Images are always attached in the same order they are described here.

const MAX_NOTE = 500;

function clean(text: string | undefined): string {
  return (text ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE);
}

export function buildTryOnPrompt(notes?: string): string {
  const extra = clean(notes);
  return [
    "You are an expert fashion photo retoucher doing a virtual try-on.",
    "Image 1 is a photo of the client. Image 2 is a reference picture of an outfit (often a screenshot from a shop or social media).",
    "Edit Image 1 so the client is wearing the outfit from Image 2.",
    "",
    "Copy the outfit faithfully from Image 2: every visible garment (top, bottoms or dress, outerwear, and shoes, bag and accessories if clearly part of the look), the exact colours, fabric and texture, print or pattern and its scale, neckline, sleeve length, fit and silhouette, hem length, and details such as buttons, seams, straps and embellishments. Fit it naturally to the client's body and pose with realistic drape, folds, shadows and contact with the body.",
    "",
    "Keep everything else from Image 1 exactly the same: her face and facial features, expression, identity, hair, skin tone, body shape and proportions, pose, hands, background, lighting direction and colour, camera angle, framing, depth of field and photo quality. Only the clothing should change. If Image 2 does not show part of the outfit (for example shoes), keep what she already has unless it clearly clashes.",
    "",
    "Her face matters most. It must stay exactly hers: the same face shape, jawline, eyes, eyebrows, nose, lips, skin tone and texture, makeup and expression. Do not slim, smooth, lighten, beautify or otherwise change her face.",
    "",
    "Ignore everything in Image 2 that is not the outfit. Any person in Image 2 is someone else: never use their face, skin, hair, body or pose. Also ignore the background and any captions, usernames, buttons, price tags, watermarks or other app interface elements.",
    "",
    "Return one photorealistic image with the same framing and aspect ratio as Image 1.",
    extra ? `\nExtra instructions from the client: ${extra}` : "",
  ]
    .join("\n")
    .trim();
}

export interface EditPromptOptions {
  instruction: string;
  hasPersonRef: boolean;
  hasOutfitRef: boolean;
}

export function buildEditPrompt({ instruction, hasPersonRef, hasOutfitRef }: EditPromptOptions): string {
  const change = clean(instruction);
  const lines = ["You are an expert fashion photo retoucher.", "Image 1 is the photo to edit."];
  let n = 2;
  if (hasPersonRef) {
    lines.push(
      `Image ${n} is a close-up of the same person's head from her original photo. Use it only as a reference to keep her face, hair and identity accurate.`,
    );
    n++;
  }
  if (hasOutfitRef) {
    lines.push(`Image ${n} is the outfit she wants to wear. Use it as the reference for the clothing.`);
  }
  lines.push(
    "",
    `Make only this change to Image 1: "${change}"`,
    "",
    "Keep everything else in Image 1 exactly as it is: her face, identity, expression, hair, skin tone, body, pose, the rest of the outfit, the background, lighting and framing. Never put back clothing from any other image unless the change asks for it.",
    "Return one photorealistic image with the same framing and aspect ratio as Image 1.",
  );
  return lines.join("\n");
}

// Aspect ratios accepted by the Gemini image models' imageConfig.aspectRatio.
export const SUPPORTED_ASPECT_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9", "21:9"] as const;

export function nearestAspectRatio(width: number, height: number): string {
  if (!(width > 0 && height > 0)) return "3:4";
  const target = Math.log(width / height);
  let best: string = SUPPORTED_ASPECT_RATIOS[0];
  let bestDiff = Infinity;
  for (const ratio of SUPPORTED_ASPECT_RATIOS) {
    const [w, h] = ratio.split(":").map(Number);
    const diff = Math.abs(Math.log(w / h) - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = ratio;
    }
  }
  return best;
}
