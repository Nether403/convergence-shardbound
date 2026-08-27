import type { Choice, Ending, GameContent } from "../content/schema";
import { availableChoices, choose } from "./story";
import { applyEffects, type GameState } from "./state";

export interface CampaignDeadEnd {
  sceneId: string;
  state: GameState;
}

export interface CampaignExploration {
  endings: Set<Ending>;
  deadEnds: CampaignDeadEnd[];
  distinctInitialStates: number;
  visitedStates: number;
  truncated: boolean;
}

export interface CampaignExplorationOptions {
  maximumStates?: number;
  checkMode?: "all" | "deterministic";
  encounterMode?: "all" | "guard" | "resolve" | "defeated";
  selectChoices?: (
    sceneId: string,
    choices: readonly Choice[],
    state: GameState,
  ) => readonly Choice[];
}

function stateKey(state: GameState, checkMode: "all" | "deterministic"): string {
  if (checkMode === "deterministic") {
    return JSON.stringify({
      ...state,
      tags: [...state.tags].sort(),
      reputation: Object.fromEntries(Object.entries(state.reputation).sort()),
      loyalty: Object.fromEntries(Object.entries(state.loyalty).sort()),
      flags: Object.fromEntries(Object.entries(state.flags).sort()),
      knowledge: [...state.knowledge].sort(),
      promises: [...state.promises].sort(),
      inventory: [...state.inventory].sort(),
    });
  }
  const reputationEligibility = Object.fromEntries(
    Object.entries(state.reputation)
      .map(([id, value]) => [id, value >= 2] as const)
      .sort(([left], [right]) => left.localeCompare(right)),
  );
  const loyaltyEligibility = Object.fromEntries(
    Object.entries(state.loyalty)
      .map(([id, value]) => [id, value >= 2] as const)
      .sort(([left], [right]) => left.localeCompare(right)),
  );
  return JSON.stringify({
    currentSceneId: state.currentSceneId,
    tags: [...state.tags].sort(),
    vitality: state.vitality,
    reputationEligibility,
    loyaltyEligibility,
    flags: Object.fromEntries(Object.entries(state.flags).sort()),
    knowledge: [...state.knowledge].sort(),
    promises: [...state.promises].sort(),
    encounterOutcomes: Object.fromEntries(Object.entries(state.encounterOutcomes).sort()),
  });
}

function simulateChoice(
  state: GameState,
  choice: Choice,
  checkMode: "all" | "deterministic",
): GameState[] {
  if (checkMode === "deterministic") return [choose(state, choice).state];
  const common = applyEffects(state, choice.effects);
  if (!choice.check) return [{ ...common, currentSceneId: choice.to }];
  return [choice.check.successEffects, choice.check.failureEffects].map((effects) => ({
    ...applyEffects(common, effects),
    currentSceneId: choice.to,
  }));
}

export function exploreCampaign(
  content: GameContent,
  initialStates: readonly GameState[],
  options: CampaignExplorationOptions = {},
): CampaignExploration {
  const maximumStates = options.maximumStates ?? 100_000;
  const checkMode = options.checkMode ?? "all";
  const encounterMode = options.encounterMode ?? "all";
  const scenes = new Map(content.scenes.map((scene) => [scene.id, scene]));
  const encounters = new Map(content.encounters.map((encounter) => [encounter.id, encounter]));
  const pending = [...initialStates];
  const distinctInitialStates = new Set(
    initialStates.map((state) => stateKey(state, checkMode)),
  ).size;
  const visited = new Set<string>();
  const endings = new Set<Ending>();
  const deadEnds: CampaignDeadEnd[] = [];

  while (pending.length > 0 && visited.size < maximumStates) {
    const state = pending.pop();
    if (!state) break;
    const key = stateKey(state, checkMode);
    if (visited.has(key)) continue;
    visited.add(key);

    const scene = scenes.get(state.currentSceneId);
    if (!scene) {
      deadEnds.push({ sceneId: state.currentSceneId, state });
      continue;
    }
    if (scene.ending) {
      endings.add(scene.ending);
      continue;
    }

    const encounter = scene.encounterId ? encounters.get(scene.encounterId) : undefined;
    if (encounter) {
      const outcomes = [
        ["victory-guard", encounter.outcomes.guard],
        ["victory-resolve", encounter.outcomes.resolve],
        ["defeated", encounter.outcomes.defeated],
      ] as const;
      const selectedOutcomes = encounterMode === "all"
        ? outcomes
        : outcomes.filter(([status]) => (
          encounterMode === "guard"
            ? status === "victory-guard"
            : encounterMode === "resolve"
              ? status === "victory-resolve"
              : status === "defeated"
        ));
      for (const [status, outcome] of selectedOutcomes) {
        const resolved = applyEffects(state, outcome.effects);
        pending.push({
          ...resolved,
          currentSceneId: outcome.to,
          vitality: status === "defeated" ? Math.max(1, resolved.vitality) : resolved.vitality,
          activeEncounter: null,
          encounterOutcomes: { ...resolved.encounterOutcomes, [encounter.id]: status },
        });
      }
      continue;
    }

    const available = availableChoices(scene, state);
    const choices = options.selectChoices
      ? options.selectChoices(scene.id, available, state)
      : available;
    if (choices.length === 0) {
      deadEnds.push({ sceneId: scene.id, state });
      continue;
    }
    for (const choice of choices) pending.push(...simulateChoice(state, choice, checkMode));
  }

  return {
    endings,
    deadEnds,
    distinctInitialStates,
    visitedStates: visited.size,
    truncated: pending.length > 0,
  };
}
