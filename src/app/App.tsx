import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";

import {
  AudioController,
  DEFAULT_AUDIO_SETTINGS,
  type AudioSettings,
} from "../audio/audio-controller";
import { fullContent } from "../content/full-content";
import type { Choice } from "../content/schema";
import type { CheckResult } from "../engine/checks";
import { availableChoices, choose } from "../engine/story";
import {
  createInitialState,
  type Attribute,
  type Attributes,
  type GameState,
} from "../engine/state";
import "./app.css";

type Screen = "title" | "origin" | "identity" | "story";
export type OriginId = "march" | "helix" | "briar" | "nocturne";
export type RoleId = "warden" | "wayfinder" | "witness" | "mediator";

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

interface PlayerProfile {
  name: string;
  pronouns: string;
  originId: OriginId;
  roleId: RoleId;
}

interface CheckNotice {
  result: CheckResult;
  attribute: Attribute;
  difficulty: number;
}

const INITIAL_RANDOM_SEED = 0x53484152;
const AUDIO_SETTINGS_KEY = "shardbound.audio.v1";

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

function TitleScreen({ headingRef, onBegin }: { headingRef: RefObject<HTMLHeadingElement | null>; onBegin: () => void }) {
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
  beatIndex,
  checkNotice,
  audioSettings,
  onAudioSettingsChange,
  onReplayVoice,
  onPauseVoice,
  onContinue,
  onChoose,
  onReturnToTitle,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  profile: PlayerProfile;
  state: GameState;
  beatIndex: number;
  checkNotice: CheckNotice | null;
  audioSettings: AudioSettings;
  onAudioSettingsChange: (settings: Partial<AudioSettings>) => void;
  onReplayVoice: () => void;
  onPauseVoice: () => void;
  onContinue: () => void;
  onChoose: (choice: Choice) => void;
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
  const beat = scene.beats[beatIndex];
  const previousBeats = scene.beats.slice(0, beatIndex);
  const choices = availableChoices(scene, state);
  const sceneNumber = Math.max(1, fullContent.scenes.findIndex((item) => item.id === scene.id) + 1);

  return (
    <main className="story-screen">
      <header className="story-header">
        <button className="story-brand" onClick={onReturnToTitle} aria-label="Return to title">
          <span>SHARDBOUND</span>
          <small>collision atlas</small>
        </button>
        <div className="player-docket">
          <span className="player-name">{profile.name}</span>
          <small>{profile.pronouns} / {worldById(origin.worldId)?.name} / {role.name}</small>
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

          <section className="dialogue-ledger" aria-label="Scene dialogue" aria-live="polite">
            {previousBeats.length > 0 && (
              <ol className="dialogue-history" aria-label="Previous dialogue">
                {previousBeats.map((previousBeat) => (
                  <li key={previousBeat.id}>
                    <span>{displaySpeaker(previousBeat.speakerId, profile)}</span>
                    <p>{previousBeat.text}</p>
                  </li>
                ))}
              </ol>
            )}

            {beat ? (
              <div className="current-beat" key={beat.id}>
                <div className="speaker-line">
                  <span>{displaySpeaker(beat.speakerId, profile)}</span>
                  <small>{String(beatIndex + 1).padStart(2, "0")} / {String(scene.beats.length).padStart(2, "0")}</small>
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
            ) : scene.ending ? (
              <div className="ending-record" role="status">
                <span>FINAL RECORD</span>
                <strong>{scene.ending.replaceAll("-", " ")}</strong>
                <p>This version of the Convergence has entered the archive.</p>
              </div>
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
              </div>
            )}
          </section>

          <footer className="record-progress" aria-label="Dialogue progress">
            {scene.beats.map((item, index) => (
              <span key={item.id} className={index <= beatIndex ? "is-read" : ""} aria-hidden="true" />
            ))}
            <small>{beat ? "READING" : "DECISION"}</small>
          </footer>
        </article>
      </section>
    </main>
  );
}

interface AppProps {
  audioController?: AudioController;
  persistAudioSettings?: boolean;
}

export function App({ audioController, persistAudioSettings = true }: AppProps = {}) {
  const [audio] = useState(() => audioController ?? new AudioController());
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
  const headingRef = useRef<HTMLHeadingElement>(null);

  const currentScene = gameState
    ? fullContent.scenes.find((scene) => scene.id === gameState.currentSceneId)
    : undefined;
  const currentBeat = currentScene?.beats[beatIndex];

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
    if (screen !== "story" || !currentScene || beatIndex >= currentScene.beats.length) return;
    const beatCount = currentScene.beats.length;

    function handleShortcut(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("button, input, textarea, select, a")) return;
      if (event.key !== "ArrowRight") return;
      event.preventDefault();
      setBeatIndex((current) => Math.min(current + 1, beatCount));
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [beatIndex, currentScene, screen]);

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
    });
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
  }

  if (screen === "title") {
    return (
      <TitleScreen
        headingRef={headingRef}
        onBegin={() => {
          if (audioSettings.sfxEnabled) void audio.playAmbience("title-drone");
          void audio.playSfx("ui-confirm");
          setScreen("origin");
        }}
      />
    );
  }

  if (screen === "origin") {
    return (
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
    return (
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
    return (
      <StoryScreen
        headingRef={headingRef}
        profile={profile}
        state={gameState}
        beatIndex={beatIndex}
        checkNotice={checkNotice}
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
        onContinue={() => {
          void audio.playSfx("ui-focus");
          if (currentScene) setBeatIndex((current) => Math.min(current + 1, currentScene.beats.length));
        }}
        onChoose={makeChoice}
        onReturnToTitle={returnToTitle}
      />
    );
  }

  return (
    <main className="record-error">
      <h1 ref={headingRef} tabIndex={-1}>Incomplete intake record</h1>
      <button onClick={returnToTitle}>Return to title</button>
    </main>
  );
}
