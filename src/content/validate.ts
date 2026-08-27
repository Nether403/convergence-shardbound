import { authoredBeatRealizations } from "./beats";
import type { Condition, GameContent } from "./schema";

export interface ContentIssue {
  code: string;
  path: string;
  message: string;
}

function duplicateIssues(kind: string, ids: string[]): ContentIssue[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const item of ids) {
    if (seen.has(item)) duplicates.add(item);
    seen.add(item);
  }
  return [...duplicates].map((item) => ({
    code: "duplicate-id",
    path: `${kind}.${item}`,
    message: `Duplicate ${kind} ID: ${item}`,
  }));
}

export function validateContent(content: GameContent): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const imageAssets = new Set(content.imageAssets);
  const audioAssets = new Set(content.audioAssets);
  const worlds = new Set(content.worlds.map((world) => world.id));
  const characters = new Set(content.characters.map((character) => character.id));
  const scenes = new Map(content.scenes.map((scene) => [scene.id, scene]));
  const encounters = new Map(content.encounters.map((encounter) => [encounter.id, encounter]));
  const realizations = content.scenes.flatMap((scene) =>
    scene.beats.flatMap((beat) => authoredBeatRealizations(beat)),
  );

  issues.push(
    ...duplicateIssues("worlds", content.worlds.map((world) => world.id)),
    ...duplicateIssues("characters", content.characters.map((character) => character.id)),
    ...duplicateIssues("scenes", content.scenes.map((scene) => scene.id)),
    ...duplicateIssues("encounters", content.encounters.map((encounter) => encounter.id)),
    ...duplicateIssues("imageAssets", content.imageAssets),
    ...duplicateIssues("audioAssets", content.audioAssets),
    ...duplicateIssues("beatRealizations", realizations.map((realization) => realization.realizationId)),
  );

  const audioUses = new Map<string, string[]>();
  for (const realization of realizations) {
    if (!realization.audioId) continue;
    const uses = audioUses.get(realization.audioId) ?? [];
    uses.push(realization.realizationId);
    audioUses.set(realization.audioId, uses);
  }
  for (const [audioId, uses] of audioUses) {
    if (uses.length < 2) continue;
    issues.push({
      code: "duplicate-audio-use",
      path: `audioUses.${audioId}`,
      message: `Voice clip ${audioId} is used by multiple beat realizations: ${uses.join(", ")}.`,
    });
  }

  function validateCondition(condition: Condition, path: string): void {
    if (condition.type === "encounter-outcome" && !encounters.has(condition.encounterId)) {
      issues.push({
        code: "missing-condition-encounter",
        path: `${path}.${condition.encounterId}`,
        message: `Condition references missing encounter ${condition.encounterId}.`,
      });
    }
  }

  for (const world of content.worlds) {
    if (!imageAssets.has(world.imageId)) {
      issues.push({ code: "missing-image", path: `worlds.${world.id}.imageId`, message: `World ${world.id} references missing image ${world.imageId}.` });
    }
  }
  for (const character of content.characters) {
    if (!imageAssets.has(character.portraitId)) {
      issues.push({ code: "missing-image", path: `characters.${character.id}.portraitId`, message: `Character ${character.id} references missing portrait ${character.portraitId}.` });
    }
  }
  for (const scene of content.scenes) {
    if (!imageAssets.has(scene.imageId)) {
      issues.push({ code: "missing-image", path: `scenes.${scene.id}.imageId`, message: `Scene ${scene.id} references missing image ${scene.imageId}.` });
    }
    for (const worldId of scene.worldIds) {
      if (!worlds.has(worldId)) {
        issues.push({ code: "missing-world", path: `scenes.${scene.id}.worldIds`, message: `Scene ${scene.id} references missing world ${worldId}.` });
      }
    }
    for (const beat of scene.beats) {
      for (const realization of authoredBeatRealizations(beat)) {
        const path = `scenes.${scene.id}.beats.${beat.id}.${realization.realizationId}`;
        if (realization.speakerId !== "narrator" && !characters.has(realization.speakerId)) {
          issues.push({ code: "missing-speaker", path: `${path}.speakerId`, message: `Beat realization ${realization.realizationId} references missing speaker ${realization.speakerId}.` });
        }
        if (!realization.audioId || !audioAssets.has(realization.audioId)) {
          issues.push({ code: "missing-audio", path: `${path}.audioId`, message: `Beat realization ${realization.realizationId} does not reference an available voice clip.` });
        }
      }
      for (const variant of beat.variants ?? []) {
        variant.conditions.forEach((condition, index) =>
          validateCondition(condition, `scenes.${scene.id}.beats.${beat.id}.${variant.id}.conditions.${index}`),
        );
      }
    }
    if (scene.ending && scene.choices.length > 0) {
      issues.push({ code: "ending-has-choices", path: `scenes.${scene.id}.choices`, message: `Ending scene ${scene.id} must not lead to another scene.` });
    }
    if (!scene.ending && !scene.encounterId && scene.choices.length === 0) {
      issues.push({ code: "dead-end", path: `scenes.${scene.id}.choices`, message: `Non-ending scene ${scene.id} has no choices.` });
    }
    if (scene.encounterId && !encounters.has(scene.encounterId)) {
      issues.push({
        code: "missing-encounter",
        path: `scenes.${scene.id}.encounterId`,
        message: `Scene ${scene.id} references missing encounter ${scene.encounterId}.`,
      });
    }
    for (const choice of scene.choices) {
      if (!scenes.has(choice.to)) {
        issues.push({ code: "missing-destination", path: `scenes.${scene.id}.choices.${choice.id}.to`, message: `Choice ${choice.id} references missing scene ${choice.to}.` });
      }
      choice.conditions.forEach((condition, index) =>
        validateCondition(condition, `scenes.${scene.id}.choices.${choice.id}.conditions.${index}`),
      );
    }
  }

  for (const encounter of content.encounters) {
    for (const [outcomeId, outcome] of Object.entries(encounter.outcomes)) {
      if (!scenes.has(outcome.to)) {
        issues.push({
          code: "missing-encounter-destination",
          path: `encounters.${encounter.id}.outcomes.${outcomeId}.to`,
          message: `Encounter ${encounter.id} outcome ${outcomeId} references missing scene ${outcome.to}.`,
        });
      }
    }
    for (const action of encounter.actions) {
      if (action.characterId && !characters.has(action.characterId)) {
        issues.push({
          code: "missing-encounter-character",
          path: `encounters.${encounter.id}.actions.${action.id}.characterId`,
          message: `Encounter action ${action.id} references missing character ${action.characterId}.`,
        });
      }
    }
  }

  if (!scenes.has(content.startSceneId)) {
    issues.push({ code: "missing-start", path: "startSceneId", message: `Start scene ${content.startSceneId} does not exist.` });
    return issues;
  }
  const reachable = new Set<string>();
  const pending = [content.startSceneId];
  while (pending.length > 0) {
    const sceneId = pending.pop();
    if (!sceneId || reachable.has(sceneId)) continue;
    reachable.add(sceneId);
    const scene = scenes.get(sceneId);
    if (!scene) continue;
    for (const choice of scene.choices) pending.push(choice.to);
    const encounter = scene.encounterId ? encounters.get(scene.encounterId) : undefined;
    if (encounter) {
      pending.push(
        encounter.outcomes.guard.to,
        encounter.outcomes.resolve.to,
        encounter.outcomes.defeated.to,
      );
    }
  }
  for (const scene of content.scenes) {
    if (!reachable.has(scene.id)) {
      issues.push({ code: "unreachable-scene", path: `scenes.${scene.id}`, message: `Scene ${scene.id} is unreachable from ${content.startSceneId}.` });
    }
  }
  return issues;
}
