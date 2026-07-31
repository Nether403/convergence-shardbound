import { describe, expect, it } from "vitest";

import { encounterDefinitions } from "../content/encounters";
import { resolveEncounterCommand, startEncounter } from "./encounter";
import { createInitialState, type GameState } from "./state";

function strongState(sceneId: string): GameState {
  return {
    ...createInitialState({
      currentSceneId: sceneId,
      seed: 1,
      attributes: { force: 4, finesse: 2, insight: 4, spirit: 2 },
      tags: ["tag.shardbound"],
    }),
    loyalty: {
      "character.caldrin": 2,
      "character.nettle": 2,
      "character.iona-7": 2,
    },
  };
}

function resolveTrack(
  definition: (typeof encounterDefinitions)[number],
  command: "strike" | "reason",
): GameState {
  const sceneId = Object.entries({
    "encounter.prologue.burning-furrow": "prologue.burning-furrow",
    "encounter.glass.mirror-feast": "region.glass.mirror-feast",
    "encounter.glass.hunter": "region.glass.hunter",
    "encounter.drowned.witness-vault": "region.drowned.witness-vault",
    "encounter.crown.oath-lines": "region.crown.oath-lines",
    "encounter.crown.siege": "region.crown.siege",
  }).find(([id]) => id === definition.id)?.[1];
  if (!sceneId) throw new Error(`No scene for ${definition.id}`);
  let game = startEncounter(strongState(sceneId), definition);
  for (let round = 0; round < 8 && game.activeEncounter; round += 1) {
    game = resolveEncounterCommand(game, definition, command).game;
  }
  return game;
}

describe("encounter balance", () => {
  it("allows every set piece to resolve through Guard and Resolve within eight rounds", () => {
    for (const definition of encounterDefinitions) {
      expect(resolveTrack(definition, "strike").encounterOutcomes[definition.id]).toBe(
        "victory-guard",
      );
      expect(resolveTrack(definition, "reason").encounterOutcomes[definition.id]).toBe(
        "victory-resolve",
      );
    }
  });

  it("offers each authored companion assist to a loyal party", () => {
    for (const definition of encounterDefinitions) {
      const assist = definition.actions.find((action) => action.type === "assist");
      expect(assist?.characterId).toBeDefined();
      const state = strongState("scene.test");
      expect((state.loyalty[assist!.characterId!] ?? 0)).toBeGreaterThanOrEqual(
        assist!.minimumLoyalty,
      );
    }
  });
});
