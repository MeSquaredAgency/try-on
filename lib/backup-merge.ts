import type { Look, Photo } from "@/lib/store";

// Pure merge logic for her private backup (no browser or network code, so it
// can be unit tested). The phone keeps "base": the ids of the photos and looks
// it saw in the backup last time. Comparing base, the backup and the phone
// tells "deleted on this phone" apart from "added on another phone", so a
// second phone can never wipe the backup and deletions still carry over.

export interface BackupManifest {
  version: 1;
  updatedAt: number;
  photos: Photo[];
  looks: Look[];
  /** Ids of the images stored in the backup. */
  images: string[];
  /** Ids of photos and looks deleted on a phone, so a merge never brings them back. */
  tombstones: string[];
}

export interface LocalData {
  photos: Photo[];
  looks: Look[];
}

const MAX_TOMBSTONES = 2000;

export function isBackupManifest(value: unknown): value is BackupManifest {
  if (!value || typeof value !== "object") return false;
  const m = value as Record<string, unknown>;
  return (
    m.version === 1 &&
    typeof m.updatedAt === "number" &&
    Array.isArray(m.photos) &&
    Array.isArray(m.looks) &&
    Array.isArray(m.images) &&
    Array.isArray(m.tombstones) &&
    (m.images as unknown[]).every((id) => typeof id === "string")
  );
}

/** Every stored image the photos and looks need. */
export function referencedImages(photos: Photo[], looks: Look[]): string[] {
  const ids = new Set<string>();
  for (const p of photos) ids.add(p.id);
  for (const l of looks) {
    ids.add(l.personId);
    ids.add(l.outfitId);
    for (const v of l.versions) ids.add(v.imageId);
  }
  return [...ids];
}

const byNewestLook = (a: Look, b: Look) => b.updatedAt - a.updatedAt;
const byNewestPhoto = (a: Photo, b: Photo) => b.createdAt - a.createdAt;

/** Union of two look lists by id; the more recently updated copy wins (this phone's on a tie). */
export function unionLooks(mine: Look[], theirs: Look[]): Look[] {
  const out = new Map<string, Look>();
  for (const l of theirs) out.set(l.id, l);
  for (const l of mine) {
    const other = out.get(l.id);
    if (!other || l.updatedAt >= other.updatedAt) out.set(l.id, l);
  }
  return [...out.values()].sort(byNewestLook);
}

export function unionPhotos(mine: Photo[], theirs: Photo[]): Photo[] {
  const out = new Map<string, Photo>();
  for (const p of theirs) out.set(p.id, p);
  for (const p of mine) out.set(p.id, p);
  return [...out.values()].sort(byNewestPhoto);
}

/** Ids of the photos and looks in some data, i.e. what the phone should remember as "base". */
export function itemIds(data: LocalData): string[] {
  return [...data.photos.map((p) => p.id), ...data.looks.map((l) => l.id)];
}

/**
 * What this phone should remember as "base" after saving `manifest`: only the
 * items that are both on this phone and in the backup. Items that exist only in
 * the backup (added on another phone) must not count, or the next merge would
 * read them as deleted here.
 */
export function nextBase(local: LocalData, manifest: BackupManifest): string[] {
  const here = new Set(itemIds(local));
  return itemIds(manifest).filter((id) => here.has(id));
}

/**
 * An emptied backup ("Start fresh"). Everything it held becomes a tombstone,
 * so another phone that still has those photos or looks can't put them back.
 */
export function resetManifest(previous: BackupManifest | null, now: number): BackupManifest {
  const tombstones = [...(previous?.tombstones ?? []), ...(previous ? itemIds(previous) : [])];
  return { version: 1, updatedAt: now, photos: [], looks: [], images: [], tombstones: tombstones.slice(-MAX_TOMBSTONES) };
}

/**
 * The backup this phone should save: its own photos and looks, plus anything
 * another phone added, minus anything deleted here or elsewhere. `images` is
 * every image the result needs; the caller uploads the ones the backup lacks.
 */
export function mergeForBackup(
  local: LocalData,
  remote: BackupManifest | null,
  base: ReadonlySet<string>,
  now: number,
): BackupManifest {
  const localIds = new Set(itemIds(local));
  const tombstones = new Set(remote?.tombstones ?? []);
  // In the backup last time but gone from this phone: deleted here.
  for (const id of base) if (!localIds.has(id)) tombstones.add(id);

  const alive = <T extends { id: string }>(item: T) => !tombstones.has(item.id);
  const photos = unionPhotos(local.photos.filter(alive), (remote?.photos ?? []).filter(alive));
  const looks = unionLooks(local.looks.filter(alive), (remote?.looks ?? []).filter(alive));

  return {
    version: 1,
    updatedAt: now,
    photos,
    looks,
    images: referencedImages(photos, looks),
    tombstones: [...tombstones].slice(-MAX_TOMBSTONES),
  };
}
