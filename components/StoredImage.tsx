"use client";

import { useEffect, useState } from "react";
import { imageUrl } from "@/lib/store";

export function useStoredImageUrl(id: string | null | undefined): string | null {
  const [url, setUrl] = useState<{ id: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    imageUrl(id).then((u) => alive && setUrl({ id, url: u }));
    return () => {
      alive = false;
    };
  }, [id]);
  return id && url?.id === id ? url.url : null;
}

export function StoredImage({
  id,
  alt,
  className,
  draggable = false,
}: {
  id: string | null | undefined;
  alt: string;
  className?: string;
  draggable?: boolean;
}) {
  const url = useStoredImageUrl(id);
  if (!url) return <div className={`bg-surface-2 ${className ?? ""}`} aria-label={alt} />;
  // eslint-disable-next-line @next/next/no-img-element -- local blob: URLs
  return <img src={url} alt={alt} className={className} draggable={draggable} />;
}
