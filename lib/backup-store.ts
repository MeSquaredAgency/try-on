import { del, get, list, put } from "@vercel/blob";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// Her private backup: every photo, look and version from her phone, so they
// survive a new iPhone. Production: private Vercel Blob objects under backup/
// (readable only through the passcode-protected /api/backup route).
// Local dev without a Blob token: a .backup/ folder.

const MANIFEST = "backup/manifest.json";
const IMG_PREFIX = "backup/img/";

export interface BackupStore {
  readManifest(): Promise<string | null>;
  writeManifest(json: string): Promise<void>;
  readImage(id: string): Promise<{ stream: ReadableStream<Uint8Array> | Buffer; contentType: string } | null>;
  writeImage(id: string, data: Buffer, contentType: string): Promise<void>;
  listImageIds(): Promise<string[]>;
  removeImages(ids: string[]): Promise<void>;
}

async function listAll(prefix: string): Promise<string[]> {
  const out: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, limit: 1000, cursor });
    out.push(...page.blobs.map((b) => b.pathname));
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

async function delInChunks(pathnames: string[]) {
  for (let i = 0; i < pathnames.length; i += 500) await del(pathnames.slice(i, i + 500));
}

const blobStore: BackupStore = {
  async readManifest() {
    const res = await get(MANIFEST, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    return new Response(res.stream).text();
  },
  async writeManifest(json) {
    await put(MANIFEST, json, {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  },
  async readImage(id) {
    const res = await get(IMG_PREFIX + id, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, contentType: res.blob.contentType };
  },
  async writeImage(id, data, contentType) {
    await put(IMG_PREFIX + id, data, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
  },
  async listImageIds() {
    return (await listAll(IMG_PREFIX)).map((p) => p.slice(IMG_PREFIX.length));
  },
  async removeImages(ids) {
    await delInChunks(ids.map((id) => IMG_PREFIX + id));
  },
};

const LOCAL_DIR = path.join(process.cwd(), ".backup");
const LOCAL_IMG = path.join(LOCAL_DIR, "img");

const localStore: BackupStore = {
  async readManifest() {
    return readFile(path.join(LOCAL_DIR, "manifest.json"), "utf8").catch(() => null);
  },
  async writeManifest(json) {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(path.join(LOCAL_DIR, "manifest.json"), json);
  },
  async readImage(id) {
    const data = await readFile(path.join(LOCAL_IMG, path.basename(id))).catch(() => null);
    return data ? { stream: data, contentType: "image/jpeg" } : null;
  },
  async writeImage(id, data) {
    await mkdir(LOCAL_IMG, { recursive: true });
    await writeFile(path.join(LOCAL_IMG, path.basename(id)), data);
  },
  async listImageIds() {
    return readdir(LOCAL_IMG).catch(() => [] as string[]);
  },
  async removeImages(ids) {
    await Promise.all(ids.map((id) => rm(path.join(LOCAL_IMG, path.basename(id)), { force: true })));
  },
};

export function getBackupStore(): BackupStore | null {
  if (process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID)) {
    return blobStore;
  }
  if (process.env.NODE_ENV !== "production" || process.env.INBOX_LOCAL === "1") return localStore;
  return null;
}

/** Image ids are the phone's own random ids (UUIDs, or a short fallback form). */
export function isValidBackupImageId(id: string | null): id is string {
  return Boolean(id && /^[A-Za-z0-9-]{8,64}$/.test(id));
}
