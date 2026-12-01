"use client";

import { useEffect } from "react";
import { CloseIcon } from "./icons";

export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 7000);
    return () => clearTimeout(t);
  }, [message, onClose]);

  if (!message) return null;
  return (
    <div className="pt-safe fixed inset-x-0 top-0 z-[60] px-4" role="alert">
      <div className="mx-auto mt-2 flex max-w-md items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-bg shadow-lg">
        <p className="flex-1">{message}</p>
        <button type="button" onClick={onClose} aria-label="Dismiss" className="opacity-70">
          <CloseIcon width={16} height={16} />
        </button>
      </div>
    </div>
  );
}
