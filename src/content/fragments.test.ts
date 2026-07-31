import { describe, expect, it } from "vitest";
import type { GameContent } from "./schema";
import { mergeContent, type ContentFragment } from "./fragments";

describe("mergeContent", () => {
  it("combines fragments without mutating the base", () => {
    const base = { startSceneId: "base.start", imageAssets: ["image.base"], audioAssets: [], worlds: [], characters: [], scenes: [], encounters: [] } satisfies GameContent;
    const fragment: ContentFragment = { imageAssets: ["image.region"], audioAssets: ["audio.region.001"], worlds: [], characters: [], scenes: [], encounters: [] };
    const merged = mergeContent(base, fragment);
    expect(merged.imageAssets).toEqual(["image.base", "image.region"]);
    expect(merged.audioAssets).toEqual(["audio.region.001"]);
    expect(base.imageAssets).toEqual(["image.base"]);
  });
});
