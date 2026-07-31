import { describe, expect, it } from "vitest";

import { createSession, type PlayerProfile } from "./save";
import { SessionStore, type KeyValueStorage } from "./session-store";
import { createInitialState } from "./state";

class MemoryStorage implements KeyValueStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const profile: PlayerProfile = {
  name: "Aster Vale",
  pronouns: "they / them",
  originId: "march",
  roleId: "warden",
};

function session(sceneId = "prologue.falling-dragon") {
  return createSession(
    {
      profile,
      state: createInitialState({
        currentSceneId: sceneId,
        seed: 42,
        attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
        tags: ["tag.emberwake-born"],
      }),
      screen: "story",
      beatIndex: 1,
      playtimeMs: 1_000,
    },
    new Date("2026-07-31T12:00:00.000Z"),
  );
}

describe("SessionStore", () => {
  it("writes and restores autosave through the validated session interface", () => {
    const storage = new MemoryStorage();
    const store = new SessionStore(storage, {
      knownSceneIds: new Set(["prologue.falling-dragon"]),
    });

    store.saveAutosave(session());

    expect(store.loadAutosave()).toEqual(session());
    store.clearAutosave();
    expect(store.loadAutosave()).toBeNull();
  });

  it("maintains three independent manual slots and summaries", () => {
    const storage = new MemoryStorage();
    const store = new SessionStore(storage);

    store.saveSlot(1, session("scene.one"));
    store.saveSlot(3, session("scene.three"));

    expect(store.listSlots()).toEqual([
      expect.objectContaining({ slot: 1, sceneId: "scene.one", playerName: "Aster Vale" }),
      { slot: 2, session: null },
      expect.objectContaining({ slot: 3, sceneId: "scene.three", playerName: "Aster Vale" }),
    ]);
    expect(store.loadSlot(3)?.state.currentSceneId).toBe("scene.three");
    store.deleteSlot(1);
    expect(store.loadSlot(1)).toBeNull();
  });

  it("fails closed when stored data is corrupt", () => {
    const storage = new MemoryStorage();
    const store = new SessionStore(storage);
    storage.setItem("shardbound.session.autosave.v1", "corrupt");

    expect(() => store.loadAutosave()).toThrow("Save file is not valid JSON.");
  });

  it("rejects slot numbers outside one through three", () => {
    const store = new SessionStore(new MemoryStorage());
    expect(() => store.saveSlot(0, session())).toThrow("Save slot must be 1, 2, or 3.");
    expect(() => store.loadSlot(4)).toThrow("Save slot must be 1, 2, or 3.");
  });
});
