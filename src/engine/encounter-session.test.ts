import { describe, expect, it } from "vitest";

import type { EncounterDefinition } from "../content/schema";
import {
  availableSpecialActions,
  currentIntent,
  resolveEncounterCommand,
  startEncounter,
} from "./encounter";
import { createSession, parseSessionJson, serializeSession } from "./save";
import { createInitialState } from "./state";

const definition: EncounterDefinition = {
  id: "encounter.test",
  name: "Test Threat",
  description: "A deterministic integration fixture.",
  startingZone: "near",
  guard: 4,
  resolve: 3,
  maximumRounds: 12,
  intents: [
    {
      id: "intent.test",
      telegraph: "The threat gathers force nearby.",
      targetZones: ["close", "near"],
      damage: 1,
      strain: 1,
    },
  ],
  actions: [
    {
      id: "assist.test",
      label: "Accept help",
      description: "A companion breaks the pattern.",
      type: "assist",
      track: "resolve",
      amount: 2,
      strain: 0,
      characterId: "character.test",
      minimumLoyalty: 1,
      once: true,
    },
  ],
  outcomes: {
    guard: {
      to: "scene.after",
      summary: "The threat's defenses break.",
      effects: [{ type: "set-flag", flagId: "flag.guard-win", value: true }],
    },
    resolve: {
      to: "scene.after",
      summary: "The threat stands down.",
      effects: [{ type: "set-flag", flagId: "flag.resolve-win", value: true }],
    },
    defeated: {
      to: "scene.after",
      summary: "The party escapes at a cost.",
      effects: [{ type: "adjust-strain", amount: 1 }],
    },
  },
};

function game() {
  return createInitialState({
    currentSceneId: "scene.encounter",
    seed: 1,
    attributes: { force: 4, finesse: 1, insight: 2, spirit: 1 },
    tags: [],
  });
}

describe("encounter session orchestration", () => {
  it("starts once, exposes the next intent, and persists the active round", () => {
    const started = startEncounter(game(), definition);
    expect(started.activeEncounter).toMatchObject({
      encounterId: "encounter.test",
      round: 1,
      zone: "near",
      guard: 4,
      resolve: 3,
    });
    expect(currentIntent(definition, started.activeEncounter!).id).toBe("intent.test");
    expect(startEncounter(started, definition)).toBe(started);

    const session = createSession({
      profile: { name: "Anchor", pronouns: "they/them", originId: "march", roleId: "warden" },
      state: started,
      screen: "story",
      beatIndex: 4,
      playtimeMs: 100,
    });
    expect(parseSessionJson(serializeSession(session)).state.activeEncounter).toEqual(
      started.activeEncounter,
    );
  });

  it("derives action strength from attributes and applies Guard victory atomically", () => {
    const started = startEncounter(game(), definition);
    const first = resolveEncounterCommand(started, definition, "strike");
    expect(first.game.activeEncounter?.guard).toBe(1);
    const second = resolveEncounterCommand(first.game, definition, "strike");

    expect(second.outcome).toBe("victory-guard");
    expect(second.game).toMatchObject({
      currentSceneId: "scene.after",
      activeEncounter: null,
      flags: { "flag.guard-win": true },
      encounterOutcomes: { "encounter.test": "victory-guard" },
    });
  });

  it("gates one-use companion assists by loyalty", () => {
    const unavailable = startEncounter(game(), definition);
    expect(availableSpecialActions(definition, unavailable)).toEqual([]);

    const loyal = startEncounter({
      ...game(),
      loyalty: { "character.test": 1 },
    }, definition);
    expect(availableSpecialActions(definition, loyal).map((action) => action.id)).toEqual([
      "assist.test",
    ]);
    const used = resolveEncounterCommand(loyal, definition, "assist.test");
    expect(used.game.activeEncounter?.usedActionIds).toEqual(["assist.test"]);
    expect(availableSpecialActions(definition, used.game)).toEqual([]);
  });

  it("turns defeat into an authored cost and restores one Vitality", () => {
    const started = startEncounter({ ...game(), vitality: 1 }, definition);
    const result = resolveEncounterCommand(started, definition, "reason");

    expect(result.outcome).toBe("defeated");
    expect(result.game).toMatchObject({
      currentSceneId: "scene.after",
      vitality: 1,
      strain: 2,
      activeEncounter: null,
      encounterOutcomes: { "encounter.test": "defeated" },
    });
  });

  it("rejects duplicate outcomes, zero-Vitality actions, and consecutive defense", () => {
    const resolved = {
      ...startEncounter(game(), definition),
      encounterOutcomes: { "encounter.test": "victory-guard" as const },
    };
    expect(() => resolveEncounterCommand(resolved, definition, "strike")).toThrow(
      "Encounter encounter.test has already been resolved.",
    );

    const defeated = startEncounter({ ...game(), vitality: 0 }, definition);
    expect(() => resolveEncounterCommand(defeated, definition, "strike")).toThrow(
      "A defeated party cannot take an encounter action.",
    );

    const defended = resolveEncounterCommand(startEncounter(game(), definition), definition, "defend");
    expect(() => resolveEncounterCommand(defended.game, definition, "defend")).toThrow(
      "Defend cannot be used on consecutive rounds.",
    );
  });

  it("forces the authored defeat outcome when maximum rounds expire", () => {
    const short = { ...definition, maximumRounds: 2 };
    let current = startEncounter(game(), short);
    current = resolveEncounterCommand(current, short, "defend").game;
    const result = resolveEncounterCommand(current, short, "move-far");
    expect(result.outcome).toBe("defeated");
    expect(result.game.currentSceneId).toBe("scene.after");
  });

  it("applies defeat before an over-limit imported round can win", () => {
    const overLimit = {
      ...startEncounter(game(), definition),
      activeEncounter: {
        ...startEncounter(game(), definition).activeEncounter!,
        round: 13,
        guard: 1,
      },
    };
    const result = resolveEncounterCommand(overLimit, definition, "strike");
    expect(result.outcome).toBe("defeated");
    expect(result.game.flags["flag.guard-win"]).toBeUndefined();
    expect(result.game.encounterOutcomes[definition.id]).toBe("defeated");
  });
});
