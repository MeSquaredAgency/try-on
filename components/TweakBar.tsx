"use client";

import { useRef, useState } from "react";
import { SendIcon } from "./icons";

export interface Tweak {
  instruction: string;
  withOutfit: boolean;
}

type Chip = { label: string; instruction?: string; fill?: string; withOutfit?: boolean };

// Quick one-tap tweaks. "fill" chips start a sentence for her to finish.
const CHIPS: Chip[] = [
  {
    label: "Closer to the outfit",
    instruction: "Make the clothing match the outfit reference more exactly: colours, fabric, pattern, cut and details",
    withOutfit: true,
  },
  { label: "Better fit", instruction: "Make the outfit fit her body more naturally, with realistic drape, folds and shadows" },
  { label: "Match the lighting", instruction: "Make the lighting and colour of the outfit blend naturally with the rest of the photo" },
  { label: "Keep my face", instruction: "Restore her face exactly as in the reference photo of her" },
  { label: "Keep my hair", instruction: "Restore her hair exactly as in the reference photo of her" },
  { label: "Shorter", instruction: "Make the hem a little shorter" },
  { label: "Longer", instruction: "Make the hem a little longer" },
  { label: "Remove bag", instruction: "Remove the bag and any bag straps" },
  { label: "Brighten", instruction: "Brighten the photo slightly and make it look crisp, like a good phone photo" },
  { label: "Shoes…", fill: "Change the shoes to " },
  { label: "Colour…", fill: "Change the colour of the " },
  { label: "Background…", fill: "Change the background to " },
];

export function TweakBar({ disabled, onTweak }: { disabled: boolean; onTweak: (t: Tweak) => void }) {
  const [text, setText] = useState("");
  const [withOutfit, setWithOutfit] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const instruction = text.trim();
    if (!instruction || disabled) return;
    onTweak({ instruction, withOutfit });
    setText("");
    inputRef.current?.blur();
  }

  return (
    <div className="space-y-3">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (chip.fill) {
                setText(chip.fill);
                requestAnimationFrame(() => {
                  const el = inputRef.current;
                  el?.focus();
                  el?.setSelectionRange(chip.fill!.length, chip.fill!.length);
                });
              } else if (chip.instruction) {
                onTweak({ instruction: chip.instruction, withOutfit: Boolean(chip.withOutfit) });
              }
            }}
            className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-2 text-sm whitespace-nowrap active:bg-surface-2 disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          maxLength={500}
          enterKeyHint="send"
          placeholder="Describe a tweak… e.g. tuck in the shirt"
          className="max-h-32 min-h-12 flex-1 resize-none rounded-3xl border border-line bg-surface px-4 py-3 leading-snug outline-none placeholder:text-muted focus:border-accent"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink disabled:opacity-40"
          aria-label="Apply tweak"
        >
          <SendIcon />
        </button>
      </form>
      <label className="flex items-center gap-2 text-sm text-muted">
        <input
          type="checkbox"
          checked={withOutfit}
          onChange={(e) => setWithOutfit(e.target.checked)}
          className="h-4 w-4 accent-[var(--accent)]"
        />
        Also send the outfit photo with my tweak
      </label>
    </div>
  );
}
