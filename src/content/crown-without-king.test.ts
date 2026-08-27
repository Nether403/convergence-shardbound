import { describe, expect, it } from "vitest";

import { crownWithoutKingFragment } from "./crown-without-king";

const expectedSceneIds = [
  "region.crown.arrival",
  "region.crown.two-coronations",
  "region.crown.witness-engine",
  "region.crown.oath-lines",
  "region.crown.siege",
  "region.crown.verdict",
  "region.crown.caldrin-reckoning",
  "region.crown.return",
];

describe("crownWithoutKingFragment", () => {
  it("authors exactly eight ordered Crown Without a King scenes", () => {
    expect(crownWithoutKingFragment.worlds).toEqual([]);
    expect(crownWithoutKingFragment.scenes.map((scene) => scene.id)).toEqual(expectedSceneIds);
    expect(crownWithoutKingFragment.scenes.every((scene) => scene.chapterId === "region.crown")).toBe(
      true,
    );
  });

  it("casts exactly three complete regional characters with distinct Aura-2 English voices", () => {
    const characters = crownWithoutKingFragment.characters;
    const voices = characters.map((character) => character.voiceModel);
    const allowedVoices = new Set([
      "aura-2-cora-en",
      "aura-2-arcas-en",
      "aura-2-odysseus-en",
    ]);

    expect(characters).toHaveLength(3);
    expect(characters.every((character) => character.kind === "regional")).toBe(true);
    expect(new Set(voices).size).toBe(3);
    expect(voices.every((voice) => voice && allowedVoices.has(voice))).toBe(true);
    expect(
      characters.every((character) =>
        crownWithoutKingFragment.imageAssets.includes(character.portraitId),
      ),
    ).toBe(true);
  });

  it("provides six to nine voiced beats per scene with unique manifested assets", () => {
    const scenes = crownWithoutKingFragment.scenes;
    const beats = scenes.flatMap((scene) => scene.beats);
    const imageIds = scenes.map((scene) => scene.imageId);
    const audioIds = beats.map((beat) => beat.audioId);

    expect(scenes.every((scene) => scene.beats.length >= 6 && scene.beats.length <= 9)).toBe(true);
    expect(new Set(imageIds).size).toBe(scenes.length);
    expect(imageIds.every((imageId) => crownWithoutKingFragment.imageAssets.includes(imageId))).toBe(
      true,
    );
    expect(audioIds.every(Boolean)).toBe(true);
    expect(new Set(audioIds).size).toBe(beats.length);
    expect(
      audioIds.every(
        (audioId) => audioId && crownWithoutKingFragment.audioAssets.includes(audioId),
      ),
    ).toBe(true);
  });

  it("keeps every destination internal except the final hub return", () => {
    const internalIds = new Set(expectedSceneIds);
    const choices = crownWithoutKingFragment.scenes.flatMap((scene) => scene.choices);
    const externalChoices = choices.filter((choice) => !internalIds.has(choice.to));

    expect(externalChoices).toHaveLength(1);
    expect(externalChoices[0]?.to).toBe("hub.stillpoint");
    expect(externalChoices[0]?.id).toBe("choice.region.crown.return-stillpoint");
  });

  it("converges branches while preserving consequential state", () => {
    const branchedScenes = crownWithoutKingFragment.scenes.filter((scene) => scene.choices.length > 1);
    const effectTypes = new Set(
      crownWithoutKingFragment.scenes.flatMap((scene) =>
        scene.choices.flatMap((choice) => [
          ...choice.effects.map((effect) => effect.type),
          ...(choice.check?.successEffects.map((effect) => effect.type) ?? []),
          ...(choice.check?.failureEffects.map((effect) => effect.type) ?? []),
        ]),
      ),
    );

    expect(branchedScenes.length).toBeGreaterThanOrEqual(6);
    expect(
      branchedScenes.every((scene) => new Set(scene.choices.map((choice) => choice.to)).size === 1),
    ).toBe(true);
    expect(effectTypes).toEqual(
      new Set([
        "add-promise",
        "adjust-reputation",
        "adjust-loyalty",
        "add-knowledge",
        "adjust-strain",
        "damage",
        "set-flag",
        "remove-promise",
      ]),
    );
  });

  it("uses at least four advancing checks with explicit failure costs", () => {
    const sceneIds = new Set(expectedSceneIds);
    const checkedChoices = crownWithoutKingFragment.scenes.flatMap((scene) =>
      scene.choices.filter((choice) => choice.check),
    );

    expect(checkedChoices.length).toBeGreaterThanOrEqual(4);
    expect(checkedChoices.every((choice) => sceneIds.has(choice.to))).toBe(true);
    expect(checkedChoices.every((choice) => (choice.check?.failureEffects.length ?? 0) > 0)).toBe(true);
    expect(
      checkedChoices.every((choice) =>
        choice.check?.failureEffects.some((effect) =>
          ["damage", "adjust-strain", "adjust-reputation", "adjust-loyalty"].includes(effect.type),
        ),
      ),
    ).toBe(true);
  });

  it("makes the oath-made and observation-made rulers mutually exclusive", () => {
    const verdict = crownWithoutKingFragment.scenes.find(
      (scene) => scene.id === "region.crown.verdict",
    );
    const rulerFlags = ["flag.region.crown-oath-ruler", "flag.region.crown-observed-ruler"];

    expect(verdict?.choices).toHaveLength(2);
    for (const choice of verdict?.choices ?? []) {
      const assignments = choice.effects.filter(
        (effect) => effect.type === "set-flag" && rulerFlags.includes(effect.flagId),
      );
      expect(assignments).toHaveLength(2);
      expect(assignments.filter((effect) => effect.type === "set-flag" && effect.value)).toHaveLength(
        1,
      );
    }
  });

  it("resolves Caldrin's culpability and loyalty before setting the completion flag", () => {
    const reckoning = crownWithoutKingFragment.scenes.find(
      (scene) => scene.id === "region.crown.caldrin-reckoning",
    );
    const finalScene = crownWithoutKingFragment.scenes.at(-1);
    const finalChoice = finalScene?.choices[0];

    expect(reckoning?.choices).toHaveLength(3);
    expect(
      reckoning?.choices.every(
        (choice) =>
          choice.effects.some(
            (effect) => effect.type === "set-flag" && effect.flagId === "flag.caldrin-culpable",
          ) &&
          choice.effects.some(
            (effect) =>
              effect.type === "adjust-loyalty" && effect.characterId === "character.caldrin",
          ),
      ),
    ).toBe(true);
    expect(finalScene?.id).toBe("region.crown.return");
    expect(finalScene?.choices).toHaveLength(1);
    expect(finalChoice?.to).toBe("hub.stillpoint");
    expect(finalChoice?.effects).toContainEqual({
      type: "set-flag",
      flagId: "flag.region.crown-complete",
      value: true,
    });
    expect(finalChoice?.effects).toContainEqual({
      type: "add-knowledge",
      knowledgeId: "knowledge.crown-shared-oath",
    });
  });

  it("orders complete Caldrin return variants without replacing the base realization", () => {
    const returnScene = crownWithoutKingFragment.scenes.find(
      (scene) => scene.id === "region.crown.return",
    );
    const beat = returnScene?.beats.find((item) => item.id === "beat.region.crown.return.005");
    const variants = beat?.variants ?? [];

    expect(beat).toMatchObject({
      speakerId: "character.caldrin",
      text: "I came home wanting my old loyalty back. I leave knowing loyalty must answer for what it permits.",
      audioId: "audio.region.crown.return.005",
    });
    expect(variants.map((variant) => variant.id)).toEqual([
      "variant.region.crown.return.005.culpable-testimony",
      "variant.region.crown.return.005.absolved",
      "variant.region.crown.return.005.trusted",
      "variant.region.crown.return.005.oath-ruler",
      "variant.region.crown.return.005.observed-ruler",
    ]);
    expect(variants.map((variant) => variant.conditions)).toEqual([
      [
        { type: "flag", flagId: "flag.caldrin-culpable", value: true },
        { type: "promise", promiseId: "promise.caldrin-testify" },
      ],
      [{ type: "flag", flagId: "flag.caldrin-absolved", value: true }],
      [{ type: "loyalty-at-least", characterId: "character.caldrin", value: 2 }],
      [{ type: "flag", flagId: "flag.region.crown-oath-ruler", value: true }],
      [{ type: "flag", flagId: "flag.region.crown-observed-ruler", value: true }],
    ]);
    expect(variants.every((variant) => variant.speakerId === "character.caldrin")).toBe(true);

    const variantAudioIds = variants.map((variant) => variant.audioId);
    expect(new Set(variantAudioIds).size).toBe(5);
    expect(
      variantAudioIds.every((audioId) => crownWithoutKingFragment.audioAssets.includes(audioId)),
    ).toBe(true);
  });
});
