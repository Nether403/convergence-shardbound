import { describe, expect, it } from "vitest";

import { glassOrchardFragment } from "./glass-orchard";

describe("glassOrchardFragment", () => {
  it("contains exactly eight scenes and three regional characters", () => {
    expect(glassOrchardFragment.scenes).toHaveLength(8);
    expect(glassOrchardFragment.characters).toHaveLength(3);
    expect(glassOrchardFragment.characters.every((character) => character.kind === "regional")).toBe(true);
    expect(glassOrchardFragment.worlds).toEqual([]);
  });

  it("provides every internal image and audio asset", () => {
    const imageAssets = new Set(glassOrchardFragment.imageAssets);
    const audioAssets = new Set(glassOrchardFragment.audioAssets);
    const sceneImageIds = glassOrchardFragment.scenes.map((scene) => scene.imageId);
    const portraitIds = glassOrchardFragment.characters.map((character) => character.portraitId);
    const beats = glassOrchardFragment.scenes.flatMap((scene) => scene.beats);
    const audioIds = beats.map((beat) => beat.audioId);

    expect(new Set(sceneImageIds).size).toBe(8);
    expect(new Set(portraitIds).size).toBe(3);
    expect(sceneImageIds.every((imageId) => imageAssets.has(imageId))).toBe(true);
    expect(portraitIds.every((portraitId) => imageAssets.has(portraitId))).toBe(true);
    expect(audioIds.every((audioId) => audioId && audioAssets.has(audioId))).toBe(true);
    expect(new Set(audioIds).size).toBe(beats.length);
  });

  it("returns from the last scene with the Glass Orchard completion flag", () => {
    const finalScene = glassOrchardFragment.scenes.at(-1);

    expect(finalScene?.id).toBe("region.glass.return");
    expect(finalScene?.choices.length).toBeGreaterThan(0);
    expect(finalScene?.choices.every((choice) => choice.to === "hub.stillpoint")).toBe(true);
    expect(
      finalScene?.choices.every((choice) =>
        choice.effects.some(
          (effect) =>
            effect.type === "set-flag" &&
            effect.flagId === "flag.region.glass-complete" &&
            effect.value,
        ),
      ),
    ).toBe(true);
    expect(
      finalScene?.choices.every((choice) =>
        choice.effects.some(
          (effect) =>
            effect.type === "add-knowledge" &&
            effect.knowledgeId === "knowledge.glass-orchard-consent",
        ),
      ),
    ).toBe(true);
  });

  it("has no destination outside the fragment except the Stillpoint", () => {
    const sceneIds = new Set(glassOrchardFragment.scenes.map((scene) => scene.id));
    const missingDestinations = glassOrchardFragment.scenes
      .flatMap((scene) => scene.choices)
      .map((choice) => choice.to)
      .filter((destination) => destination !== "hub.stillpoint" && !sceneIds.has(destination));

    expect(missingDestinations).toEqual([]);
    expect(glassOrchardFragment.scenes.every((scene) => scene.choices.length > 0)).toBe(true);
  });
});
