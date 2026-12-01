import { isAuthed, unauthorized } from "@/lib/auth";
import { DEFAULT_HQ_MODEL, DEFAULT_MODEL } from "@/lib/engines/gemini";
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
    },
    { headers: { "cache-control": "no-store" } },
  );
}
