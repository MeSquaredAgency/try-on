"use client";

import type { Version } from "@/lib/store";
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
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {versions.map((v, i) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onSelect(i)}
          aria-label={`Version ${i + 1}: ${v.label}`}
          aria-pressed={i === current}
          className={`relative h-16 w-12 shrink-0 overflow-hidden rounded-xl ${
            i === current ? "ring-[3px] ring-accent ring-offset-2 ring-offset-bg" : "opacity-75"
          }`}
        >
          <StoredImage id={v.imageId} alt="" className="h-full w-full object-cover" />
          <span className="absolute bottom-0.5 left-0.5 rounded-md bg-black/60 px-1 text-[10px] text-white">{i + 1}</span>
        </button>
      ))}
    </div>
  );
}
