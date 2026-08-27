# Audio Bible

## Scope

All authored narrator and NPC realizations are pre-rendered, including conditional reactions. Player choices are text-only. Every named speaking character has a stable Deepgram Aura-2 model. Meaningful sounds also have visible or textual feedback.

## Production Cast

| Role | Aura-2 model | Direction |
| --- | --- | --- |
| Collision archive | `aura-2-draco-en` | Warm British baritone; intimate, grave storytelling |
| Caldrin Vey | `aura-2-jupiter-en` | Knowledgeable baritone carrying controlled remorse |
| Iona-7 | `aura-2-electra-en` | Clear, exact professionalism opening into feeling |
| Nettle | `aura-2-vesta-en` | Natural, expressive, patient, and wry |
| Sable Orr | `aura-2-pandora-en` | Calm British melody and ageless composure |
| Arden Vale | `aura-2-athena-en` | Mature institutional command |
| Mira Quell | `aura-2-selene-en` | Energetic, persuasive conviction |
| Garran Rusk | `aura-2-saturn-en` | Practical, confident baritone |
| Echo-of-Ash | `aura-2-pluto-en` | Low, smooth, mournful empathy |
| Maud Brindle | `aura-2-janus-en` | Rural authority hiding old fear |
| Pip Wren | `aura-2-iris-en` | Young, quick, clever defiance |
| Glass Huntsman | `aura-2-zeus-en` | Deep formal menace |
| Dr. Mara Venn | `aura-2-harmonia-en` | Calm scientific authority worn by guilt |
| Nerion Tidebound | `aura-2-hyperion-en` | Warm sea-knight sincerity |
| Lattice-Nine | `aura-2-neptune-en` | Polite synthetic formality |
| Elowen Marr | `aura-2-cora-en` | Melodic steadiness through grief |
| Cassian Vek | `aura-2-arcas-en` | Smooth analysis and humane uncertainty |
| Theron Voss | `aura-2-odysseus-en` | Exhausted military professionalism |
| Tessera Voss | `aura-2-hera-en` | Warm archival authority |

## Source Contract

- Display text remains canonical.
- `spokenText` may supply pronunciation-friendly wording without changing captions.
- Voice jobs are keyed by line ID, model, and spoken-text hash.
- Source masters are mono 24 kHz linear PCM WAV from Aura-2.
- Runtime delivery uses normalized mono 48 kHz Ogg/Opus files.

## Deepgram CLI

The verified local CLI contract uses `--model`:

```powershell
deepgram speak --file line.txt --model aura-2-athena-en --output line.wav --encoding linear16 --container wav --non-interactive
```

`deepctl 0.2.25` currently serializes its float-typed `--sample-rate` option into a query value rejected by the API, so the pipeline keeps Aura-2's native 24 kHz WAV and resamples the runtime Opus copy to 48 kHz with FFmpeg. Casting happens before bulk generation. High-risk names receive `spokenText` overrides and STT spot checks. Re-runs skip clips whose input hash has not changed.

## Sound Design

Deepgram creates speech. FFmpeg/local periodic synthesis creates 18 non-speech cues and six seamless 20-second ambience loops. Sound is never the only carrier of gameplay meaning.

## Verification

- `npm run assets:voices:audit` validates every cataloged realization's hash, file, codec, rate, channels, duration, size, and loudness bounds.
- `npm run assets:voices:stt-audit` sends representative clips from every role and high-risk names through Nova-3. The current term-aware production audit passed 50 of 50 samples.
- `npm run assets:sfx:audit` validates all 24 locally generated cues.
- `npm run assets:audio:audit` runs the offline voice and sound-library checks together.
