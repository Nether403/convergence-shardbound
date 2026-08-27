import { describe, expect, it } from "vitest";

import { resolveBeat } from "../engine/story";
import { createInitialState, type GameState } from "../engine/state";
import { fullContent } from "./full-content";

function beat(id: string) {
  const found = fullContent.scenes.flatMap((scene) => scene.beats).find((item) => item.id === id);
  if (!found) throw new Error(`Missing beat ${id}`);
  return found;
}

function state(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState({
      currentSceneId: "hub.stillpoint",
      seed: 73,
      attributes: { force: 1, finesse: 1, insight: 1, spirit: 1 },
      tags: [],
    }),
    ...overrides,
  };
}

describe("canonical narrative reactions", () => {
  it("keeps trust and memory reactions reachable ahead of exhaustive branch outcomes", () => {
    expect(resolveBeat(beat("beat.region.glass.return.004"), state({
      flags: { "flag.glass-orchard-compact": true },
      loyalty: { "character.nettle": 2 },
    })).variantId).toBe("variant.region.glass.return.004.high-nettle-trust");

    expect(resolveBeat(beat("beat.drowned.return.005"), state({
      flags: { "flag.synthetic-self-naming": true, "flag.iona-controls-memory": true },
      loyalty: { "character.iona-7": 2 },
    })).variantId).toBe("variant.drowned.return.005.iona-trust");
    expect(resolveBeat(beat("beat.drowned.return.005"), state({
      flags: { "flag.synthetic-self-naming": true, "flag.iona-controls-memory": true },
    })).variantId).toBe("variant.drowned.return.005.iona-controls-memory");

    expect(resolveBeat(beat("beat.region.crown.return.005"), state({
      flags: { "flag.region.crown-oath-ruler": true },
      loyalty: { "character.caldrin": 2 },
    })).variantId).toBe("variant.region.crown.return.005.trusted");
    expect(resolveBeat(beat("beat.region.crown.return.005"), state({
      flags: { "flag.region.crown-oath-ruler": true },
    })).variantId).toBe("variant.region.crown.return.005.oath-ruler");
  });

  it("distinguishes Iona's returned Array memories from the missing minute", () => {
    const resolved = resolveBeat(beat("beat.hub.interlude-iona-7.005"), state({
      flags: { "flag.iona-controls-memory": true },
    }));

    expect(resolved.text).toContain("memories the Array returned");
    expect(resolved.text).toContain("missing minute is mine to recover");
    expect(resolved.text).not.toContain("erased minute is in my keeping");
  });

  it("uses an honest Severance fallback when no optional interlude occurred", () => {
    const endingBeat = beat("beat.finale.severance.005");
    const fallback = resolveBeat(endingBeat, state());
    const complete = resolveBeat(endingBeat, state({
      flags: {
        "flag.nettle-shared-debtless-seed": true,
        "flag.iona-shared-erased-minute": true,
        "flag.caldrin-left-oath-open": true,
      },
    }));

    expect(fallback.variantId).toBeNull();
    expect(fallback.text).toBe("Three companions watch the doors close. Whatever they carried from the crossings now belongs to separate skies.");
    expect(complete.variantId).toBe("variant.finale.severance.005.all-interludes");
  });
});
