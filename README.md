# Shardbound: The Convergence

An illustrated, fully authored text adventure about realities whose narrative laws collide. The production build is static and has no runtime cloud dependency.

## Current Content

- 42 connected scenes across a prologue, Nexus hub, three regions, companion interludes, and finale
- 22 illustrated characters and five world plates
- Five endings
- 70 generated still images
- 260 voiced narrator/NPC lines across 19 speaking roles
- 18 sound effects and six looping ambience beds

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

`npm run check` performs strict type checking, linting, 79 unit/content tests, and the production build. Playwright covers desktop and mobile journeys, the complete prologue, real Ogg delivery, controls, console cleanliness, and accessibility.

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
