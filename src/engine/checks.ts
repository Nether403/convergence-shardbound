import type { Check } from "../content/schema";
import { applyEffects, type GameState } from "./state";

export interface DieRoll {
  die: number;
  seed: number;
}

export interface CheckResult {
  die: number;
  total: number;
  tagBonus: number;
  outcome: "success" | "failure";
  twist: "advantage" | "complication" | null;
  state: GameState;
}

export function rollD20(seed: number): DieRoll {
  const nextSeed = (Math.imul(1_664_525, seed >>> 0) + 1_013_904_223) >>> 0;
  return {
    die: Math.floor((nextSeed / 4_294_967_296) * 20) + 1,
    seed: nextSeed,
  };
}

export function resolveCheck(state: GameState, check: Check): CheckResult {
  const roll = rollD20(state.randomSeed);
  const tagBonus = check.tag && state.tags.includes(check.tag) ? 2 : 0;
  const total = roll.die + state.attributes[check.attribute] + tagBonus;
  const outcome = total >= check.difficulty ? "success" : "failure";
  const effects = outcome === "success" ? check.successEffects : check.failureEffects;
  const advancedState: GameState = {
    ...state,
    randomSeed: roll.seed,
    rollCount: state.rollCount + 1,
  };

  return {
    die: roll.die,
    total,
    tagBonus,
    outcome,
    twist: roll.die === 20 ? "advantage" : roll.die === 1 ? "complication" : null,
    state: applyEffects(advancedState, effects),
  };
}
