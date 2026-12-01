"use client";

import { useRef, useState, type ReactNode } from "react";
import { prepImage } from "@/lib/image-prep";
import { addPhoto, type Photo, type PhotoKind } from "@/lib/store";
import { ClipboardIcon, CloseIcon, PlusIcon } from "./icons";
import { StoredImage } from "./StoredImage";

interface Props {
  step: number;
  title: string;
  hint: string;
  kind: PhotoKind;
  photos: Photo[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdded: (photo: Photo) => void;
  onRemove: (id: string) => void;
  onError: (message: string) => void;
  allowPaste?: boolean;
  children?: ReactNode;
}

export function PhotoRow(props: Props) {
  const { step, title, hint, kind, photos, selectedId, onSelect, onAdded, onRemove, onError, allowPaste } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);

  async function addBlob(blob: Blob) {
    setAdding(true);
    try {
      const { blob: prepared, width, height } = await prepImage(blob);
      const photo = await addPhoto(kind, prepared, width, height);
      onAdded(photo);
    } catch (err) {
      onError((err as Error).message || "Couldn't add that photo.");
    } finally {
      setAdding(false);
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) await addBlob(f);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function paste() {
    try {
      if (!navigator.clipboard?.read) throw new Error("unsupported");
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          await addBlob(await item.getType(type));
          return;
        }
      }
      onError("There's no image on the clipboard. Long-press an image and tap Copy first.");
    } catch (err) {
      if ((err as Error).name === "NotAllowedError") return; // user dismissed the Paste prompt
      onError("Couldn't paste. Long-press an image, tap Copy, then try again.");
    }
  }

  const tile = "relative h-28 w-[5.25rem] shrink-0 overflow-hidden rounded-2xl";

  return (
    <section className="rounded-3xl bg-surface p-4 shadow-[0_1px_0_var(--line)]">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-serif text-xl">
          <span className="mr-2 text-accent">{step}</span>
          {title}
        </h2>
        <p className="text-right text-xs text-muted">{hint}</p>
      </div>

      {props.children}

      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={adding}
          className={`${tile} flex flex-col items-center justify-center gap-1 border-2 border-dashed border-line text-muted active:bg-surface-2`}
        >
          <PlusIcon width={22} height={22} />
          <span className="text-xs">{adding ? "Adding…" : "Add"}</span>
        </button>
        {allowPaste && (
          <button
            type="button"
            onClick={paste}
            disabled={adding}
            className={`${tile} flex flex-col items-center justify-center gap-1 border-2 border-dashed border-line text-muted active:bg-surface-2`}
          >
            <ClipboardIcon width={22} height={22} />
            <span className="text-xs">Paste</span>
          </button>
        )}
        {photos.map((p) => {
          const selected = p.id === selectedId;
          return (
            <div key={p.id} className={`${tile} ${selected ? "ring-[3px] ring-accent ring-offset-2 ring-offset-surface" : ""}`}>
              <button
                type="button"
                onClick={() => onSelect(p.id)}
                className="block h-full w-full"
                aria-label={`Use this ${kind === "person" ? "photo of you" : "outfit"}`}
                aria-pressed={selected}
              >
                <StoredImage id={p.id} alt="" className="h-full w-full object-cover" />
              </button>
              {selected && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Remove this photo from the app?")) onRemove(p.id);
                  }}
                  className="absolute right-1 top-1 rounded-full bg-black/55 p-1 text-white"
                  aria-label="Remove photo"
                >
                  <CloseIcon width={14} height={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple={kind === "outfit"}
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
    </section>
  );
}
