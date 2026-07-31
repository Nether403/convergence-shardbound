import { describe, expect, it } from "vitest";

import { fullContent } from "../content/full-content";
import { createSession, parseSessionJson, serializeSession } from "./save";
import { createCampaignParseOptions } from "./session-validation";
import { createInitialState } from "./state";

function finaleSession(promises: string[]) {
  return createSession({
    profile: {
      name: "Imported Anchor",
      pronouns: "they / them",
      originId: "march",
      roleId: "warden",
    },
    state: {
      ...createInitialState({
        currentSceneId: "finale.last-pattern",
        seed: 1,
        attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
        tags: ["tag.shardbound"],
      }),
      promises,
    },
    screen: "story",
    beatIndex: 0,
    playtimeMs: 0,
  });
}

describe("campaign save validation", () => {
  const options = createCampaignParseOptions(fullContent);

  it("rejects a structurally valid imported finale with no available ending", () => {
    expect(() => parseSessionJson(serializeSession(finaleSession([])), options)).toThrow(
      "Save file contains no playable route from its current scene.",
    );
  });

  it("accepts the same finale when its sworn ending remains available", () => {
    expect(() => parseSessionJson(serializeSession(finaleSession([
      "promise.preserve-separation",
    ])), options)).not.toThrow();
  });

  it("rejects a terminal encounter stored as active", () => {
    const session = createSession({
      profile: {
        name: "Encounter Import",
        pronouns: "they / them",
        originId: "march",
        roleId: "warden",
      },
      state: {
        ...createInitialState({
          currentSceneId: "prologue.burning-furrow",
          seed: 1,
          attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
          tags: [],
        }),
        activeEncounter: {
          encounterId: "encounter.prologue.burning-furrow",
          round: 2,
          zone: "near",
          guard: 0,
          resolve: 2,
          status: "victory-guard",
          usedActionIds: [],
          lastCommand: null,
        },
      },
      screen: "story",
      beatIndex: 4,
      playtimeMs: 0,
    });

    expect(() => parseSessionJson(serializeSession(session), options)).toThrow(
      "Save file contains an encounter that should already be resolved.",
    );
  });

  it("rejects zero-Vitality, replayed, or malformed active encounters", () => {
    const base = createSession({
      profile: {
        name: "Encounter Import",
        pronouns: "they / them",
        originId: "march",
        roleId: "warden",
      },
      state: {
        ...createInitialState({
          currentSceneId: "prologue.burning-furrow",
          seed: 1,
          attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
          tags: [],
        }),
        activeEncounter: {
          encounterId: "encounter.prologue.burning-furrow",
          round: 2,
          zone: "near" as const,
          guard: 2,
          resolve: 2,
          status: "active" as const,
          usedActionIds: [],
          lastCommand: "strike",
        },
      },
      screen: "story",
      beatIndex: 4,
      playtimeMs: 0,
    });

    expect(() => parseSessionJson(JSON.stringify({
      ...base,
      state: { ...base.state, vitality: 0 },
    }), options)).toThrow("Save file contains an active encounter with no remaining Vitality.");
    expect(() => parseSessionJson(JSON.stringify({
      ...base,
      state: {
        ...base.state,
        encounterOutcomes: { "encounter.prologue.burning-furrow": "victory-guard" },
      },
    }), options)).toThrow("Save file contains an encounter that was already resolved.");
    expect(() => parseSessionJson(JSON.stringify({
      ...base,
      state: {
        ...base.state,
        activeEncounter: {
          ...base.state.activeEncounter,
          usedActionIds: ["action.unknown", "action.unknown"],
        },
      },
    }), options)).toThrow("Save file contains invalid used encounter actions.");
    expect(() => parseSessionJson(JSON.stringify({
      ...base,
      state: {
        ...base.state,
        activeEncounter: { ...base.state.activeEncounter, round: 13 },
      },
    }), options)).toThrow("Save file contains an encounter beyond its maximum round.");
  });
});
