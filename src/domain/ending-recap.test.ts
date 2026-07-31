import { describe, expect, it } from "vitest";

import type { Ending } from "../content/schema";
import type { PlayerProfile } from "../engine/save";
import { createInitialState, type GameState } from "../engine/state";
import { buildEndingRecap } from "./ending-recap";

const profile: PlayerProfile = {
  name: "Aster Vale",
  pronouns: "they/them",
  originId: "helix",
  roleId: "witness",
};

function state(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState({
      currentSceneId: "finale.last-pattern",
      seed: 7,
      attributes: { force: 1, finesse: 1, insight: 4, spirit: 2 },
      tags: ["tag.helix-trained", "tag.archive-reader"],
    }),
    ...overrides,
  };
}

describe("buildEndingRecap", () => {
  it("gives every ending its own title, scene image, introduction, and closing", () => {
    const endings: Ending[] = [
      "severance",
      "confluence",
      "crowned-engine",
      "silence",
      "living-weave",
    ];
    const recaps = endings.map((ending) => buildEndingRecap(ending, profile, state()));

    expect(new Set(recaps.map((recap) => recap.title)).size).toBe(5);
    expect(new Set(recaps.map((recap) => recap.imageId)).size).toBe(5);
    expect(new Set(recaps.map((recap) => recap.intro)).size).toBe(5);
    expect(new Set(recaps.map((recap) => recap.closing)).size).toBe(5);
    expect(recaps.map((recap) => recap.imageId)).toEqual([
      "image.scene.finale-severance",
      "image.scene.finale-confluence",
      "image.scene.finale-crowned-engine",
      "image.scene.finale-silence",
      "image.scene.finale-living-weave",
    ]);
  });

  it("builds a rich branch-specific record from regional and companion decisions", () => {
    const recap = buildEndingRecap("living-weave", profile, state({
      strain: 7,
      vitality: 3,
      flags: {
        "flag.region.glass-complete": true,
        "flag.glass-orchard-compact": true,
        "flag.region.drowned-complete": true,
        "flag.synthetic-personhood-recognized": true,
        "flag.iona-controls-memory": true,
        "flag.array-shared-witness": true,
        "flag.region.crown-complete": true,
        "flag.region.crown-observed-ruler": true,
        "flag.region.crown-oath-ruler": false,
        "flag.caldrin-culpable": true,
        "flag.caldrin-absolved": false,
        "flag.nettle-shared-debtless-seed": true,
        "flag.iona-shared-erased-minute": true,
        "flag.caldrin-left-oath-open": true,
        "flag.quiet-ledger-copied": true,
      },
      knowledge: [
        "knowledge.glass-orchard-consent",
        "knowledge.iona-testimony-preserved",
        "knowledge.personhood-is-mutual-witness",
        "knowledge.theron-ordered-first-shot",
      ],
      loyalty: {
        "character.caldrin": 5,
        "character.iona-7": 6,
        "character.nettle": 4,
      },
      reputation: {
        "faction.custodians": -2,
        "faction.concord": 3,
        "faction.harvesters": 0,
        "faction.unmade": 2,
        "faction.independents": 6,
      },
      promises: [
        "promise.witness-larkglass-compact",
        "promise.honor-synthetic-consent",
        "promise.caldrin-testify",
      ],
    }));

    expect(recap.playerSummary).toMatchObject({
      name: "Aster Vale",
      pronouns: "they/them",
      origin: "Helix Reach",
      role: "Witness",
      vitality: 3,
    });
    expect(recap.finalStrain).toMatchObject({ value: 7 });
    expect(recap.regionRecaps.find((region) => region.id === "glass")?.outcome).toMatch(/compact/i);
    expect(recap.regionRecaps.find((region) => region.id === "drowned")?.outcome).toMatch(/personhood/i);
    expect(recap.regionRecaps.find((region) => region.id === "crown")?.outcome).toMatch(/Cassian/i);
    expect(recap.companionRecaps.every((companion) => companion.standing === "devoted")).toBe(true);
    expect(recap.companionRecaps.find((companion) => companion.id === "iona-7")?.arc).toMatch(/minute/i);
    expect(recap.factionStandings).toHaveLength(5);
    expect(recap.factionStandings.find((faction) => faction.id === "faction.independents")).toMatchObject({
      value: 6,
      standing: "allied",
    });
    expect(recap.outstandingPromises.map((promise) => promise.label)).toEqual([
      "Witness the Larkglass compact",
      "Honor synthetic consent",
      "See Caldrin testify publicly",
    ]);
    expect(recap.majorDecisions.join(" ")).toMatch(/compact.*personhood.*Cassian.*culpable/is);
  });

  it("counts Guard wins, Resolve wins, and defeats and gives each encounter a readable entry", () => {
    const recap = buildEndingRecap("confluence", profile, state({
      encounterOutcomes: {
        "encounter.prologue.burning-furrow": "victory-guard",
        "encounter.glass.mirror-feast": "victory-resolve",
        "encounter.drowned.witness-vault": "defeated",
        "encounter.crown.siege": "victory-guard",
      },
    }));

    expect(recap.encounterHistory.counts).toEqual({
      guardWins: 2,
      resolveWins: 1,
      defeats: 1,
      total: 4,
    });
    expect(recap.encounterHistory.entries).toHaveLength(4);
    expect(recap.encounterHistory.entries[0]).toMatchObject({
      name: "The Wreck's Burning Name",
      outcomeLabel: "Guard broken",
    });
    expect(recap.encounterHistory.entries.every((entry) => entry.summary.length > 20)).toBe(true);
  });

  it("uses wary alternatives when companion loyalty is low", () => {
    const recap = buildEndingRecap("severance", profile, state({
      loyalty: {
        "character.caldrin": -3,
        "character.iona-7": 0,
        "character.nettle": -1,
      },
      flags: {
        "flag.caldrin-culpable": true,
        "flag.iona-controls-memory": false,
      },
    }));

    expect(recap.companionRecaps.map((companion) => companion.standing)).toEqual([
      "estranged",
      "wary",
      "wary",
    ]);
    expect(recap.companionRecaps.find((companion) => companion.id === "caldrin")?.summary).toMatch(/distance/i);
    expect(recap.companionRecaps.find((companion) => companion.id === "iona-7")?.arc).toMatch(/not placed in her hands/i);
  });

  it("reports missing decisions honestly as unresolved", () => {
    const recap = buildEndingRecap("silence", profile, state());

    expect(recap.regionRecaps).toHaveLength(3);
    expect(recap.regionRecaps.every((region) => region.status === "unresolved")).toBe(true);
    expect(recap.regionRecaps.every((region) => /record does not show|unresolved/i.test(region.outcome))).toBe(true);
    expect(recap.companionRecaps.every((companion) => /recorded/i.test(companion.arc))).toBe(true);
    expect(recap.outstandingPromises).toEqual([]);
    expect(recap.encounterHistory.counts.total).toBe(0);
    expect(recap.encounterHistory.entries).toEqual([]);
    expect(recap.majorDecisions.some((decision) => /not recorded/i.test(decision))).toBe(true);
  });
});
