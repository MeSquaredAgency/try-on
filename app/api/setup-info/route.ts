import { isAuthed, unauthorized } from "@/lib/auth";
import { DEFAULT_HQ_MODEL, DEFAULT_IMAGE_SIZE, DEFAULT_MODEL, DEFAULT_VISION_MODEL } from "@/lib/engines/gemini";
import { faceRestoreEnabled } from "@/lib/face";
import { getInboxStore } from "@/lib/inbox-store";
import { dailyLimit } from "@/lib/rate-limit";

// Details for the /setup page (Shortcut URL + token). Logged-in only.
export async function GET(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const origin = new URL(request.url).origin;
  return Response.json(
    {
      inboxUrl: `${origin}/api/inbox`,
      inboxToken: process.env.INBOX_TOKEN ?? null,
      inboxReady: Boolean(process.env.INBOX_TOKEN && getInboxStore()),
      engine: process.env.ENGINE === "mock" ? "mock" : "gemini",
      aiReady: process.env.ENGINE === "mock" || Boolean(process.env.GEMINI_API_KEY),
      model: process.env.GEMINI_IMAGE_MODEL || DEFAULT_MODEL,
      hqModel: process.env.GEMINI_IMAGE_MODEL_HQ || DEFAULT_HQ_MODEL,
      dailyLimit: dailyLimit(),
      imageSize: process.env.GEMINI_IMAGE_SIZE || DEFAULT_IMAGE_SIZE,
      faceRestore: faceRestoreEnabled(),
      visionModel: process.env.GEMINI_VISION_MODEL || DEFAULT_VISION_MODEL,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
