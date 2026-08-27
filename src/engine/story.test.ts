import { describe, expect, it } from "vitest";

import type { Beat, Choice, Condition, Scene } from "../content/schema";
import { availableChoices, choose, conditionMet, resolveBeat, resolveSceneBeats } from "./story";
import { createInitialState } from "./state";

const scene: Scene = {
  id: "prologue.crash",
  chapterId: "prologue",
  title: "The Dragon That Fell",
  worldIds: ["march"],
  imageId: "scene.crash",
  beats: [],
  choices: [
    {
      id: "remember",
      label: "Name the alloy",
      to: "prologue.wreck",
      conditions: [{ type: "knowledge", knowledgeId: "helix.metals" }],
      effects: [],
    },
    {
      id: "touch",
      label: "Touch the hull",
      to: "prologue.wreck",
      conditions: [],
      effects: [{ type: "adjust-strain", amount: 1 }],
      check: {
        attribute: "spirit",
        difficulty: 18,
        successEffects: [],
        failureEffects: [{ type: "damage", amount: 1 }],
      },
    },
  ],
};

function state() {
  return createInitialState({
    currentSceneId: scene.id,
    seed: 1,
    attributes: { force: 1, finesse: 1, insight: 1, spirit: 1 },
    tags: [],
  });
}

describe("conditionMet", () => {
  it("evaluates every authored condition type", () => {
    const prepared = {
      ...state(),
      strain: 5,
      flags: { "flag.gate-open": true },
      knowledge: ["knowledge.gate"],
      promises: ["promise.return"],
      reputation: { "faction.march": 2 },
      loyalty: { "character.nettle": 3 },
      vitality: 1,
      tags: ["tag.vanguard"],
      encounterOutcomes: { "encounter.glass.hunter": "victory-resolve" as const },
    };
    const conditions: Condition[] = [
      { type: "flag", flagId: "flag.gate-open", value: true },
      { type: "flag", flagId: "flag.unset", value: false },
      { type: "knowledge", knowledgeId: "knowledge.gate" },
      { type: "promise", promiseId: "promise.return" },
      { type: "strain-at-least", value: 5 },
      { type: "strain-at-most", value: 5 },
      { type: "reputation-at-least", factionId: "faction.march", value: 2 },
      { type: "loyalty-at-least", characterId: "character.nettle", value: 3 },
      { type: "tag", tagId: "tag.vanguard" },
      { type: "vitality-at-least", value: 1 },
      { type: "vitality-at-most", value: 1 },
      { type: "encounter-outcome", encounterId: "encounter.glass.hunter", outcome: "victory-resolve" },
    ];

    expect(conditions.every((condition) => conditionMet(condition, prepared))).toBe(true);
    expect(
      conditionMet(
        { type: "reputation-at-least", factionId: "faction.unknown", value: 1 },
        prepared,
      ),
    ).toBe(false);
  });
});

describe("resolveBeat", () => {
  const beat: Beat = {
    id: "beat.return.001",
    speakerId: "narrator",
    text: "The record remains quiet.",
    audioId: "audio.return.001",
    variants: [
      {
        id: "variant.return.001.high-strain",
        speakerId: "character.nettle",
        text: "You are becoming one of the lives hidden behind the answer.",
        audioId: "audio.return.001.high-strain",
        conditions: [{ type: "strain-at-least", value: 6 }],
      },
      {
        id: "variant.return.001.wounded",
        speakerId: "character.caldrin",
        text: "You are hurt. Let someone else hold the line.",
        audioId: "audio.return.001.wounded",
        conditions: [{ type: "vitality-at-most", value: 1 }],
      },
    ],
  };

  it("uses the base realization when no variant matches", () => {
    expect(resolveBeat(beat, state())).toMatchObject({
      id: "beat.return.001",
      variantId: null,
      speakerId: "narrator",
      text: "The record remains quiet.",
      audioId: "audio.return.001",
    });
  });

  it("selects the first matching variant while retaining the stable slot ID", () => {
    const resolved = resolveBeat(beat, { ...state(), strain: 7, vitality: 1 });

    expect(resolved).toMatchObject({
      id: "beat.return.001",
      variantId: "variant.return.001.high-strain",
      speakerId: "character.nettle",
      audioId: "audio.return.001.high-strain",
    });
  });

  it("resolves one realization per scene slot without mutating content", () => {
    const beats = [beat, { id: "beat.return.002", speakerId: "narrator", text: "Continue.", audioId: "audio.return.002" }] satisfies Beat[];
    const original = structuredClone(beats);
    const reactiveScene = { ...scene, beats };

    const resolved = resolveSceneBeats(reactiveScene, { ...state(), vitality: 1 });

    expect(resolved).toHaveLength(2);
    expect(resolved.map((item) => item.id)).toEqual(["beat.return.001", "beat.return.002"]);
    expect(resolved[0]?.variantId).toBe("variant.return.001.wounded");
    expect(beats).toEqual(original);
  });
});

describe("availableChoices", () => {
  it("shows only choices whose authored conditions are met", () => {
    expect(availableChoices(scene, state()).map((choice) => choice.id)).toEqual(["touch"]);

    const informed = { ...state(), knowledge: ["helix.metals"] };
    expect(availableChoices(scene, informed).map((choice) => choice.id)).toEqual([
      "remember",
      "touch",
    ]);
  });
});

describe("choose", () => {
  it("advances after failure and applies both common and failure costs", () => {
    const original = state();
    const result = choose(original, scene.choices[1] as Choice);

    expect(result.check?.outcome).toBe("failure");
    expect(result.state.currentSceneId).toBe("prologue.wreck");
    expect(result.state.strain).toBe(1);
    expect(result.state.vitality).toBe(3);
    expect(original.currentSceneId).toBe("prologue.crash");
    expect(original.strain).toBe(0);
  });

  it("advances and applies common effects when there is no check", () => {
    const choice: Choice = {
      id: "listen",
      label: "Listen",
      to: "prologue.echo",
      conditions: [],
      effects: [{ type: "add-knowledge", knowledgeId: "knowledge.echo" }],
    };

    const result = choose(state(), choice);

    expect(result.check).toBeNull();
    expect(result.state.currentSceneId).toBe("prologue.echo");
    expect(result.state.knowledge).toEqual(["knowledge.echo"]);
  });

  it("rejects a choice when its conditions are not met", () => {
    expect(() => choose(state(), scene.choices[0] as Choice)).toThrow(
      "Choice remember is not available.",
    );
  });
});
