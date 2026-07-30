import { describe, expect, it } from "vitest";

import { createEncounter, resolveEncounterRound, type EncounterDefinition } from "./encounter";
import { createInitialState } from "./state";

const threat: EncounterDefinition = {
  id: "threat.crater-knights",
  name: "The Ash Lances",
  guard: 3,
  resolve: 2,
  intents: [
    {
      id: "plasma-sweep",
      telegraph: "Blue fire gathers along the broken lance.",
      targetZones: ["close", "near"],
      damage: 1,
      strain: 1,
    },
  ],
};

function gameState() {
  return createInitialState({
    currentSceneId: "prologue.contest",
    seed: 1,
    attributes: { force: 2, finesse: 2, insight: 1, spirit: 1 },
    tags: [],
  });
}

describe("resolveEncounterRound", () => {
  it("telegraphs intent and lets movement avoid a zone attack", () => {
    const encounter = createEncounter(threat, "near");
    const result = resolveEncounterRound(threat, encounter, gameState(), {
      type: "maneuver",
      to: "far",
    });

    expect(result.intent.id).toBe("plasma-sweep");
    expect(result.encounter.zone).toBe("far");
    expect(result.game.vitality).toBe(4);
    expect(result.game.strain).toBe(0);
    expect(result.encounter.round).toBe(2);
    expect(encounter).toMatchObject({ zone: "near", round: 1 });
  });

  it("lets defend prevent a targeted intent", () => {
    const result = resolveEncounterRound(
      threat,
      createEncounter(threat, "close"),
      gameState(),
      { type: "defend" },
    );

    expect(result.game).toMatchObject({ vitality: 4, strain: 0 });
    expect(result.encounter).toMatchObject({ status: "active", round: 2, zone: "close" });
  });

  it("supports physical victory by breaking Guard", () => {
    const encounter = createEncounter(threat, "near");
    const result = resolveEncounterRound(threat, encounter, gameState(), {
      type: "strike",
      amount: 3,
    });

    expect(result.encounter.guard).toBe(0);
    expect(result.encounter.status).toBe("victory-guard");
    expect(result.game.vitality).toBe(4);
  });

  it("supports nonviolent victory by breaking Resolve", () => {
    const encounter = createEncounter(threat, "far");
    const result = resolveEncounterRound(threat, encounter, gameState(), {
      type: "reason",
      amount: 2,
    });

    expect(result.encounter.resolve).toBe(0);
    expect(result.encounter.status).toBe("victory-resolve");
  });

  it("applies a hit after an action that does not avoid or stop the intent", () => {
    const encounter = createEncounter(threat, "near");
    const result = resolveEncounterRound(threat, encounter, gameState(), {
      type: "reason",
      amount: 1,
    });

    expect(result.encounter.status).toBe("active");
    expect(result.game.vitality).toBe(3);
    expect(result.game.strain).toBe(1);
  });

  it("ends in defeat when a targeted intent reduces vitality to zero", () => {
    const game = { ...gameState(), vitality: 1 };
    const result = resolveEncounterRound(threat, createEncounter(threat, "near"), game, {
      type: "reason",
      amount: 1,
    });

    expect(result.game.vitality).toBe(0);
    expect(result.encounter.status).toBe("defeated");
  });

  it("rejects rounds after an encounter has resolved", () => {
    const resolved = { ...createEncounter(threat, "near"), status: "victory-guard" as const };

    expect(() =>
      resolveEncounterRound(threat, resolved, gameState(), { type: "defend" }),
    ).toThrow("Encounter threat.crater-knights is already resolved.");
  });
});
