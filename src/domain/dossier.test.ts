import { describe, expect, it } from "vitest";

import { fullContent } from "../content/full-content";
import type { Effect } from "../content/schema";
import type { PlayerProfile } from "../engine/save";
import { createInitialState, type GameState } from "../engine/state";
import { buildDossier } from "./dossier";

const profile: PlayerProfile = {
  name: "Aster Vale",
  pronouns: "they / them",
  originId: "helix",
  roleId: "witness",
};

function richState(): GameState {
  return {
    ...createInitialState({
      currentSceneId: "hub.stillpoint",
      seed: 42,
      attributes: { force: 1, finesse: 2, insight: 4, spirit: 3 },
      tags: ["tag.helix-trained", "tag.archive-reader", "tag.future-cartographer"],
    }),
    reputation: {
      "faction.custodians": -3,
      "faction.concord": -1,
      "faction.harvesters": 0,
      "faction.unmade": 2,
      "faction.independents": 4,
    },
    loyalty: {
      "character.caldrin": -1,
      "character.iona-7": 0,
      "character.nettle": 3,
    },
    flags: {
      "flag.region.glass-complete": true,
      "flag.glass-orchard-compact": true,
      "flag.region.drowned-complete": true,
      "flag.synthetic-self-naming": true,
      "flag.array-shared-witness": true,
      "flag.region.crown-complete": true,
      "flag.region.crown-observed-ruler": true,
      "flag.caldrin-culpable": true,
      "flag.iona-controls-memory": true,
      "flag.nettle-shared-debtless-seed": true,
    },
    knowledge: [
      "knowledge.glass-orchard-consent",
      "knowledge.drowned-array-memory",
      "knowledge.crown-shared-oath",
      "knowledge.hunter-starves-without-attention",
      "knowledge.future-impossible-map",
    ],
    promises: ["promise.seek-confluence", "promise.protect-pip", "promise.future-kindness"],
    encounterOutcomes: {
      "encounter.glass.hunter": "victory-guard",
      "encounter.drowned.witness-vault": "victory-resolve",
      "encounter.crown.siege": "defeated",
      "encounter.future.storm": "victory-resolve",
    },
  };
}

function authoredIds(effectType: "add-knowledge" | "add-promise"): string[] {
  const ids = new Set<string>();
  const collect = (effects: readonly Effect[]) => {
    for (const effect of effects) {
      if (effectType === "add-knowledge" && effect.type === "add-knowledge") {
        ids.add(effect.knowledgeId);
      }
      if (effectType === "add-promise" && effect.type === "add-promise") ids.add(effect.promiseId);
    }
  };

  for (const scene of fullContent.scenes) {
    for (const choice of scene.choices) {
      collect(choice.effects);
      if (choice.check) {
        collect(choice.check.successEffects);
        collect(choice.check.failureEffects);
      }
    }
  }
  for (const encounter of fullContent.encounters) {
    collect(encounter.outcomes.guard.effects);
    collect(encounter.outcomes.resolve.effects);
    collect(encounter.outcomes.defeated.effects);
  }
  return [...ids];
}

