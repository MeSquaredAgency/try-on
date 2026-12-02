import { describe, expect, it } from "vitest";
import {
  isBackupManifest,
  itemIds,
  mergeForBackup,
  nextBase,
  resetManifest,
  referencedImages,
  type BackupManifest,
} from "@/lib/backup-merge";
import type { Look, Photo } from "@/lib/store";

const photo = (id: string, createdAt = 1): Photo => ({ id, kind: "outfit", createdAt, width: 3, height: 4 });
const look = (id: string, updatedAt = 1, imageIds = [`${id}-v1`]): Look => ({
  id,
  personId: "me",
  outfitId: "dress",
  createdAt: 1,
  updatedAt,
  current: 0,
  versions: imageIds.map((imageId, i) => ({ id: `${id}-${i}`, imageId, kind: "tryon", label: "First look", createdAt: 1, width: 3, height: 4 })),
});
const manifest = (photos: Photo[], looks: Look[], tombstones: string[] = []): BackupManifest => ({
  version: 1,
  updatedAt: 0,
  photos,
  looks,
  images: referencedImages(photos, looks),
  tombstones,
});
const ids = (m: BackupManifest) => itemIds(m).sort();

describe("mergeForBackup", () => {
  it("backs up everything on a phone that has never backed up", () => {
    const m = mergeForBackup({ photos: [photo("me"), photo("dress")], looks: [look("a")] }, null, new Set(), 5);
    expect(ids(m)).toEqual(["a", "dress", "me"]);
    expect(m.images.sort()).toEqual(["a-v1", "dress", "me"]);
    expect(m.updatedAt).toBe(5);
  });

  it("a second, empty phone keeps everything already in the backup", () => {
    const remote = manifest([photo("me"), photo("dress")], [look("a"), look("b")]);
    const m = mergeForBackup({ photos: [], looks: [] }, remote, new Set(), 9);
    expect(ids(m)).toEqual(["a", "b", "dress", "me"]);
    expect(m.tombstones).toEqual([]);
  });

  it("a look deleted on this phone is removed from the backup and stays removed", () => {
    const remote = manifest([photo("me"), photo("dress")], [look("a"), look("b")]);
    const base = new Set(itemIds(remote));
    const m = mergeForBackup({ photos: [photo("me"), photo("dress")], looks: [look("a")] }, remote, base, 9);
    expect(ids(m)).toEqual(["a", "dress", "me"]);
    expect(m.tombstones).toEqual(["b"]);
    expect(m.images).not.toContain("b-v1");
    // Another phone that still has "b" can't bring it back.
    const other = mergeForBackup({ photos: [], looks: [look("b")] }, m, new Set(), 10);
    expect(itemIds(other)).not.toContain("b");
  });

  it("keeps looks another phone added since this phone last synced", () => {
    const remote = manifest([photo("me")], [look("a"), look("new-elsewhere")]);
    const base = new Set(["me", "a"]);
    const m = mergeForBackup({ photos: [photo("me")], looks: [look("a")] }, remote, base, 9);
    expect(ids(m)).toEqual(["a", "me", "new-elsewhere"]);
  });

  it("looks that exist only in the backup survive this phone's next sync", () => {
    const remote = manifest([photo("me")], [look("hers-1"), look("hers-2")]);
    // Another phone with one look of its own backs up twice in a row.
    const phone = { photos: [], looks: [look("mine")] };
    const first = mergeForBackup(phone, remote, new Set(), 1);
    const base = new Set(nextBase(phone, first));
    expect([...base]).toEqual(["mine"]);
    const second = mergeForBackup(phone, first, base, 2);
    expect(ids(second)).toEqual(["hers-1", "hers-2", "me", "mine"]);
    expect(second.tombstones).toEqual([]);
  });

  it("the most recently updated copy of a look wins", () => {
    const remote = manifest([], [look("a", 10, ["old"])]);
    const newer = mergeForBackup({ photos: [], looks: [look("a", 20, ["old", "tweak"])] }, remote, new Set(["a"]), 30);
    expect(newer.looks[0].versions).toHaveLength(2);
    const older = mergeForBackup({ photos: [], looks: [look("a", 5, ["stale"])] }, remote, new Set(["a"]), 30);
    expect(older.looks[0].versions[0].imageId).toBe("old");
  });

  it("deleting everything on the phone empties the backup", () => {
    const remote = manifest([photo("me")], [look("a")]);
    const m = mergeForBackup({ photos: [], looks: [] }, remote, new Set(itemIds(remote)), 9);
    expect(ids(m)).toEqual([]);
    expect(m.images).toEqual([]);
  });

  it("after Start fresh, another phone can't put the old looks and photos back", () => {
    const remote = manifest([photo("me"), photo("test-shirt")], [look("test-look")]);
    const reset = resetManifest(remote, 50);
    expect(ids(reset)).toEqual([]);
    expect(reset.images).toEqual([]);
    expect(isBackupManifest(reset)).toBe(true);
    // A phone that still has the old test items syncs afterwards...
    const stale = { photos: [photo("me"), photo("test-shirt")], looks: [look("test-look")] };
    const after = mergeForBackup(stale, reset, new Set(itemIds(remote)), 60);
    expect(ids(after)).toEqual([]);
    // ...but anything new made after the reset is kept.
    const fresh = mergeForBackup({ photos: [photo("new")], looks: [] }, reset, new Set(), 70);
    expect(ids(fresh)).toEqual(["new"]);
  });

  it("produces a valid manifest, newest looks first", () => {
    const m = mergeForBackup({ photos: [photo("p", 1), photo("q", 2)], looks: [look("x", 1), look("y", 3)] }, null, new Set(), 1);
    expect(isBackupManifest(m)).toBe(true);
    expect(m.looks.map((l) => l.id)).toEqual(["y", "x"]);
    expect(m.photos.map((p) => p.id)).toEqual(["q", "p"]);
    expect(isBackupManifest({ version: 2 })).toBe(false);
  });
});
