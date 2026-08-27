import type { Beat } from "./schema";

export interface AuthoredBeatRealization {
  readonly realizationId: string;
  readonly variantId: string | null;
  readonly speakerId: string;
  readonly text: string;
  readonly spokenText?: string;
  readonly audioId?: string;
}

export function authoredBeatRealizations(beat: Beat): AuthoredBeatRealization[] {
  const base: AuthoredBeatRealization = {
    realizationId: beat.id,
    variantId: null,
    speakerId: beat.speakerId,
    text: beat.text,
    ...(beat.spokenText ? { spokenText: beat.spokenText } : {}),
    ...(beat.audioId ? { audioId: beat.audioId } : {}),
  };
  return [
    base,
    ...(beat.variants ?? []).map((variant) => ({
      realizationId: variant.id,
      variantId: variant.id,
      speakerId: variant.speakerId,
      text: variant.text,
      ...(variant.spokenText ? { spokenText: variant.spokenText } : {}),
      audioId: variant.audioId,
    })),
  ];
}
