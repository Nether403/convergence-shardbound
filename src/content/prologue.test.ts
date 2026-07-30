import { describe, expect, it } from "vitest";

import { prologueContent } from "./prologue";
import { validateContent } from "./validate";

describe("prologueContent", () => {
  it("is valid authored content", () => {
    expect(validateContent(prologueContent)).toEqual([]);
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
});
