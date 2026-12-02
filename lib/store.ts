"use client";

import { clear, createStore, del, get, set, update } from "idb-keyval";

// Everything personal lives on the phone, in IndexedDB. Add the app to the
// Home Screen: Safari may clear storage for plain websites after a few weeks
// of non-use, but not for Home Screen apps.

export type PhotoKind = "person" | "outfit";

export interface Photo {
  id: string;
  kind: PhotoKind;
  createdAt: number;
  width: number;
  height: number;
}

export interface Version {
  id: string;
  imageId: string;
  kind: "tryon" | "reroll" | "edit";
  label: string;
  createdAt: number;
  width: number;
  height: number;
  model?: string;
}

export interface Look {
  id: string;
  personId: string;
  outfitId: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
  versions: Version[];
  current: number;
}

let db: ReturnType<typeof createStore> | null = null;
const kv = () => (db ??= createStore("try-on", "kv"));

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// ---- images ---------------------------------------------------------------

const urlCache = new Map<string, Promise<string | null>>();

export async function putImage(blob: Blob, id = newId()): Promise<string> {
  await set(`img:${id}`, blob, kv());
  return id;
}

export async function getImage(id: string): Promise<Blob | undefined> {
  return get<Blob>(`img:${id}`, kv());
}

export async function deleteImage(id: string): Promise<void> {
  const cached = urlCache.get(id);
  urlCache.delete(id);
  const url = await cached;
  if (url) URL.revokeObjectURL(url);
  await del(`img:${id}`, kv());
}

/** Object URL for a stored image, cached for the session. */
export function imageUrl(id: string): Promise<string | null> {
  let p = urlCache.get(id);
  if (!p) {
    p = getImage(id).then((b) => (b ? URL.createObjectURL(b) : null));
    urlCache.set(id, p);
  }
  return p;
}

// ---- photos (her + outfits) --------------------------------------------------

export async function listPhotos(): Promise<Photo[]> {
  return (await get<Photo[]>("photos", kv())) ?? [];
}

export async function addPhoto(kind: PhotoKind, blob: Blob, width: number, height: number): Promise<Photo> {
  const photo: Photo = { id: newId(), kind, createdAt: Date.now(), width, height };
  await putImage(blob, photo.id);
  await update<Photo[]>("photos", (list = []) => [photo, ...list], kv());
  return photo;
}

export async function removePhoto(id: string): Promise<void> {
  await update<Photo[]>("photos", (list = []) => list.filter((p) => p.id !== id), kv());
  const looks = await listLooks();
  // Keep the image if a saved look still uses it for "before" / references.
  if (!looks.some((l) => l.personId === id || l.outfitId === id)) await deleteImage(id);
}

// ---- looks (results + versions) ---------------------------------------------

export async function listLooks(): Promise<Look[]> {
  return (await get<Look[]>("looks", kv())) ?? [];
}

export async function saveLook(look: Look): Promise<void> {
  await update<Look[]>(
    "looks",
    (list = []) => [look, ...list.filter((l) => l.id !== look.id)].sort((a, b) => b.updatedAt - a.updatedAt),
    kv(),
  );
}

export async function deleteLook(id: string): Promise<void> {
  const looks = await listLooks();
  const look = looks.find((l) => l.id === id);
  const rest = looks.filter((l) => l.id !== id);
  await set("looks", rest, kv());
  if (!look) return;
  await Promise.all(look.versions.map((v) => deleteImage(v.imageId)));
  const photos = await listPhotos();
  for (const ref of [look.personId, look.outfitId]) {
    const stillUsed = photos.some((p) => p.id === ref) || rest.some((l) => l.personId === ref || l.outfitId === ref);
    if (!stillUsed) await deleteImage(ref);
  }
}

// ---- small preferences ---------------------------------------------------------

export function getPref(key: string, fallback: string): string {
  try {
    return localStorage.getItem(`pref:${key}`) ?? fallback;
  } catch {
    return fallback;
  }
}

export function setPref(key: string, value: string): void {
  try {
    localStorage.setItem(`pref:${key}`, value);
  } catch {
    // private mode / storage blocked: preferences just don't persist
  }
}

/** Replace the photo and look lists (used when restoring from the backup). */
export async function replaceLists(photos: Photo[], looks: Look[]): Promise<void> {
  await set("photos", photos, kv());
  await set("looks", looks, kv());
}

/** Remove every photo, look and preference on this phone ("Start fresh" in Setup). */
export async function clearEverything(): Promise<void> {
  for (const pending of urlCache.values()) {
    const url = await pending;
    if (url) URL.revokeObjectURL(url);
  }
  urlCache.clear();
  await clear(kv());
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("pref:")) localStorage.removeItem(key);
  } catch {
    // storage blocked: nothing was saved there anyway
  }
}

export async function requestPersistence(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // not supported; fine
  }
}
