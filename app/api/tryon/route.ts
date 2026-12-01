import { errorResponse, imageResponse } from "@/lib/api";
import { isAuthed, unauthorized } from "@/lib/auth";
import { getEngine } from "@/lib/engines";
import { nearestAspectRatio } from "@/lib/prompts";
import { takeGeneration } from "@/lib/rate-limit";
import { BadInputError, formFile, normalizeImage, toJpeg } from "@/lib/server-image";

export const maxDuration = 120;

export async function POST(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  try {
    const form = await request.formData();
    const personFile = formFile(form, "person");
    const outfitFile = formFile(form, "outfit");
    if (!personFile || !outfitFile) throw new BadInputError("Pick a photo of you and an outfit first.");
    const notes = String(form.get("notes") ?? "");
    const quality = form.get("quality") === "hq" ? "hq" : "standard";

    const [person, outfit] = await Promise.all([normalizeImage(personFile), normalizeImage(outfitFile)]);

    const quota = await takeGeneration();
    if (!quota.ok) {
      return Response.json(
        { error: `Daily limit reached (${quota.limit} looks). It resets at midnight UTC.`, code: "daily_limit" },
        { status: 429 },
      );
    }

    const engine = getEngine();
    const result = await engine.tryOn({
      person,
      outfit,
      notes,
      quality,
      aspectRatio: nearestAspectRatio(person.width, person.height),
    });
    return imageResponse(await toJpeg(result), {
      "x-engine": engine.name,
      "x-model": result.model,
      "x-usage": `${quota.used}/${quota.limit}`,
    });
  } catch (err) {
    return errorResponse(err, "tryon");
  }
}
