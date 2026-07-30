# Audio Bible

## Scope

Every narrator and NPC line is pre-rendered. Player choices are text-only. Every named speaking character has a stable Deepgram Aura-2 model. Meaningful sounds also have visible or textual feedback.

## Source Contract

- Display text remains canonical.
- `spokenText` may supply pronunciation-friendly wording without changing captions.
- Voice jobs are keyed by line ID, model, and spoken-text hash.
- Source masters are mono 48 kHz linear PCM WAV.
- Runtime delivery uses normalized Ogg/Opus files.

## Deepgram CLI

The verified local CLI contract uses `--model`:

```powershell
deepgram speak --file line.txt --model aura-2-athena-en --output line.wav --encoding linear16 --container wav --sample-rate 48000 --non-interactive
```

Casting happens before bulk generation. High-risk names receive `spokenText` overrides and STT spot checks. Re-runs skip clips whose input hash has not changed.

## Sound Design

Deepgram creates speech, announcements, whispers, and vocal fracture layers. FFmpeg/local synthesis creates non-speech Foley such as clicks, impacts, portals, dice, and ambience.
