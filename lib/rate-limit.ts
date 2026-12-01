import { get, put } from "@vercel/blob";

// A simple daily cap on AI generations so a bug or a leaked passcode can't run
// up a large bill. With a Blob store linked, the count is shared across
// serverless instances; otherwise it falls back to in-memory (fine for dev).

const memory = new Map<string, number>();

export function dailyLimit(): number {
  const n = Number(process.env.DAILY_GENERATION_LIMIT ?? 60);
  return Number.isFinite(n) && n > 0 ? n : 60;
}

function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10); // UTC date
}

async function readCount(key: string): Promise<number> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return memory.get(key) ?? 0;
  try {
    const res = await get(`meta/usage/${key}.json`, { access: "private", useCache: false });
    if (!res || res.statusCode !== 200) return 0;
    const json = (await new Response(res.stream).json()) as { count?: number };
    return Number(json.count) || 0;
  } catch {
    return 0;
  }
}

async function writeCount(key: string, count: number): Promise<void> {
  memory.set(key, count);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    await put(`meta/usage/${key}.json`, JSON.stringify({ count }), {
      access: "private",
      contentType: "application/json",
      allowOverwrite: true,
      addRandomSuffix: false,
      ttlDays: 3,
    });
  } catch {
    // Counting is best-effort; never block a generation because of it.
  }
}

/** Reserve one generation. Returns ok=false once today's cap is reached. */
export async function takeGeneration(): Promise<{ ok: boolean; used: number; limit: number }> {
  const key = todayKey();
  const limit = dailyLimit();
  const used = await readCount(key);
  if (used >= limit) return { ok: false, used, limit };
  await writeCount(key, used + 1);
  return { ok: true, used: used + 1, limit };
}
