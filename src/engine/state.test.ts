import { describe, expect, it } from "vitest";

import { applyEffect, applyEffects, createInitialState } from "./state";

function state() {
  return createInitialState({
    currentSceneId: "prologue.crash",
    seed: 1,
    attributes: { force: 3, finesse: 2, insight: 1, spirit: 0 },
    tags: ["origin.march", "origin.march"],
  });
}

describe("createInitialState", () => {
  it("creates a versioned state with bounded-resource defaults and unique tags", () => {
    expect(state()).toEqual({
      version: 1,
      currentSceneId: "prologue.crash",
      randomSeed: 1,
      rollCount: 0,
      attributes: { force: 3, finesse: 2, insight: 1, spirit: 0 },
      tags: ["origin.march"],
      strain: 0,
      vitality: 4,
      reputation: {},
      loyalty: {},
      flags: {},
      knowledge: [],
      promises: [],
      inventory: [],
      activeEncounter: null,
      encounterOutcomes: {},
    });
  });
});

describe("effect application", () => {
  it("applies effects without mutating the source state", () => {
    const original = state();
    const result = applyEffects(original, [
      { type: "adjust-strain", amount: 3 },
      { type: "adjust-reputation", factionId: "faction.march", amount: 2 },
      { type: "adjust-loyalty", characterId: "character.nettle", amount: -2 },
      { type: "add-knowledge", knowledgeId: "knowledge.wreck" },
      { type: "add-promise", promiseId: "promise.return" },
      { type: "set-flag", flagId: "flag.woke-engine", value: true },
      { type: "damage", amount: 1 },
    ]);

    expect(result).toMatchObject({
      strain: 3,
      vitality: 3,
      reputation: { "faction.march": 2 },
      loyalty: { "character.nettle": -2 },
      flags: { "flag.woke-engine": true },
      knowledge: ["knowledge.wreck"],
      promises: ["promise.return"],
    });
    expect(original).toEqual(state());
    expect(result === original).toBe(false);
  });

  it("clamps bounded values and keeps set-like collections unique", () => {
    const original = {
      ...state(),
      strain: 9,
      vitality: 1,
      reputation: { "faction.march": 9 },
      loyalty: { "character.nettle": -9 },
      knowledge: ["knowledge.wreck"],
      promises: ["promise.return"],
    };
    const result = applyEffects(original, [
      { type: "adjust-strain", amount: 10 },
      { type: "adjust-reputation", factionId: "faction.march", amount: 5 },
      { type: "adjust-loyalty", characterId: "character.nettle", amount: -5 },
      { type: "add-knowledge", knowledgeId: "knowledge.wreck" },
      { type: "add-promise", promiseId: "promise.return" },
      { type: "damage", amount: 4 },
    ]);

    expect(result).toMatchObject({
      strain: 10,
      vitality: 0,
      reputation: { "faction.march": 10 },
      loyalty: { "character.nettle": -10 },
      knowledge: ["knowledge.wreck"],
      promises: ["promise.return"],
    });

    const restored = applyEffects(result, [
      { type: "adjust-strain", amount: -10 },
      { type: "heal", amount: 4 },
      { type: "remove-promise", promiseId: "promise.return" },
    ]);
    expect(restored.strain).toBe(0);
    expect(restored.vitality).toBe(4);
    expect(restored.promises).toEqual([]);
  });

  it("returns a new flag map when a flag is changed", () => {
    const original = state();
    const result = applyEffect(original, {
      type: "set-flag",
      flagId: "flag.opened-gate",
      value: false,
    });

    expect(result.flags === original.flags).toBe(false);
    expect(original.flags).toEqual({});
    expect(result.flags).toEqual({ "flag.opened-gate": false });
  });
});
