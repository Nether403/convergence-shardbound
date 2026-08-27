import { describe, expect, it } from "vitest";

import { fullContent } from "../content/full-content";
import { createAnchorState, ORIGINS, ROLES } from "../app/App";
import { exploreCampaign } from "./campaign-simulator";
import { createInitialState } from "./state";

describe("exploreCampaign", () => {
  it("keeps states with different reactive condition inputs distinct", () => {
    const base = createInitialState({
      currentSceneId: fullContent.startSceneId,
      seed: 11,
      attributes: { force: 1, finesse: 1, insight: 1, spirit: 1 },
      tags: [],
    });
    const result = exploreCampaign(fullContent, [
      base,
      { ...base, tags: ["tag.vanguard"] },
      { ...base, vitality: 1 },
      { ...base, encounterOutcomes: { "encounter.prologue.burning-furrow": "defeated" } },
    ], { maximumStates: 1 });

    expect(result.distinctInitialStates).toBe(4);
  });

  it("finds every ending without any reachable non-terminal dead end", () => {
    const initialStates = ORIGINS.flatMap((origin) =>
      ROLES.map((role) => createAnchorState(origin.id, role.id)),
    );

    const result = exploreCampaign(fullContent, initialStates, {
      checkMode: "deterministic",
      encounterMode: "guard",
      selectChoices(sceneId, choices, state) {
        if (sceneId === "prologue.cost-of-passage" || sceneId === "finale.last-pattern") {
          return choices;
        }
        if (sceneId === "hub.stillpoint") {
          const preferred = !state.flags["flag.hub.briefed"]
            ? "choice.hub.open-briefing"
            : !state.flags["flag.region.glass-complete"]
              ? "choice.hub.enter-glass"
              : !state.flags["flag.nettle-shared-debtless-seed"]
                ? "choice.hub.interlude-nettle"
              : !state.flags["flag.region.drowned-complete"]
                ? "choice.hub.enter-drowned"
                : !state.flags["flag.iona-shared-erased-minute"]
                  ? "choice.hub.interlude-iona"
                : !state.flags["flag.region.crown-complete"]
                  ? "choice.hub.enter-crown"
                  : !state.flags["flag.caldrin-left-oath-open"]
                    ? "choice.hub.interlude-caldrin"
                  : !state.flags["flag.quiet-ledger-copied"]
                    ? "choice.hub.read-ledger"
                    : "choice.hub.enter-finale";
          return choices.filter((choice) => choice.id === preferred);
        }
        return choices.slice(0, 1);
      },
    });

    expect(result.truncated).toBe(false);
    expect(result.distinctInitialStates).toBe(16);
    expect(result.deadEnds).toEqual([]);
    expect([...result.endings].sort()).toEqual([
      "confluence",
      "crowned-engine",
      "living-weave",
      "severance",
      "silence",
    ]);
    expect(result.visitedStates).toBeGreaterThan(100);
  });

  it("keeps each sworn faction ending available even after reputation losses", () => {
    const finale = fullContent.scenes.find((scene) => scene.id === "finale.last-pattern");
    expect(finale).toBeDefined();

    const promises = [
      ["promise.preserve-separation", "finale.severance"],
      ["promise.seek-confluence", "finale.confluence"],
      ["promise.break-divine-control", "finale.crowned-engine"],
      ["promise.refuse-erasure", "finale.silence"],
    ] as const;

    for (const [promise, ending] of promises) {
      const state = {
        ...createInitialState({
          currentSceneId: "finale.last-pattern",
          seed: 1,
          attributes: { force: 1, finesse: 1, insight: 1, spirit: 1 },
          tags: [],
        }),
        promises: [promise],
        reputation: {
          "faction.custodians": -10,
          "faction.concord": -10,
          "faction.harvesters": -10,
          "faction.unmade": -10,
        },
      };

      const result = exploreCampaign(
        { ...fullContent, startSceneId: "finale.last-pattern" },
        [state],
      );
      expect([...result.endings], promise).toContain(ending.replace("finale.", ""));
      expect(result.deadEnds, promise).toEqual([]);
    }
  });

  it("keeps defeat and Resolve encounter routes free of canonical dead ends", () => {
    const initialStates = ORIGINS.flatMap((origin) =>
      ROLES.map((role) => createAnchorState(origin.id, role.id)),
    );
    for (const encounterMode of ["resolve", "defeated"] as const) {
      const result = exploreCampaign(fullContent, initialStates, {
        checkMode: "deterministic",
        encounterMode,
        selectChoices(sceneId, choices, state) {
          if (sceneId === "prologue.cost-of-passage" || sceneId === "finale.last-pattern") {
            return choices;
          }
          if (sceneId === "hub.stillpoint") {
            const preferred = !state.flags["flag.hub.briefed"]
              ? "choice.hub.open-briefing"
              : !state.flags["flag.region.glass-complete"]
                ? "choice.hub.enter-glass"
                : !state.flags["flag.nettle-shared-debtless-seed"]
                  ? "choice.hub.interlude-nettle"
                  : !state.flags["flag.region.drowned-complete"]
                    ? "choice.hub.enter-drowned"
                    : !state.flags["flag.iona-shared-erased-minute"]
                      ? "choice.hub.interlude-iona"
                      : !state.flags["flag.region.crown-complete"]
                        ? "choice.hub.enter-crown"
                        : !state.flags["flag.caldrin-left-oath-open"]
                          ? "choice.hub.interlude-caldrin"
                          : !state.flags["flag.quiet-ledger-copied"]
                            ? "choice.hub.read-ledger"
                            : "choice.hub.enter-finale";
            return choices.filter((choice) => choice.id === preferred);
          }
          return choices.slice(0, 1);
        },
      });
      expect(result.truncated, encounterMode).toBe(false);
      expect(result.deadEnds, encounterMode).toEqual([]);
      expect([...result.endings], encounterMode).toEqual(expect.arrayContaining([
        "severance",
        "confluence",
        "crowned-engine",
        "silence",
      ]));
    }
  });
});
