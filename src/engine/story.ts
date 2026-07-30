import type { Choice, Condition, Scene } from "../content/schema";
import { resolveCheck, type CheckResult } from "./checks";
import { applyEffects, type GameState } from "./state";

export interface ChoiceResult {
  state: GameState;
  check: CheckResult | null;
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
  }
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
