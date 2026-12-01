"use client";

import { useEffect, useState } from "react";
import { getImage, type Look } from "@/lib/store";
import { CompareSlider } from "./CompareSlider";
import { BackIcon, CompareIcon, RedoIcon, ShareIcon, TrashIcon } from "./icons";
import { StoredImage, useStoredImageUrl } from "./StoredImage";
import { TweakBar, type Tweak } from "./TweakBar";
import { VersionStrip } from "./VersionStrip";

interface Props {
  look: Look;
  busy: boolean;
  onBack: () => void;
  onSelectVersion: (index: number) => void;
  onTweak: (tweak: Tweak) => void;
  onReroll: () => void;
  onDelete: () => void;
  onError: (message: string) => void;
}

export function LookView({ look, busy, onBack, onSelectVersion, onTweak, onReroll, onDelete, onError }: Props) {
  const version = look.versions[look.current];
  const afterUrl = useStoredImageUrl(version?.imageId);
  const beforeUrl = useStoredImageUrl(look.personId);
  const [compare, setCompare] = useState(false);
  // Keep the current image in memory so Save can call navigator.share()
  // synchronously inside the tap (iOS requires a fresh user gesture).
  const [currentBlob, setCurrentBlob] = useState<{ id: string; blob: Blob } | null>(null);

  useEffect(() => {
    if (!version) return;
    let alive = true;
    getImage(version.imageId).then((b) => alive && b && setCurrentBlob({ id: version.imageId, blob: b }));
    return () => {
      alive = false;
    };
  }, [version]);

  function save() {
    const blob = currentBlob?.id === version?.imageId ? currentBlob?.blob : null;
    if (!blob) return;
    const name = `try-on-${new Date(version.createdAt).toISOString().slice(0, 10)}-${look.current + 1}.jpg`;
    const file = new File([blob], name, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch((err: Error) => {
        if (err.name !== "AbortError") onError("Couldn't open the share sheet. Long-press the image to save it instead.");
      });
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  if (!version) return null;
  const ratio = version.width && version.height ? version.width / version.height : 3 / 4;

  return (
    <div className="pt-safe pb-safe mx-auto max-w-xl px-4">
      <header className="mb-3 flex items-center justify-between">
        <button type="button" onClick={onBack} className="-ml-2 flex items-center gap-0.5 p-2 text-accent">
          <BackIcon /> <span className="text-[15px]">Back</span>
        </button>
        <h1 className="font-serif text-lg">Your look</h1>
        <button
          type="button"
          onClick={() => confirm("Delete this look and all its versions?") && onDelete()}
          className="-mr-2 p-2 text-muted"
          aria-label="Delete look"
        >
          <TrashIcon />
        </button>
      </header>

      <div
        className="relative mx-auto overflow-hidden rounded-3xl bg-surface-2"
        style={{ aspectRatio: String(ratio), width: `min(100%, calc(62svh * ${ratio.toFixed(4)}))` }}
      >
        {afterUrl &&
          (compare ? (
            <CompareSlider before={beforeUrl} after={afterUrl} alt="Your new look" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- local blob: URL
            <img src={afterUrl} alt="Your new look" className="absolute inset-0 h-full w-full object-contain" />
          ))}
        <div className="absolute bottom-2 left-2 h-16 w-12 overflow-hidden rounded-lg border-2 border-white/80 shadow">
          <StoredImage id={look.outfitId} alt="Outfit reference" className="h-full w-full object-cover" />
        </div>
        <button
          type="button"
          onClick={() => setCompare((c) => !c)}
          aria-pressed={compare}
          className={`absolute bottom-2 right-2 flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium shadow ${
            compare ? "bg-accent text-accent-ink" : "bg-white/90 text-black"
          }`}
        >
          <CompareIcon width={14} height={14} /> Compare
        </button>
      </div>

      <p className="mt-3 text-center text-sm text-muted">
        Version {look.current + 1} of {look.versions.length} · {version.label}
      </p>

      <div className="mt-2">
        <VersionStrip versions={look.versions} current={look.current} onSelect={onSelectVersion} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onReroll}
          disabled={busy}
          className="flex items-center justify-center gap-2 rounded-full border border-line bg-surface py-3 font-medium active:bg-surface-2 disabled:opacity-50"
        >
          <RedoIcon width={18} height={18} /> Try again
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!currentBlob}
          className="flex items-center justify-center gap-2 rounded-full bg-ink py-3 font-medium text-bg disabled:opacity-50"
        >
          <ShareIcon width={18} height={18} /> Save
        </button>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 font-serif text-lg">Tweak it</h2>
        <TweakBar disabled={busy} onTweak={onTweak} />
      </div>
    </div>
  );
}
