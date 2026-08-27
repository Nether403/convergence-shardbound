import type { GameContent } from "../content/schema";
import { authoredBeatRealizations } from "../content/beats";
import type { VoiceCasting } from "./voice-cast";

export interface VoiceJob {
  audioId: string;
  beatId: string;
  variantId: string | null;
  sceneId: string;
  speakerId: string;
  speakerName: string;
  model: string;
  displayText: string;
  spokenText: string;
  outputFile: string;
}

const pronunciationReplacements: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bIona-7\b/g, "I oh na Seven"],
  [/\bIona Seven\b/g, "I oh na Seven"],
  [/\bIona\b/g, "I oh na"],
  [/\bLattice-Nine\b/g, "Lattice Nine"],
  [/\bEcho-of-Ash\b/g, "Echo of Ash"],
  [/\bShardbound\b/g, "Shard-bound"],
  [/\bCaldrin\b/g, "Cal-drin"],
  [/\bAxis Engine\b/g, "Ax-iss Engine"],
];

export function prepareSpokenText(text: string): string {
  return pronunciationReplacements.reduce(
    (prepared, [pattern, replacement]) => prepared.replace(pattern, replacement),
    text,
  );
}

export function buildVoiceCatalog(
  content: GameContent,
  cast: Record<string, VoiceCasting>,
): VoiceJob[] {
  const jobs: VoiceJob[] = [];

  for (const scene of content.scenes) {
    for (const beat of scene.beats) {
      for (const realization of authoredBeatRealizations(beat)) {
        if (!realization.audioId) throw new Error(`Beat realization ${realization.realizationId} has no audio ID.`);
        const casting = cast[realization.speakerId];
        if (!casting) throw new Error(`Speaker ${realization.speakerId} has no voice casting.`);
        const spokenText = prepareSpokenText(realization.spokenText ?? realization.text);

        jobs.push({
          audioId: realization.audioId,
          beatId: beat.id,
          variantId: realization.variantId,
          sceneId: scene.id,
          speakerId: realization.speakerId,
          speakerName: casting.name,
          model: casting.model,
          displayText: realization.text,
          spokenText,
          outputFile: `public/assets/audio/voices/${realization.audioId}.ogg`,
        });
      }
    }
  }

  const ids = new Set(jobs.map((job) => job.audioId));
  if (ids.size !== jobs.length) throw new Error("Voice catalog contains duplicate audio IDs.");
  return jobs;
}
