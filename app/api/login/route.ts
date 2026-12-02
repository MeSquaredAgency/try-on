import { checkPasscode, createSessionValue, isAuthConfigured, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return Response.json(
      { error: "The app isn't set up yet: APP_PASSCODE (or APP_PASSWORD) and SESSION_SECRET must be set." },
      { status: 500 },
    );
  }
  let passcode = "";
  try {
    const body = (await request.json()) as { passcode?: unknown };
    passcode = typeof body.passcode === "string" ? body.passcode : "";
  } catch {
    // fall through with empty passcode
  }
  if (!checkPasscode(passcode)) {
    // Slow down guessing a little.
    await new Promise((r) => setTimeout(r, 700));
    return Response.json({ error: "That passcode isn't right." }, { status: 401 });
  }
  const value = await createSessionValue();
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return Response.json(
    { ok: true },
    {
      headers: {
        "set-cookie": `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secure}`,
      },
    },
  );
}
