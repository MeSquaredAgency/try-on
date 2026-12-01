"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchInboxImage, listInbox, removeInboxItem, type InboxItem } from "@/lib/client-api";
import { prepImage } from "@/lib/image-prep";
import { addPhoto, type Photo, type PhotoKind } from "@/lib/store";
import { CloseIcon, InboxIcon } from "./icons";

// Images sent from the iOS Share Sheet via the "Try On" Shortcut.
export function InboxTray({
  onImported,
  onError,
}: {
  onImported: (photo: Photo) => void;
  onError: (message: string) => void;
}) {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [working, setWorking] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setItems((await listInbox()) ?? []);
    } catch {
      // Inbox is optional; stay quiet if it can't be reached.
    }
  }, []);

  useEffect(() => {
    // Initial load is deferred a tick so it never blocks first paint.
    const t = setTimeout(refresh, 0);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  async function use(item: InboxItem, kind: PhotoKind) {
    setWorking(item.id);
    try {
      const raw = await fetchInboxImage(item.id);
      const { blob, width, height } = await prepImage(raw);
      const photo = await addPhoto(kind, blob, width, height);
      await removeInboxItem(item.id);
      setItems((list) => list.filter((i) => i.id !== item.id));
      onImported(photo);
    } catch (err) {
      onError((err as Error).message || "Couldn't import that image.");
    } finally {
      setWorking(null);
    }
  }

  async function discard(item: InboxItem) {
    setItems((list) => list.filter((i) => i.id !== item.id));
    try {
      await removeInboxItem(item.id);
    } catch {
      refresh();
    }
  }

  if (items.length === 0) return null;

  return (
    <div className="mb-3 rounded-2xl bg-accent-soft p-3">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">
        <InboxIcon width={16} height={16} /> From your Share Sheet
      </p>
      <div className="no-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3">
        {items.map((item) => (
          <div key={item.id} className="w-24 shrink-0">
            <div className="relative h-28 overflow-hidden rounded-xl bg-surface-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- authenticated API image */}
              <img src={`/api/inbox?id=${encodeURIComponent(item.id)}`} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => discard(item)}
                className="absolute right-1 top-1 rounded-full bg-black/55 p-1 text-white"
                aria-label="Discard"
              >
                <CloseIcon width={12} height={12} />
              </button>
              {working === item.id && <div className="shimmer absolute inset-0 bg-black/20" />}
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-1">
              <button
                type="button"
                disabled={working !== null}
                onClick={() => use(item, "outfit")}
                className="rounded-full bg-accent py-1 text-xs font-medium text-accent-ink"
              >
                Outfit
              </button>
              <button
                type="button"
                disabled={working !== null}
                onClick={() => use(item, "person")}
                className="rounded-full bg-surface py-1 text-xs font-medium"
              >
                Me
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
