import { errorResponse } from "@/lib/api";
import { isAuthed, unauthorized } from "@/lib/auth";
import { isBackupManifest, resetManifest } from "@/lib/backup-merge";
import { getBackupStore, isValidBackupImageId } from "@/lib/backup-store";

// Her private backup (see lib/backup.ts). Everything here needs the passcode.
//   GET                → { manifest } (the list of photos and looks), or { manifest: null }
//   GET ?image=<id>    → one stored image
//   PUT ?image=<id>    → store one image (raw bytes)
//   PUT                → save the manifest; every image it names must already be stored
//   DELETE             → empty the backup ("Start fresh"): every image goes, and every
//                        photo and look it held is remembered as deleted, so another
//                        phone that still has them can't put them back

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_MANIFEST_CHARS = 4_000_000;

function notConfigured() {
  return Response.json(
    { error: "The backup isn't set up: link a Vercel Blob store to this project.", code: "backup_off" },
    { status: 503 },
  );
}

export async function GET(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const store = getBackupStore();
  if (!store) return notConfigured();
  const id = new URL(request.url).searchParams.get("image");
  try {
    if (id !== null) {
      if (!isValidBackupImageId(id)) return Response.json({ error: "Bad id" }, { status: 400 });
      const item = await store.readImage(id);
      if (!item) return Response.json({ error: "Not found" }, { status: 404 });
      const body = Buffer.isBuffer(item.stream) ? new Uint8Array(item.stream) : item.stream;
      return new Response(body, { headers: { "content-type": item.contentType, "cache-control": "private, max-age=86400" } });
    }
    const raw = await store.readManifest();
    return Response.json({ manifest: raw ? JSON.parse(raw) : null }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err, "backup:get");
  }
}

export async function PUT(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const store = getBackupStore();
  if (!store) return notConfigured();
  const id = new URL(request.url).searchParams.get("image");
  try {
    if (id !== null) {
      if (!isValidBackupImageId(id)) return Response.json({ error: "Bad id" }, { status: 400 });
      const type = request.headers.get("content-type") ?? "";
      if (!type.startsWith("image/")) return Response.json({ error: "Not an image" }, { status: 400 });
      const data = Buffer.from(await request.arrayBuffer());
      if (data.length === 0 || data.length > MAX_IMAGE_BYTES) {
        return Response.json({ error: "Image is empty or too large" }, { status: 400 });
      }
      await store.writeImage(id, data, type);
      return Response.json({ ok: true });
    }

    const text = await request.text();
    if (text.length > MAX_MANIFEST_CHARS) return Response.json({ error: "Backup list too large" }, { status: 413 });
    let manifest: unknown;
    try {
      manifest = JSON.parse(text);
    } catch {
      return Response.json({ error: "Bad backup list" }, { status: 400 });
    }
    if (!isBackupManifest(manifest)) return Response.json({ error: "Bad backup list" }, { status: 400 });

    // Never save a list that points at images the backup doesn't have.
    const stored = new Set(await store.listImageIds());
    const missing = manifest.images.filter((img) => !stored.has(img));
    if (missing.length > 0) {
      return Response.json({ error: "Some images aren't uploaded yet", missing }, { status: 409 });
    }
    await store.writeManifest(JSON.stringify(manifest));

    // Tidy up images that nothing refers to any more (deleted looks and photos).
    const keep = new Set(manifest.images);
    const orphans = [...stored].filter((img) => !keep.has(img));
    if (orphans.length > 0) await store.removeImages(orphans);
    return Response.json({ ok: true, looks: manifest.looks.length, photos: manifest.photos.length });
  } catch (err) {
    return errorResponse(err, "backup:put");
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const store = getBackupStore();
  if (!store) return notConfigured();
  try {
    const raw = await store.readManifest();
    const previous = raw ? JSON.parse(raw) : null;
    await store.writeManifest(JSON.stringify(resetManifest(isBackupManifest(previous) ? previous : null, Date.now())));
    await store.removeImages(await store.listImageIds());
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err, "backup:delete");
  }
}
