import { describe, expect, it } from "vitest";

import { fullContent } from "../content/full-content";
import { voiceCast } from "./voice-cast";
import { buildVoiceCatalog } from "./voice-catalog";

describe("buildVoiceCatalog", () => {
  const catalog = buildVoiceCatalog(fullContent, voiceCast);

  it("creates one unique job for every authored beat", () => {
    const beats = fullContent.scenes.flatMap((scene) => scene.beats);
    expect(catalog).toHaveLength(260);
    expect(catalog).toHaveLength(beats.length);
    expect(new Set(catalog.map((job) => job.audioId)).size).toBe(catalog.length);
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
