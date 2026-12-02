"use client";

import { motion } from "motion/react";
import type { Look } from "@/lib/store";
import { StoredImage } from "./StoredImage";
import { Eyebrow } from "./ui";

const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

export function Lookbook({ looks, onOpen }: { looks: Look[]; onOpen: (id: string) => void }) {
  if (looks.length === 0) return null;
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline justify-between">
        <div>
          <Eyebrow>Your lookbook</Eyebrow>
          <h2 className="mt-1 font-serif text-[30px] leading-none text-ink">Recent looks</h2>
        </div>
        <span className="text-[13px] text-muted">
          {looks.length} {looks.length === 1 ? "look" : "looks"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3.5">
        {looks.map((look, i) => {
          const v = look.versions[look.current];
          const date = dateFmt.format(look.updatedAt);
          const count = look.versions.length;
          return (
            <motion.button
              key={look.id}
              type="button"
              onClick={() => onOpen(look.id)}
              aria-label={`Open look from ${date}${count > 1 ? `, ${count} versions` : ""}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i, 8) * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              whileTap={{ scale: 0.975 }}
              className="no-callout group text-left"
            >
              <div className="relative aspect-[3/4] overflow-hidden rounded-[22px] bg-surface-2 shadow-soft">
                <StoredImage id={v?.imageId} alt="" className="h-full w-full object-cover" />
                {/* The outfit it was made from, so similar-looking results are easy to tell apart. */}
                <span className="absolute bottom-2.5 left-2.5 h-[46px] w-[35px] overflow-hidden rounded-[10px] border-2 border-white/90 bg-surface-2 shadow-soft">
                  <StoredImage id={look.outfitId} alt="" className="h-full w-full object-cover" />
                </span>
              </div>
              <p className="mt-2 px-1 text-[12px] text-muted">
                {date}
                {count > 1 && ` · ${count} versions`}
              </p>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
