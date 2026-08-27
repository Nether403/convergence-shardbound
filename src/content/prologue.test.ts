import { describe, expect, it } from "vitest";

import { encounterDefinitions } from "./encounters";
import { prologueContent } from "./prologue";
import { validateContent } from "./validate";

describe("prologueContent", () => {
  it("is valid authored content when its encounter dependency is supplied", () => {
    const encounters = encounterDefinitions.filter(
      (encounter) => encounter.id === "encounter.prologue.burning-furrow",
    );

    expect(validateContent({ ...prologueContent, encounters })).toEqual([]);
  });

  it("contains the six-scene prologue", () => {
    expect(prologueContent.scenes.filter((scene) => scene.chapterId === "prologue")).toHaveLength(6);
  });

  it("makes the Stillpoint hub reachable from the opening scene", () => {
    const scenes = new Map(prologueContent.scenes.map((scene) => [scene.id, scene]));
    const reachable = new Set<string>();
    const pending = [prologueContent.startSceneId];

    while (pending.length > 0) {
      const sceneId = pending.pop();
      if (!sceneId || reachable.has(sceneId)) continue;
      reachable.add(sceneId);
      for (const choice of scenes.get(sceneId)?.choices ?? []) pending.push(choice.to);
    }

    expect(reachable).toContain("hub.stillpoint");
  });

  it("assigns an available audio asset to every beat", () => {
    const audioAssets = new Set(prologueContent.audioAssets);
    const beats = prologueContent.scenes.flatMap((scene) => scene.beats);

    expect(beats.length).toBeGreaterThan(0);
    expect(beats.every((beat) => beat.audioId && audioAssets.has(beat.audioId))).toBe(true);
  });

  it("declares the prioritized reactive realizations and their audio", () => {
    const beats = new Map(
      prologueContent.scenes.flatMap((scene) => scene.beats).map((beat) => [beat.id, beat]),
    );
    const otherAnchor = beats.get("beat.prologue.other-anchor.001");
    const stillpoint = beats.get("beat.hub.stillpoint.003");
    const variants = [...(otherAnchor?.variants ?? []), ...(stillpoint?.variants ?? [])];
    const audioAssets = new Set(prologueContent.audioAssets);

    expect(otherAnchor?.variants?.map((variant) => variant.id)).toEqual([
      "variant.prologue.other-anchor.001.resolve-signal-reader",
      "variant.prologue.other-anchor.001.guard-vanguard",
      "variant.prologue.other-anchor.001.defeated-wounded",
    ]);
    expect(stillpoint?.variants?.map((variant) => variant.id)).toEqual([
      "variant.hub.stillpoint.003.all-regions",
      "variant.hub.stillpoint.003.glass-drowned",
      "variant.hub.stillpoint.003.glass-crown",
      "variant.hub.stillpoint.003.drowned-crown",
      "variant.hub.stillpoint.003.glass",
      "variant.hub.stillpoint.003.drowned",
      "variant.hub.stillpoint.003.crown",
    ]);
    expect(variants).toHaveLength(10);
    expect(variants.every((variant) => audioAssets.has(variant.audioId))).toBe(true);
  });
});
