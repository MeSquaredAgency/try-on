import { describe, expect, it } from "vitest";
import { buildEditPrompt, buildTryOnPrompt, nearestAspectRatio } from "@/lib/prompts";
import { fitWithin } from "@/lib/image-prep";

describe("buildTryOnPrompt", () => {
  it("describes both images and the preservation rules", () => {
    const p = buildTryOnPrompt();
    expect(p).toMatch(/Image 1 is a photo of the client/);
    expect(p).toMatch(/Image 2 is a reference picture of an outfit/);
    expect(p).toMatch(/Keep everything else from Image 1 exactly the same/);
    expect(p).toMatch(/usernames, buttons/);
    expect(p).not.toMatch(/Extra instructions/);
  });

  it("puts her face first and rules out the other person's", () => {
    const p = buildTryOnPrompt();
    expect(p).toMatch(/Her face matters most/);
    expect(p).toMatch(/Do not slim, smooth, lighten, beautify/);
    expect(p).toMatch(/Any person in Image 2 is someone else/);
  });

  it("appends cleaned, length-capped notes", () => {
    const p = buildTryOnPrompt("  tuck   the top\n in  " + "x".repeat(1000));
    expect(p).toMatch(/Extra instructions from the client: tuck the top in/);
    const extra = p.split("Extra instructions from the client: ")[1];
    expect(extra.length).toBeLessThanOrEqual(500);
  });
});

describe("buildEditPrompt", () => {
  it("numbers reference images in attachment order", () => {
    const both = buildEditPrompt({ instruction: "shorter hem", hasPersonRef: true, hasOutfitRef: true });
    expect(both).toMatch(/Image 2 is a close-up of the same person's head/);
    expect(both).toMatch(/Image 3 is the outfit she wants/);
    expect(both).toMatch(/Make only this change to Image 1: "shorter hem"/);

    const outfitOnly = buildEditPrompt({ instruction: "x", hasPersonRef: false, hasOutfitRef: true });
    expect(outfitOnly).toMatch(/Image 2 is the outfit she wants/);
    expect(outfitOnly).not.toMatch(/Image 3/);

    const none = buildEditPrompt({ instruction: "x", hasPersonRef: false, hasOutfitRef: false });
    expect(none).not.toMatch(/Image 2/);
  });
});

describe("nearestAspectRatio", () => {
  it.each([
    [1536, 2048, "3:4"],
    [1179, 2556, "9:16"],
    [1000, 1000, "1:1"],
    [1024, 1536, "2:3"],
    [2048, 1536, "4:3"],
    [1920, 1080, "16:9"],
    [0, 100, "3:4"],
  ])("%i x %i → %s", (w, h, expected) => {
    expect(nearestAspectRatio(w, h)).toBe(expected);
  });
});

describe("fitWithin", () => {
  it("leaves small images alone", () => {
    expect(fitWithin(800, 600, 1536)).toEqual({ width: 800, height: 600 });
  });
  it("scales the long edge down to the max", () => {
    expect(fitWithin(3024, 4032, 1536)).toEqual({ width: 1152, height: 1536 });
    expect(fitWithin(4032, 3024, 1536)).toEqual({ width: 1536, height: 1152 });
  });
});
