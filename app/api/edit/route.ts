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
    const imageFile = formFile(form, "image");
    const instruction = String(form.get("instruction") ?? "").trim();
    if (!imageFile) throw new BadInputError("There's no image to tweak.");
    if (!instruction) throw new BadInputError("Describe the tweak you'd like.");
    if (instruction.length > 500) throw new BadInputError("Keep the tweak under 500 characters.");
    const quality = form.get("quality") === "hq" ? "hq" : "standard";

    const personFile = formFile(form, "person");
    const outfitFile = formFile(form, "outfit");
    const [image, person, outfit] = await Promise.all([
      normalizeImage(imageFile),
      personFile ? normalizeImage(personFile, 1024) : undefined,
      outfitFile ? normalizeImage(outfitFile, 1024) : undefined,
    ]);

    const quota = await takeGeneration();
    if (!quota.ok) {
      return Response.json(
        { error: `Daily limit reached (${quota.limit} looks). It resets at midnight UTC.`, code: "daily_limit" },
        { status: 429 },
      );
    }

    const engine = getEngine();
    const result = await engine.edit({
      image,
      instruction,
      person,
      outfit,
      quality,
      aspectRatio: nearestAspectRatio(image.width, image.height),
    });
    return imageResponse(await toJpeg(result), {
      "x-engine": engine.name,
      "x-model": result.model,
      "x-usage": `${quota.used}/${quota.limit}`,
    });
  } catch (err) {
    return errorResponse(err, "edit");
  }
}
