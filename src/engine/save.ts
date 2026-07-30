import * as z from "zod";

import type { GameState } from "./state";

const AttributesSchema = z.object({
  force: z.number().int().min(0).max(3),
  finesse: z.number().int().min(0).max(3),
  insight: z.number().int().min(0).max(3),
  spirit: z.number().int().min(0).max(3),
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
});

const SaveFileSchema = z.object({
  format: z.literal("shardbound-save"),
  version: z.literal(1),
  savedAt: z.iso.datetime(),
  state: GameStateSchema,
});

export interface SaveFile {
  format: "shardbound-save";
  version: 1;
  savedAt: string;
  state: GameState;
}

export function createSave(state: GameState, savedAt = new Date()): SaveFile {
  return {
    format: "shardbound-save",
    version: 1,
    savedAt: savedAt.toISOString(),
    state,
  };
}

export function serializeSave(save: SaveFile): string {
  return JSON.stringify(save);
}

export function parseSaveJson(input: string, maximumBytes = 100_000): SaveFile {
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

  const result = SaveFileSchema.safeParse(value);
  if (!result.success) {
    throw new Error("Save file has an unsupported shape.");
  }

  return result.data;
}
