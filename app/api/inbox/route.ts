import { errorResponse } from "@/lib/api";
import { isAuthed, safeEqual, unauthorized } from "@/lib/auth";
import { getInboxStore, isValidInboxId, newInboxId } from "@/lib/inbox-store";
import { BadInputError, normalizeImage } from "@/lib/server-image";

// Share-Sheet inbox. The iOS Shortcut POSTs images here with an x-inbox-token
// header; the logged-in app lists, downloads and deletes them.

function notConfigured() {
  return Response.json(
    { error: "The Share inbox isn't set up: link a Vercel Blob store to this project.", code: "inbox_off" },
    { status: 503 },
  );
}

async function firstImage(request: Request): Promise<Blob> {
  const type = request.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) {
    const form = await request.formData();
    const named = form.get("file");
    if (named && typeof named !== "string") return named;
    for (const value of form.values()) if (typeof value !== "string") return value;
    throw new BadInputError("No image found in the upload (send it as the form field 'file').");
  }
  // Shortcuts' "Request Body: File" sends the raw image bytes.
  return request.blob();
}

export async function POST(request: Request) {
  const expected = process.env.INBOX_TOKEN;
  const given = request.headers.get("x-inbox-token") ?? "";
  if (!expected || !safeEqual(given, expected)) {
    return Response.json({ error: "Wrong or missing inbox token." }, { status: 401 });
  }
  const store = getInboxStore();
  if (!store) return notConfigured();
  try {
    const image = await normalizeImage(await firstImage(request));
    await store.add(newInboxId(), image.data);
    return Response.json({ ok: true, message: "Sent to Try On ✓" });
  } catch (err) {
    return errorResponse(err, "inbox:post");
  }
}

export async function GET(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const store = getInboxStore();
  if (!store) return notConfigured();
  const id = new URL(request.url).searchParams.get("id");
  try {
    if (id !== null) {
      if (!isValidInboxId(id)) return Response.json({ error: "Bad id" }, { status: 400 });
      const item = await store.read(id);
      if (!item) return Response.json({ error: "Not found" }, { status: 404 });
      const body = Buffer.isBuffer(item.stream) ? new Uint8Array(item.stream) : item.stream;
      return new Response(body, {
        headers: { "content-type": item.contentType, "cache-control": "private, max-age=3600" },
      });
    }
    const items = (await store.list()).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    return Response.json({ items }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err, "inbox:get");
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const store = getInboxStore();
  if (!store) return notConfigured();
  const id = new URL(request.url).searchParams.get("id");
  if (!isValidInboxId(id)) return Response.json({ error: "Bad id" }, { status: 400 });
  try {
    await store.remove(id);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err, "inbox:delete");
  }
}
