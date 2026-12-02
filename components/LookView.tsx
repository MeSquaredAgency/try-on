"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDownToLine, ChevronLeft, Columns2, Ellipsis, PenLine, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getImage, type Look } from "@/lib/store";
import { displayVersionLabel } from "@/lib/tweaks";
import type { Tweak } from "@/lib/use-studio";
import { CompareSlider } from "./CompareSlider";
import { Sheet } from "./Sheet";
import { StoredImage, useStoredImageUrl } from "./StoredImage";
import { TweakChips, TweakComposer, type ComposerHandle } from "./TweakComposer";
import { VersionStrip } from "./VersionStrip";
import { Eyebrow, GlassButton, GlassIconButton, PrimaryButton } from "./ui";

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
  const [holding, setHolding] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const composer = useRef<ComposerHandle>(null);
  // Keep the current image in memory so Save can call navigator.share()
  // synchronously inside the tap (iOS requires a fresh user gesture).
  const [currentBlob, setCurrentBlob] = useState<{ id: string; blob: Blob } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setShowHint(false), 3200);
    return () => clearTimeout(t);
  }, []);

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
        if (err.name !== "AbortError") onError("Couldn't open the share sheet. Try again in a moment.");
      });
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function startHold() {
    if (compare) return;
    holdTimer.current = setTimeout(() => setHolding(true), 120);
  }
  function endHold() {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    setHolding(false);
  }

  if (!version) return null;
  const ratio = version.width && version.height ? version.width / version.height : 3 / 4;

  return (
    <motion.main
      className="pt-safe pb-safe mx-auto max-w-xl px-5"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="flex items-center justify-between pb-4 pt-2">
        <GlassIconButton onClick={onBack} aria-label="Back">
          <ChevronLeft size={22} strokeWidth={1.7} />
        </GlassIconButton>
        <div className="text-center">
          <Eyebrow>Your look</Eyebrow>
          <p className="mt-1 font-serif text-[20px] italic leading-none text-ink">
            Version {look.current + 1}
            {look.versions.length > 1 && <span className="text-muted"> of {look.versions.length}</span>}
          </p>
        </div>
        <GlassIconButton onClick={() => setMenuOpen(true)} aria-label="More options">
          <Ellipsis size={20} strokeWidth={1.8} />
        </GlassIconButton>
      </header>

      <div
        className="no-callout relative mx-auto overflow-hidden rounded-[30px] bg-surface-2 shadow-lift"
        style={{ aspectRatio: String(ratio), width: `min(100%, calc(62svh * ${ratio.toFixed(4)}))` }}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onContextMenu={(e) => e.preventDefault()}
      >
        {afterUrl &&
          (compare ? (
            <CompareSlider before={beforeUrl} after={afterUrl} alt="Your new look" />
          ) : (
            <>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.img
                  key={afterUrl}
                  src={afterUrl}
                  alt="Your new look"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4 }}
                />
              </AnimatePresence>
              {beforeUrl && (
                <motion.img
                  src={beforeUrl}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                  animate={{ opacity: holding ? 1 : 0 }}
                  transition={{ duration: 0.25 }}
                />
              )}
              <AnimatePresence>
                {(holding || showHint) && (
                  <motion.span
                    key={holding ? "orig" : "hint"}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/80 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#1d2b3f] backdrop-blur-md"
                  >
                    {holding ? "Original" : "Hold to see original"}
                  </motion.span>
                )}
              </AnimatePresence>
            </>
          ))}

        {!compare && (
          <div className="pointer-events-none absolute bottom-3 left-3 h-[58px] w-[44px] overflow-hidden rounded-[12px] border-2 border-white/90 shadow-lift">
            <StoredImage id={look.outfitId} alt="Outfit reference" className="h-full w-full object-cover" />
          </div>
        )}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setCompare((c) => !c)}
          aria-pressed={compare}
          className={`absolute bottom-3 right-3 flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold shadow-lift backdrop-blur-md transition-colors ${
            compare ? "bg-[#1d2b3f] text-white" : "bg-white/85 text-[#1d2b3f]"
          }`}
        >
          <Columns2 size={15} strokeWidth={1.8} /> Compare
        </button>
      </div>

      <p className="mt-3 text-center text-[13px] text-muted">{displayVersionLabel(version.label)}</p>
      {look.notes && (
        <p className="mx-auto mt-2 flex w-fit max-w-full items-center gap-1.5 rounded-full bg-pastel-2 px-3 py-1 text-[12px] text-ink-soft">
          <PenLine size={12} strokeWidth={2} className="shrink-0 text-accent" />
          <span className="truncate">{look.notes}</span>
        </p>
      )}

      <div className="mt-2">
        <VersionStrip versions={look.versions} current={look.current} onSelect={onSelectVersion} />
      </div>

      <div className="mt-4 grid grid-cols-[auto_1fr] gap-3">
        <GlassButton onClick={onReroll} disabled={busy} aria-label="Try again">
          <RotateCcw size={18} strokeWidth={1.8} /> Try again
        </GlassButton>
        <PrimaryButton onClick={save} disabled={!currentBlob} aria-label="Save to Photos">
          <ArrowDownToLine size={19} strokeWidth={1.9} />
          <span>
            Save<span className="max-[380px]:hidden"> to Photos</span>
          </span>
        </PrimaryButton>
      </div>

      <section className="mt-9 pb-6">
        <Eyebrow className="mb-3">Make a tweak</Eyebrow>
        <TweakChips disabled={busy} onTweak={onTweak} onFill={(text) => composer.current?.fill(text)} />
        <TweakComposer ref={composer} disabled={busy} onTweak={onTweak} />
      </section>

      <Sheet
        open={menuOpen}
        onClose={() => {
          setMenuOpen(false);
          setConfirmDelete(false);
        }}
        label="Look options"
      >
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              save();
            }}
            className="raised flex h-14 w-full items-center gap-3 rounded-[18px] px-5 text-[16px] font-semibold text-ink shadow-soft"
          >
            <ArrowDownToLine size={19} strokeWidth={1.8} className="text-accent" /> Save to Photos
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirmDelete) return setConfirmDelete(true);
              setMenuOpen(false);
              onDelete();
            }}
            className={`flex h-14 w-full items-center gap-3 rounded-[18px] px-5 text-[16px] font-semibold shadow-soft transition-colors ${
              confirmDelete ? "bg-danger text-on-danger" : "raised text-danger"
            }`}
          >
            <Trash2 size={19} strokeWidth={1.8} />
            {confirmDelete ? "Tap again to delete this look" : "Delete this look"}
          </button>
        </div>
      </Sheet>
    </motion.main>
  );
}
