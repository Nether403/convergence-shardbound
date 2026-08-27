import { describe, expect, it } from "vitest";

import { authoredBeatRealizations } from "./beats";
import { hubFinaleFragment } from "./hub-finale";
import type { Condition } from "./schema";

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
          scene.beats.every((beat) =>
            authoredBeatRealizations(beat).every(
              (realization) => realization.audioId && audio.has(realization.audioId),
            ),
          ),
      ),
    ).toBe(true);
  });

  it("authors the ordered hub and finale reaction coverage", () => {
    const beats = new Map(
      hubFinaleFragment.scenes.flatMap((scene) => scene.beats.map((beat) => [beat.id, beat] as const)),
    );
    const conditionKey = (condition: Condition) => {
      switch (condition.type) {
        case "flag":
          return `flag:${condition.flagId}:${condition.value}`;
        case "knowledge":
          return `knowledge:${condition.knowledgeId}`;
        case "promise":
          return `promise:${condition.promiseId}`;
        case "strain-at-least":
          return `strain-at-least:${condition.value}`;
        case "loyalty-at-least":
          return `loyalty-at-least:${condition.characterId}:${condition.value}`;
        case "reputation-at-least":
          return `reputation-at-least:${condition.factionId}:${condition.value}`;
        case "encounter-outcome":
          return `encounter-outcome:${condition.encounterId}:${condition.outcome}`;
        default:
          throw new Error(`Unexpected reaction condition: ${condition.type}`);
      }
    };
    const interludeFlags = [
      "flag:flag.nettle-shared-debtless-seed:true",
      "flag:flag.iona-shared-erased-minute:true",
      "flag:flag.caldrin-left-oath-open:true",
    ];
    const expected = new Map<string, string[]>([
      ["beat.hub.interlude-nettle.005", [
        "strain-at-least:6",
        "flag:flag.glass-orchard-compact:true",
        "flag:flag.glass-orchard-returned:true",
      ]],
      ["beat.hub.interlude-iona-7.005", [
        "encounter-outcome:encounter.drowned.witness-vault:defeated",
        "flag:flag.iona-controls-memory:true",
        "flag:flag.synthetic-self-naming:true",
      ]],
      ["beat.hub.interlude-caldrin.005", [
        "flag:flag.caldrin-culpable:true&promise:promise.caldrin-testify",
        "flag:flag.caldrin-absolved:true",
        "knowledge:knowledge.theron-ordered-first-shot",
      ]],
      ["beat.hub.quiet-ledger.003", [
        "strain-at-least:9",
        "encounter-outcome:encounter.glass.hunter:defeated",
        "encounter-outcome:encounter.drowned.witness-vault:defeated",
        "encounter-outcome:encounter.crown.siege:defeated",
      ]],
      ["beat.hub.quiet-ledger.004", [
        "promise:promise.preserve-separation",
        "promise:promise.seek-confluence",
        "promise:promise.break-divine-control",
        "promise:promise.refuse-erasure",
      ]],
      ["beat.finale.last-pattern.002", [
        "knowledge:knowledge.loom-stores-unobserved-people",
        "strain-at-least:9",
      ]],
      ["beat.finale.last-pattern.007", [
        "encounter-outcome:encounter.prologue.burning-furrow:victory-resolve",
        "encounter-outcome:encounter.prologue.burning-furrow:victory-guard",
        "encounter-outcome:encounter.prologue.burning-furrow:defeated",
      ]],
      ["beat.finale.last-pattern.008", [
        "knowledge:knowledge.glass-orchard-consent&knowledge:knowledge.drowned-array-memory&knowledge:knowledge.crown-shared-oath&loyalty-at-least:character.nettle:2&loyalty-at-least:character.iona-7:2&loyalty-at-least:character.caldrin:2&reputation-at-least:faction.independents:2",
        "promise:promise.preserve-separation",
        "promise:promise.seek-confluence",
        "promise:promise.break-divine-control",
        "promise:promise.refuse-erasure",
      ]],
      ["beat.finale.severance.005", [interludeFlags.join("&"), ...interludeFlags]],
      ["beat.finale.confluence.006", [interludeFlags.join("&"), ...interludeFlags]],
      ["beat.finale.crowned-engine.006", [interludeFlags.join("&"), ...interludeFlags]],
      ["beat.finale.silence.006", [interludeFlags.join("&"), ...interludeFlags]],
      ["beat.finale.living-weave.001", [interludeFlags.join("&"), "strain-at-least:9"]],
    ]);

    let variantCount = 0;
    for (const [beatId, expectedConditions] of expected) {
      const variants = beats.get(beatId)?.variants ?? [];
      variantCount += variants.length;
      expect(variants.map((variant) => variant.conditions.map(conditionKey).join("&"))).toEqual(expectedConditions);
      expect(
        variants.every(
          (variant) => variant.id && variant.speakerId && variant.text.trim() && variant.audioId,
        ),
      ).toBe(true);
    }

    expect(variantCount).toBe(45);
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