describe("buildDossier", () => {
  it("projects identity, attributes, tags, companions, and factions into readable records", () => {
    const dossier = buildDossier(profile, richState());

    expect(dossier.identity).toEqual({
      name: "Aster Vale",
      pronouns: "they / them",
      originId: "helix",
      origin: "Helix Reach",
      roleId: "witness",
      role: "Witness",
      portraitId: "image.portrait.avatar-helix",
    });
    expect(dossier.attributes).toEqual([
      { id: "force", name: "Force", value: 1, description: expect.any(String) },
      { id: "finesse", name: "Finesse", value: 2, description: expect.any(String) },
      { id: "insight", name: "Insight", value: 4, description: expect.any(String) },
      { id: "spirit", name: "Spirit", value: 3, description: expect.any(String) },
    ]);
    expect(dossier.tags.map(({ id, label }) => ({ id, label }))).toEqual([
      { id: "tag.helix-trained", label: "Helix Trained" },
      { id: "tag.archive-reader", label: "Archive Reader" },
      { id: "tag.future-cartographer", label: "Future Cartographer" },
    ]);
    expect(dossier.companions).toEqual([
      expect.objectContaining({
        id: "character.caldrin",
        name: "Caldrin Vey",
        portraitId: "image.portrait.caldrin",
        loyalty: -1,
        state: "strained",
        interludeCompleted: false,
      }),
      expect.objectContaining({
        id: "character.iona-7",
        name: "Iona-7",
        portraitId: "image.portrait.iona-7",
        loyalty: 0,
        state: "wary",
        interludeCompleted: false,
        arcNote: expect.stringContaining("chosen memories"),
      }),
      expect.objectContaining({
        id: "character.nettle",
        name: "Nettle",
        portraitId: "image.portrait.nettle",
        loyalty: 3,
        state: "devoted",
        interludeCompleted: true,
        arcNote: expect.stringContaining("debtless seed"),
      }),
    ]);
    expect(dossier.factions.map(({ name, reputation, standing }) => ({ name, reputation, standing }))).toEqual([
      { name: "Custodians", reputation: -3, standing: "hostile" },
      { name: "Concord", reputation: -1, standing: "wary" },
      { name: "Harvesters", reputation: 0, standing: "neutral" },
      { name: "Unmade", reputation: 2, standing: "respected" },
      { name: "Independent settlements", reputation: 4, standing: "allied" },
    ]);
    expect(dossier.factions.every((faction) => faction.philosophy.length > 20)).toBe(true);
  });

  it("reports region completion and each authored outcome variant", () => {
    const dossier = buildDossier(profile, richState());

    expect(dossier.regions).toEqual([
      expect.objectContaining({ id: "glass", name: "Glass Orchard", completed: true, outcome: expect.stringContaining("compact") }),
      expect.objectContaining({ id: "drowned", name: "Drowned Array", completed: true, outcome: expect.stringContaining("name themselves") }),
      expect.objectContaining({ id: "crown", name: "Crown Without a King", completed: true, outcome: expect.stringContaining("Cassian") }),
    ]);

    const alternate = buildDossier(profile, {
      ...richState(),
      flags: {
        ...richState().flags,
        "flag.glass-orchard-compact": false,
        "flag.glass-orchard-returned": true,
        "flag.synthetic-self-naming": false,
        "flag.synthetic-personhood-recognized": true,
        "flag.region.crown-observed-ruler": false,
        "flag.region.crown-oath-ruler": true,
      },
    });

    expect(alternate.regions[0]?.outcome).toContain("returned");
    expect(alternate.regions[1]?.outcome).toContain("personhood");
    expect(alternate.regions[2]?.outcome).toContain("Elowen");
  });

  it("describes active promises, acquired knowledge, and encounter results with safe fallbacks", () => {
    const dossier = buildDossier(profile, richState());

    expect(dossier.promises).toEqual([
      expect.objectContaining({ id: "promise.seek-confluence", label: "Seek Confluence", status: "outstanding" }),
      expect.objectContaining({ id: "promise.protect-pip", label: "Protect Pip", status: "outstanding" }),
      expect.objectContaining({ id: "promise.future-kindness", label: "Future Kindness", description: expect.stringContaining("Future Kindness") }),
    ]);
    expect(dossier.knowledge).toContainEqual(expect.objectContaining({
      id: "knowledge.hunter-starves-without-attention",
      label: "The Hunter Starves Without Attention",
    }));
    expect(dossier.knowledge).toContainEqual(expect.objectContaining({
      id: "knowledge.future-impossible-map",
      label: "Future Impossible Map",
      description: expect.stringContaining("Future Impossible Map"),
    }));
    expect(dossier.encounterOutcomes).toEqual([
      { id: "encounter.glass.hunter", name: "The Glass Huntsman", outcome: "victory-guard", label: "Guard Victory" },
      { id: "encounter.drowned.witness-vault", name: "The Witness Vault", outcome: "victory-resolve", label: "Resolve Victory" },
      { id: "encounter.crown.siege", name: "The Self-Fulfilling Siege", outcome: "defeated", label: "Defeat" },
      { id: "encounter.future.storm", name: "Future Storm", outcome: "victory-resolve", label: "Resolve Victory" },
    ]);
  });

  it("provides curated copy for every authored knowledge and promise effect ID", () => {
    const state = {
      ...richState(),
      knowledge: authoredIds("add-knowledge"),
      promises: authoredIds("add-promise"),
    };
    const dossier = buildDossier(profile, state);

    expect(dossier.knowledge).toHaveLength(state.knowledge.length);
    expect(dossier.promises).toHaveLength(state.promises.length);
    expect(dossier.knowledge.every((item) => !item.description.startsWith("Recorded knowledge:"))).toBe(true);
    expect(dossier.promises.every((item) => !item.description.startsWith("Outstanding promise:"))).toBe(true);
  });

  it("computes all five finale choices from their actual conditions", () => {
    const dossier = buildDossier(profile, richState());

    expect(dossier.finaleEligibility).toHaveLength(5);
    expect(dossier.finaleEligibility.find((ending) => ending.id === "confluence")).toEqual(expect.objectContaining({
      name: "Confluence",
      unlocked: true,
      unmetRequirements: [],
    }));
    expect(dossier.finaleEligibility.find((ending) => ending.id === "severance")).toEqual(expect.objectContaining({
      unlocked: false,
      unmetRequirements: [expect.stringContaining("Preserve Separation")],
    }));

    const livingWeave = dossier.finaleEligibility.find((ending) => ending.id === "living-weave");
    expect(livingWeave).toEqual(expect.objectContaining({ unlocked: false }));
    expect(livingWeave?.unmetRequirements).toEqual([
      "Raise Iona-7's loyalty to at least 2.",
      "Raise Caldrin's loyalty to at least 2.",
    ]);

    const empty = buildDossier(profile, createInitialState({
      currentSceneId: "prologue.falling-dragon",
      seed: 1,
      attributes: { force: 1, finesse: 1, insight: 1, spirit: 1 },
      tags: [],
    }));
    const lockedWeave = empty.finaleEligibility.find((ending) => ending.id === "living-weave");
    expect(lockedWeave?.unmetRequirements).toEqual([
      "Recover the Glass Orchard truth: gifts require renewed consent.",
      "Recover the Drowned Array truth: memory must preserve its revisions.",
      "Recover the Crown truth: oaths must be shared by ruler and ruled.",
      "Raise Nettle's loyalty to at least 2.",
      "Raise Iona-7's loyalty to at least 2.",
      "Raise Caldrin's loyalty to at least 2.",
      "Raise Independent settlements reputation to at least 2.",
    ]);
  });

  it("does not mutate the profile or game state", () => {
    const state = richState();
    const before = structuredClone(state);

    buildDossier(profile, state);

    expect(state).toEqual(before);
  });
});
