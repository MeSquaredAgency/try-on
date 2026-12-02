"use client";

import { AnimatePresence, motion } from "motion/react";
import { Pencil, UserRound } from "lucide-react";
import { HangerIcon } from "./ui";
import { StoredImage } from "./StoredImage";

/** Big portrait card on the home screen: "You" or "The look". */
export function PhotoCard({
  kind,
  photoId,
  badge,
  onClick,
}: {
  kind: "person" | "outfit";
  photoId: string | null;
  badge?: number;
  onClick: () => void;
}) {
  const label = kind === "person" ? "You" : "The look";
  const empty = kind === "person" ? "Add your photo" : "Add an outfit";
  const hint = kind === "person" ? "Full length, good light" : "Screenshot, photo or paste";

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.975 }}
      transition={{ type: "spring", stiffness: 500, damping: 32 }}
      aria-label={photoId ? `Change ${label.toLowerCase()}` : empty}
      className="no-callout relative aspect-[3/4] w-full overflow-hidden rounded-[26px] bg-surface text-left shadow-lift"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {photoId ? (
          <motion.div
            key={photoId}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <StoredImage id={photoId} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent" />
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-pastel-2 to-surface px-4 text-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-accent shadow-soft">
              {kind === "person" ? <UserRound size={24} strokeWidth={1.5} /> : <HangerIcon size={26} strokeWidth={1.5} />}
            </span>
            <span>
              <span className="block font-serif text-[21px] leading-tight text-ink">{empty}</span>
              <span className="mt-1 block text-[12px] text-muted">{hint}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {photoId ? (
        <span className="absolute bottom-3 left-3 rounded-full bg-white/80 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#1d2b3f] backdrop-blur-md">
          {label}
        </span>
      ) : (
        <span className="eyebrow absolute left-0 right-0 top-4 text-center">{label}</span>
      )}
      {photoId && (
        <span className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#1d2b3f] backdrop-blur-md">
          <Pencil size={14} strokeWidth={1.75} />
        </span>
      )}
      {badge ? (
        <span className="animate-soft-pulse absolute right-3 top-3 rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-on-primary">
          {badge} new
        </span>
      ) : null}
    </motion.button>
  );
}
