import { describe, expect, it } from "vitest";

import { drownedArrayFragment } from "./drowned-array";

describe("drownedArrayFragment", () => {
  it("contains the complete eight-scene region and three regional characters", () => {
    expect(drownedArrayFragment.scenes).toHaveLength(8);
    expect(drownedArrayFragment.scenes[0]?.id).toBe("region.drowned.arrival");
    expect(drownedArrayFragment.scenes.at(-1)?.id).toBe("region.drowned.return");
    expect(drownedArrayFragment.worlds).toEqual([]);
    expect(drownedArrayFragment.characters).toHaveLength(3);
    expect(drownedArrayFragment.characters.every((character) => character.kind === "regional")).toBe(true);
  });

  it("assigns unique and internally available visual assets", () => {
    const images = new Set(drownedArrayFragment.imageAssets);
    const sceneImages = drownedArrayFragment.scenes.map((scene) => scene.imageId);
    const portraits = drownedArrayFragment.characters.map((character) => character.portraitId);

    expect(new Set(sceneImages).size).toBe(8);
    expect(new Set(portraits).size).toBe(3);
    expect([...sceneImages, ...portraits].every((imageId) => images.has(imageId))).toBe(true);
  });

  it("gives every scene six to nine fully provisioned voice beats", () => {
    const audio = new Set(drownedArrayFragment.audioAssets);
    const beats = drownedArrayFragment.scenes.flatMap((scene) => scene.beats);

    expect(drownedArrayFragment.scenes.every((scene) => scene.beats.length >= 6 && scene.beats.length <= 9)).toBe(true);
    expect(beats).toHaveLength(48);
    expect(beats.every((beat) => beat.audioId && audio.has(beat.audioId))).toBe(true);
    expect(new Set(beats.map((beat) => beat.audioId)).size).toBe(beats.length);
  });

  it("prioritizes five complete Iona return variants and declares their audio", () => {
    const returnBeat = drownedArrayFragment.scenes
      .find((scene) => scene.id === "region.drowned.return")
      ?.beats.find((beat) => beat.id === "beat.drowned.return.005");
    const variants = returnBeat?.variants ?? [];

    expect(returnBeat).toMatchObject({
      speakerId: "character.iona-7",
      text: "I remember why they forbade me. I also remember surviving them.",
      audioId: "audio.drowned.return.005",
    });
    expect(variants).toHaveLength(5);
    expect(variants.map((variant) => variant.conditions[0])).toEqual([
      { type: "encounter-outcome", encounterId: "encounter.drowned.witness-vault", outcome: "defeated" },
      { type: "loyalty-at-least", characterId: "character.iona-7", value: 2 },
      { type: "flag", flagId: "flag.iona-controls-memory", value: true },
      { type: "flag", flagId: "flag.synthetic-self-naming", value: true },
      { type: "flag", flagId: "flag.synthetic-personhood-recognized", value: true },
    ]);
    expect(variants.every((variant) =>
      variant.speakerId === "character.iona-7"
      && variant.text.length > 0
      && drownedArrayFragment.audioAssets.includes(variant.audioId)
    )).toBe(true);
  });

  it("uses distinct Aura-2 English voices for every regional character", () => {
    expect(drownedArrayFragment.characters.map((character) => character.voiceModel)).toEqual([
      "aura-2-harmonia-en",
      "aura-2-hyperion-en",
      "aura-2-neptune-en",
    ]);
  });

  it("contains at least four advancing checks with explicit failure costs", () => {
    const checks = drownedArrayFragment.scenes.flatMap((scene) =>
      scene.choices.flatMap((choice) => (choice.check ? [{ choice, check: choice.check }] : [])),
    );

    expect(checks.length).toBeGreaterThanOrEqual(4);
    expect(checks.every(({ choice, check }) => choice.to.length > 0 && check.failureEffects.length > 0)).toBe(true);
  });

  it("keeps all regional destinations internal except the final hub return", () => {
    const sceneIds = new Set(drownedArrayFragment.scenes.map((scene) => scene.id));
    const choices = drownedArrayFragment.scenes.flatMap((scene) => scene.choices);

    expect(
      choices.every((choice) => sceneIds.has(choice.to) || choice.to === "hub.stillpoint"),
    ).toBe(true);
    expect(choices.filter((choice) => choice.to === "hub.stillpoint")).toHaveLength(1);
  });

  it("finishes at the Stillpoint and records regional completion", () => {
    const finalScene = drownedArrayFragment.scenes.find((scene) => scene.id === "region.drowned.return");

    expect(finalScene?.choices).toHaveLength(1);
    expect(finalScene?.choices[0]).toEqual(
      expect.objectContaining({
        to: "hub.stillpoint",
        effects: expect.arrayContaining([
          { type: "set-flag", flagId: "flag.region.drowned-complete", value: true },
          { type: "add-knowledge", knowledgeId: "knowledge.drowned-array-memory" },
        ]),
      }),
    );
  });
});
