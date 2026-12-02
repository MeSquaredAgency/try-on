// One-tap tweaks on the look screen. `instruction` goes to the model; `label` is
// what she sees, both on the button and as the name of the version it makes.
// "fill" presets start a sentence for her to finish instead of running at once.

export interface TweakPreset {
  label: string;
  instruction?: string;
  fill?: string;
  withOutfit?: boolean;
  /** Handled specially by the server (see app/api/edit). */
  preset?: "keep-face";
  /** An outfit-only change: put her real face back afterwards. */
  restoreFace?: boolean;
  /** Instructions this button used to send, so old versions still show its label. */
  legacy?: string[];
}

export const TWEAK_PRESETS: TweakPreset[] = [
  {
    label: "Closer to the outfit",
    instruction: "Make the clothing match the outfit reference more exactly: colours, fabric, pattern, cut and details",
    withOutfit: true,
    restoreFace: true,
  },
  {
    label: "Better fit",
    instruction: "Make the outfit fit her body more naturally, with realistic drape, folds and shadows",
    restoreFace: true,
  },
  { label: "Match the light", instruction: "Make the lighting and colour of the outfit blend naturally with the rest of the photo" },
  {
    label: "Keep my face",
    // Normally done without the AI (her real face is blended back in); this is the fallback.
    instruction:
      "Make her face match the close-up reference of her exactly: the same face shape, eyes, nose, lips, skin tone and expression. Keep her outfit, hair, pose and background exactly as they are in Image 1",
    preset: "keep-face",
    withOutfit: true,
    legacy: ["Restore her face exactly as in the reference photo of her"],
  },
  {
    label: "Keep my hair",
    instruction:
      "Make her hair match the close-up reference of her exactly: colour, length, texture, parting and style. Keep her face, outfit, pose and background exactly as they are in Image 1",
    withOutfit: true,
    restoreFace: true,
    legacy: ["Restore her hair exactly as in the reference photo of her"],
  },
  { label: "Shorter", instruction: "Make the hem a little shorter", restoreFace: true },
  { label: "Longer", instruction: "Make the hem a little longer", restoreFace: true },
  { label: "No bag", instruction: "Remove the bag and any bag straps", restoreFace: true },
  { label: "Brighten", instruction: "Brighten the photo slightly and make it look crisp, like a good phone photo" },
  { label: "Shoes", fill: "Change the shoes to " },
  { label: "Colour", fill: "Change the colour of the " },
  { label: "Background", fill: "Change the background to " },
];

const MAX_LABEL = 44;

/** The stored name for a version made from a tweak: the button's label, or her own words, shortened. */
export function tweakVersionLabel(instruction: string, presetLabel?: string): string {
  if (presetLabel) return presetLabel;
  const text = instruction.trim();
  return text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 2).trimEnd()}…` : text;
}

/**
 * Versions saved before tweaks had their own labels were named after the model
 * instruction ("Restore her face exactly as…"). Show those by the button's name.
 */
export function displayVersionLabel(label: string): string {
  const shortened = label.endsWith("…");
  const stem = shortened ? label.slice(0, -1).trimEnd() : label;
  if (!stem) return label;
  const preset = TWEAK_PRESETS.find((p) =>
    [p.instruction, ...(p.legacy ?? [])].some(
      (text) => text && (shortened ? text.startsWith(stem) : text === stem),
    ),
  );
  return preset?.label ?? label;
}
