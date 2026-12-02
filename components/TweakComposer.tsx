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
import { TWEAK_PRESETS } from "@/lib/tweaks";
import type { Tweak } from "@/lib/use-studio";
import { HangerIcon } from "./ui";

// Icons for the one-tap tweaks in lib/tweaks.ts, by label.
const ICONS: Record<string, LucideIcon> = {
  "Closer to the outfit": Shirt,
  "Better fit": Ruler,
  "Match the light": Contrast,
  "Keep my face": ScanFace,
  "Keep my hair": UserRound,
  Shorter: Scissors,
  Longer: MoveVertical,
  "No bag": ShoppingBag,
  Brighten: Sun,
  Shoes: Footprints,
  Colour: Palette,
  Background: MountainSnow,
};

export function TweakChips({ disabled, onTweak, onFill }: { disabled: boolean; onTweak: (t: Tweak) => void; onFill: (text: string) => void }) {
  return (
    <div className="fade-r no-scrollbar -mx-5 flex scroll-px-5 gap-2.5 overflow-x-auto px-5 py-1.5">
      {TWEAK_PRESETS.map((chip) => {
        const Icon = ICONS[chip.label] ?? Shirt;
        return (
          <motion.button
            key={chip.label}
            type="button"
            disabled={disabled}
            whileTap={{ scale: 0.95 }}
            onClick={() =>
              chip.fill
                ? onFill(chip.fill)
                : chip.instruction &&
                  onTweak({
                    instruction: chip.instruction,
                    label: chip.label,
                    withOutfit: Boolean(chip.withOutfit),
                    preset: chip.preset,
                    restoreFace: chip.restoreFace,
                  })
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

/** Message-style bar under the tweak chips for describing a change in her own words. */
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
