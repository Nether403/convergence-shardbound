import { describe, expect, it } from "vitest";

import { createSave, parseSaveJson, serializeSave } from "./save";
import { createInitialState } from "./state";

function state() {
  return createInitialState({
    currentSceneId: "prologue.emberwake",
    seed: 42,
    attributes: { force: 2, finesse: 1, insight: 2, spirit: 1 },
    tags: ["origin.march"],
  });
}

describe("save files", () => {
  it("round-trips a versioned state without losing deterministic roll data", () => {
    const save = createSave(state(), new Date("2026-07-30T12:00:00.000Z"));

    expect(parseSaveJson(serializeSave(save))).toEqual(save);
  });

  it("reports malformed JSON separately from an unsupported save shape", () => {
    expect(() => parseSaveJson("not-json")).toThrow("Save file is not valid JSON.");
    expect(() => parseSaveJson("{}")).toThrow("Save file has an unsupported shape.");
  });

  it("rejects custom-limit and default-limit oversized imports by UTF-8 byte length", () => {
    expect(() => parseSaveJson(`{"padding":"${"x".repeat(200)}"}`, 100)).toThrow(
      "Save file exceeds the 100 byte limit.",
    );
    expect(() => parseSaveJson("x".repeat(100_001))).toThrow(
      "Save file exceeds the 100000 byte limit.",
    );
    expect(() => parseSaveJson(`"${String.fromCharCode(0xe9).repeat(60)}"`, 100)).toThrow(
      "Save file exceeds the 100 byte limit.",
    );
  });

  it("rejects state outside the supported bounds", () => {
    const save = createSave(state(), new Date("2026-07-30T12:00:00.000Z"));
    const invalid = JSON.stringify({ ...save, state: { ...save.state, strain: 99 } });

    expect(() => parseSaveJson(invalid)).toThrow("Save file has an unsupported shape.");
  });

  it("rejects unsupported save and state versions", () => {
    const save = createSave(state(), new Date("2026-07-30T12:00:00.000Z"));

    expect(() => parseSaveJson(JSON.stringify({ ...save, version: 2 }))).toThrow(
      "Save file has an unsupported shape.",
    );
    expect(() =>
      parseSaveJson(JSON.stringify({ ...save, state: { ...save.state, version: 2 } })),
    ).toThrow("Save file has an unsupported shape.");
  });
});
