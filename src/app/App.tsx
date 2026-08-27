import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";

import {
  AudioController,
  DEFAULT_AUDIO_SETTINGS,
  type AudioSettings,
} from "../audio/audio-controller";
import { fullContent } from "../content/full-content";
import type { Choice } from "../content/schema";
import { buildDossier } from "../domain/dossier";
import { buildEndingRecap } from "../domain/ending-recap";
import type { CheckResult } from "../engine/checks";
import {
  availableSpecialActions,
  currentIntent,
  resolveEncounterCommand,
  startEncounter,
  type EncounterCommand,
} from "../engine/encounter";
import {
  createSession,
  MAX_SAVE_BYTES,
  parseSessionJson,
  serializeSession,
  type GameSession,
  type OriginId,
  type PlayerProfile,
  type RoleId,
} from "../engine/save";
import { createCampaignParseOptions } from "../engine/session-validation";
import {
  SessionStore,
  type SlotSummary,
} from "../engine/session-store";
import {
  availableChoices,
  choose,
  resolveSceneBeats,
  type ResolvedBeat,
} from "../engine/story";
import {
  createInitialState,
  type Attribute,
  type Attributes,
  type GameState,
} from "../engine/state";
import { DossierOverlay } from "./DossierOverlay";
import { EndingRecord } from "./EndingRecord";
import { IntroOverlay } from "./IntroOverlay";
import { sceneCinematics, type CinematicDefinition } from "./cinematics";
import "./app.css";

type Screen = "title" | "origin" | "identity" | "story";
export type { OriginId, RoleId } from "../engine/save";

interface OriginDefinition {
  id: OriginId;
  worldId: string;
  index: string;
  archiveMark: string;
  affinity: Attribute;
  description: string;
  fieldNote: string;
  tags: string[];
}

interface RoleDefinition {
  id: RoleId;
  name: string;
  attribute: Attribute;
  description: string;
  tags: string[];
}

interface CheckNotice {
  result: CheckResult;
  attribute: Attribute;
  difficulty: number;
}

function EncounterTrack({
  label,
  value,
  maximum,
}: {
  label: string;
  value: number;
  maximum: number;
}) {
  return (
    <div
      className={`encounter-track encounter-track--${label.toLowerCase()}`}
      role="meter"
      aria-label={`${label} ${value} of ${maximum}`}
      aria-valuemin={0}
      aria-valuemax={maximum}
      aria-valuenow={value}
    >
      <span>{label}</span>
      <i><b style={{ width: `${(value / maximum) * 100}%` }} /></i>
      <strong>{value}</strong>
    </div>
  );
}

