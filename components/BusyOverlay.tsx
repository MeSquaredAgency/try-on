"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { StoredImage } from "./StoredImage";
import { Spark } from "./ui";

const CAPTIONS = [
  "Choosing the fabric…",
  "Tailoring the fit…",
  "Steaming out the creases…",
  "Matching the light…",
  "Final touches…",
];

export function BusyOverlay({
  title,
  backdropId,
  onCancel,
}: {
  title: string;
  backdropId?: string | null;
  onCancel: () => void;
}) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const caption = CAPTIONS[Math.min(CAPTIONS.length - 1, Math.floor(seconds / 4.5))];
  // Eases toward ~95% so it always feels like it's moving, never "done" early.
  const progress = 0.08 + 0.87 * (1 - Math.exp(-seconds / 11));

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden px-8"
      role="status"
      aria-live="polite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="absolute inset-0 bg-bg" />
      {backdropId && (
        <StoredImage id={backdropId} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-3xl" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[var(--bg-top)]/70 via-bg/60 to-bg/90" />

      <div className="relative flex w-full max-w-[300px] flex-col items-center">
        <motion.div
          className="relative aspect-[3/4] w-[62%] overflow-hidden rounded-[28px] bg-surface shadow-lift ring-1 ring-white/50"
          initial={{ scale: 0.94, y: 10 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
        >
          {backdropId && <StoredImage id={backdropId} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-[rgb(191_216_238/0.28)] mix-blend-soft-light" />
          <div className="animate-sweep absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
        </motion.div>

        <p className="mt-8 flex items-center gap-2 font-serif text-[30px] leading-none text-ink">
          <Spark size={14} className="text-accent" />
          {title}
          <Spark size={14} className="text-accent" />
        </p>
        <div className="mt-3 h-6">
          <AnimatePresence mode="wait">
            <motion.p
              key={caption}
              className="font-serif text-[19px] italic text-ink-soft"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35 }}
            >
              {caption}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="mt-7 h-1 w-52 overflow-hidden rounded-full bg-ink/10">
          <motion.div
            className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-pastel to-ring"
            initial={{ width: "8%" }}
            animate={{ width: `${Math.round(progress * 100)}%` }}
            transition={{ duration: 1, ease: "linear" }}
          >
            <span className="animate-sweep absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
          </motion.div>
        </div>
        <p className="mt-3 text-[12px] tabular-nums text-muted">Usually 10–30 seconds</p>

        <button type="button" onClick={onCancel} className="mt-8 rounded-full px-5 py-2.5 text-[15px] font-semibold text-accent">
          Cancel
        </button>
      </div>
    </motion.div>
  );
}
