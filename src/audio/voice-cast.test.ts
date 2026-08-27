import { describe, expect, it } from "vitest";

import { fullContent } from "../content/full-content";
import { authoredBeatRealizations } from "../content/beats";
import { voiceCast } from "./voice-cast";

describe("voiceCast", () => {
  const realizations = fullContent.scenes.flatMap((scene) =>
    scene.beats.flatMap(authoredBeatRealizations),
  );
  const speakingIds = [...new Set(realizations.map((beat) => beat.speakerId))];

  it("assigns an Aura-2 voice to every speaking role", () => {
    expect(Object.keys(voiceCast).sort()).toEqual(speakingIds.sort());
    expect(Object.values(voiceCast).every((voice) => voice.model.startsWith("aura-2-"))).toBe(true);
  });

  it("keeps every speaking character vocally distinct", () => {
    const characterModels = speakingIds
      .filter((speakerId) => speakerId !== "narrator")
      .map((speakerId) => voiceCast[speakerId]!.model);

    expect(new Set(characterModels).size).toBe(characterModels.length);
  });

  it("matches each character record to the production cast", () => {
    for (const speakerId of speakingIds) {
      if (speakerId === "narrator") continue;
      const character = fullContent.characters.find((item) => item.id === speakerId);
      expect(character?.voiceModel, speakerId).toBe(voiceCast[speakerId]!.model);
    }
  });
});
