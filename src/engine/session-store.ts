import {
  parseSessionJson,
  serializeSession,
  type GameSession,
  type ParseSessionOptions,
} from "./save";

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SaveSlot = 1 | 2 | 3;

export type SlotSummary =
  | { slot: SaveSlot; session: null }
  | {
      slot: SaveSlot;
      session: GameSession;
      savedAt: string;
      sceneId: string;
      playerName: string;
      playtimeMs: number;
    };

const AUTOSAVE_KEY = "shardbound.session.autosave.v1";

function slotKey(slot: SaveSlot): string {
  return `shardbound.session.slot.${slot}.v1`;
}

function validSlot(slot: number): asserts slot is SaveSlot {
  if (slot !== 1 && slot !== 2 && slot !== 3) {
    throw new Error("Save slot must be 1, 2, or 3.");
  }
}

export class SessionStore {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly parseOptions: ParseSessionOptions = {},
  ) {}

  saveAutosave(session: GameSession): void {
    this.storage.setItem(AUTOSAVE_KEY, serializeSession(session));
  }

  loadAutosave(): GameSession | null {
    return this.load(AUTOSAVE_KEY);
  }

  clearAutosave(): void {
    this.storage.removeItem(AUTOSAVE_KEY);
  }

  saveSlot(slot: number, session: GameSession): void {
    validSlot(slot);
    this.storage.setItem(slotKey(slot), serializeSession(session));
  }

  loadSlot(slot: number): GameSession | null {
    validSlot(slot);
    return this.load(slotKey(slot));
  }

  deleteSlot(slot: number): void {
    validSlot(slot);
    this.storage.removeItem(slotKey(slot));
  }

  listSlots(): SlotSummary[] {
    return ([1, 2, 3] as const).map((slot) => {
      const session = this.loadSlot(slot);
      if (!session) return { slot, session: null };
      return {
        slot,
        session,
        savedAt: session.savedAt,
        sceneId: session.state.currentSceneId,
        playerName: session.profile.name,
        playtimeMs: session.playtimeMs,
      };
    });
  }

  private load(key: string): GameSession | null {
    const value = this.storage.getItem(key);
    return value === null ? null : parseSessionJson(value, this.parseOptions);
  }
}
