"use client";

import { MoveHorizontal } from "lucide-react";
import { useRef, useState } from "react";

// Drag-to-reveal before/after. Both images are letterboxed into the same box
// so they line up when the model keeps the original framing.
export function CompareSlider({ before, after, alt }: { before: string | null; after: string; alt: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);
  const dragging = useRef(false);

  function update(clientX: number) {
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos(Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100)));
  }

  return (
    <div
      ref={boxRef}
      className="no-callout relative h-full w-full touch-none"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && update(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      role="slider"
      aria-label="Compare with your original photo"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setPos((p) => Math.max(0, p - 5));
        if (e.key === "ArrowRight") setPos((p) => Math.min(100, p + 5));
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local blob: URL */}
      <img src={after} alt={alt} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      {before && (
        // eslint-disable-next-line @next/next/no-img-element -- local blob: URL
        <img
          src={before}
          alt="Your original photo"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
          draggable={false}
        />
      )}
      <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pos}%` }}>
        <div className="absolute inset-y-0 -ml-px w-0.5 bg-white shadow-[0_0_8px_rgb(0_0_0/0.25)]" />
        <div className="absolute top-1/2 -ml-[22px] -mt-[22px] flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#1d2b3f] shadow-lift backdrop-blur-md">
          <MoveHorizontal size={18} strokeWidth={1.8} />
        </div>
      </div>
      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/80 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1d2b3f] backdrop-blur-md">
        Before
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-white/80 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#1d2b3f] backdrop-blur-md">
        After
      </span>
    </div>
  );
}
