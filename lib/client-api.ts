"use client";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

async function readError(res: Response): Promise<ApiError> {
  if (res.status === 401) {
    // Full reload on purpose: the session cookie is gone, let the proxy take over.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
    return new ApiError("Please log in again.", 401);
  }
  try {
    const json = (await res.json()) as { error?: string; code?: string };
    return new ApiError(json.error ?? `Request failed (${res.status})`, res.status, json.code);
  } catch {
    // No JSON body: the platform answered instead of the app (e.g. a timeout page).
    const message =
      res.status === 413
        ? "That image is too large to upload."
        : res.status === 504
          ? "The stylist took too long this time. Please try again."
          : res.status >= 500
            ? "The stylist had a hiccup. Please try again in a moment."
            : `Something went wrong (${res.status}). Please try again.`;
    return new ApiError(message, res.status);
  }
}

export interface GenerateResult {
  blob: Blob;
  model?: string;
}

async function postImage(url: string, form: FormData, signal?: AbortSignal): Promise<GenerateResult> {
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", body: form, signal });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError("No connection. Check your internet and try again.", 0);
  }
  if (!res.ok) throw await readError(res);
  return { blob: await res.blob(), model: res.headers.get("x-model") ?? undefined };
}

export function tryOn(
  args: { person: Blob; outfit: Blob; notes?: string; hq?: boolean },
  signal?: AbortSignal,
) {
  const form = new FormData();
  form.append("person", args.person, "person.jpg");
  form.append("outfit", args.outfit, "outfit.jpg");
  if (args.notes) form.append("notes", args.notes);
  form.append("quality", args.hq ? "hq" : "standard");
  return postImage("/api/tryon", form, signal);
}

export function editImage(
  args: {
    image: Blob;
    instruction: string;
    person?: Blob;
    outfit?: Blob;
    hq?: boolean;
    preset?: string;
    restoreFace?: boolean;
  },
  signal?: AbortSignal,
) {
  const form = new FormData();
  form.append("image", args.image, "image.jpg");
  form.append("instruction", args.instruction);
  if (args.person) form.append("person", args.person, "person.jpg");
  if (args.outfit) form.append("outfit", args.outfit, "outfit.jpg");
  form.append("quality", args.hq ? "hq" : "standard");
  if (args.preset) form.append("preset", args.preset);
  if (args.restoreFace) form.append("restore", "1");
  return postImage("/api/edit", form, signal);
}

export interface InboxItem {
  id: string;
  uploadedAt: string;
  size: number;
}

/** Returns null when the inbox isn't configured on the server. */
export async function listInbox(): Promise<InboxItem[] | null> {
  const res = await fetch("/api/inbox", { cache: "no-store" });
  if (res.status === 503) return null;
  if (!res.ok) throw await readError(res);
  return ((await res.json()) as { items: InboxItem[] }).items;
}

export async function fetchInboxImage(id: string): Promise<Blob> {
  const res = await fetch(`/api/inbox?id=${encodeURIComponent(id)}`);
  if (!res.ok) throw await readError(res);
  return res.blob();
}

export async function removeInboxItem(id: string): Promise<void> {
  const res = await fetch(`/api/inbox?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw await readError(res);
}
