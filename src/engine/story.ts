import type { Beat, Choice, Condition, Scene } from "../content/schema";
import { resolveCheck, type CheckResult } from "./checks";
import { applyEffects, type GameState } from "./state";

export interface ChoiceResult {
  state: GameState;
  check: CheckResult | null;
}

export interface ResolvedBeat {
  readonly id: string;
  readonly variantId: string | null;
  readonly speakerId: string;
  readonly text: string;
  readonly audioId?: string;
}

export function conditionMet(condition: Condition, state: GameState): boolean {
  switch (condition.type) {
    case "flag":
      return (state.flags[condition.flagId] ?? false) === condition.value;
    case "knowledge":
      return state.knowledge.includes(condition.knowledgeId);
    case "promise":
      return state.promises.includes(condition.promiseId);
    case "strain-at-least":
      return state.strain >= condition.value;
    case "strain-at-most":
      return state.strain <= condition.value;
    case "reputation-at-least":
      return (state.reputation[condition.factionId] ?? 0) >= condition.value;
    case "loyalty-at-least":
      return (state.loyalty[condition.characterId] ?? 0) >= condition.value;
    case "tag":
      return state.tags.includes(condition.tagId);
    case "vitality-at-least":
      return state.vitality >= condition.value;
    case "vitality-at-most":
      return state.vitality <= condition.value;
    case "encounter-outcome":
      return state.encounterOutcomes[condition.encounterId] === condition.outcome;
  }
}

export function resolveBeat(beat: Beat, state: GameState): ResolvedBeat {
  const variant = beat.variants?.find((candidate) =>
    candidate.conditions.every((condition) => conditionMet(condition, state)),
  );
  const realization = variant ?? beat;
  return {
    id: beat.id,
    variantId: variant?.id ?? null,
    speakerId: realization.speakerId,
    text: realization.text,
    ...(realization.audioId ? { audioId: realization.audioId } : {}),
  };
}

export function resolveSceneBeats(scene: Scene, state: GameState): ResolvedBeat[] {
  return scene.beats.map((beat) => resolveBeat(beat, state));
}

export function availableChoices(scene: Scene, state: GameState): Choice[] {
  return scene.choices.filter((choice) =>
    choice.conditions.every((condition) => conditionMet(condition, state)),
  );
}

export function choose(state: GameState, choice: Choice): ChoiceResult {
  if (!choice.conditions.every((condition) => conditionMet(condition, state))) {
    throw new Error(`Choice ${choice.id} is not available.`);
  }

  const stateWithCommonEffects = applyEffects(state, choice.effects);
  const check = choice.check ? resolveCheck(stateWithCommonEffects, choice.check) : null;
  const resolvedState = check?.state ?? stateWithCommonEffects;

  return {
    check,
    state: { ...resolvedState, currentSceneId: choice.to },
  };
}
