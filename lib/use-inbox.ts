"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchInboxImage, listInbox, removeInboxItem, type InboxItem } from "@/lib/client-api";
import { prepImage } from "@/lib/image-prep";
import { addPhoto, type Photo, type PhotoKind } from "@/lib/store";

/** Images sent from the iOS Share Sheet ("Try On" Shortcut), refreshed whenever the app comes back to the foreground. */
export function useInbox() {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [working, setWorking] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setItems((await listInbox()) ?? []);
    } catch {
      // The inbox is optional; stay quiet if it can't be reached.
    }
  }, []);

  useEffect(() => {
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

  const importItem = useCallback(async (item: InboxItem, kind: PhotoKind): Promise<Photo> => {
    setWorking(item.id);
    try {
      const raw = await fetchInboxImage(item.id);
      const { blob, width, height } = await prepImage(raw);
      const photo = await addPhoto(kind, blob, width, height);
      await removeInboxItem(item.id);
      setItems((list) => list.filter((i) => i.id !== item.id));
      return photo;
    } finally {
      setWorking(null);
    }
  }, []);

  const discard = useCallback(
    async (item: InboxItem) => {
      setItems((list) => list.filter((i) => i.id !== item.id));
      try {
        await removeInboxItem(item.id);
      } catch {
        refresh();
      }
    },
    [refresh],
  );

  return { items, working, refresh, importItem, discard };
}

export type Inbox = ReturnType<typeof useInbox>;
