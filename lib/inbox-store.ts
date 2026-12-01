import { del, get, list, put } from "@vercel/blob";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

// Where Share-Sheet images wait until the app picks them up.
// Production: private Vercel Blob objects that auto-expire after 7 days.
// Local dev without a Blob token: a .inbox/ folder, so the flow can be tested.

export const PREFIX = "inbox/";
const TTL_DAYS = 7;

export interface InboxItem {
  id: string;
  uploadedAt: string;
  size: number;
}

export interface InboxStore {
  add(id: string, data: Buffer): Promise<void>;
  list(): Promise<InboxItem[]>;
  read(id: string): Promise<{ stream: ReadableStream<Uint8Array> | Buffer; contentType: string } | null>;
  remove(id: string): Promise<void>;
}

const blobStore: InboxStore = {
  async add(id, data) {
    await put(id, data, { access: "private", contentType: "image/jpeg", addRandomSuffix: false, ttlDays: TTL_DAYS });
  },
  async list() {
    const { blobs } = await list({ prefix: PREFIX, limit: 100 });
    return blobs.map((b) => ({ id: b.pathname, uploadedAt: new Date(b.uploadedAt).toISOString(), size: b.size }));
  },
  async read(id) {
    const res = await get(id, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, contentType: res.blob.contentType };
  },
  async remove(id) {
    await del(id);
  },
};

const LOCAL_DIR = path.join(process.cwd(), ".inbox");
const localPath = (id: string) => path.join(LOCAL_DIR, path.basename(id));

const localStore: InboxStore = {
  async add(id, data) {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(localPath(id), data);
  },
  async list() {
    const names = await readdir(LOCAL_DIR).catch(() => [] as string[]);
    const items = await Promise.all(
      names.map(async (name) => {
        const s = await stat(path.join(LOCAL_DIR, name));
        return { id: PREFIX + name, uploadedAt: s.mtime.toISOString(), size: s.size };
      }),
    );
    return items;
  },
  async read(id) {
    const data = await readFile(localPath(id)).catch(() => null);
    return data ? { stream: data, contentType: "image/jpeg" } : null;
  },
  async remove(id) {
    await rm(localPath(id), { force: true });
  },
};

export function getInboxStore(): InboxStore | null {
  if (process.env.BLOB_READ_WRITE_TOKEN || (process.env.VERCEL_OIDC_TOKEN && process.env.BLOB_STORE_ID)) {
    return blobStore;
  }
  if (process.env.NODE_ENV !== "production" || process.env.INBOX_LOCAL === "1") return localStore;
  return null;
}

export function isValidInboxId(id: string | null): id is string {
  return Boolean(id && /^inbox\/[\w-]+\.jpg$/.test(id));
}

export function newInboxId(now = Date.now()): string {
  return `${PREFIX}${now}-${crypto.randomUUID().slice(0, 8)}.jpg`;
}
