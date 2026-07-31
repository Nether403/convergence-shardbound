import { describe, expect, it } from "vitest";

import { campaignWithoutEncounters, fullContent } from "./full-content";
import {
  attachEncounters,
  encounterDefinitions,
  encounterSceneIds,
} from "./encounters";

const expectedEncounters = [
  ["encounter.prologue.burning-furrow", "prologue.burning-furrow", "prologue.other-anchor", 3, 3, "near"],
  ["encounter.glass.mirror-feast", "region.glass.mirror-feast", "region.glass.old-well", 4, 5, "near"],
  ["encounter.glass.hunter", "region.glass.hunter", "region.glass.reckoning", 6, 4, "near"],
  ["encounter.drowned.witness-vault", "region.drowned.witness-vault", "region.drowned.memory-reef", 5, 5, "far"],
  ["encounter.crown.oath-lines", "region.crown.oath-lines", "region.crown.siege", 5, 5, "far"],
  ["encounter.crown.siege", "region.crown.siege", "region.crown.verdict", 7, 5, "near"],
] as const;

describe("encounterDefinitions", () => {
  it("defines exactly the six requested scene encounters with unique IDs", () => {
    expect(encounterDefinitions).toHaveLength(6);
    expect(new Set(encounterDefinitions.map((encounter) => encounter.id)).size).toBe(6);
    expect(encounterDefinitions.map((encounter) => [
      encounter.id,
      encounterSceneIds[encounter.id],
      encounter.outcomes.guard.to,
      encounter.guard,
      encounter.resolve,
      encounter.startingZone,
    ])).toEqual(expectedEncounters);
  });

  it("gives every encounter telegraphed intents and both kinds of special action", () => {
    const labels = encounterDefinitions.flatMap((encounter) => encounter.actions.map((action) => action.label));
    const descriptions = encounterDefinitions.flatMap((encounter) => encounter.actions.map((action) => action.description));

    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const encounter of encounterDefinitions) {
      expect(encounter.intents.length).toBeGreaterThanOrEqual(3);
      expect(encounter.intents.length).toBeLessThanOrEqual(4);
      expect(encounter.actions.some((action) => action.type === "invoke-law")).toBe(true);
      expect(encounter.actions.some((action) => action.type === "assist")).toBe(true);
      for (const intent of encounter.intents) {
        expect(intent.telegraph).not.toBe("");
        expect(intent.targetZones.length).toBeGreaterThan(0);
        expect(intent.damage + intent.strain).toBeGreaterThan(0);
      }
    }
  });

  it("authors Guard, Resolve, and defeat outcomes to the same destination", () => {
    for (const encounter of encounterDefinitions) {
      const outcomes = Object.values(encounter.outcomes);
      expect(outcomes.map((outcome) => outcome.to)).toEqual([
        encounter.outcomes.guard.to,
        encounter.outcomes.guard.to,
        encounter.outcomes.guard.to,
      ]);
      expect(outcomes.every((outcome) => outcome.summary.length > 0)).toBe(true);
      expect(encounter.outcomes.guard.effects.length).toBeGreaterThan(0);
      expect(encounter.outcomes.resolve.effects.length).toBeGreaterThan(0);
      expect(encounter.outcomes.defeated.effects.length).toBeGreaterThan(0);
    }
  });

  it("preserves the authored choice consequences in victory outcomes", () => {
    expect(encounterDefinitions.map(({ id, outcomes }) => ({
      id,
      guard: outcomes.guard.effects,
      resolve: outcomes.resolve.effects,
    }))).toEqual([
      {
        id: "encounter.prologue.burning-furrow",
        guard: [{ type: "adjust-loyalty", characterId: "character.caldrin", amount: 1 }],
        resolve: [{ type: "add-knowledge", knowledgeId: "knowledge.wreck-is-vessel" }],
      },
      {
        id: "encounter.glass.mirror-feast",
        guard: [{ type: "adjust-strain", amount: -1 }],
        resolve: [
          { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
          { type: "add-promise", promiseId: "promise.protect-pip" },
        ],
      },
      {
        id: "encounter.glass.hunter",
        guard: [
          { type: "adjust-reputation", factionId: "faction.independents", amount: 2 },
          { type: "add-knowledge", knowledgeId: "knowledge.hunter-starves-without-attention" },
        ],
        resolve: [
          { type: "add-knowledge", knowledgeId: "knowledge.hunter-starves-without-attention" },
          { type: "adjust-loyalty", characterId: "character.nettle", amount: 1 },
          { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
        ],
      },
      {
        id: "encounter.drowned.witness-vault",
        guard: [{ type: "add-knowledge", knowledgeId: "knowledge.iona-was-a-voluntary-copy" }],
        resolve: [
          { type: "add-knowledge", knowledgeId: "knowledge.audit-erased-synthetic-witnesses" },
          { type: "adjust-reputation", factionId: "faction.unmade", amount: 1 },
          { type: "adjust-strain", amount: 1 },
        ],
      },
      {
        id: "encounter.crown.oath-lines",
        guard: [
          { type: "adjust-reputation", factionId: "faction.concord", amount: 1 },
          { type: "adjust-loyalty", characterId: "character.cassian-vek", amount: 1 },
        ],
        resolve: [
          { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
          { type: "add-knowledge", knowledgeId: "knowledge.oaths-can-require-consent" },
          { type: "adjust-loyalty", characterId: "character.elowen-marr", amount: 1 },
        ],
      },
      {
        id: "encounter.crown.siege",
        guard: [
          { type: "adjust-loyalty", characterId: "character.caldrin", amount: 1 },
          { type: "adjust-reputation", factionId: "faction.independents", amount: 2 },
        ],
        resolve: [
          { type: "add-knowledge", knowledgeId: "knowledge.theron-ordered-first-shot" },
          { type: "adjust-loyalty", characterId: "character.theron-voss", amount: -2 },
        ],
      },
    ]);
  });

  it("references existing destination scenes and companion characters", () => {
    const sceneIds = new Set(fullContent.scenes.map((scene) => scene.id));
    const companions = new Set(
      fullContent.characters
        .filter((character) => character.kind === "companion")
        .map((character) => character.id),
    );

    for (const encounter of encounterDefinitions) {
      expect(sceneIds.has(encounter.outcomes.guard.to)).toBe(true);
      for (const assist of encounter.actions.filter((action) => action.type === "assist")) {
        expect(assist.characterId && companions.has(assist.characterId)).toBe(true);
        expect([0, 1]).toContain(assist.minimumLoyalty);
      }
    }
  });
});

describe("attachEncounters", () => {
  it("attaches encounters without changing the 42-scene campaign shape", () => {
    const attached = attachEncounters(campaignWithoutEncounters);
    const encounterSceneIdSet = new Set(Object.values(encounterSceneIds));

    expect(attached.scenes).toHaveLength(42);
    expect(attached.encounters).toEqual(encounterDefinitions);
    for (const scene of attached.scenes) {
      const original = campaignWithoutEncounters.scenes.find((candidate) => candidate.id === scene.id);
      if (encounterSceneIdSet.has(scene.id)) {
        const definition = encounterDefinitions.find(
          (encounter) => encounterSceneIds[encounter.id] === scene.id,
        );
        expect(scene.encounterId).toBe(definition?.id);
        expect(scene.choices).toEqual([]);
        expect(original?.choices.length).toBeGreaterThan(0);
      } else {
        expect(scene).toEqual(original);
      }
    }
  });
});
