"use client";

import { motion } from "motion/react";
import type { Version } from "@/lib/store";
import { displayVersionLabel } from "@/lib/tweaks";
import { StoredImage } from "./StoredImage";

export function VersionStrip({
  versions,
  current,
  onSelect,
}: {
  versions: Version[];
  current: number;
  onSelect: (index: number) => void;
}) {
  if (versions.length < 2) return null;
  return (
    <div className="no-scrollbar -mx-5 overflow-x-auto px-5 py-2.5">
      <div className="mx-auto flex w-max gap-3">
      {versions.map((v, i) => {
        const active = i === current;
        return (
          <motion.button
            key={v.id}
            type="button"
            onClick={() => onSelect(i)}
            whileTap={{ scale: 0.94 }}
            aria-label={`Version ${i + 1}: ${displayVersionLabel(v.label)}`}
            aria-pressed={active}
            className={`no-callout relative h-[68px] w-[52px] shrink-0 overflow-hidden rounded-[14px] shadow-soft transition-[opacity,box-shadow] ${
              active ? "ring-[2.5px] ring-ring ring-offset-2 ring-offset-bg" : "opacity-65"
            }`}
          >
            <StoredImage id={v.imageId} alt="" className="h-full w-full object-cover" />
            <span className="absolute bottom-1 left-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white/90 px-1 text-[11px] font-semibold text-[#1d2b3f]">
              {i + 1}
            </span>
          </motion.button>
        );
      })}
      </div>
    </div>
  );
}
