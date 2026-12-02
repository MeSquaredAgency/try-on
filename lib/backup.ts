"use client";

import {
  isBackupManifest,
  itemIds,
  mergeForBackup,
  nextBase,
  unionLooks,
  unionPhotos,
  type BackupManifest,
} from "@/lib/backup-merge";
import { getImage, getPref, listLooks, listPhotos, putImage, replaceLists, setPref } from "@/lib/store";

// Her private backup. After any change, the phone quietly merges its photos
// and looks into the copy kept in Vercel Blob (see app/api/backup), uploading
// only images the backup doesn't have yet. On a new phone the home screen
// offers to bring everything back. Failures stay silent and retry on the next
// change, because the phone always has its own copy.

const BASE_PREF = "backupBase"; // ids this phone last saw in the backup (cleared by Start fresh)

export type Remote = { enabled: false } | { enabled: true; manifest: BackupManifest | null };
export type BackupResult =
  | { ok: true; looks: number; photos: number; at: number }
  | { ok: false; reason: "off" | "empty" | "error" };

function readBase(): Set<string> {
  try {
    const ids = JSON.parse(getPref(BASE_PREF, "[]")) as unknown;
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function writeBase(ids: string[]) {
  setPref(BASE_PREF, JSON.stringify(ids));
}

export async function fetchRemote(): Promise<Remote> {
  const res = await fetch("/api/backup", { cache: "no-store" });
  if (res.status === 503) return { enabled: false };
  if (!res.ok) throw new Error(`Backup unavailable (${res.status})`);
  const { manifest } = (await res.json()) as { manifest: unknown };
  return { enabled: true, manifest: isBackupManifest(manifest) ? manifest : null };
}

async function uploadImage(id: string, blob: Blob) {
  const res = await fetch(`/api/backup?image=${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "content-type": blob.type || "image/jpeg" },
    body: blob,
  });
  if (!res.ok) throw new Error(`Image upload failed (${res.status})`);
}

async function saveManifest(manifest: BackupManifest): Promise<boolean> {
  const res = await fetch("/api/backup", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(manifest),
  });
  return res.ok;
}

async function backupOnce(): Promise<BackupResult> {
  const [photos, looks] = await Promise.all([listPhotos(), listLooks()]);
  const local = { photos, looks };
  const base = readBase();
  // A fresh phone has nothing to add and must never touch a backup it hasn't seen.
  if (photos.length === 0 && looks.length === 0 && base.size === 0) return { ok: false, reason: "empty" };

  const remote = await fetchRemote();
  if (!remote.enabled) return { ok: false, reason: "off" };

  const manifest = mergeForBackup(local, remote.manifest, base, Date.now());
  const stored = new Set(remote.manifest?.images ?? []);
  const images: string[] = [];
  for (const id of manifest.images) {
    if (stored.has(id)) {
      images.push(id);
      continue;
    }
    const blob = await getImage(id);
    if (!blob) continue; // neither here nor in the backup: nothing to save
    await uploadImage(id, blob);
    images.push(id);
  }
  manifest.images = images;

  if (!(await saveManifest(manifest))) return { ok: false, reason: "error" };
  writeBase(nextBase(local, manifest));
  return { ok: true, looks: manifest.looks.length, photos: manifest.photos.length, at: manifest.updatedAt };
}

let running: Promise<BackupResult> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Back up now (one run at a time; a request during a run queues one more). */
export function backupNow(): Promise<BackupResult> {
  if (running) {
    again = true;
    return running;
  }
  running = backupOnce()
    .catch((): BackupResult => ({ ok: false, reason: "error" }))
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        scheduleBackup(500);
      }
    });
  return running;
}

/** Back up shortly after the last change, so a burst of edits makes one upload. */
export function scheduleBackup(delayMs = 2500): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    void backupNow();
  }, delayMs);
}

/** How many looks and photos the backup holds, or null if there's none (or it's switched off). */
export async function peekBackup(): Promise<{ looks: number; photos: number; at: number } | null> {
  const remote = await fetchRemote();
  if (!remote.enabled || !remote.manifest) return null;
  const { looks, photos, updatedAt } = remote.manifest;
  return looks.length + photos.length > 0 ? { looks: looks.length, photos: photos.length, at: updatedAt } : null;
}

/**
 * Bring the backup onto this phone, merged with anything already here.
 * The caller should reload the app afterwards so every screen sees it.
 */
export async function restoreFromBackup(): Promise<{ looks: number; photos: number }> {
  const remote = await fetchRemote();
  if (!remote.enabled || !remote.manifest) throw new Error("There's no backup to bring back yet.");
  const m = remote.manifest;
  for (const id of m.images) {
    if (await getImage(id)) continue;
    const res = await fetch(`/api/backup?image=${encodeURIComponent(id)}`);
    if (res.ok) await putImage(await res.blob(), id);
  }
  const [photos, looks] = await Promise.all([listPhotos(), listLooks()]);
  await replaceLists(unionPhotos(photos, m.photos), unionLooks(looks, m.looks));
  // Everything in the backup is now on this phone too.
  writeBase(itemIds(m));
  scheduleBackup(500); // adds anything that was only on this phone
  return { looks: m.looks.length, photos: m.photos.length };
}

/** Remove the online backup ("Start fresh"). */
export async function deleteBackup(): Promise<void> {
  const res = await fetch("/api/backup", { method: "DELETE" });
  if (!res.ok && res.status !== 503) throw new Error(`Couldn't clear the backup (${res.status})`);
  writeBase([]);
}
