import type { GameContent } from "../content/schema";
import { availableChoices } from "./story";
import type { ParseSessionOptions } from "./save";

export function createCampaignParseOptions(content: GameContent): ParseSessionOptions {
  const scenes = new Map(content.scenes.map((scene) => [scene.id, scene]));
  const encounters = new Map(content.encounters.map((encounter) => [encounter.id, encounter]));
  return {
    knownSceneIds: new Set(scenes.keys()),
    beatCounts: new Map(content.scenes.map((scene) => [scene.id, scene.beats.length])),
    validateSession(session) {
      const scene = scenes.get(session.state.currentSceneId);
      if (!scene) return "Save file references an unknown scene.";
      const activeEncounter = session.state.activeEncounter;
      if (activeEncounter) {
        const definition = encounters.get(activeEncounter.encounterId);
        if (!definition || scene.encounterId !== definition.id) {
          return "Save file contains an encounter that does not belong to its current scene.";
        }
        if (session.state.vitality === 0) {
          return "Save file contains an active encounter with no remaining Vitality.";
        }
        if (session.state.encounterOutcomes[activeEncounter.encounterId]) {
          return "Save file contains an encounter that was already resolved.";
        }
        if (activeEncounter.guard > definition.guard || activeEncounter.resolve > definition.resolve) {
          return "Save file contains encounter tracks outside their supported range.";
        }
        if (activeEncounter.round > definition.maximumRounds) {
          return "Save file contains an encounter beyond its maximum round.";
        }
        if (
          activeEncounter.status !== "active"
          || activeEncounter.guard === 0
          || activeEncounter.resolve === 0
        ) {
          return "Save file contains an encounter that should already be resolved.";
        }
        const actionIds = new Set(definition.actions.map((action) => action.id));
        const usedActionIds = activeEncounter.usedActionIds;
        if (
          new Set(usedActionIds).size !== usedActionIds.length
          || usedActionIds.some((actionId) => !actionIds.has(actionId))
        ) {
          return "Save file contains invalid used encounter actions.";
        }
      }
      if (
        !scene.ending
        && !scene.encounterId
        && availableChoices(scene, session.state).length === 0
      ) {
        return "Save file contains no playable route from its current scene.";
      }
      return null;
    },
  };
}
