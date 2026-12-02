// Passcode gate. One shared passcode (APP_PASSCODE) unlocks the app and sets a
// signed, httpOnly session cookie. Changing the passcode or SESSION_SECRET
// invalidates every existing session, because both are part of the HMAC key.

export const SESSION_COOKIE = "os_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

const encoder = new TextEncoder();

function base64url(bytes: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** APP_PASSCODE, or APP_PASSWORD as an accepted alias. */
function configuredPasscode(): string | undefined {
  return process.env.APP_PASSCODE || process.env.APP_PASSWORD || undefined;
}

function signingKeyMaterial(): string | null {
  const passcode = configuredPasscode();
  if (!passcode) return null;
  const secret =
    process.env.SESSION_SECRET ??
    (process.env.NODE_ENV === "production" ? null : "dev-only-secret");
  if (!secret) return null;
  return `${secret}:${passcode}`;
}

async function hmac(data: string): Promise<string | null> {
  const material = signingKeyMaterial();
  if (!material) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(material),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64url(await crypto.subtle.sign("HMAC", key, encoder.encode(data)));
}

/** Constant-time string comparison (length is not secret here). */
export function safeEqual(a: string, b: string): boolean {
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < Math.max(ab.length, bb.length); i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

export function isAuthConfigured(): boolean {
  return signingKeyMaterial() !== null;
}

export function checkPasscode(input: string): boolean {
  const passcode = configuredPasscode();
  if (!passcode) return false;
  return safeEqual(input.trim(), passcode);
}

export async function createSessionValue(now = Date.now()): Promise<string> {
  const expires = Math.floor(now / 1000) + SESSION_MAX_AGE;
  const sig = await hmac(String(expires));
  if (!sig) throw new Error("APP_PASSCODE / SESSION_SECRET are not configured");
  return `${expires}.${sig}`;
}

export async function verifySessionValue(
  value: string | undefined | null,
  now = Date.now(),
): Promise<boolean> {
  if (!value) return false;
  const [expires, sig] = value.split(".");
  if (!expires || !sig || !/^\d+$/.test(expires)) return false;
  if (Number(expires) * 1000 < now) return false;
  const expected = await hmac(expires);
  return expected !== null && safeEqual(sig, expected);
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** For route handlers: verify the session cookie on a raw Request. */
export async function isAuthed(request: Request): Promise<boolean> {
  return verifySessionValue(readCookie(request.headers.get("cookie"), SESSION_COOKIE));
}

export function unauthorized(): Response {
  return Response.json({ error: "Please log in again." }, { status: 401 });
}
