import { applyEffects, type GameState } from "./state";

export type Zone = "close" | "near" | "far";
export type EncounterStatus = "active" | "victory-guard" | "victory-resolve" | "defeated";

export interface ThreatIntent {
  id: string;
  telegraph: string;
  targetZones: Zone[];
  damage: number;
  strain: number;
}

export interface EncounterDefinition {
  id: string;
  name: string;
  guard: number;
  resolve: number;
  intents: ThreatIntent[];
}

export interface EncounterState {
  encounterId: string;
  round: number;
  zone: Zone;
  guard: number;
  resolve: number;
  status: EncounterStatus;
}

export type EncounterAction =
  | { type: "strike"; amount: number }
  | { type: "reason"; amount: number }
  | { type: "maneuver"; to: Zone }
  | { type: "invoke-law"; track: "guard" | "resolve"; amount: number; strain: number }
  | { type: "assist"; track: "guard" | "resolve"; amount: number }
  | { type: "defend" };

export interface EncounterRoundResult {
  encounter: EncounterState;
  game: GameState;
  intent: ThreatIntent;
}

export function createEncounter(definition: EncounterDefinition, zone: Zone): EncounterState {
  return {
    encounterId: definition.id,
    round: 1,
    zone,
    guard: definition.guard,
    resolve: definition.resolve,
    status: "active",
  };
}

function applyAction(encounter: EncounterState, game: GameState, action: EncounterAction) {
  const nextEncounter = { ...encounter };
  let nextGame = game;

  switch (action.type) {
    case "strike":
      nextEncounter.guard = Math.max(0, encounter.guard - action.amount);
      break;
    case "reason":
      nextEncounter.resolve = Math.max(0, encounter.resolve - action.amount);
      break;
    case "maneuver":
      nextEncounter.zone = action.to;
      break;
    case "invoke-law":
      nextEncounter[action.track] = Math.max(0, encounter[action.track] - action.amount);
      nextGame = applyEffects(game, [{ type: "adjust-strain", amount: action.strain }]);
      break;
    case "assist":
      nextEncounter[action.track] = Math.max(0, encounter[action.track] - action.amount);
      break;
    case "defend":
      break;
  }

  return { nextEncounter, nextGame };
}

function victoryStatus(encounter: EncounterState): EncounterStatus {
  if (encounter.guard === 0) return "victory-guard";
  if (encounter.resolve === 0) return "victory-resolve";
  return "active";
}

export function resolveEncounterRound(
  definition: EncounterDefinition,
  encounter: EncounterState,
  game: GameState,
  action: EncounterAction,
): EncounterRoundResult {
  if (encounter.status !== "active") {
    throw new Error(`Encounter ${encounter.encounterId} is already resolved.`);
  }

  const intent = definition.intents[(encounter.round - 1) % definition.intents.length];
  if (!intent) {
    throw new Error(`Encounter ${definition.id} has no intent for round ${encounter.round}.`);
  }

  const { nextEncounter, nextGame } = applyAction(encounter, game, action);
  const statusAfterAction = victoryStatus(nextEncounter);
  if (statusAfterAction !== "active") {
    return {
      intent,
      game: nextGame,
      encounter: { ...nextEncounter, status: statusAfterAction },
    };
  }

  const defended = action.type === "defend";
  const isTargeted = intent.targetZones.includes(nextEncounter.zone);
  const gameAfterIntent =
    defended || !isTargeted
      ? nextGame
      : applyEffects(nextGame, [
          { type: "damage", amount: intent.damage },
          { type: "adjust-strain", amount: intent.strain },
        ]);

  return {
    intent,
    game: gameAfterIntent,
    encounter: {
      ...nextEncounter,
      round: nextEncounter.round + 1,
      status: gameAfterIntent.vitality === 0 ? "defeated" : "active",
    },
  };
}
