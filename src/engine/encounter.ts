import type {
  EncounterActionDefinition,
  EncounterDefinition as ContentEncounterDefinition,
  ThreatIntent,
  Zone,
} from "../content/schema";
import { applyEffects, type GameState } from "./state";

export type EncounterStatus = "active" | "victory-guard" | "victory-resolve" | "defeated";
export type EncounterOutcomeStatus = Exclude<EncounterStatus, "active">;

export type EncounterDefinition = Pick<
  ContentEncounterDefinition,
  "id" | "name" | "guard" | "resolve" | "intents"
>;

export interface EncounterState {
  encounterId: string;
  round: number;
  zone: Zone;
  guard: number;
  resolve: number;
  status: EncounterStatus;
  usedActionIds: string[];
  lastCommand: string | null;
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
    usedActionIds: [],
    lastCommand: null,
  };
}

export type EncounterCommand = string;

export interface EncounterTurnResult {
  game: GameState;
  intent: ThreatIntent;
  outcome: EncounterStatus | null;
  summary: string | null;
}

export function currentIntent(
  definition: EncounterDefinition,
  encounter: EncounterState,
): ThreatIntent {
  const intent = definition.intents[(encounter.round - 1) % definition.intents.length];
  if (!intent) throw new Error(`Encounter ${definition.id} has no intent for round ${encounter.round}.`);
  return intent;
}

export function startEncounter(game: GameState, definition: ContentEncounterDefinition): GameState {
  if (game.activeEncounter) return game;
  if (game.encounterOutcomes[definition.id]) {
    throw new Error(`Encounter ${definition.id} has already been resolved.`);
  }
  return {
    ...game,
    activeEncounter: createEncounter(definition, definition.startingZone),
  };
}

export function availableSpecialActions(
  definition: ContentEncounterDefinition,
  game: GameState,
): EncounterActionDefinition[] {
  const used = new Set(game.activeEncounter?.usedActionIds ?? []);
  return definition.actions.filter((action) => {
    if (action.once && used.has(action.id)) return false;
    if (!action.characterId) return true;
    return (game.loyalty[action.characterId] ?? 0) >= action.minimumLoyalty;
  });
}

function commandAction(
  definition: ContentEncounterDefinition,
  game: GameState,
  command: EncounterCommand,
): { action: EncounterAction; specialId: string | null } {
  if (command === "strike") {
    return { action: { type: "strike", amount: 1 + Math.floor(game.attributes.force / 2) }, specialId: null };
  }
  if (command === "reason") {
    const approach = Math.max(game.attributes.insight, game.attributes.spirit);
    return { action: { type: "reason", amount: 1 + Math.floor(approach / 2) }, specialId: null };
  }
  if (command === "defend") return { action: { type: "defend" }, specialId: null };
  if (command.startsWith("move-")) {
    const zone = command.slice(5) as Zone;
    if (zone !== "close" && zone !== "near" && zone !== "far") {
      throw new Error(`Unknown encounter command: ${command}`);
    }
    return { action: { type: "maneuver", to: zone }, specialId: null };
  }
  const special = availableSpecialActions(definition, game).find((action) => action.id === command);
  if (!special) throw new Error(`Encounter action ${command} is not available.`);
  return {
    action: special.type === "assist"
      ? { type: "assist", track: special.track, amount: special.amount }
      : { type: "invoke-law", track: special.track, amount: special.amount, strain: special.strain },
    specialId: special.id,
  };
}

export function resolveEncounterCommand(
  game: GameState,
  definition: ContentEncounterDefinition,
  command: EncounterCommand,
): EncounterTurnResult {
  const encounter = game.activeEncounter;
  if (!encounter || encounter.encounterId !== definition.id) {
    throw new Error(`Encounter ${definition.id} is not active.`);
  }
  if (game.vitality === 0) throw new Error("A defeated party cannot take an encounter action.");
  if (game.encounterOutcomes[definition.id]) {
    throw new Error(`Encounter ${definition.id} has already been resolved.`);
  }
  if (encounter.round > definition.maximumRounds) {
    const outcome = definition.outcomes.defeated;
    const recovered = applyEffects(game, outcome.effects);
    return {
      game: {
        ...recovered,
        vitality: Math.max(1, recovered.vitality),
        currentSceneId: outcome.to,
        activeEncounter: null,
        encounterOutcomes: {
          ...recovered.encounterOutcomes,
          [definition.id]: "defeated",
        },
      },
      intent: currentIntent(definition, encounter),
      outcome: "defeated",
      summary: outcome.summary,
    };
  }
  if (command === "defend" && encounter.lastCommand === "defend") {
    throw new Error("Defend cannot be used on consecutive rounds.");
  }
  const { action, specialId } = commandAction(definition, game, command);
  const result = resolveEncounterRound(definition, encounter, game, action);
  let nextEncounter = {
    ...result.encounter,
    lastCommand: command,
    usedActionIds: specialId
      ? [...result.encounter.usedActionIds, specialId]
      : result.encounter.usedActionIds,
  };
  if (nextEncounter.status === "active" && nextEncounter.round > definition.maximumRounds) {
    nextEncounter = { ...nextEncounter, status: "defeated" };
  }
  if (nextEncounter.status === "active") {
    return {
      game: { ...result.game, activeEncounter: nextEncounter },
      intent: result.intent,
      outcome: null,
      summary: null,
    };
  }

  const outcomeKey = nextEncounter.status === "victory-guard"
    ? "guard"
    : nextEncounter.status === "victory-resolve"
      ? "resolve"
      : "defeated";
  const outcome = definition.outcomes[outcomeKey];
  const recovered = applyEffects(result.game, outcome.effects);
  const finalGame = {
    ...recovered,
    vitality: outcomeKey === "defeated" ? Math.max(1, recovered.vitality) : recovered.vitality,
    currentSceneId: outcome.to,
    activeEncounter: null,
    encounterOutcomes: {
      ...recovered.encounterOutcomes,
      [definition.id]: nextEncounter.status,
    },
  };
  return {
    game: finalGame,
    intent: result.intent,
    outcome: nextEncounter.status,
    summary: outcome.summary,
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

  const intent = currentIntent(definition, encounter);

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
