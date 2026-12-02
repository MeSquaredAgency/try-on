"use client";

import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, X } from "lucide-react";
import { useEffect } from "react";

export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 7000);
    return () => clearTimeout(t);
  }, [message, onClose]);

  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-0 z-[70] px-4" aria-live="assertive">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            role="alert"
            initial={{ y: -24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -16, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="glass-strong pointer-events-auto mx-auto mt-1 flex max-w-md items-start gap-3 rounded-[22px] px-4 py-3.5 shadow-lift"
          >
            <CircleAlert size={20} strokeWidth={1.75} className="mt-px shrink-0 text-accent" />
            <p className="flex-1 text-[14px] leading-snug text-ink">{message}</p>
            <button type="button" onClick={onClose} aria-label="Dismiss" className="-m-1.5 p-1.5 text-muted">
              <X size={18} strokeWidth={1.75} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
