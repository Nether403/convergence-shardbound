import type { Effect } from "../content/schema";
import type { EncounterOutcomeStatus, EncounterState } from "./encounter";

export type Attribute = "force" | "finesse" | "insight" | "spirit";
export type Attributes = Record<Attribute, number>;

export interface GameState {
  version: 1;
  currentSceneId: string;
  randomSeed: number;
  rollCount: number;
  attributes: Attributes;
  tags: string[];
  strain: number;
  vitality: number;
  reputation: Record<string, number>;
  loyalty: Record<string, number>;
  flags: Record<string, boolean>;
  knowledge: string[];
  promises: string[];
  inventory: string[];
  activeEncounter: EncounterState | null;
  encounterOutcomes: Record<string, EncounterOutcomeStatus>;
}

export interface InitialStateOptions {
  currentSceneId: string;
  seed: number;
  attributes: Attributes;
  tags: string[];
}

export function createInitialState(options: InitialStateOptions): GameState {
  return {
    version: 1,
    currentSceneId: options.currentSceneId,
    randomSeed: options.seed >>> 0,
    rollCount: 0,
    attributes: { ...options.attributes },
    tags: [...new Set(options.tags)],
    strain: 0,
    vitality: 4,
    reputation: {},
    loyalty: {},
    flags: {},
    knowledge: [],
    promises: [],
    inventory: [],
    activeEncounter: null,
    encounterOutcomes: {},
  };
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function addUnique(values: string[], value: string): string[] {
  return values.includes(value) ? values : [...values, value];
}

export function applyEffect(state: GameState, effect: Effect): GameState {
  switch (effect.type) {
    case "adjust-strain":
      return { ...state, strain: clamp(state.strain + effect.amount, 0, 10) };
    case "adjust-reputation":
      return {
        ...state,
        reputation: {
          ...state.reputation,
          [effect.factionId]: clamp(
            (state.reputation[effect.factionId] ?? 0) + effect.amount,
            -10,
            10,
          ),
        },
      };
    case "adjust-loyalty":
      return {
        ...state,
        loyalty: {
          ...state.loyalty,
          [effect.characterId]: clamp(
            (state.loyalty[effect.characterId] ?? 0) + effect.amount,
            -10,
            10,
          ),
        },
      };
    case "add-knowledge":
      return { ...state, knowledge: addUnique(state.knowledge, effect.knowledgeId) };
    case "add-promise":
      return { ...state, promises: addUnique(state.promises, effect.promiseId) };
    case "remove-promise":
      return { ...state, promises: state.promises.filter((item) => item !== effect.promiseId) };
    case "add-tag":
      return { ...state, tags: addUnique(state.tags, effect.tagId) };
    case "set-flag":
      return { ...state, flags: { ...state.flags, [effect.flagId]: effect.value } };
    case "damage":
      return { ...state, vitality: clamp(state.vitality - effect.amount, 0, 4) };
    case "heal":
      return { ...state, vitality: clamp(state.vitality + effect.amount, 0, 4) };
  }
}

export function applyEffects(state: GameState, effects: readonly Effect[]): GameState {
  return effects.reduce<GameState>((current, effect) => applyEffect(current, effect), state);
}
