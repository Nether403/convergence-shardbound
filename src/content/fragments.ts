import type { GameContent } from "./schema";

export type ContentFragment = Omit<GameContent, "startSceneId">;

export function mergeContent(base: GameContent, ...fragments: ContentFragment[]): GameContent {
  return fragments.reduce<GameContent>(
    (merged, fragment) => ({
      ...merged,
      imageAssets: [...merged.imageAssets, ...fragment.imageAssets],
      audioAssets: [...merged.audioAssets, ...fragment.audioAssets],
      worlds: [...merged.worlds, ...fragment.worlds],
      characters: [...merged.characters, ...fragment.characters],
      scenes: [...merged.scenes, ...fragment.scenes],
      encounters: [...merged.encounters, ...fragment.encounters],
    }),
    {
      ...base,
      imageAssets: [...base.imageAssets],
      audioAssets: [...base.audioAssets],
      worlds: [...base.worlds],
      characters: [...base.characters],
      scenes: [...base.scenes],
      encounters: [...base.encounters],
    },
  );
}
