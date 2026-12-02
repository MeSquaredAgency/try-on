"use client";

import { AnimatePresence, motion } from "motion/react";
import { Pencil, UserRound } from "lucide-react";
import { HangerIcon } from "./ui";
import { StoredImage } from "./StoredImage";

const chip = "bg-white/80 text-[#1d2b3f] backdrop-blur-md dark:bg-[rgb(23_34_52/0.74)] dark:text-[#eaf1f8]";

/** Big portrait card on the home screen: "You" or "The look". */
export function PhotoCard({
  kind,
  photoId,
  badge = 0,
  onClick,
}: {
  kind: "person" | "outfit";
  photoId: string | null;
  badge?: number;
  onClick: () => void;
}) {
  const label = kind === "person" ? "You" : "The look";
  const empty = kind === "person" ? "Add your photo" : "Add an outfit";
  const hint = kind === "person" ? "Full length, good light" : "Screenshot or photo";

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
            <div className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-[rgb(29_43_63/0.16)] to-transparent" />
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            className="absolute inset-0 flex flex-col items-center bg-gradient-to-b from-pastel-2 to-surface px-3 pt-4 text-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <span className="eyebrow">{label}</span>
            <span className="mt-[18%] flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-surface text-accent shadow-soft">
              {kind === "person" ? <UserRound size={23} strokeWidth={1.5} /> : <HangerIcon size={25} strokeWidth={1.5} />}
            </span>
            <span className="mt-4 block whitespace-nowrap font-serif text-[clamp(18px,5.2vw,21px)] leading-tight text-ink">
              {empty}
            </span>
            <span className="mt-1 block text-balance text-[12px] leading-snug text-muted">{hint}</span>
            {badge > 0 && (
              <span className="animate-soft-pulse mt-3 rounded-full bg-primary-grad px-2.5 py-1 text-[11px] font-bold text-on-primary">
                {badge} waiting
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {photoId && (
        <>
          <span
            className={`absolute bottom-3 left-3 rounded-full px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] ${chip}`}
          >
            {label}
          </span>
          <span className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full ${chip}`}>
            <Pencil size={14} strokeWidth={1.75} />
          </span>
          {badge > 0 && (
            <span className="animate-soft-pulse bg-primary-grad absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold text-on-primary">
              {badge} new
            </span>
          )}
        </>
      )}
    </motion.button>
  );
}
