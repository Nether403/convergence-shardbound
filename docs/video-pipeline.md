# Opening Cinematic Pipeline

The title screen offers one optional 25-second opening signal. It is a hybrid edit built around the canonical `image.scene.falling-dragon` painting, the four existing opening voice lines, March ambience, and local sound effects.

## HeyGen Boundary

HeyGen contributes one 2.95-second Iona-7 portrait insert. The source is kept as `public/assets/video/shardbound-intro-iona-heygen-source.mp4` and remains visually contained inside an archive frame. It never replaces the canonical scene composition.

- HeyGen video ID: `28d2e74bc766403bb3d339a3bd67e55f`
- Avatar look ID: `0ec789ca94f44c99a3c9af88654b4499`
- Avatar group ID: `310b0e7e340c4a9d8b5266b7fb96c4c8`
- Image asset ID: `16401d0b4ce3418ea48b58b0090862a1`
- Audio asset ID: `a21b4443f7824a0da7a37c252204fcdc`

The title viewer loads the hybrid master first and automatically changes to the local-only master if the hybrid cannot load.

Full provider parameters, approved source hashes, rights basis, and review status are recorded in `artifacts/intro-video-provenance.json`.

## Durable Assets

- `shardbound-intro-pilot-hybrid.mp4`: canonical master with the HeyGen archive insert.
- `shardbound-intro-pilot-local.mp4`: frame-compatible fallback using a controlled static portrait push.
- `shardbound-intro-pilot-poster.webp`: lazy-load poster.
- `shardbound-intro-iona-heygen-source.mp4`: durable copy of the expiring HeyGen output.
- `shardbound-intro-pilot-voices.m4a`: independently controlled narration stem.
- `shardbound-intro-pilot-effects.m4a`: independently controlled discrete effects stem.
- `shardbound-intro-pilot-ambience.m4a`: independently controlled March ambience stem.

Both masters are 25 seconds, 1280x720 H.264, seekable with one-second keyframes, and use `faststart`. The viewer mutes their embedded reference mix and synchronizes separate stereo 48 kHz AAC voice, effects, and ambience stems so every existing audio preference remains independent. English captions are delivered through `shardbound-intro-pilot.en.vtt`.

## Commands

- `npm run assets:intro` rebuilds both masters and the poster from existing project assets.
- `npm run assets:intro:audit` verifies duration, codecs, dimensions, sample rate, channels, poster, and hashes.

The FFmpeg filter scripts under `tools/video/` are the edit decision list. Change timing, typography, framing, or audio there instead of manually replacing the final files.

## Companion Interlude Batch

Three optional cutscenes apply the same archive-window grammar to `hub.interlude-nettle`, `hub.interlude-iona-7`, and `hub.interlude-caldrin`. Each uses four invariant authored lines so playback never contradicts a conditional narrative reaction.

- Nettle: 26 seconds, `A Gift With No Teeth`
- Iona-7: 24 seconds, `The Unarchived Minute`
- Caldrin: 27 seconds, `The Oath Left Open`

Each set under `public/assets/video/interludes/` includes hybrid and local masters, poster, captions, and independent voice/effects/ambience stems. The original HeyGen source clips are retained beside them.

- `npm run assets:interludes` rebuilds the three complete sets.
- `npm run assets:interludes:audit` verifies all approved input hashes, masters, stems, captions, posters, codecs, dimensions, durations, and faststart placement.

Provider identifiers, final source render IDs, rights basis, and all build-input hashes are recorded in `artifacts/interlude-video-provenance.json`.
