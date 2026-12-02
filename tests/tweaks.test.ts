import { describe, expect, it } from "vitest";
import { TWEAK_PRESETS, displayVersionLabel, tweakVersionLabel } from "@/lib/tweaks";

// How versions used to be named, before tweaks carried their own label.
const legacyLabel = (instruction: string) => (instruction.length > 44 ? `${instruction.slice(0, 42)}…` : instruction);

describe("tweakVersionLabel", () => {
  it("names a version after the tweak button she tapped", () => {
    expect(tweakVersionLabel("Restore her face exactly as in the reference photo of her", "Keep my face")).toBe("Keep my face");
  });

  it("keeps her own words, shortened to fit", () => {
    expect(tweakVersionLabel("  Change the shoes to white trainers ")).toBe("Change the shoes to white trainers");
    const long = tweakVersionLabel("Change the background to a sunny beach with palm trees and soft evening light");
    expect(long.length).toBeLessThanOrEqual(44);
    expect(long.endsWith("…")).toBe(true);
    expect(long).not.toMatch(/ …$/);
  });
});

describe("displayVersionLabel", () => {
  it("shows old instruction-named versions by their button label", () => {
    for (const preset of TWEAK_PRESETS.filter((p) => p.instruction)) {
      for (const text of [preset.instruction!, ...(preset.legacy ?? [])]) {
        expect(displayVersionLabel(legacyLabel(text))).toBe(preset.label);
      }
    }
  });

  it("leaves other labels alone", () => {
    expect(displayVersionLabel("First look")).toBe("First look");
    expect(displayVersionLabel("Fresh take · studio")).toBe("Fresh take · studio");
    expect(displayVersionLabel("Change the shoes to white trainers")).toBe("Change the shoes to white trainers");
    expect(displayVersionLabel("Keep my face")).toBe("Keep my face");
    expect(displayVersionLabel("…")).toBe("…");
  });
});
