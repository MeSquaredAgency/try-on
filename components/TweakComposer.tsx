"use client";

import { motion } from "motion/react";
import {
  ArrowUp,
  Contrast,
  Footprints,
  MountainSnow,
  MoveVertical,
  Palette,
  Ruler,
  ScanFace,
  Scissors,
  Shirt,
  ShoppingBag,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import type { Tweak } from "@/lib/use-studio";
import { HangerIcon } from "./ui";

type Chip = { label: string; icon: LucideIcon; instruction?: string; fill?: string; withOutfit?: boolean };

// One-tap tweaks. "fill" chips start a sentence for her to finish.
const CHIPS: Chip[] = [
  {
    label: "Closer to the outfit",
    icon: Shirt,
    instruction: "Make the clothing match the outfit reference more exactly: colours, fabric, pattern, cut and details",
    withOutfit: true,
  },
  { label: "Better fit", icon: Ruler, instruction: "Make the outfit fit her body more naturally, with realistic drape, folds and shadows" },
  { label: "Match the light", icon: Contrast, instruction: "Make the lighting and colour of the outfit blend naturally with the rest of the photo" },
  { label: "Keep my face", icon: ScanFace, instruction: "Restore her face exactly as in the reference photo of her" },
  { label: "Keep my hair", icon: UserRound, instruction: "Restore her hair exactly as in the reference photo of her" },
  { label: "Shorter", icon: Scissors, instruction: "Make the hem a little shorter" },
  { label: "Longer", icon: MoveVertical, instruction: "Make the hem a little longer" },
  { label: "No bag", icon: ShoppingBag, instruction: "Remove the bag and any bag straps" },
  { label: "Brighten", icon: Sun, instruction: "Brighten the photo slightly and make it look crisp, like a good phone photo" },
  { label: "Shoes", icon: Footprints, fill: "Change the shoes to " },
  { label: "Colour", icon: Palette, fill: "Change the colour of the " },
  { label: "Background", icon: MountainSnow, fill: "Change the background to " },
];

export function TweakChips({ disabled, onTweak, onFill }: { disabled: boolean; onTweak: (t: Tweak) => void; onFill: (text: string) => void }) {
  return (
    <div className="fade-r no-scrollbar -mx-5 flex scroll-px-5 gap-2.5 overflow-x-auto px-5 py-1.5">
      {CHIPS.map((chip) => {
        const Icon = chip.icon;
        return (
          <motion.button
            key={chip.label}
            type="button"
            disabled={disabled}
            whileTap={{ scale: 0.95 }}
            onClick={() =>
              chip.fill ? onFill(chip.fill) : chip.instruction && onTweak({ instruction: chip.instruction, withOutfit: Boolean(chip.withOutfit) })
            }
            className="raised flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-3.5 pr-4 text-[14px] font-semibold text-ink shadow-soft disabled:opacity-50"
          >
            <Icon size={16} strokeWidth={1.75} className="text-accent" />
            {chip.label}
          </motion.button>
        );
      })}
    </div>
  );
}

export interface ComposerHandle {
  fill: (text: string) => void;
}

/** iMessage-style bar pinned to the bottom of the look screen. */
export const TweakComposer = forwardRef<ComposerHandle, { disabled: boolean; onTweak: (t: Tweak) => void }>(
  function TweakComposer({ disabled, onTweak }, ref) {
    const [text, setText] = useState("");
    const [withOutfit, setWithOutfit] = useState(false);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    function resize() {
      const el = inputRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }

    useImperativeHandle(ref, () => ({
      fill(value: string) {
        setText(value);
        requestAnimationFrame(() => {
          const el = inputRef.current;
          if (!el) return;
          el.focus();
          el.setSelectionRange(value.length, value.length);
          resize();
        });
      },
    }));

    function submit() {
      const instruction = text.trim();
      if (!instruction || disabled) return;
      onTweak({ instruction, withOutfit });
      setText("");
      requestAnimationFrame(resize);
      inputRef.current?.blur();
    }

    return (
      <div className="mt-4">
        <form
          className="raised flex items-end gap-1.5 rounded-[28px] p-1.5 shadow-soft"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <button
            type="button"
            onClick={() => setWithOutfit((v) => !v)}
            aria-pressed={withOutfit}
            aria-label={withOutfit ? "Outfit photo will be sent with your tweak" : "Also send the outfit photo"}
            title="Use the outfit photo as a reference"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
              withOutfit ? "bg-pastel-2 text-accent ring-1 ring-ring" : "text-muted"
            }`}
          >
            <HangerIcon size={21} strokeWidth={1.6} />
          </button>
          <textarea
            ref={inputRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              resize();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={1}
            maxLength={500}
            enterKeyHint="send"
            placeholder="Describe a change…"
            aria-label="Describe a change"
            className="min-h-11 flex-1 resize-none bg-transparent py-[11px] text-[16px] leading-[22px] text-ink outline-none placeholder:text-muted/80"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.9 }}
            disabled={disabled || !text.trim()}
            aria-label="Apply tweak"
            className="bg-primary-grad flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-on-primary transition-colors disabled:bg-none disabled:bg-[var(--disabled-bg)] disabled:text-[var(--disabled-fg)]"
          >
            <ArrowUp size={20} strokeWidth={2.2} />
          </motion.button>
        </form>
        <p className="mt-2 px-2 text-[12px] leading-snug text-muted">
          {withOutfit ? "The outfit photo will be sent along as a reference." : "Tip: tap the hanger to send the outfit photo too."}
        </p>
      </div>
    );
  },
);
