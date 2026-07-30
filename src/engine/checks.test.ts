import { describe, expect, it } from "vitest";

import type { Check } from "../content/schema";
import { resolveCheck, rollD20 } from "./checks";
import { createInitialState } from "./state";

function checkState(seed = 1) {
  return createInitialState({
    currentSceneId: "prologue.crash",
    seed,
    attributes: { force: 3, finesse: 1, insight: 1, spirit: 1 },
    tags: ["origin.march"],
  });
}

describe("rollD20", () => {
  it("is deterministic and advances the stored seed", () => {
    const first = rollD20(1);
    const repeated = rollD20(1);

    expect(first).toEqual(repeated);
    expect(first).toEqual({ die: 5, seed: 1_015_568_748 });
  });
});

describe("resolveCheck", () => {
  it("adds the attribute and one relevant tag before applying success effects", () => {
    const state = checkState();
    const check: Check = {
      attribute: "force",
      difficulty: 10,
      tag: "origin.march",
      successEffects: [{ type: "add-knowledge", knowledgeId: "wreck.is-vessel" }],
      failureEffects: [{ type: "adjust-strain", amount: 1 }],
    };

    const result = resolveCheck(state, check);

    expect(result).toMatchObject({ die: 5, total: 10, tagBonus: 2, outcome: "success" });
    expect(result.state.knowledge).toContain("wreck.is-vessel");
    expect(result.state.rollCount).toBe(1);
    expect(state.rollCount).toBe(0);
    expect(state.knowledge).toEqual([]);
  });

  it("does not stack the relevant-tag bonus", () => {
    const state = { ...checkState(), tags: ["origin.march", "origin.march"] };
    const check: Check = {
      attribute: "force",
      difficulty: 10,
      tag: "origin.march",
      successEffects: [],
      failureEffects: [{ type: "adjust-strain", amount: 1 }],
    };

    expect(resolveCheck(state, check).tagBonus).toBe(2);
  });

  it("applies the authored cost when a check fails", () => {
    const state = {
      ...checkState(),
      attributes: { force: 0, finesse: 2, insight: 2, spirit: 2 },
      tags: [],
    };
    const check: Check = {
      attribute: "force",
      difficulty: 18,
      successEffects: [],
      failureEffects: [
        { type: "adjust-strain", amount: 2 },
        { type: "damage", amount: 1 },
      ],
    };

    const result = resolveCheck(state, check);

    expect(result.outcome).toBe("failure");
    expect(result.state.strain).toBe(2);
    expect(result.state.vitality).toBe(3);
    expect(result.state.rollCount).toBe(1);
  });

  it("marks natural 20 as an advantage and natural 1 as a complication", () => {
    const check: Check = {
      attribute: "force",
      difficulty: 22,
      tag: "origin.march",
      successEffects: [{ type: "set-flag", flagId: "flag.critical", value: true }],
      failureEffects: [{ type: "adjust-strain", amount: 1 }],
    };

    const advantage = resolveCheck(checkState(1_843), check);
    const complication = resolveCheck(checkState(1_972), check);

    expect(advantage).toMatchObject({ die: 20, outcome: "success", twist: "advantage" });
    expect(advantage.state.flags["flag.critical"]).toBe(true);
    expect(complication).toMatchObject({ die: 1, outcome: "failure", twist: "complication" });
    expect(complication.state.strain).toBe(1);
  });
});
