"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, PenLine, Settings2, Sparkles, WandSparkles } from "lucide-react";
import { useState } from "react";
import { useInbox } from "@/lib/use-inbox";
import { useStudio } from "@/lib/use-studio";
import { BusyOverlay } from "./BusyOverlay";
import { LookView } from "./LookView";
import { Lookbook } from "./Lookbook";
import { PhotoCard } from "./PhotoCard";
import { PhotoSheet } from "./PhotoSheet";
import { Switch } from "./Switch";
import { Toast } from "./Toast";
import { Eyebrow, PrimaryButton, Spark } from "./ui";

function greetingFor(date: Date) {
  const h = date.getHours();
  if (h < 5) return "Hello";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const longDate = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" });

/** The home screen. `herName` comes from the server (HER_NAME), so the app never has to ask. */
export function Studio({ herName }: { herName: string }) {
  const s = useStudio();
  const inbox = useInbox();
  const [sheet, setSheet] = useState<"person" | "outfit" | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);

  const look = s.openLookData;
  const ready = Boolean(s.personId && s.outfitId);
  const ctaLabel = !s.personId ? "Add a photo of you to begin" : !s.outfitId ? "Now choose a look" : "Try it on";
  const now = s.loaded ? new Date() : null;

  return (
    <>
      <Toast message={s.toast} onClose={s.clearToast} />
      <AnimatePresence>
        {s.busy && <BusyOverlay title={s.busy.title} backdropId={s.busy.backdropId} onCancel={s.cancelBusy} />}
      </AnimatePresence>

      {look ? (
        <LookView
          key={look.id}
          look={look}
          busy={Boolean(s.busy)}
          onBack={s.closeLook}
          onSelectVersion={(i) => s.selectVersion(look, i)}
          onTweak={(t) => s.tweak(look, t)}
          onReroll={() => s.reroll(look)}
          onDelete={() => s.deleteLook(look)}
          onError={s.showError}
        />
      ) : (
        <motion.main
          className="pt-safe mx-auto max-w-xl px-5 pb-44"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
        >
          <header className="flex items-start justify-between gap-4 pt-3">
            <div className="min-w-0">
              <Eyebrow className="min-h-[13px]">{now ? longDate.format(now) : ""}</Eyebrow>
              <h1 className="mt-2.5 break-words font-serif text-[42px] leading-[0.95] tracking-[-0.01em] text-ink">
                {herName ? (
                  <>
                    {/* The greeting depends on her clock, so it appears once the app has loaded. */}
                    <span className={now ? undefined : "invisible"}>{now ? greetingFor(now) : "Hello"},</span>
                    <br />
                    <span className="italic">{herName}</span>
                  </>
                ) : (
                  <>
                    Your
                    <br />
                    <span className="italic">dressing room</span>
                  </>
                )}
              </h1>
            </div>
            <Link
              href="/setup"
              aria-label="Settings"
              className="glass mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink shadow-soft"
            >
              <Settings2 size={19} strokeWidth={1.6} />
            </Link>
          </header>

          <p className="mt-4 max-w-[30ch] text-[15px] leading-relaxed text-muted">
            Choose a photo of you and a look you love. I&rsquo;ll dress you in it.
          </p>

          <div className="relative mt-7 grid grid-cols-2 gap-3.5">
            <PhotoCard kind="person" photoId={s.personId} onClick={() => setSheet("person")} />
            <PhotoCard
              kind="outfit"
              photoId={s.outfitId}
              badge={inbox.items.length}
              onClick={() => setSheet("outfit")}
            />
            <AnimatePresence>
              {ready && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: "spring", stiffness: 420, damping: 24 }}
                  className="glass-strong pointer-events-none absolute left-1/2 top-1/2 -ml-5 -mt-5 flex h-10 w-10 items-center justify-center rounded-full text-accent shadow-soft"
                >
                  <Spark size={15} />
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <section className="glass mt-6 overflow-hidden rounded-[24px] shadow-soft">
            <AnimatePresence initial={false} mode="wait">
              {noteOpen || s.notes ? (
                <motion.div
                  key="note"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="px-5 pb-4 pt-4"
                >
                  <label htmlFor="notes" className="eyebrow mb-2 flex items-center gap-1.5">
                    <PenLine size={12} strokeWidth={2} /> Note for the stylist
                  </label>
                  <textarea
                    id="notes"
                    autoFocus={!s.notes}
                    value={s.notes}
                    onChange={(e) => s.setNotes(e.target.value)}
                    onBlur={() => !s.notes.trim() && setNoteOpen(false)}
                    rows={1}
                    onInput={(e) => {
                      const el = e.currentTarget;
                      el.style.height = "auto";
                      el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
                    }}
                    maxLength={500}
                    placeholder="e.g. just the dress, keep my sneakers"
                    className="w-full resize-none bg-transparent text-[16px] leading-snug text-ink outline-none placeholder:text-muted/70"
                  />
                </motion.div>
              ) : (
                <motion.button
                  key="note-btn"
                  type="button"
                  onClick={() => setNoteOpen(true)}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex w-full items-center gap-3.5 px-5 py-4 text-left"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-pastel-2 text-accent">
                    <PenLine size={17} strokeWidth={1.7} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-[15px] font-semibold text-ink">Add a note</span>
                    <span className="block text-[13px] text-muted">Anything the stylist should know</span>
                  </span>
                  <ChevronRight size={18} strokeWidth={1.6} className="text-muted" />
                </motion.button>
              )}
            </AnimatePresence>
            <div className="mx-5 h-px bg-line" />
            <div className="flex items-center gap-3.5 px-5 py-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-pastel-2 text-accent">
                <WandSparkles size={17} strokeWidth={1.7} />
              </span>
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-ink">Studio quality</span>
                <span className="block text-[13px] text-muted">Finer detail, a little slower</span>
              </span>
              <Switch checked={s.hq} onChange={s.setHq} label="Studio quality" />
            </div>
          </section>

          <Lookbook looks={s.looks} onOpen={s.openLook} />

          <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 bg-[linear-gradient(to_top,var(--bg)_62%,transparent)] px-5 pt-9">
            <PrimaryButton
              onClick={s.generate}
              disabled={!ready || Boolean(s.busy)}
              className="pointer-events-auto mx-auto w-full max-w-xl text-[17px]"
            >
              {ready && <Sparkles size={19} strokeWidth={1.7} />}
              {ctaLabel}
            </PrimaryButton>
          </div>
        </motion.main>
      )}

      <PhotoSheet
        kind="person"
        open={sheet === "person"}
        onClose={() => setSheet(null)}
        photos={s.people}
        selectedId={s.personId}
        onSelect={s.selectPerson}
        onAdded={s.onPhotoAdded}
        onRemove={s.removePhoto}
        onError={s.showError}
        inbox={inbox}
      />
      <PhotoSheet
        kind="outfit"
        open={sheet === "outfit"}
        onClose={() => setSheet(null)}
        photos={s.outfits}
        selectedId={s.outfitId}
        onSelect={s.selectOutfit}
        onAdded={s.onPhotoAdded}
        onRemove={s.removePhoto}
        onError={s.showError}
        inbox={inbox}
      />
    </>
  );
}
