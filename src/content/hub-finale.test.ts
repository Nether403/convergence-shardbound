import { describe, expect, it } from "vitest";

import { hubFinaleFragment } from "./hub-finale";

describe("hubFinaleFragment", () => {
  const hubScenes = hubFinaleFragment.scenes.filter((scene) => scene.chapterId === "hub");
  const finaleScenes = hubFinaleFragment.scenes.filter((scene) => scene.chapterId === "finale");

  it("adds five hub scenes and six finale scenes without duplicating the Stillpoint", () => {
    expect(hubScenes).toHaveLength(5);
    expect(finaleScenes).toHaveLength(6);
    expect(hubFinaleFragment.scenes.some((scene) => scene.id === "hub.stillpoint")).toBe(false);
    expect(hubScenes.map((scene) => scene.id)).toEqual(
      expect.arrayContaining(["hub.briefing", "hub.quiet-ledger"]),
    );
  });

  it("adds four player avatars and one voiced second Nexus figure", () => {
    expect(hubFinaleFragment.characters).toHaveLength(5);
    expect(
      hubFinaleFragment.characters.filter((character) => character.kind === "player-avatar"),
    ).toHaveLength(4);

    const nexusFigures = hubFinaleFragment.characters.filter((character) => character.kind === "nexus");
    expect(nexusFigures).toHaveLength(1);
    expect(nexusFigures[0]?.voiceModel).toMatch(/^aura-2-[a-z0-9-]+-en$/);
  });

  it("uses each ending value exactly once", () => {
    expect(finaleScenes.flatMap((scene) => (scene.ending ? [scene.ending] : [])).sort()).toEqual([
      "confluence",
      "crowned-engine",
      "living-weave",
      "severance",
      "silence",
    ]);
  });

  it("assigns every portrait, scene image, and beat audio to a declared asset", () => {
    const images = new Set(hubFinaleFragment.imageAssets);
    const audio = new Set(hubFinaleFragment.audioAssets);

    expect(hubFinaleFragment.characters.every((character) => images.has(character.portraitId))).toBe(true);
    expect(hubFinaleFragment.scenes.every((scene) => images.has(scene.imageId))).toBe(true);
    expect(
      hubFinaleFragment.scenes.every(
        (scene) =>
          scene.beats.length >= 6 &&
          scene.beats.length <= 9 &&
          scene.beats.every((beat) => beat.audioId && audio.has(beat.audioId)),
      ),
    ).toBe(true);
  });

  it("returns every new hub scene to the existing Stillpoint with a state change", () => {
    for (const scene of hubScenes) {
      expect(scene.choices.length).toBeGreaterThan(0);
      expect(scene.choices.every((choice) => choice.to === "hub.stillpoint")).toBe(true);
      expect(scene.choices.every((choice) => choice.effects.length > 0)).toBe(true);
    }

    const briefingEffects = hubScenes.find((scene) => scene.id === "hub.briefing")?.choices[0]?.effects;
    const ionaEffects = hubScenes.find((scene) => scene.id === "hub.interlude-iona-7")?.choices[0]?.effects;
    expect(briefingEffects).toContainEqual({ type: "set-flag", flagId: "flag.hub.briefed", value: true });
    expect(ionaEffects).toContainEqual({
      type: "set-flag",
      flagId: "flag.iona-shared-erased-minute",
      value: true,
    });
  });

  it("keeps every finale destination inside the finale fragment", () => {
    const finaleIds = new Set(finaleScenes.map((scene) => scene.id));
    const destinations = finaleScenes.flatMap((scene) => scene.choices.map((choice) => choice.to));

    expect(finaleIds).toContain("finale.last-pattern");
    expect(destinations.length).toBeGreaterThan(0);
    expect(destinations.every((destination) => finaleIds.has(destination))).toBe(true);
  });

  it("keeps the fragment world list empty", () => {
    expect(hubFinaleFragment.worlds).toEqual([]);
  });
});
