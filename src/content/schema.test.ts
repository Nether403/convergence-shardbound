import { describe, expect, it } from "vitest";

import { BeatSchema, ConditionSchema, GameContentSchema } from "./schema";
import { fullContent } from "./full-content";

describe("reactive narrative schema", () => {
  it("accepts persisted-state reaction conditions", () => {
    const conditions = [
      { type: "tag", tagId: "tag.vanguard" },
      { type: "vitality-at-least", value: 1 },
      { type: "vitality-at-most", value: 2 },
      { type: "encounter-outcome", encounterId: "encounter.glass.hunter", outcome: "defeated" },
    ];

    for (const condition of conditions) expect(ConditionSchema.safeParse(condition).success).toBe(true);
  });

  it("requires complete, conditioned beat variants", () => {
    const parsed = BeatSchema.parse({
      id: "beat.test.001",
      speakerId: "narrator",
      text: "Base line.",
      audioId: "audio.test.001",
      variants: [{
        id: "variant.test.001",
        speakerId: "character.nettle",
        text: "Reactive line.",
        audioId: "audio.test.001.reactive",
        conditions: [{ type: "flag", flagId: "flag.test", value: true }],
      }],
    });

    expect(parsed.variants).toHaveLength(1);
    expect(BeatSchema.safeParse({
      ...parsed,
      variants: [{ ...parsed.variants?.[0], conditions: [] }],
    }).success).toBe(false);
  });

  it("validates the complete authored campaign through the runtime schema", () => {
    expect(GameContentSchema.safeParse(fullContent).success).toBe(true);
  });
});
