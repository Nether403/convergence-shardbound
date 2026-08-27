import { describe, expect, it } from "vitest";

import { fullContent } from "./full-content";
import { validateContent } from "./validate";

describe("validateContent reactive beats", () => {
  it("validates speakers, audio, encounter references, and unique realization IDs", () => {
    const content = structuredClone(fullContent);
    const first = content.scenes[0]!.beats[0]!;
    const second = content.scenes[0]!.beats[1]!;
    first.variants = [{
      id: "variant.validation.shared",
      speakerId: "character.missing",
      text: "Missing voice.",
      audioId: "audio.missing.variant",
      conditions: [{
        type: "encounter-outcome",
        encounterId: "encounter.missing",
        outcome: "defeated",
      }],
    }];
    second.variants = [{
      id: "variant.validation.shared",
      speakerId: "narrator",
      text: "Duplicate realization.",
      audioId: first.audioId!,
      conditions: [{ type: "strain-at-least", value: 1 }],
    }];

    const issues = validateContent(content);

    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "duplicate-id", path: expect.stringContaining("variant.validation.shared") }),
      expect.objectContaining({ code: "missing-speaker", path: expect.stringContaining("variant.validation.shared") }),
      expect.objectContaining({ code: "missing-audio", path: expect.stringContaining("variant.validation.shared") }),
      expect.objectContaining({ code: "duplicate-audio-use", path: expect.stringContaining("audio.prologue.falling-dragon.001") }),
      expect.objectContaining({ code: "missing-condition-encounter", path: expect.stringContaining("encounter.missing") }),
    ]));
  });
});
