# Shardbound: The Convergence

An illustrated, fully authored text adventure about realities whose narrative laws collide. The production build is static and has no runtime cloud dependency.

## Current Content

- 42 connected scenes across a prologue, Nexus hub, three regions, companion interludes, and finale
- 22 illustrated characters and five world plates
- Five endings
- 70 generated still images
- 329 voiced narrator/NPC realizations, including conditional reactions, across 19 speaking roles
- Optional 25-second hybrid opening cinematic with a canonical local-only fallback
- Optional hybrid companion cutscenes for Nettle, Iona-7, and Caldrin interludes
- 18 sound effects and six looping ambience beds
- autosave, Continue, three manual slots, and validated JSON import/export
- state-aware campaign simulation proving all five endings and no canonical dead ends
- six Guard/Resolve set-piece encounters with zones, telegraphed intents, law actions, companion assists, and defeat-with-cost routes

## Run

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`.

## Verify

```powershell
npm run check
npm run test:e2e
npm run assets:images -- --check
npm run assets:audio:audit
```

`npm run check` performs strict type checking, linting, 149 unit/content tests, and the production build. Playwright covers 20 desktop/mobile journeys, conditional dialogue reloads, the complete prologue, encounter play/reload, autosave reload, manual slots, JSON import/export, real Ogg delivery, controls, console cleanliness, and accessibility.

## Encounters

Six major scenes become zone-based encounters after their narrated setup. Every round shows the next intent and its target zones. Players can:

- Strike through Guard using Force.
- Reason through Resolve using the stronger of Insight or Spirit.
- Move between Close, Near, and Far zones.
- Defend against the current intent.
- Invoke a colliding world law at the cost of Strain.
- Use a loyalty-gated companion assist once per encounter.

Guard victory, Resolve victory, and defeat each apply distinct story consequences before advancing. Defeat restores one Vitality and records its authored cost rather than forcing a reload. Active encounter rounds and used assists are included in autosaves and exported sessions.

## Saves

The game stores one autosave and three manual slots locally in the browser. The title screen exposes **Continue** and **Manage saves**. The story header opens the same save manager.

Exports are versioned JSON files containing the complete player profile, deterministic game state, current dialogue checkpoint, content version, and playtime. Imports are capped at 100 KB and rejected when their schema, content version, scene, or dialogue checkpoint is invalid. Importing never replaces the current journey until the player confirms it.

## Audio Pipeline

Runtime audio is already generated and does not require credentials. To rebuild changed dialogue, authenticate the installed Deepgram CLI, then run:

```powershell
npm run assets:voice-catalog
npm run assets:voices
npm run assets:voices:audit
npm run assets:voices:stt-audit
```

The generator calls `deepgram speak` without a shell, stores ignored 24 kHz PCM masters under `artifacts/audio/wav`, normalizes and resamples with FFmpeg, and writes mono 48 kHz Opus files under `public/assets/audio/voices`. Jobs are keyed by the model and spoken-text hash, so unchanged lines are never regenerated.

`deepctl 0.2.25` has a known `--sample-rate` serialization issue. Do not add that flag to the CLI call; FFmpeg performs the required resampling.

Sound effects and ambience are local and deterministic:

```powershell
npm run assets:sfx
npm run assets:sfx:audit
```

## Image Pipeline

Images are already generated. The catalog and resumable Azure GPT Image generator are under `tools/images`:

```powershell
npm run assets:catalog
npm run assets:images -- --check
```

Provider credentials stay outside this repository. Never commit API keys, service-account files, or generated PCM masters.

## Recovery

This repository was reconstructed after an accidental directory collision. See `docs/RECOVERY.md`. The former mixed tree is evidence only; continue work in this repository.
