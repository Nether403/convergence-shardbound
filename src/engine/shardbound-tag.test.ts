import { describe, expect, it } from "vitest";

import { prologueContent } from "../content/prologue";
import { choose } from "./story";
import { createInitialState } from "./state";

describe("becoming Shardbound", () => {
  it("adds the Shardbound tag when the player accepts the Spindle Key", () => {
    const scene = prologueContent.scenes.find((item) => item.id === "prologue.spindle-key");
    const choice = scene?.choices.find((item) => item.id === "choice.prologue.accept-key");
    expect(choice).toBeDefined();

    const state = createInitialState({
      currentSceneId: "prologue.spindle-key",
      seed: 1,
      attributes: { force: 1, finesse: 1, insight: 1, spirit: 1 },
      tags: [],
    });

    const result = choose(state, choice!);

    expect(result.state.tags).toContain("tag.shardbound");
  });
});