function EncounterPanel({
  definition,
  state,
  onBegin,
  onCommand,
}: {
  definition: (typeof fullContent.encounters)[number];
  state: GameState;
  onBegin: () => void;
  onCommand: (command: EncounterCommand) => void;
}) {
  const encounter = state.activeEncounter;
  if (!encounter) {
    return (
      <section className="encounter-briefing" aria-labelledby="encounter-title">
        <p className="eyebrow">Confrontation</p>
        <h2 id="encounter-title">{definition.name}</h2>
        <p>{definition.description}</p>
        <button type="button" onClick={onBegin}>Begin confrontation</button>
      </section>
    );
  }
  const intent = currentIntent(definition, encounter);
  const specials = availableSpecialActions(definition, state);
  return (
    <section className="encounter-panel" aria-labelledby="encounter-title">
      <header>
        <div>
          <p className="eyebrow">
            Round {encounter.round} of {definition.maximumRounds} / {encounter.zone} zone
          </p>
          <h2 id="encounter-title">{definition.name}</h2>
        </div>
        <div className="encounter-tracks" aria-label="Threat condition">
          <EncounterTrack label="Guard" value={encounter.guard} maximum={definition.guard} />
          <EncounterTrack label="Resolve" value={encounter.resolve} maximum={definition.resolve} />
        </div>
      </header>
      <div className="intent-card" role="status" aria-live="polite">
        <span>Telegraphed intent</span>
        <p>{intent.telegraph}</p>
        <small>
          Targets {intent.targetZones.join(" and ")} / {intent.damage} Vitality / {intent.strain} Strain
        </small>
      </div>
      <div className="zone-controls" role="group" aria-label="Choose zone">
        {(["close", "near", "far"] as const).map((zone) => (
          <button
            key={zone}
            type="button"
            aria-pressed={encounter.zone === zone}
            disabled={encounter.zone === zone}
            onClick={() => onCommand(`move-${zone}`)}
          >
            {zone} zone
          </button>
        ))}
      </div>
      <div className="encounter-actions" role="group" aria-label="Encounter actions">
        <button type="button" onClick={() => onCommand("strike")}>
          <strong>Strike through the Guard</strong>
          <small>Force / lowers Guard</small>
        </button>
        <button type="button" onClick={() => onCommand("reason")}>
          <strong>Reason through the contradiction</strong>
          <small>Insight or Spirit / lowers Resolve</small>
        </button>
        <button
          type="button"
          disabled={encounter.lastCommand === "defend"}
          onClick={() => onCommand("defend")}
        >
          <strong>Defend against the intent</strong>
          <small>
            {encounter.lastCommand === "defend"
              ? "Cannot defend on consecutive rounds"
              : "Prevents this round's harm"}
          </small>
        </button>
        {specials.map((action) => (
          <button key={action.id} type="button" onClick={() => onCommand(action.id)}>
            <strong>{action.label}</strong>
            <small>{action.description}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

const INITIAL_RANDOM_SEED = 0x53484152;
const AUDIO_SETTINGS_KEY = "shardbound.audio.v1";
const SESSION_PARSE_OPTIONS = createCampaignParseOptions(fullContent);

function createBrowserSessionStore(): SessionStore | null {
  try {
    return new SessionStore(window.localStorage, SESSION_PARSE_OPTIONS);
  } catch {
    return null;
  }
}

function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(
      typeof reader.result === "string" ? reader.result : "",
    ));
    reader.addEventListener("error", () => reject(new Error("Save file could not be read.")));
    reader.readAsText(file);
  });
}

function clampVolume(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function loadAudioSettings(): AudioSettings {
  if (typeof window === "undefined") return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const stored = JSON.parse(window.localStorage.getItem(AUDIO_SETTINGS_KEY) ?? "null") as unknown;
    if (!stored || typeof stored !== "object") return { ...DEFAULT_AUDIO_SETTINGS };
    const value = stored as Record<string, unknown>;
    return {
      voiceEnabled: typeof value.voiceEnabled === "boolean" ? value.voiceEnabled : true,
      autoplay: typeof value.autoplay === "boolean" ? value.autoplay : true,
      sfxEnabled: typeof value.sfxEnabled === "boolean" ? value.sfxEnabled : true,
      voiceVolume: clampVolume(typeof value.voiceVolume === "number" ? value.voiceVolume : 0.85),
      sfxVolume: clampVolume(typeof value.sfxVolume === "number" ? value.sfxVolume : 0.65),
      ambienceVolume: clampVolume(
        typeof value.ambienceVolume === "number" ? value.ambienceVolume : 0.35,
      ),
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

function ambienceForWorlds(worldIds: string[]): string {
  if (worldIds.includes("world.nexus")) return "ambience-nexus";
  if (worldIds.includes("world.briarwild")) return "ambience-briar";
  if (worldIds.includes("world.hollow-nocturne")) return "ambience-nocturne";
  if (worldIds.includes("world.helix-reach")) return "ambience-helix";
  return "ambience-march";
}

export const ORIGINS: readonly OriginDefinition[] = [
  {
    id: "march",
    worldId: "world.crowned-march",
    index: "01",
    archiveMark: "CM / OATH",
    affinity: "force",
    description: "A kingdom where spoken names fasten to the world and every oath leaves weight behind.",
    fieldNote: "Raised beneath heraldry, siege bells, and promises that can draw blood.",
    tags: ["tag.emberwake-born", "tag.oathwise"],
  },
  {
    id: "helix",
    worldId: "world.helix-reach",
    index: "02",
    archiveMark: "HR / SIGNAL",
    affinity: "insight",
    description: "A far system of instrument light, synthetic minds, and realities fixed by observation.",
    fieldNote: "Trained to find the interface hiding beneath every impossible effect.",
    tags: ["tag.helix-trained", "tag.systems-hand"],
  },
  {
    id: "briar",
    worldId: "world.briarwild",
    index: "03",
    archiveMark: "BW / DEBT",
    affinity: "spirit",
    description: "A living tale where the third attempt is true and no gift arrives without a debt.",
    fieldNote: "You know that a road, a name, and an offered kindness can all have teeth.",
    tags: ["tag.briarwise", "tag.name-bearer"],
  },
  {
    id: "nocturne",
    worldId: "world.hollow-nocturne",
    index: "04",
    archiveMark: "HN / VIGIL",
    affinity: "finesse",
    description: "A dark modern hollow where attention feeds the hunter and safety always names a cost.",
    fieldNote: "Survival taught you when to look away, when to run, and when to bear witness.",
    tags: ["tag.horror-steeled", "tag.infiltrator"],
  },
] as const;

export const ROLES: readonly RoleDefinition[] = [
  {
    id: "warden",
    name: "Warden",
    attribute: "force",
    description: "Stand between the collision and those it would rewrite.",
    tags: ["tag.vanguard", "tag.lawkeeper"],
  },
  {
    id: "wayfinder",
    name: "Wayfinder",
    attribute: "finesse",
    description: "Find the narrow route through laws that refuse to agree.",
    tags: ["tag.quick-handed"],
  },
  {
    id: "witness",
    name: "Witness",
    attribute: "insight",
    description: "Read the record others edit, bury, or mistake for prophecy.",
    tags: ["tag.archive-reader", "tag.signal-reader"],
  },
  {
    id: "mediator",
    name: "Mediator",
    attribute: "spirit",
    description: "Keep incompatible truths in one room long enough to answer.",
    tags: ["tag.commanding"],
  },
] as const;

function originById(originId: OriginId): OriginDefinition {
  const origin = ORIGINS.find((item) => item.id === originId);
  if (!origin) throw new Error(`Unknown origin: ${originId}`);
  return origin;
}

function roleById(roleId: RoleId): RoleDefinition {
  const role = ROLES.find((item) => item.id === roleId);
  if (!role) throw new Error(`Unknown role: ${roleId}`);
  return role;
}

function worldById(worldId: string) {
  return fullContent.worlds.find((world) => world.id === worldId);
}

export function createAnchorState(originId: OriginId, roleId: RoleId): GameState {
  const origin = originById(originId);
  const role = roleById(roleId);
  const attributes: Attributes = { force: 1, finesse: 1, insight: 1, spirit: 1 };
  attributes[origin.affinity] += 1;
  attributes[role.attribute] += 2;

  return createInitialState({
    currentSceneId: fullContent.startSceneId,
    seed: INITIAL_RANDOM_SEED,
    attributes,
    tags: [...origin.tags, ...role.tags],
  });
}

function displaySpeaker(speakerId: string, profile: PlayerProfile): string {
  if (speakerId === "narrator") return "Collision archive";
  if (speakerId.startsWith("character.avatar-")) return profile.name;
  return fullContent.characters.find((character) => character.id === speakerId)?.name ?? speakerId;
}

function speakerPortraitId(speakerId: string, profile: PlayerProfile): string | null {
  const characterId = speakerId.startsWith("character.avatar-")
    ? `character.avatar-${profile.originId}`
    : speakerId;
  return fullContent.characters.find((character) => character.id === characterId)?.portraitId ?? null;
}

function playerPortraitId(profile: PlayerProfile): string {
  return speakerPortraitId(`character.avatar-${profile.originId}`, profile)
    ?? `image.portrait.avatar-${profile.originId}`;
}

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function ResourceTrack({
  label,
  value,
  maximum,
  tone,
}: {
  label: string;
  value: number;
  maximum: number;
  tone: "vitality" | "strain";
}) {
  return (
    <div
      className={`resource-track resource-track--${tone}`}
      role="meter"
      aria-label={`${label} ${value} of ${maximum}`}
      aria-valuemin={0}
      aria-valuemax={maximum}
      aria-valuenow={value}
    >
      <span className="resource-label">{label}</span>
      <span className="resource-cells" aria-hidden="true">
        {Array.from({ length: maximum }, (_, index) => (
          <i key={index} className={index < value ? "is-filled" : ""} />
        ))}
      </span>
      <strong>{String(value).padStart(2, "0")}</strong>
    </div>
  );
}

function AudioSettingsPanel({
  settings,
  onChange,
}: {
  settings: AudioSettings;
  onChange: (settings: Partial<AudioSettings>) => void;
}) {
  return (
    <div className="audio-docket" aria-label="Audio controls">
      <button
        type="button"
        aria-pressed={!settings.voiceEnabled}
        onClick={() => onChange({ voiceEnabled: !settings.voiceEnabled })}
      >
        {settings.voiceEnabled ? "Mute voices" : "Enable voices"}
      </button>
      <button
        type="button"
        aria-pressed={!settings.sfxEnabled}
        onClick={() => onChange({ sfxEnabled: !settings.sfxEnabled })}
      >
        {settings.sfxEnabled ? "Mute effects" : "Enable effects"}
      </button>
      <details>
        <summary>Mix</summary>
        <div className="audio-mix-panel">
          <label>
            <span>Autoplay voice</span>
            <input
              type="checkbox"
              checked={settings.autoplay}
              onChange={(event) => onChange({ autoplay: event.target.checked })}
            />
          </label>
          <label>
            <span>Voice volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.voiceVolume}
              onChange={(event) => onChange({ voiceVolume: Number(event.target.value) })}
            />
          </label>
          <label>
            <span>Effects volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.sfxVolume}
              onChange={(event) => onChange({ sfxVolume: Number(event.target.value) })}
            />
          </label>
          <label>
            <span>Ambience volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.ambienceVolume}
              onChange={(event) => onChange({ ambienceVolume: Number(event.target.value) })}
            />
          </label>
        </div>
      </details>
    </div>
  );
}

function TitleScreen({
  headingRef,
  autosave,
  onBegin,
  onWatchIntro,
  onContinue,
  onManageSaves,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  autosave: GameSession | null;
  onBegin: () => void;
  onWatchIntro: () => void;
  onContinue: () => void;
  onManageSaves: () => void;
}) {
  return (
    <main className="title-screen">
      <div className="paper-noise" aria-hidden="true" />
      <div className="title-atlas" aria-hidden="true">
        <span className="atlas-axis atlas-axis--horizontal" />
        <span className="atlas-axis atlas-axis--vertical" />
        {ORIGINS.map((origin) => (
          <div className={`atlas-node atlas-node--${origin.id}`} key={origin.id}>
            <i />
            <span>{origin.archiveMark}</span>
          </div>
        ))}
      </div>

      <header className="title-folio">
        <span>CONVERGENCE ARCHIVE</span>
        <span>FIELD COPY / 01</span>
      </header>

      <section className="title-lockup" aria-labelledby="game-title">
        <p className="eyebrow">An illustrated collision record</p>
        <h1 id="game-title" ref={headingRef} tabIndex={-1} aria-label="Shardbound: The Convergence">
          <span>Shard</span>
          <span>bound</span>
          <small>The Convergence</small>
        </h1>
        <p className="title-deck">
          Four realities disagree about how existence works. You are one of the few people they all remember.
        </p>
        <button className="primary-action primary-action--light" onClick={onBegin}>
          <span>Open the collision atlas</span>
          <b aria-hidden="true">01</b>
        </button>
        <div className="title-session-actions">
          <button type="button" onClick={onWatchIntro}>Watch opening signal</button>
          {autosave && (
            <button type="button" onClick={onContinue}>
              Continue {autosave.profile.name}
              <small>{fullContent.scenes.find((scene) => scene.id === autosave.state.currentSceneId)?.title}</small>
            </button>
          )}
          <button type="button" onClick={onManageSaves}>Manage saves</button>
        </div>
      </section>

      <aside className="title-marginalia" aria-label="Archive premise">
        <p>FILED UNDER</p>
        <strong>Oaths / signals / debts / hunger</strong>
        <span>When worlds collide, their rules collide too.</span>
      </aside>

      <footer className="title-footer">
        <span>AXIS ENGINE: FRACTURED</span>
        <span>NO ACCOUNT / LOCAL RECORD</span>
      </footer>
    </main>
  );
}

function OriginScreen({
  headingRef,
  selectedOrigin,
  onSelect,
  onBack,
  onContinue,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  selectedOrigin: OriginId | null;
  onSelect: (originId: OriginId) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <main className="setup-screen setup-screen--origins">
      <div className="paper-noise" aria-hidden="true" />
      <header className="setup-header">
        <button className="text-action" onClick={onBack}>Back to title</button>
        <p>ANCHOR INTAKE <span>01 / 02</span></p>
      </header>

      <section className="setup-intro">
        <p className="eyebrow">Point of first memory</p>
        <h1 ref={headingRef} tabIndex={-1}>Choose your origin</h1>
        <p>Your first world shapes the skills and laws you carry into every collision.</p>
      </section>

      <div className="origin-grid" role="group" aria-label="Available origins">
        {ORIGINS.map((origin) => {
          const world = worldById(origin.worldId);
          const selected = selectedOrigin === origin.id;
          return (
            <button
              className={`origin-card origin-card--${origin.id}${selected ? " is-selected" : ""}`}
              key={origin.id}
              aria-pressed={selected}
              onClick={() => onSelect(origin.id)}
            >
              <span className="origin-index">{origin.index}</span>
              <span className="origin-mark">{origin.archiveMark}</span>
              <strong>{world?.name ?? origin.worldId}</strong>
              <span className="origin-genre">{world?.genre.replace("genre.", "") ?? "unknown record"}</span>
              <span className="origin-description">{origin.description}</span>
              <span className="origin-laws">
                {(world?.laws ?? []).map((law) => <i key={law}>{law}</i>)}
              </span>
              <span className="origin-note">{origin.fieldNote}</span>
            </button>
          );
        })}
      </div>

      <footer className="setup-footer">
        <p aria-live="polite">
          {selectedOrigin
            ? `${worldById(originById(selectedOrigin).worldId)?.name ?? "Origin"} entered into the record.`
            : "Select one origin to continue."}
        </p>
        <button className="primary-action" disabled={!selectedOrigin} onClick={onContinue}>
          <span>Continue to identity</span>
          <b aria-hidden="true">02</b>
        </button>
      </footer>
    </main>
  );
}

function IdentityScreen({
  headingRef,
  selectedOrigin,
  name,
  pronouns,
  selectedRole,
  onNameChange,
  onPronounsChange,
  onRoleSelect,
  onBack,
  onSubmit,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  selectedOrigin: OriginId;
  name: string;
  pronouns: string;
  selectedRole: RoleId | null;
  onNameChange: (value: string) => void;
  onPronounsChange: (value: string) => void;
  onRoleSelect: (roleId: RoleId) => void;
  onBack: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const origin = originById(selectedOrigin);
  const world = worldById(origin.worldId);
  const isComplete = Boolean(name.trim() && pronouns.trim() && selectedRole);

  return (
    <main className="setup-screen setup-screen--identity">
      <div className="paper-noise" aria-hidden="true" />
      <header className="setup-header">
        <button className="text-action" onClick={onBack}>Back to origins</button>
        <p>ANCHOR INTAKE <span>02 / 02</span></p>
      </header>

      <form className="identity-form" onSubmit={onSubmit}>
        <section className="identity-copy">
          <p className="eyebrow">The person between versions</p>
          <h1 ref={headingRef} tabIndex={-1}>Name the Anchor</h1>
          <p>
            The archive accepts contradiction. Record the name and language that should remain yours when a world remembers differently.
          </p>

          <div className="identity-fields">
            <label htmlFor="anchor-name">
              <span>Anchor name</span>
              <input
                id="anchor-name"
                name="anchor-name"
                autoComplete="name"
                maxLength={48}
                required
                value={name}
                onChange={(event) => onNameChange(event.target.value)}
              />
            </label>
            <label htmlFor="anchor-pronouns">
              <span>Pronouns</span>
              <input
                id="anchor-pronouns"
                name="anchor-pronouns"
                autoComplete="off"
                maxLength={32}
                placeholder="they / them"
                required
                value={pronouns}
                onChange={(event) => onPronounsChange(event.target.value)}
              />
            </label>
          </div>

          <aside className="origin-docket" aria-label="Selected origin">
            <span>{origin.archiveMark}</span>
            <strong>{world?.name ?? origin.worldId}</strong>
            <small>{world?.laws.join(" / ")}</small>
          </aside>
        </section>

        <fieldset className="role-fieldset">
          <legend><span>Operational role</span> What do the others trust you to do?</legend>
          <div className="role-grid">
            {ROLES.map((role, index) => {
              const selected = selectedRole === role.id;
              return (
                <button
                  type="button"
                  className={selected ? "is-selected" : ""}
                  key={role.id}
                  aria-pressed={selected}
                  onClick={() => onRoleSelect(role.id)}
                >
                  <span>0{index + 1} / {role.attribute.toUpperCase()}</span>
                  <strong>{role.name}</strong>
                  <small>{role.description}</small>
                </button>
              );
            })}
          </div>
          <button className="primary-action identity-submit" type="submit" disabled={!isComplete}>
            <span>Begin the record</span>
            <b aria-hidden="true">GO</b>
          </button>
        </fieldset>
      </form>
    </main>
  );
}

function StoryScreen({
  headingRef,
  profile,
  state,
  beats,
  beatIndex,
  checkNotice,
  encounterNotice,
  audioSettings,
  onAudioSettingsChange,
  onReplayVoice,
  onPauseVoice,
  onOpenSaveManager,
  onOpenDossier,
  cinematic,
  onOpenCinematic,
  onBeginEncounter,
  onEncounterCommand,
  onContinue,
  onChoose,
  onBeginNewAnchor,
  onReturnToTitle,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  profile: PlayerProfile;
  state: GameState;
  beats: readonly ResolvedBeat[];
  beatIndex: number;
  checkNotice: CheckNotice | null;
  encounterNotice: string;
  audioSettings: AudioSettings;
  onAudioSettingsChange: (settings: Partial<AudioSettings>) => void;
  onReplayVoice: () => void;
  onPauseVoice: () => void;
  onOpenSaveManager: () => void;
  onOpenDossier: () => void;
  cinematic: CinematicDefinition | undefined;
  onOpenCinematic: () => void;
  onBeginEncounter: () => void;
  onEncounterCommand: (command: EncounterCommand) => void;
  onContinue: () => void;
  onChoose: (choice: Choice) => void;
  onBeginNewAnchor: () => void;
  onReturnToTitle: () => void;
}) {
  const scene = fullContent.scenes.find((item) => item.id === state.currentSceneId);
  if (!scene) {
    return (
      <main className="record-error">
        <h1 ref={headingRef} tabIndex={-1}>Record unavailable</h1>
        <p>The archive could not locate scene <code>{state.currentSceneId}</code>.</p>
        <button onClick={onReturnToTitle}>Return to title</button>
      </main>
    );
  }

  const origin = originById(profile.originId);
  const role = roleById(profile.roleId);
  const worlds = scene.worldIds.flatMap((worldId) => {
    const world = worldById(worldId);
    return world ? [world] : [];
  });
  const beat = beats[beatIndex];
  const previousBeats = beats.slice(0, beatIndex);
  const choices = availableChoices(scene, state);
  const encounterDefinition = scene.encounterId
    ? fullContent.encounters.find((encounter) => encounter.id === scene.encounterId)
    : undefined;
  const sceneNumber = Math.max(1, fullContent.scenes.findIndex((item) => item.id === scene.id) + 1);
  const dossier = buildDossier(profile, state);
  const currentSpeakerPortraitId = beat ? speakerPortraitId(beat.speakerId, profile) : null;

  return (
    <main className="story-screen">
      <header className="story-header">
        <button className="story-brand" onClick={onReturnToTitle} aria-label="Return to title">
          <span>SHARDBOUND</span>
          <small>collision atlas</small>
        </button>
        <div className="player-docket">
          <img
            src={`/assets/images/${playerPortraitId(profile)}.webp`}
            alt={`${profile.name} origin portrait`}
          />
          <div>
            <span className="player-name">{profile.name}</span>
            <small>{profile.pronouns} / {worldById(origin.worldId)?.name} / {role.name}</small>
          </div>
        </div>
        <div className="story-record-actions">
          <button className="session-button" type="button" onClick={onOpenDossier}>
            Open Anchor dossier
          </button>
          <button className="session-button" type="button" onClick={onOpenSaveManager}>
            Open save manager
          </button>
        </div>
        <AudioSettingsPanel settings={audioSettings} onChange={onAudioSettingsChange} />
        <div className="story-resources" role="group" aria-label="Anchor status">
          <ResourceTrack label="Vitality" value={state.vitality} maximum={4} tone="vitality" />
          <ResourceTrack label="Strain" value={state.strain} maximum={10} tone="strain" />
        </div>
      </header>

      <section className="scene-plate" aria-labelledby="scene-title">
        <div className="scene-illustration">
          <div className="illustration-fallback" aria-hidden="true">
            <i /><i /><i />
            <span>IMAGE RECORD / {String(sceneNumber).padStart(2, "0")}</span>
          </div>
          <img
            src={`/assets/images/${scene.imageId}.webp`}
            alt={`Illustration for ${scene.title}`}
            onError={(event) => event.currentTarget.classList.add("is-missing")}
          />
          <div className="image-registration" aria-hidden="true">
            <span>+</span><span>+</span><span>+</span><span>+</span>
          </div>
          <div className="scene-coordinate">
            <span>{scene.chapterId.toUpperCase()} / {String(sceneNumber).padStart(2, "0")}</span>
            <small>{scene.imageId}</small>
          </div>
          <div className="world-stamps" role="group" aria-label="Active worlds">
            {worlds.map((world) => <span key={world.id}>{world.name}</span>)}
          </div>
        </div>

        <article className="scene-record">
          <header className="scene-heading">
            <div>
              <p className="eyebrow">{scene.chapterId} record / {String(sceneNumber).padStart(2, "0")}</p>
              <h1 id="scene-title" ref={headingRef} tabIndex={-1}>{scene.title}</h1>
            </div>
            <div className="collision-key" role="group" aria-label={`${worlds.length} active world laws`}>
              <span>{String(worlds.length).padStart(2, "0")}</span>
              <small>ACTIVE<br />REALITIES</small>
            </div>
          </header>

          <div className="law-strip" role="group" aria-label="Active world laws">
            {worlds.flatMap((world) => world.laws.map((law) => (
              <span key={`${world.id}-${law}`}><i />{law}</span>
            )))}
          </div>

          {cinematic && (
            <button className="scene-cinematic-action" type="button" onClick={onOpenCinematic}>
              <span>Companion motion record</span>
              <strong>Watch {cinematic.title}</strong>
              <small>{cinematic.duration.toFixed(0)} seconds / captioned / optional</small>
            </button>
          )}

          {checkNotice && (
            <output className={`check-result check-result--${checkNotice.result.outcome}`} aria-live="polite">
              <span>CHECK RESOLVED / {checkNotice.attribute.toUpperCase()} {checkNotice.difficulty}</span>
              <strong>{checkNotice.result.outcome}</strong>
              <dl>
                <div><dt>Die</dt><dd>{checkNotice.result.die}</dd></div>
                <div><dt>Total</dt><dd>{checkNotice.result.total}</dd></div>
                <div><dt>Tag</dt><dd>{checkNotice.result.tagBonus > 0 ? `+${checkNotice.result.tagBonus}` : "--"}</dd></div>
              </dl>
              {checkNotice.result.twist && <small>{titleCase(checkNotice.result.twist)} entered the record.</small>}
            </output>
          )}
          {encounterNotice && (
            <output className="encounter-notice" aria-live="polite">{encounterNotice}</output>
          )}

          <section className="dialogue-ledger" aria-label="Scene dialogue" aria-live="polite">
            {previousBeats.length > 0 && (
              <ol className="dialogue-history" aria-label="Previous dialogue" tabIndex={0}>
                {previousBeats.map((previousBeat) => (
                  <li key={previousBeat.id}>
                    <span>{displaySpeaker(previousBeat.speakerId, profile)}</span>
                    <p>{previousBeat.text}</p>
                  </li>
                ))}
              </ol>
            )}

            {beat ? (
              <div
                className={`current-beat${currentSpeakerPortraitId ? " current-beat--with-portrait" : ""}`}
                key={beat.id}
              >
                {currentSpeakerPortraitId && (
                  <figure className="speaker-portrait">
                    <img
                      src={`/assets/images/${currentSpeakerPortraitId}.webp`}
                      alt={`${displaySpeaker(beat.speakerId, profile)} portrait`}
                    />
                    <figcaption>Current witness</figcaption>
                  </figure>
                )}
                <div className="current-beat-copy">
                  <div className="speaker-line">
                    <span>{displaySpeaker(beat.speakerId, profile)}</span>
                    <small>{String(beatIndex + 1).padStart(2, "0")} / {String(beats.length).padStart(2, "0")}</small>
                  </div>
                  <p>{beat.text}</p>
                  <div className="beat-actions">
                    <div className="voice-actions" role="group" aria-label="Voice line playback">
                      <button type="button" onClick={onReplayVoice}>Replay voice line</button>
                      <button type="button" onClick={onPauseVoice}>Pause voice line</button>
                    </div>
                    <button className="continue-action" onClick={onContinue} aria-keyshortcuts="ArrowRight">
                      Continue dialogue <span aria-hidden="true">-&gt;</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : encounterDefinition ? (
              <EncounterPanel
                definition={encounterDefinition}
                state={state}
                onBegin={onBeginEncounter}
                onCommand={onEncounterCommand}
              />
            ) : scene.ending ? (
              <EndingRecord
                recap={buildEndingRecap(scene.ending, profile, state)}
                onOpenDossier={onOpenDossier}
                onRestart={onBeginNewAnchor}
                onOpenSaveManager={onOpenSaveManager}
                onReturnToTitle={onReturnToTitle}
              />
            ) : (
              <div className="choice-section">
                <div className="choice-heading">
                  <span>DECISION POINT</span>
                  <small>{String(choices.length).padStart(2, "0")} AVAILABLE</small>
                </div>
                {choices.length > 0 ? (
                  <div className="choice-list" role="group" aria-label="Available choices">
                    {choices.map((choice, index) => (
                      <button key={choice.id} onClick={() => onChoose(choice)}>
                        <span>{String(index + 1).padStart(2, "0")}</span>
                        <strong>{choice.label}</strong>
                        {choice.check && (
                          <small>CHECK / {choice.check.attribute.toUpperCase()} / {choice.check.difficulty}</small>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="no-choices" role="status">No route in the current record is available.</p>
                )}
                {scene.id === "finale.last-pattern" && (
                  <aside className="finale-eligibility" aria-labelledby="finale-eligibility-title">
                    <div>
                      <span>Terminal pattern index</span>
                      <h2 id="finale-eligibility-title">Ending eligibility</h2>
                    </div>
                    <ol>
                      {dossier.finaleEligibility.map((finale) => (
                        <li key={finale.id} data-unlocked={finale.unlocked}>
                          <strong>{finale.name}</strong>
                          <span>{finale.unlocked ? "Unlocked" : "Locked"}</span>
                          {!finale.unlocked && (
                            <ul>
                              {finale.unmetRequirements.map((requirement) => (
                                <li key={requirement}>{requirement}</li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ol>
                  </aside>
                )}
              </div>
            )}
          </section>

          <footer className="record-progress" aria-label="Dialogue progress">
            {beats.map((item, index) => (
              <span key={item.id} className={index <= beatIndex ? "is-read" : ""} aria-hidden="true" />
            ))}
            <small>{beat ? "READING" : encounterDefinition ? "ENCOUNTER" : "DECISION"}</small>
          </footer>
        </article>
      </section>
    </main>
  );
}

function formatPlaytime(milliseconds: number): string {
  const minutes = Math.floor(milliseconds / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

function SaveManager({
  slots,
  currentSession,
  pendingImport,
  notice,
  returnFocusTo,
  onClose,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onExport,
  onImportFile,
  onConfirmImport,
  onCancelImport,
}: {
  slots: readonly SlotSummary[];
  currentSession: GameSession | null;
  pendingImport: GameSession | null;
  notice: string;
  returnFocusTo: HTMLElement | null;
  onClose: () => void;
  onSaveSlot: (slot: 1 | 2 | 3) => void;
  onLoadSlot: (slot: 1 | 2 | 3) => void;
  onDeleteSlot: (slot: 1 | 2 | 3) => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onConfirmImport: () => void;
  onCancelImport: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    dialogRef.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    return () => returnFocusTo?.focus();
  }, [returnFocusTo]);

  function handleDialogKeyDown(event: ReactKeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>(
      "button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex='-1'])",
    ) ?? [])];
    if (focusable.length === 0) return;
    const first = focusable[0]!;
    const last = focusable.at(-1)!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="save-overlay">
      <section
        className="save-manager"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-title"
        onKeyDown={handleDialogKeyDown}
      >
        <header>
          <div>
            <p className="eyebrow">Local archive</p>
            <h2 id="save-title">Save records</h2>
          </div>
          <button type="button" autoFocus onClick={onClose}>Close save manager</button>
        </header>

        <div className="save-slot-list">
          {slots.map((summary) => {
            const slot = summary.slot;
            const sceneTitle = summary.session
              ? fullContent.scenes.find((scene) => scene.id === summary.sceneId)?.title
              : undefined;
            return (
              <article key={slot}>
                <p>
                  Slot {slot}
                  {summary.session
                    ? ` · ${summary.playerName} · ${sceneTitle ?? summary.sceneId} · ${formatPlaytime(summary.playtimeMs)}`
                    : " · Empty"}
                </p>
                <div>
                  <button
                    type="button"
                    disabled={!currentSession}
                    onClick={() => onSaveSlot(slot)}
                  >
                    Save to slot {slot}
                  </button>
                  <button
                    type="button"
                    disabled={!summary.session}
                    onClick={() => onLoadSlot(slot)}
                  >
                    Load slot {slot}
                  </button>
                  {summary.session && (
                    <button type="button" onClick={() => onDeleteSlot(slot)}>
                      Delete slot {slot}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="save-transfer">
          <button type="button" disabled={!currentSession} onClick={onExport}>
            Export current save
          </button>
          <label>
            <span>Import save file</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImportFile(file);
                event.target.value = "";
              }}
            />
          </label>
        </div>

        {pendingImport && (
          <div className="import-confirmation" role="alert">
            <p>
              Import {pendingImport.profile.name} at {fullContent.scenes.find(
                (scene) => scene.id === pendingImport.state.currentSceneId,
              )?.title ?? pendingImport.state.currentSceneId}?
            </p>
            <button type="button" onClick={onConfirmImport}>Confirm import</button>
            <button type="button" onClick={onCancelImport}>Cancel import</button>
          </div>
        )}
        <p className="save-notice" role="status" aria-live="polite">{notice}</p>
      </section>
    </div>
  );
}

interface AppProps {
  audioController?: AudioController;
  persistAudioSettings?: boolean;
  sessionStore?: SessionStore | null;
}

export function App({
  audioController,
  persistAudioSettings = true,
  sessionStore,
}: AppProps = {}) {
  const [audio] = useState(() => audioController ?? new AudioController());
  const [store] = useState<SessionStore | null>(() =>
    sessionStore === undefined ? createBrowserSessionStore() : sessionStore,
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    audioController
      ? audioController.settings
      : persistAudioSettings
        ? loadAudioSettings()
        : { ...DEFAULT_AUDIO_SETTINGS },
  );
  const [screen, setScreen] = useState<Screen>("title");
  const [selectedOrigin, setSelectedOrigin] = useState<OriginId | null>(null);
  const [selectedRole, setSelectedRole] = useState<RoleId | null>(null);
  const [name, setName] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [beatIndex, setBeatIndex] = useState(0);
  const [checkNotice, setCheckNotice] = useState<CheckNotice | null>(null);
  const [encounterNotice, setEncounterNotice] = useState("");
  const [autosave, setAutosave] = useState<GameSession | null>(() => {
    try {
      return store?.loadAutosave() ?? null;
    } catch {
      return null;
    }
  });
  const [slots, setSlots] = useState<SlotSummary[]>(() => {
    try {
      return store?.listSlots() ?? [
        { slot: 1, session: null },
        { slot: 2, session: null },
        { slot: 3, session: null },
      ];
    } catch {
      return [
        { slot: 1, session: null },
        { slot: 2, session: null },
        { slot: 3, session: null },
      ];
    }
  });
  const [saveManagerOpen, setSaveManagerOpen] = useState(false);
  const [saveManagerSession, setSaveManagerSession] = useState<GameSession | null>(null);
  const [saveOpener, setSaveOpener] = useState<HTMLElement | null>(null);
  const [pendingImport, setPendingImport] = useState<GameSession | null>(null);
  const [saveNotice, setSaveNotice] = useState("");
  const [dossierOpen, setDossierOpen] = useState(false);
  const [dossierOpener, setDossierOpener] = useState<HTMLElement | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const [introOpener, setIntroOpener] = useState<HTMLElement | null>(null);
  const [sceneCinematic, setSceneCinematic] = useState<CinematicDefinition | null>(null);
  const [sceneCinematicOpener, setSceneCinematicOpener] = useState<HTMLElement | null>(null);
  const [playtimeMs, setPlaytimeMs] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const currentScene = gameState
    ? fullContent.scenes.find((scene) => scene.id === gameState.currentSceneId)
    : undefined;
  const currentBeats = currentScene && gameState ? resolveSceneBeats(currentScene, gameState) : [];
  const currentBeat = currentBeats[beatIndex];
  const currentBeatCount = currentBeats.length;
  const currentEncounterDefinition = currentScene?.encounterId
    ? fullContent.encounters.find((encounter) => encounter.id === currentScene.encounterId)
    : undefined;

  function checkpoint(): GameSession | null {
    if (screen !== "story" || !profile || !gameState) return null;
    return createSession({
      profile,
      state: gameState,
      screen: "story",
      beatIndex,
      playtimeMs,
    });
  }

  function refreshSlots(): void {
    if (!store) return;
    try {
      setSlots(store.listSlots());
    } catch (error) {
      setSaveNotice(error instanceof Error ? error.message : "Save slots could not be read.");
    }
  }

  function restoreSession(session: GameSession): void {
    setProfile(session.profile);
    setSelectedOrigin(session.profile.originId);
    setSelectedRole(session.profile.roleId);
    setName(session.profile.name);
    setPronouns(session.profile.pronouns);
    setGameState(session.state);
    setBeatIndex(session.presentation.beatIndex);
    setCheckNotice(null);
    setEncounterNotice("");
    setPlaytimeMs(session.playtimeMs);
    setScreen("story");
    setSaveManagerOpen(false);
    setSaveManagerSession(null);
    setPendingImport(null);
    setSaveNotice("");
  }

  useEffect(() => {
    headingRef.current?.focus();
  }, [screen, gameState?.currentSceneId]);

  useEffect(() => {
    audio.updateSettings(audioSettings);
    if (!persistAudioSettings) return;
    try {
      window.localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(audioSettings));
    } catch {
      // Playback settings remain session-local when storage is unavailable.
    }
  }, [audio, audioSettings, persistAudioSettings]);

  useEffect(() => {
    if (screen !== "story") return;
    const timer = window.setInterval(() => setPlaytimeMs((current) => current + 30_000), 30_000);
    return () => window.clearInterval(timer);
  }, [screen]);

  useEffect(() => {
    if (!store || screen !== "story" || !profile || !gameState) return;
    const session = createSession({
      profile,
      state: gameState,
      screen: "story",
      beatIndex,
      playtimeMs,
    });
    try {
      store.saveAutosave(session);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Autosave failed.";
      queueMicrotask(() => setSaveNotice(message));
    }
  }, [beatIndex, gameState, playtimeMs, profile, screen, store]);

  useEffect(() => {
    if (screen === "story" && currentBeat?.audioId) {
      void audio.playVoice(currentBeat.audioId);
    } else {
      audio.stop();
    }
  }, [audio, currentBeat?.audioId, screen]);

  useEffect(() => {
    if (!audioSettings.sfxEnabled) {
      audio.stopAmbience();
      return;
    }
    if (screen === "origin" || screen === "identity") {
      if (audio.currentAmbienceId !== "title-drone") void audio.playAmbience("title-drone");
      return;
    }
    if (screen === "story" && currentScene) {
      const ambienceId = ambienceForWorlds(currentScene.worldIds);
      if (audio.currentAmbienceId !== ambienceId) void audio.playAmbience(ambienceId);
      return;
    }
    audio.stopAmbience();
  }, [audio, audioSettings.sfxEnabled, currentScene, screen]);

  useEffect(
    () => () => {
      audio.stop();
      audio.stopAmbience();
    },
    [audio],
  );

  useEffect(() => {
    if (screen !== "story" || !currentScene || beatIndex >= currentBeatCount) return;
    const beatCount = currentBeatCount;

    function handleShortcut(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("button, input, textarea, select, a")) return;
      if (event.key !== "ArrowRight") return;
      event.preventDefault();
      setBeatIndex((current) => Math.min(current + 1, beatCount));
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [beatIndex, currentBeatCount, currentScene, screen]);

  function beginStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrigin || !selectedRole || !name.trim() || !pronouns.trim()) return;

    setProfile({
      name: name.trim(),
      pronouns: pronouns.trim(),
      originId: selectedOrigin,
      roleId: selectedRole,
    });
    setGameState(createAnchorState(selectedOrigin, selectedRole));
    setBeatIndex(0);
    setCheckNotice(null);
    setEncounterNotice("");
    setPlaytimeMs(0);
    setScreen("story");
    void audio.playSfx("ui-confirm");
  }

  function makeChoice(choice: Choice) {
    if (!gameState) return;
    const result = choose(gameState, choice);
    const notice = choice.check && result.check
      ? { result: result.check, attribute: choice.check.attribute, difficulty: choice.check.difficulty }
      : null;

    if (result.check) {
      void audio.playSfx(result.check.outcome === "success" ? "success" : "failure");
    } else if (result.state.vitality < gameState.vitality) {
      void audio.playSfx("vitality-damage");
    } else if (result.state.strain >= 9 && gameState.strain < 9) {
      void audio.playSfx("convergence");
    } else if (result.state.strain >= 6 && gameState.strain < 6) {
      void audio.playSfx("strain-fracture");
    } else if (result.state.strain > gameState.strain) {
      void audio.playSfx("strain-flicker");
    } else {
      void audio.playSfx("ui-confirm");
    }

    startTransition(() => {
      setGameState(result.state);
      setBeatIndex(0);
      setCheckNotice(notice);
      setEncounterNotice("");
    });
  }

  function beginEncounter(): void {
    if (!gameState || !currentEncounterDefinition) return;
    setGameState(startEncounter(gameState, currentEncounterDefinition));
    setEncounterNotice(`Round one begins. ${currentEncounterDefinition.description}`);
    void audio.playSfx("roll");
  }

  function runEncounterCommand(command: EncounterCommand): void {
    if (!gameState || !currentEncounterDefinition) return;
    const previousVitality = gameState.vitality;
    const result = resolveEncounterCommand(gameState, currentEncounterDefinition, command);
    if (result.outcome === "victory-guard") void audio.playSfx("guard-break");
    else if (result.outcome === "victory-resolve") void audio.playSfx("resolve-break");
    else if (result.outcome === "defeated") void audio.playSfx("failure");
    else if (result.game.vitality < previousVitality) void audio.playSfx("impact");
    else void audio.playSfx("roll");
    startTransition(() => {
      setGameState(result.game);
      setEncounterNotice(result.summary ?? result.intent.telegraph);
      if (result.outcome) setBeatIndex(0);
    });
  }

  function openSaveManager(): void {
    setSaveOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    refreshSlots();
    setSaveManagerSession(checkpoint() ?? autosave);
    setPendingImport(null);
    setSaveNotice(store ? "" : "Browser storage is unavailable; import and export still work.");
    setSaveManagerOpen(true);
  }

  function openDossier(): void {
    setDossierOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setDossierOpen(true);
  }

  function saveToSlot(slot: 1 | 2 | 3): void {
    const session = checkpoint();
    if (!store || !session) {
      setSaveNotice("There is no active journey to save.");
      return;
    }
    try {
      store.saveSlot(slot, session);
      setSaveNotice(`Saved ${session.profile.name} to slot ${slot}.`);
      refreshSlots();
    } catch (error) {
      setSaveNotice(error instanceof Error ? error.message : "The slot could not be saved.");
    }
  }

  function loadSlot(slot: 1 | 2 | 3): void {
    if (!store) return;
    try {
      const session = store.loadSlot(slot);
      if (session) restoreSession(session);
    } catch (error) {
      setSaveNotice(error instanceof Error ? error.message : "The slot could not be loaded.");
    }
  }

  function deleteSlot(slot: 1 | 2 | 3): void {
    if (!store) return;
    store.deleteSlot(slot);
    setSaveNotice(`Deleted slot ${slot}.`);
    refreshSlots();
  }

  function exportCurrentSession(): void {
    const session = checkpoint() ?? autosave;
    if (!session) {
      setSaveNotice("There is no journey to export.");
      return;
    }
    const blob = new Blob([serializeSession(session)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `shardbound-${session.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setSaveNotice("Exported the current journey.");
  }

  async function prepareImport(file: File): Promise<void> {
    try {
      if (file.size > MAX_SAVE_BYTES) {
        throw new Error(`Save file exceeds the ${MAX_SAVE_BYTES} byte limit.`);
      }
      const session = parseSessionJson(await readFileText(file), SESSION_PARSE_OPTIONS);
      setPendingImport(session);
      setSaveNotice("Review the imported journey before replacing the current one.");
    } catch (error) {
      setPendingImport(null);
      setSaveNotice(error instanceof Error ? error.message : "The save file could not be imported.");
    }
  }

  function returnToTitle() {
    audio.stop();
    audio.stopAmbience();
    setScreen("title");
    setSelectedOrigin(null);
    setSelectedRole(null);
    setName("");
    setPronouns("");
    setProfile(null);
    setGameState(null);
    setBeatIndex(0);
    setCheckNotice(null);
    setEncounterNotice("");
    setPlaytimeMs(0);
    setDossierOpen(false);
    try {
      setAutosave(store?.loadAutosave() ?? null);
    } catch {
      setAutosave(null);
    }
  }


  function beginNewAnchor(): void {
    audio.stop();
    setSelectedOrigin(null);
    setSelectedRole(null);
    setName("");
    setPronouns("");
    setProfile(null);
    setGameState(null);
    setBeatIndex(0);
    setCheckNotice(null);
    setEncounterNotice("");
    setPlaytimeMs(0);
    setDossierOpen(false);
    setScreen("origin");
    void audio.playSfx("ui-confirm");
  }

  function withOverlays(content: ReactNode): ReactNode {
    const overlayOpen = saveManagerOpen || dossierOpen || introOpen || Boolean(sceneCinematic);

    function restoreStoryAudio(): void {
      if (screen !== "story" || !currentScene) return;
      if (audioSettings.sfxEnabled) void audio.playAmbience(ambienceForWorlds(currentScene.worldIds));
      if (currentBeat?.audioId && audioSettings.voiceEnabled && audioSettings.autoplay) {
        void audio.playVoice(currentBeat.audioId);
      }
    }
    return (
      <>
        <div
          className="app-content"
          inert={overlayOpen || undefined}
          aria-hidden={overlayOpen || undefined}
        >
          {content}
        </div>
        {saveManagerOpen && (
          <SaveManager
            slots={slots}
            currentSession={saveManagerSession}
            pendingImport={pendingImport}
            notice={saveNotice}
            returnFocusTo={saveOpener}
            onClose={() => {
              setSaveManagerOpen(false);
              setSaveManagerSession(null);
            }}
            onSaveSlot={saveToSlot}
            onLoadSlot={loadSlot}
            onDeleteSlot={deleteSlot}
            onExport={exportCurrentSession}
            onImportFile={(file) => { void prepareImport(file); }}
            onConfirmImport={() => { if (pendingImport) restoreSession(pendingImport); }}
            onCancelImport={() => setPendingImport(null)}
          />
        )}
        {dossierOpen && profile && gameState && (
          <DossierOverlay
            dossier={buildDossier(profile, gameState)}
            returnFocusTo={dossierOpener}
            onClose={() => setDossierOpen(false)}
          />
        )}
        {introOpen && (
          <IntroOverlay
            returnFocusTo={introOpener}
            autoplay={audioSettings.autoplay}
            voiceEnabled={audioSettings.voiceEnabled}
            effectsEnabled={audioSettings.sfxEnabled}
            voiceVolume={audioSettings.voiceVolume}
            effectsVolume={audioSettings.sfxVolume}
            ambienceVolume={audioSettings.ambienceVolume}
            onClose={() => setIntroOpen(false)}
            onBegin={() => {
              setIntroOpen(false);
              if (audioSettings.sfxEnabled) void audio.playAmbience("title-drone");
              void audio.playSfx("ui-confirm");
              setScreen("origin");
            }}
          />
        )}
        {sceneCinematic && (
          <IntroOverlay
            cinematic={sceneCinematic}
            returnFocusTo={sceneCinematicOpener}
            autoplay={audioSettings.autoplay}
            voiceEnabled={audioSettings.voiceEnabled}
            effectsEnabled={audioSettings.sfxEnabled}
            voiceVolume={audioSettings.voiceVolume}
            effectsVolume={audioSettings.sfxVolume}
            ambienceVolume={audioSettings.ambienceVolume}
            onClose={() => {
              setSceneCinematic(null);
              restoreStoryAudio();
            }}
            onBegin={() => {
              setSceneCinematic(null);
              restoreStoryAudio();
            }}
          />
        )}
      </>
    );
  }

  if (screen === "title") {
    return withOverlays(
      <TitleScreen
        headingRef={headingRef}
        autosave={autosave}
        onWatchIntro={() => {
          setIntroOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
          audio.stop();
          audio.stopAmbience();
          setIntroOpen(true);
        }}
        onBegin={() => {
          if (audioSettings.sfxEnabled) void audio.playAmbience("title-drone");
          void audio.playSfx("ui-confirm");
          setScreen("origin");
        }}
        onContinue={() => { if (autosave) restoreSession(autosave); }}
        onManageSaves={openSaveManager}
      />
    );
  }

  if (screen === "origin") {
    return withOverlays(
      <OriginScreen
        headingRef={headingRef}
        selectedOrigin={selectedOrigin}
        onSelect={(originId) => {
          void audio.playSfx("ui-focus");
          setSelectedOrigin(originId);
        }}
        onBack={() => setScreen("title")}
        onContinue={() => {
          if (selectedOrigin) {
            void audio.playSfx("ui-confirm");
            setScreen("identity");
          }
        }}
      />
    );
  }

  if (screen === "identity" && selectedOrigin) {
    return withOverlays(
      <IdentityScreen
        headingRef={headingRef}
        selectedOrigin={selectedOrigin}
        name={name}
        pronouns={pronouns}
        selectedRole={selectedRole}
        onNameChange={setName}
        onPronounsChange={setPronouns}
        onRoleSelect={(roleId) => {
          void audio.playSfx("ui-focus");
          setSelectedRole(roleId);
        }}
        onBack={() => setScreen("origin")}
        onSubmit={beginStory}
      />
    );
  }

  if (screen === "story" && profile && gameState) {
    return withOverlays(
      <StoryScreen
        headingRef={headingRef}
        profile={profile}
        state={gameState}
        beats={currentBeats}
        beatIndex={beatIndex}
        checkNotice={checkNotice}
        encounterNotice={encounterNotice}
        audioSettings={audioSettings}
        onAudioSettingsChange={(settings) => {
          setAudioSettings((current) => ({ ...current, ...settings }));
          if (settings.voiceEnabled === true && currentBeat?.audioId) {
            audio.setVoiceEnabled(true);
            void audio.playVoice(currentBeat.audioId);
          }
        }}
        onReplayVoice={() => { void audio.replay(); }}
        onPauseVoice={() => audio.pause()}
        onOpenSaveManager={openSaveManager}
        onOpenDossier={openDossier}
        cinematic={sceneCinematics[gameState.currentSceneId]}
        onOpenCinematic={() => {
          const cinematic = sceneCinematics[gameState.currentSceneId];
          if (!cinematic) return;
          setSceneCinematicOpener(document.activeElement instanceof HTMLElement ? document.activeElement : null);
          audio.stop();
          audio.stopAmbience();
          setSceneCinematic(cinematic);
        }}
        onBeginEncounter={beginEncounter}
        onEncounterCommand={runEncounterCommand}
        onContinue={() => {
          void audio.playSfx("ui-focus");
          if (!currentScene) return;
          const nextBeat = Math.min(beatIndex + 1, currentBeats.length);
          setBeatIndex(nextBeat);
          if (nextBeat === currentBeats.length && currentEncounterDefinition && gameState) {
            setGameState(startEncounter(gameState, currentEncounterDefinition));
            setEncounterNotice(`Round one begins. ${currentEncounterDefinition.description}`);
            void audio.playSfx("roll");
          }
        }}
        onChoose={makeChoice}
        onBeginNewAnchor={beginNewAnchor}
        onReturnToTitle={returnToTitle}
      />
    );
  }

  return withOverlays(
    <main className="record-error">
      <h1 ref={headingRef} tabIndex={-1}>Incomplete intake record</h1>
      <button onClick={returnToTitle}>Return to title</button>
    </main>
  );
}
