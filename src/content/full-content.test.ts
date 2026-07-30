import { describe, expect, it } from "vitest";
import { fullContent } from "./full-content";
import { validateContent } from "./validate";

describe("fullContent", () => {
  it("forms one valid connected 42-scene campaign", () => {
    expect(fullContent.scenes).toHaveLength(42);
    expect(fullContent.characters).toHaveLength(22);
    expect(validateContent(fullContent)).toEqual([]);
  });

  it("connects the hub to every region and finale", () => {
    const hub = fullContent.scenes.find((scene) => scene.id === "hub.stillpoint");
    expect(hub?.choices.map((choice) => choice.to)).toEqual(expect.arrayContaining(["hub.briefing", "region.glass.arrival", "region.drowned.arrival", "region.crown.arrival", "finale.last-pattern"]));
  });

  it("contains each ending exactly once", () => {
    expect(fullContent.scenes.flatMap((scene) => scene.ending ? [scene.ending] : []).sort()).toEqual(["confluence", "crowned-engine", "living-weave", "severance", "silence"]);
  });
});
