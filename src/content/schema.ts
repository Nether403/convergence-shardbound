import * as z from "zod";

const id = z.string().regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/);

export const EndingSchema = z.enum(["severance", "confluence", "crowned-engine", "silence", "living-weave"]);
export const ZoneSchema = z.enum(["close", "near", "far"]);
export const EffectSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("adjust-strain"), amount: z.number().int().min(-10).max(10) }),
  z.object({ type: z.literal("adjust-reputation"), factionId: id, amount: z.number().int().min(-5).max(5) }),
  z.object({ type: z.literal("adjust-loyalty"), characterId: id, amount: z.number().int().min(-5).max(5) }),
  z.object({ type: z.literal("add-knowledge"), knowledgeId: id }),
  z.object({ type: z.literal("add-promise"), promiseId: id }),
  z.object({ type: z.literal("remove-promise"), promiseId: id }),
  z.object({ type: z.literal("add-tag"), tagId: id }),
  z.object({ type: z.literal("set-flag"), flagId: id, value: z.boolean() }),
  z.object({ type: z.literal("damage"), amount: z.number().int().positive().max(4) }),
  z.object({ type: z.literal("heal"), amount: z.number().int().positive().max(4) }),
]);
export const ConditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("flag"), flagId: id, value: z.boolean() }),
  z.object({ type: z.literal("knowledge"), knowledgeId: id }),
  z.object({ type: z.literal("promise"), promiseId: id }),
  z.object({ type: z.literal("strain-at-least"), value: z.number().int().min(0).max(10) }),
  z.object({ type: z.literal("strain-at-most"), value: z.number().int().min(0).max(10) }),
  z.object({ type: z.literal("reputation-at-least"), factionId: id, value: z.number().int().min(-10).max(10) }),
  z.object({ type: z.literal("loyalty-at-least"), characterId: id, value: z.number().int().min(-10).max(10) }),
  z.object({ type: z.literal("tag"), tagId: id }),
  z.object({ type: z.literal("vitality-at-least"), value: z.number().int().min(0).max(4) }),
  z.object({ type: z.literal("vitality-at-most"), value: z.number().int().min(0).max(4) }),
  z.object({
    type: z.literal("encounter-outcome"),
    encounterId: id,
    outcome: z.enum(["victory-guard", "victory-resolve", "defeated"]),
  }),
]);
export const CheckSchema = z.object({
  attribute: z.enum(["force", "finesse", "insight", "spirit"]),
  difficulty: z.union([z.literal(10), z.literal(14), z.literal(18), z.literal(22)]),
  tag: id.optional(),
  successEffects: z.array(EffectSchema).default([]),
  failureEffects: z.array(EffectSchema).min(1),
});
export const ChoiceSchema = z.object({
  id,
  label: z.string().min(1).max(180),
  to: id,
  conditions: z.array(ConditionSchema).default([]),
  effects: z.array(EffectSchema).default([]),
  check: CheckSchema.optional(),
});
export const BeatVariantSchema = z.object({
  id,
  speakerId: id,
  text: z.string().min(1),
  spokenText: z.string().min(1).optional(),
  audioId: id,
  conditions: z.array(ConditionSchema).min(1),
});
export const BeatSchema = z.object({
  id,
  speakerId: id,
  text: z.string().min(1),
  spokenText: z.string().min(1).optional(),
  audioId: id.optional(),
  variants: z.array(BeatVariantSchema).optional(),
});
export const SceneSchema = z.object({
  id,
  chapterId: id,
  title: z.string().min(1),
  worldIds: z.array(id).min(1),
  imageId: id,
  beats: z.array(BeatSchema),
  choices: z.array(ChoiceSchema),
  encounterId: id.optional(),
  ending: EndingSchema.optional(),
});
export const ThreatIntentSchema = z.object({
  id,
  telegraph: z.string().min(1),
  targetZones: z.array(ZoneSchema).min(1),
  damage: z.number().int().min(0).max(4),
  strain: z.number().int().min(0).max(3),
});
export const EncounterActionSchema = z.object({
  id,
  label: z.string().min(1),
  description: z.string().min(1),
  type: z.enum(["invoke-law", "assist"]),
  track: z.enum(["guard", "resolve"]),
  amount: z.number().int().min(1).max(4),
  strain: z.number().int().min(0).max(3).default(0),
  characterId: id.optional(),
  minimumLoyalty: z.number().int().min(-10).max(10).default(-10),
  once: z.boolean().default(true),
});
export const EncounterOutcomeSchema = z.object({
  to: id,
  summary: z.string().min(1),
  effects: z.array(EffectSchema).default([]),
});
export const EncounterDefinitionSchema = z.object({
  id,
  name: z.string().min(1),
  description: z.string().min(1),
  startingZone: ZoneSchema,
  guard: z.number().int().min(1).max(12),
  resolve: z.number().int().min(1).max(12),
  maximumRounds: z.number().int().min(2).max(20).default(12),
  intents: z.array(ThreatIntentSchema).min(1),
  actions: z.array(EncounterActionSchema).default([]),
  outcomes: z.object({
    guard: EncounterOutcomeSchema,
    resolve: EncounterOutcomeSchema,
    defeated: EncounterOutcomeSchema,
  }),
});
export const WorldSchema = z.object({ id, name: z.string().min(1), genre: id, imageId: id, laws: z.array(z.string().min(1)).min(1) });
export const CharacterSchema = z.object({
  id,
  name: z.string().min(1),
  kind: z.enum(["player-avatar", "companion", "faction-leader", "nexus", "regional"]),
  portraitId: id,
  voiceModel: id.optional(),
});
export const GameContentSchema = z.object({
  startSceneId: id,
  imageAssets: z.array(id),
  audioAssets: z.array(id),
  worlds: z.array(WorldSchema).min(1),
  characters: z.array(CharacterSchema),
  scenes: z.array(SceneSchema).min(1),
  encounters: z.array(EncounterDefinitionSchema).default([]),
});

export type Effect = z.infer<typeof EffectSchema>;
export type Ending = z.infer<typeof EndingSchema>;
export type Condition = z.infer<typeof ConditionSchema>;
export type Check = z.infer<typeof CheckSchema>;
export type Choice = z.infer<typeof ChoiceSchema>;
export type BeatVariant = z.infer<typeof BeatVariantSchema>;
export type Beat = z.infer<typeof BeatSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type ThreatIntent = z.infer<typeof ThreatIntentSchema>;
export type EncounterActionDefinition = z.infer<typeof EncounterActionSchema>;
export type EncounterOutcome = z.infer<typeof EncounterOutcomeSchema>;
export type EncounterDefinition = z.infer<typeof EncounterDefinitionSchema>;
export type World = z.infer<typeof WorldSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type GameContent = z.infer<typeof GameContentSchema>;
