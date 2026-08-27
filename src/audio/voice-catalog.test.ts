import { describe, expect, it } from "vitest";

import { fullContent } from "../content/full-content";
import { authoredBeatRealizations } from "../content/beats";
import { voiceCast } from "./voice-cast";
import { buildVoiceCatalog } from "./voice-catalog";

describe("buildVoiceCatalog", () => {
  const catalog = buildVoiceCatalog(fullContent, voiceCast);

  it("creates one unique job for every authored beat realization", () => {
    const realizations = fullContent.scenes.flatMap((scene) =>
      scene.beats.flatMap(authoredBeatRealizations),
    );
    expect(catalog).toHaveLength(realizations.length);
    expect(new Set(catalog.map((job) => job.audioId)).size).toBe(catalog.length);
  });

  it("catalogs variant text, speaker, and audio independently from its stable slot", () => {
    const content = structuredClone(fullContent);
    content.scenes[0]!.beats[0]!.variants = [{
      id: "variant.catalog.test",
      speakerId: "character.nettle",
      text: "A debt remembers who named it.",
      audioId: "audio.catalog.test",
      conditions: [{ type: "tag", tagId: "tag.briarwise" }],
    }];
    content.audioAssets.push("audio.catalog.test");

    const variant = buildVoiceCatalog(content, voiceCast).find((job) => job.variantId === "variant.catalog.test");
    expect(variant).toMatchObject({
      beatId: content.scenes[0]!.beats[0]!.id,
      variantId: "variant.catalog.test",
      speakerId: "character.nettle",
      displayText: "A debt remembers who named it.",
      audioId: "audio.catalog.test",
    });
  });

  it("uses the cast model and a deterministic runtime path", () => {
    for (const job of catalog) {
      expect(job.model).toBe(voiceCast[job.speakerId]!.model);
      expect(job.outputFile).toBe(`public/assets/audio/voices/${job.audioId}.ogg`);
    }
  });

  it("normalizes high-risk names only in spoken text", () => {
    const line = catalog.find((job) => job.displayText.includes("Iona-7"));
    expect(line?.displayText).toContain("Iona-7");
    expect(line?.spokenText).toContain("I oh na Seven");

    const caldrin = catalog.find((job) => job.displayText.includes("Caldrin"));
    expect(caldrin?.spokenText).toContain("Cal-drin");
  });
});
