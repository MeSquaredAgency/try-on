import { errorResponse, imageResponse, logGeneration } from "@/lib/api";
import { isAuthed, unauthorized } from "@/lib/auth";
import { getEngine } from "@/lib/engines";
import { findFace, headCrop, keepHerFace, type KeepFaceStatus } from "@/lib/face";
import { nearestAspectRatio } from "@/lib/prompts";
import { takeGeneration } from "@/lib/rate-limit";
import { BadInputError, formFile, normalizeImage, toJpeg } from "@/lib/server-image";

export const maxDuration = 120;

// Tweaks. The client sends the current version (`image`), her original photo
// (`person`) and sometimes the outfit. Her original photo is never sent to the
// model whole, or it may copy her old outfit back: only a close-up of her head.
//   preset=keep-face → blend her real face back in, no AI needed (AI fallback if the head moved)
//   restore=1        → after an outfit-only tweak, blend her real face back in too

export async function POST(request: Request) {
  if (!(await isAuthed(request))) return unauthorized();
  const started = Date.now();
  try {
    const form = await request.formData();
    const imageFile = formFile(form, "image");
    const instruction = String(form.get("instruction") ?? "").trim();
    if (!imageFile) throw new BadInputError("There's no image to tweak.");
    if (!instruction) throw new BadInputError("Describe the tweak you'd like.");
    if (instruction.length > 500) throw new BadInputError("Keep the tweak under 500 characters.");
    const quality = form.get("quality") === "hq" ? "hq" : "standard";
    const preset = String(form.get("preset") ?? "");
    const restore = form.get("restore") === "1";

    const personFile = formFile(form, "person");
    const outfitFile = formFile(form, "outfit");
    const [image, person, outfit] = await Promise.all([
      normalizeImage(imageFile, 2048),
      personFile ? normalizeImage(personFile) : undefined,
      outfitFile ? normalizeImage(outfitFile, 1024) : undefined,
    ]);

    const engine = getEngine();
    const personFace = person ? await findFace(engine, person) : null;

    // "Keep my face": put her real face back without asking the AI to redraw anything.
    if (preset === "keep-face" && person && personFace) {
      const kept = await keepHerFace(engine, person, personFace, image);
      if (kept.face === "restored") {
        const jpeg = await toJpeg(kept.image);
        logGeneration("edit", { ok: "yes", model: "face-restore", preset, face: kept.face, ms: Date.now() - started, kb: Math.round(jpeg.length / 1024) });
        return imageResponse(jpeg, { "x-engine": engine.name, "x-model": "face-restore" });
      }
    }

    const quota = await takeGeneration();
    if (!quota.ok) {
      return Response.json(
        { error: `Daily limit reached (${quota.limit} looks). It resets at midnight UTC.`, code: "daily_limit" },
        { status: 429 },
      );
    }

    const personRef = person && personFace ? await headCrop(person, personFace) : undefined;
    const aspectRatio = nearestAspectRatio(image.width, image.height);
    const result = await engine.edit({ image, instruction, person: personRef, outfit, quality, aspectRatio });
    let output = { image: result as { data: Buffer; mimeType: string }, face: "skip" as KeepFaceStatus | "skip" };
    if ((restore || preset === "keep-face") && person) output = await keepHerFace(engine, person, personFace, result);
    const jpeg = await toJpeg(output.image);
    logGeneration("edit", {
      ok: "yes",
      model: result.model,
      quality,
      aspect: aspectRatio,
      refs: `${personRef ? "head" : ""}${personRef && outfit ? "+" : ""}${outfit ? "outfit" : ""}` || "none",
      ...(preset ? { preset } : {}),
      face: output.face,
      ms: Date.now() - started,
      kb: Math.round(jpeg.length / 1024),
      usage: `${quota.used}/${quota.limit}`,
    });
    return imageResponse(jpeg, {
      "x-engine": engine.name,
      "x-model": result.model,
      "x-usage": `${quota.used}/${quota.limit}`,
    });
  } catch (err) {
    return errorResponse(err, `edit ms=${Date.now() - started}`);
  }
}
