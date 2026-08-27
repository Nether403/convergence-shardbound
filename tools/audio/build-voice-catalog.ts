import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { buildVoiceCatalog } from "../../src/audio/voice-catalog";
import { voiceCast } from "../../src/audio/voice-cast";
import { authoredBeatRealizations } from "../../src/content/beats";
import { fullContent } from "../../src/content/full-content";

const PIPELINE_VERSION = "deepgram-aura2-opus-v1";
const jobs = buildVoiceCatalog(fullContent, voiceCast).map((job) => ({
  ...job,
  hash: createHash("sha256")
    .update(`${PIPELINE_VERSION}\0${job.model}\0${job.spokenText}`, "utf8")
    .digest("hex"),
}));

const expectedJobs = fullContent.scenes.reduce(
  (total, scene) => total + scene.beats.reduce(
    (sceneTotal, beat) => sceneTotal + authoredBeatRealizations(beat).length,
    0,
  ),
  0,
);
if (jobs.length !== expectedJobs) throw new Error(`Expected ${expectedJobs} voice jobs, found ${jobs.length}.`);
if (new Set(jobs.map((job) => job.audioId)).size !== jobs.length) {
  throw new Error("Voice catalog contains duplicate audio IDs.");
}

const outputPath = path.resolve("artifacts/voice-catalog.json");
await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(
  outputPath,
  `${JSON.stringify(
    {
      version: 1,
      pipelineVersion: PIPELINE_VERSION,
      generatedAt: new Date().toISOString(),
      jobs,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

const counts = new Map<string, number>();
for (const job of jobs) counts.set(job.speakerId, (counts.get(job.speakerId) ?? 0) + 1);
console.log(`Wrote ${jobs.length} voice jobs for ${counts.size} speakers to ${outputPath}.`);
