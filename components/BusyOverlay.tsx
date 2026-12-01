"use client";

import { useEffect, useState } from "react";
import { StoredImage } from "./StoredImage";

const STEPS = ["Studying the outfit…", "Tailoring the fit…", "Matching the lighting…", "Adding final touches…"];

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
  const step = STEPS[Math.min(STEPS.length - 1, Math.floor(seconds / 5))];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="status" aria-live="polite">
      {backdropId && (
        <StoredImage id={backdropId} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl" />
      )}
      <div className="absolute inset-0 bg-bg/75" />
      <div className="shimmer absolute inset-0" />
      <div className="relative mx-8 w-full max-w-xs rounded-3xl bg-surface p-6 text-center shadow-xl">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-[3px] border-accent-soft border-t-accent" />
        <p className="font-serif text-xl">{title}</p>
        <p className="mt-1 text-sm text-muted">{step}</p>
        <p className="mt-3 text-xs text-muted">{seconds}s · usually 10–30 seconds</p>
        <button type="button" onClick={onCancel} className="mt-5 text-sm font-medium text-accent">
          Cancel
        </button>
      </div>
    </div>
  );
}
