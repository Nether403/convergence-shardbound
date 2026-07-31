import * as z from "zod";

import type { GameState } from "./state";

export const CONTENT_VERSION = "campaign-1";
export const MAX_SAVE_BYTES = 100_000;

const OriginIdSchema = z.enum(["march", "helix", "briar", "nocturne"]);
const RoleIdSchema = z.enum(["warden", "wayfinder", "witness", "mediator"]);
const AttributesSchema = z.object({
  force: z.number().int().min(0).max(4),
  finesse: z.number().int().min(0).max(4),
  insight: z.number().int().min(0).max(4),
  spirit: z.number().int().min(0).max(4),
});
const PlayerProfileSchema = z.object({
  name: z.string().trim().min(1).max(48),
  pronouns: z.string().trim().min(1).max(32),
  originId: OriginIdSchema,
  roleId: RoleIdSchema,
});
const GameStateSchema = z.object({
  version: z.literal(1),
  currentSceneId: z.string().min(1),
  randomSeed: z.number().int().min(0).max(4_294_967_295),
  rollCount: z.number().int().nonnegative(),
  attributes: AttributesSchema,
  tags: z.array(z.string().min(1)),
  strain: z.number().int().min(0).max(10),
  vitality: z.number().int().min(0).max(4),
  reputation: z.record(z.string(), z.number().int().min(-10).max(10)),
  loyalty: z.record(z.string(), z.number().int().min(-10).max(10)),
  flags: z.record(z.string(), z.boolean()),
  knowledge: z.array(z.string().min(1)),
  promises: z.array(z.string().min(1)),
  inventory: z.array(z.string().min(1)),
  activeEncounter: z.object({
    encounterId: z.string().min(1),
    round: z.number().int().positive(),
    zone: z.enum(["close", "near", "far"]),
    guard: z.number().int().nonnegative(),
    resolve: z.number().int().nonnegative(),
    status: z.enum(["active", "victory-guard", "victory-resolve", "defeated"]),
    usedActionIds: z.array(z.string().min(1)),
    lastCommand: z.string().min(1).nullable().default(null),
  }).nullable().default(null),
  encounterOutcomes: z.record(
    z.string(),
    z.enum(["victory-guard", "victory-resolve", "defeated"]),
  ).default({}),
});
const GameSessionSchema = z.object({
  format: z.literal("shardbound-session"),
  version: z.literal(1),
  contentVersion: z.string().min(1),
  savedAt: z.iso.datetime(),
  playtimeMs: z.number().int().nonnegative(),
  profile: PlayerProfileSchema,
  presentation: z.object({
    screen: z.literal("story"),
    beatIndex: z.number().int().nonnegative(),
  }),
  state: GameStateSchema,
});

export type OriginId = z.infer<typeof OriginIdSchema>;
export type RoleId = z.infer<typeof RoleIdSchema>;
export type PlayerProfile = z.infer<typeof PlayerProfileSchema>;
export type GameSession = z.infer<typeof GameSessionSchema>;

export interface SessionCheckpoint {
  profile: PlayerProfile;
  state: GameState;
  screen: "story";
  beatIndex: number;
  playtimeMs: number;
}

export interface ParseSessionOptions {
  maximumBytes?: number;
  knownSceneIds?: ReadonlySet<string>;
  beatCounts?: ReadonlyMap<string, number>;
  contentVersion?: string;
  validateSession?: (session: GameSession) => string | null;
}

export function createSession(
  checkpoint: SessionCheckpoint,
  savedAt = new Date(),
): GameSession {
  return {
    format: "shardbound-session",
    version: 1,
    contentVersion: CONTENT_VERSION,
    savedAt: savedAt.toISOString(),
    playtimeMs: checkpoint.playtimeMs,
    profile: { ...checkpoint.profile },
    presentation: {
      screen: checkpoint.screen,
      beatIndex: checkpoint.beatIndex,
    },
    state: checkpoint.state,
  };
}

export function serializeSession(session: GameSession): string {
  return JSON.stringify(session);
}

export function parseSessionJson(
  input: string,
  options: ParseSessionOptions = {},
): GameSession {
  const maximumBytes = options.maximumBytes ?? MAX_SAVE_BYTES;
  const size = new TextEncoder().encode(input).byteLength;
  if (size > maximumBytes) {
    throw new Error(`Save file exceeds the ${maximumBytes} byte limit.`);
  }

  let value: unknown;
  try {
    value = JSON.parse(input) as unknown;
  } catch {
    throw new Error("Save file is not valid JSON.");
  }

  const result = GameSessionSchema.safeParse(value);
  if (!result.success) throw new Error("Save file has an unsupported shape.");
  const session = result.data;
  if (session.contentVersion !== (options.contentVersion ?? CONTENT_VERSION)) {
    throw new Error("Save file targets an unsupported content version.");
  }
  if (options.knownSceneIds && !options.knownSceneIds.has(session.state.currentSceneId)) {
    throw new Error("Save file references an unknown scene.");
  }
  const beatCount = options.beatCounts?.get(session.state.currentSceneId);
  if (beatCount !== undefined && session.presentation.beatIndex > beatCount) {
    throw new Error("Save file references an invalid dialogue checkpoint.");
  }
  const validationError = options.validateSession?.(session);
  if (validationError) throw new Error(validationError);
  return session;
}
