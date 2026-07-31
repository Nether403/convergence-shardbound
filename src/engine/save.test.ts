import { describe, expect, it } from "vitest";

import {
  CONTENT_VERSION,
  createSession,
  parseSessionJson,
  serializeSession,
  type PlayerProfile,
} from "./save";
import { createInitialState } from "./state";

const profile: PlayerProfile = {
  name: "Aster Vale",
  pronouns: "they / them",
  originId: "march",
  roleId: "warden",
};

function state() {
  return createInitialState({
    currentSceneId: "prologue.falling-dragon",
    seed: 42,
    attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
    tags: ["tag.emberwake-born", "tag.vanguard"],
  });
}

describe("GameSession", () => {
  it("round-trips the complete player and presentation checkpoint", () => {
    const session = createSession(
      {
        profile,
        state: state(),
        screen: "story",
        beatIndex: 2,
        playtimeMs: 75_000,
      },
      new Date("2026-07-31T12:00:00.000Z"),
    );

    expect(parseSessionJson(serializeSession(session), {
      knownSceneIds: new Set(["prologue.falling-dragon"]),
    })).toEqual(session);
    expect(session).toMatchObject({
      format: "shardbound-session",
      version: 1,
      contentVersion: CONTENT_VERSION,
      profile,
      presentation: { screen: "story", beatIndex: 2 },
      playtimeMs: 75_000,
    });
  });

  it("accepts every valid maximum attribute value produced by character creation", () => {
    const session = createSession({
      profile,
      state: state(),
      screen: "story",
      beatIndex: 0,
      playtimeMs: 0,
    });

    expect(() => parseSessionJson(serializeSession(session))).not.toThrow();
    expect(session.state.attributes.force).toBe(4);
  });

  it("loads campaign-1 sessions created before encounters with safe defaults", () => {
    const session = createSession({
      profile,
      state: state(),
      screen: "story",
      beatIndex: 0,
      playtimeMs: 0,
    });
    const legacyState = { ...session.state } as Record<string, unknown>;
    delete legacyState.activeEncounter;
    delete legacyState.encounterOutcomes;

    const loaded = parseSessionJson(JSON.stringify({ ...session, state: legacyState }));

    expect(loaded.state.activeEncounter).toBeNull();
    expect(loaded.state.encounterOutcomes).toEqual({});
  });

  it("reports malformed JSON, unsupported shapes, and oversized imports distinctly", () => {
    expect(() => parseSessionJson("not-json")).toThrow("Save file is not valid JSON.");
    expect(() => parseSessionJson("{}")).toThrow("Save file has an unsupported shape.");
    expect(() => parseSessionJson(`{"padding":"${"x".repeat(200)}"}`, {
      maximumBytes: 100,
    })).toThrow("Save file exceeds the 100 byte limit.");
  });

  it("rejects saves from another content version or an unknown scene", () => {
    const session = createSession({
      profile,
      state: state(),
      screen: "story",
      beatIndex: 0,
      playtimeMs: 0,
    });

    expect(() => parseSessionJson(JSON.stringify({
      ...session,
      contentVersion: "future-campaign",
    }))).toThrow("Save file targets an unsupported content version.");
    expect(() => parseSessionJson(serializeSession(session), {
      knownSceneIds: new Set(["another.scene"]),
    })).toThrow("Save file references an unknown scene.");
  });

  it("rejects an impossible dialogue checkpoint", () => {
    const session = createSession({
      profile,
      state: state(),
      screen: "story",
      beatIndex: 99,
      playtimeMs: 0,
    });

    expect(() => parseSessionJson(serializeSession(session), {
      beatCounts: new Map([["prologue.falling-dragon", 4]]),
    })).toThrow("Save file references an invalid dialogue checkpoint.");
  });
});
