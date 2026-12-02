import { EngineError } from "@/lib/engines/types";
import { BadInputError } from "@/lib/server-image";

/** Turn any thrown error into a JSON response with a message safe to show in the app. */
export function errorResponse(err: unknown, where: string): Response {
  if (err instanceof EngineError) {
    console.error(`[${where}] ${err.code}: ${err.message}`);
    return Response.json({ error: err.userMessage, code: err.code }, { status: err.status });
  }
  if (err instanceof BadInputError) {
    return Response.json({ error: err.message, code: "bad_input" }, { status: 400 });
  }
  console.error(`[${where}]`, err);
  return Response.json({ error: "Something went wrong. Please try again.", code: "server" }, { status: 500 });
}

/**
 * One log line per finished generation (model, timing, size), so how the AI is
 * doing can be read from the host's logs. Never logs images, notes or tweak text.
 */
export function logGeneration(where: string, fields: Record<string, string | number>): void {
  console.log(`[${where}] ${Object.entries(fields).map(([k, v]) => `${k}=${v}`).join(" ")}`);
}

export function imageResponse(data: Buffer, headers: Record<string, string> = {}): Response {
  return new Response(new Uint8Array(data), {
    headers: { "content-type": "image/jpeg", "cache-control": "no-store", ...headers },
  });
}
