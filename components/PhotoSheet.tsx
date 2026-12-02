"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, ClipboardPaste, ImagePlus, Inbox as InboxIcon, X } from "lucide-react";
import { useRef, useState } from "react";
import { prepImage } from "@/lib/image-prep";
import { addPhoto, type Photo, type PhotoKind } from "@/lib/store";
import type { Inbox } from "@/lib/use-inbox";
import { Sheet } from "./Sheet";
import { StoredImage } from "./StoredImage";
import { Eyebrow } from "./ui";

interface Props {
  kind: PhotoKind;
  open: boolean;
  onClose: () => void;
  photos: Photo[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdded: (photo: Photo) => void;
  onRemove: (id: string) => void;
  onError: (message: string) => void;
  inbox: Inbox;
}

const COPY = {
  person: {
    title: "You",
    add: "Choose or take a photo",
    tip: "A clear, full-length photo in soft, even light works best.",
    saved: "Your photos",
  },
  outfit: {
    title: "The look",
    add: "Choose a photo",
    tip: "Screenshots from Instagram, TikTok or shops work beautifully.",
    saved: "Saved looks",
  },
} as const;

export function PhotoSheet(props: Props) {
  const { kind, open, onClose, photos, selectedId, onSelect, onAdded, onRemove, onError, inbox } = props;
  const copy = COPY[kind];
  const fileRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);

  function close() {
    setEditing(false);
    onClose();
  }

  async function addBlob(blob: Blob) {
    setAdding(true);
    try {
      const { blob: prepared, width, height } = await prepImage(blob);
      const photo = await addPhoto(kind, prepared, width, height);
      onAdded(photo);
      close();
    } catch (err) {
      onError((err as Error).message || "Couldn't add that photo.");
    } finally {
      setAdding(false);
    }
  }

  async function onFiles(files: FileList | null) {
    const file = files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (file) await addBlob(file);
  }

  async function paste() {
    try {
      if (!navigator.clipboard?.read) throw new Error("unsupported");
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) return addBlob(await item.getType(type));
      }
      onError("There's no image on the clipboard. Long-press an image and tap Copy first.");
    } catch (err) {
      if ((err as Error).name === "NotAllowedError") return;
      onError("Couldn't paste. Long-press an image, tap Copy, then try again.");
    }
  }

  async function pickInboxItem(id: string) {
    const item = inbox.items.find((i) => i.id === id);
    if (!item) return;
    try {
      const photo = await inbox.importItem(item, kind);
      onAdded(photo);
      close();
    } catch (err) {
      onError((err as Error).message || "Couldn't bring that image in.");
    }
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      label={copy.title}
      title={copy.title}
      action={
        photos.length > 0 ? (
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="-mr-2 rounded-full px-3 py-2 text-[15px] font-semibold text-accent"
          >
            {editing ? "Done" : "Edit"}
          </button>
        ) : null
      }
    >
      <p className="-mt-1 mb-5 text-[14px] leading-relaxed text-muted">{copy.tip}</p>

      <div className={`grid gap-3 ${kind === "outfit" ? "grid-cols-[1fr_auto]" : "grid-cols-1"}`}>
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={adding}
          onClick={() => fileRef.current?.click()}
          className="flex h-[60px] items-center justify-center gap-2.5 rounded-[20px] bg-primary px-5 text-[15px] font-semibold text-on-primary shadow-glow disabled:opacity-60"
        >
          <ImagePlus size={20} strokeWidth={1.75} />
          {adding ? "Adding…" : copy.add}
        </motion.button>
        {kind === "outfit" && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={adding}
            onClick={paste}
            aria-label="Paste image"
            className="flex h-[60px] items-center justify-center gap-2 rounded-[20px] bg-surface px-5 text-[15px] font-semibold text-ink shadow-soft"
          >
            <ClipboardPaste size={20} strokeWidth={1.75} />
            Paste
          </motion.button>
        )}
      </div>

      {inbox.items.length > 0 && (
        <section className="mt-7">
          <Eyebrow className="mb-3 flex items-center gap-1.5">
            <InboxIcon size={13} strokeWidth={2} /> From your Share Sheet
          </Eyebrow>
          <div className="no-scrollbar -mx-6 flex gap-3 overflow-x-auto px-6 pb-1">
            {inbox.items.map((item) => (
              <div key={item.id} className="relative w-[92px] shrink-0">
                <button
                  type="button"
                  onClick={() => pickInboxItem(item.id)}
                  disabled={inbox.working !== null}
                  aria-label={`Use this ${kind === "person" ? "as your photo" : "outfit"}`}
                  className="block aspect-[3/4] w-full overflow-hidden rounded-[18px] bg-surface-2 shadow-soft ring-2 ring-pastel"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- authenticated API image */}
                  <img src={`/api/inbox?id=${encodeURIComponent(item.id)}`} alt="" className="h-full w-full object-cover" />
                  {inbox.working === item.id && <span className="skeleton absolute inset-0 opacity-70" />}
                </button>
                <p className="mt-1.5 text-center text-[11px] font-semibold text-muted">Tap to use</p>
                <button
                  type="button"
                  onClick={() => inbox.discard(item)}
                  aria-label="Discard"
                  className="absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-surface text-muted shadow-soft"
                >
                  <X size={14} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {photos.length > 0 && (
        <section className="mt-7">
          <Eyebrow className="mb-3">{copy.saved}</Eyebrow>
          <div className="grid grid-cols-3 gap-3">
            <AnimatePresence initial={false}>
              {photos.map((p) => {
                const selected = p.id === selectedId;
                return (
                  <motion.div
                    key={p.id}
                    layout
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="relative"
                  >
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        if (editing) return;
                        onSelect(p.id);
                        close();
                      }}
                      aria-pressed={selected}
                      aria-label={kind === "person" ? "Use this photo of you" : "Use this outfit"}
                      className={`no-callout block aspect-[3/4] w-full overflow-hidden rounded-[18px] bg-surface-2 shadow-soft transition-[box-shadow] ${
                        selected ? "ring-[3px] ring-accent ring-offset-[3px] ring-offset-[var(--glass-strong)]" : ""
                      }`}
                    >
                      <StoredImage id={p.id} alt="" className="h-full w-full object-cover" />
                    </motion.button>
                    {selected && !editing && (
                      <span className="pointer-events-none absolute bottom-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white shadow">
                        <Check size={14} strokeWidth={2.5} />
                      </span>
                    )}
                    {editing && (
                      <button
                        type="button"
                        onClick={() => onRemove(p.id)}
                        aria-label="Remove photo"
                        className="absolute -right-1.5 -top-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-danger text-white shadow-soft"
                      >
                        <X size={16} strokeWidth={2.25} />
                      </button>
                    )}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </section>
      )}

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFiles(e.target.files)} />
    </Sheet>
  );
}
