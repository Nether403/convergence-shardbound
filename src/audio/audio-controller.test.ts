import { describe, expect, it } from "vitest";

import {
  AudioController,
  DEFAULT_AUDIO_SETTINGS,
  type AudioFactory,
} from "./audio-controller";

class FakeAudio {
  src = "";
  volume = 1;
  currentTime = 0;
  loop = false;
  playCalls = 0;
  pauseCalls = 0;

  constructor(private readonly playResult: () => Promise<void>) {}

  play(): Promise<void> {
    this.playCalls += 1;
    return this.playResult();
  }

  pause(): void {
    this.pauseCalls += 1;
  }
}

function createAudioFactory(playResult: () => Promise<void> = () => Promise.resolve()) {
  const audios: FakeAudio[] = [];
  const factory: AudioFactory = () => {
    const audio = new FakeAudio(playResult);
    audios.push(audio);
    return audio;
  };

  return { audios, factory };
}

describe("AudioController", () => {
  it("exposes serializable defaults", () => {
    const { factory } = createAudioFactory();
    const controller = new AudioController(factory);

    expect(DEFAULT_AUDIO_SETTINGS).toEqual({
      voiceEnabled: true,
      autoplay: true,
      sfxEnabled: true,
      voiceVolume: 0.85,
      sfxVolume: 0.65,
      ambienceVolume: 0.35,
    });
    expect(JSON.parse(JSON.stringify(controller.settings))).toEqual(DEFAULT_AUDIO_SETTINGS);
  });

  it("replaces the active voice and stops the prior clip", async () => {
    const { audios, factory } = createAudioFactory();
    const controller = new AudioController(factory);

    await controller.playVoice("prologue.first-line");
    const first = audios[0]!;
    await controller.playVoice("prologue.second-line");
    const second = audios[1]!;

    expect(first.src).toBe("");
    expect(first.pauseCalls).toBe(1);
    expect(second.src).toBe("/assets/audio/voices/prologue.second-line.ogg");
    expect(second.volume).toBe(0.85);
    expect(second.playCalls).toBe(1);
    expect(controller.currentVoiceId).toBe("prologue.second-line");
  });

  it("replays, pauses, and fully stops the current voice", async () => {
    const { audios, factory } = createAudioFactory();
    const controller = new AudioController(factory);

    await controller.playVoice("scene.beat");
    const voice = audios[0]!;
    voice.currentTime = 12;

    await controller.replay();
    expect(voice.currentTime).toBe(0);
    expect(voice.playCalls).toBe(2);

    controller.pause();
    expect(voice.pauseCalls).toBe(1);

    controller.stop();
    expect(voice.pauseCalls).toBe(2);
    expect(voice.src).toBe("");
    expect(controller.currentVoiceId).toBeNull();

    await controller.replay();
    expect(voice.playCalls).toBe(2);
  });

  it("keeps voice, SFX, and ambience volumes independent and clamps them", async () => {
    const { audios, factory } = createAudioFactory();
    const controller = new AudioController(factory);

    controller.setVoiceVolume(0.2);
    controller.setSfxVolume(2);
    controller.setAmbienceVolume(-1);

    await controller.playVoice("voice");
    await controller.playSfx("impact");
    await controller.playAmbience("storm");

    expect(audios[0]!.volume).toBe(0.2);
    expect(audios[1]!.volume).toBe(1);
    expect(audios[2]!.volume).toBe(0);
    expect(controller.settings).toMatchObject({
      voiceVolume: 0.2,
      sfxVolume: 1,
      ambienceVolume: 0,
    });
  });

  it("honors disabled voice, disabled SFX, and disabled voice autoplay", async () => {
    const { audios, factory } = createAudioFactory();
    const controller = new AudioController(factory, {
      voiceEnabled: false,
      sfxEnabled: false,
    });

    await controller.playVoice("silent-voice");
    await controller.playSfx("silent-sfx");
    expect(audios).toHaveLength(0);

    controller.setVoiceEnabled(true);
    controller.setAutoplay(false);
    await controller.playVoice("manual-voice");
    expect(audios).toHaveLength(1);
    expect(audios[0]!.playCalls).toBe(0);

    await controller.replay();
    expect(audios[0]!.playCalls).toBe(1);

    controller.setVoiceEnabled(false);
    expect(audios[0]!.pauseCalls).toBe(1);
    expect(audios[0]!.src).toBe("");
    expect(controller.currentVoiceId).toBeNull();
  });

  it("allows SFX clips to overlap on separate audio objects", async () => {
    const { audios, factory } = createAudioFactory();
    const controller = new AudioController(factory);

    await Promise.all([controller.playSfx("blade"), controller.playSfx("shield")]);

    expect(audios).toHaveLength(2);
    expect(audios[0]).not.toBe(audios[1]);
    expect(audios[0]!.src).toBe("/assets/audio/sfx/blade.ogg");
    expect(audios[1]!.src).toBe("/assets/audio/sfx/shield.ogg");
    expect(audios[0]!.pauseCalls).toBe(0);
    expect(audios[1]!.pauseCalls).toBe(0);
  });

  it("loops ambience and safely stops it when switching or stopping", async () => {
    const { audios, factory } = createAudioFactory();
    const controller = new AudioController(factory);

    await controller.playAmbience("wreck");
    const wreck = audios[0]!;
    expect(wreck.src).toBe("/assets/audio/ambience/wreck.ogg");
    expect(wreck.loop).toBe(true);

    await controller.playAmbience("orchard");
    const orchard = audios[1]!;
    expect(wreck.pauseCalls).toBe(1);
    expect(wreck.src).toBe("");
    expect(wreck.loop).toBe(false);
    expect(orchard.src).toBe("/assets/audio/ambience/orchard.ogg");
    expect(orchard.loop).toBe(true);
    expect(controller.currentAmbienceId).toBe("orchard");

    controller.stopAmbience();
    expect(orchard.pauseCalls).toBe(1);
    expect(orchard.src).toBe("");
    expect(orchard.loop).toBe(false);
    expect(controller.currentAmbienceId).toBeNull();
    expect(() => controller.stopAmbience()).not.toThrow();
  });

  it("resolves voice, replay, SFX, and ambience promises when play is rejected", async () => {
    const { audios, factory } = createAudioFactory(() =>
      Promise.reject(new DOMException("Playback was blocked", "NotAllowedError")),
    );
    const controller = new AudioController(factory);

    await expect(controller.playVoice("blocked-voice")).resolves.toBeUndefined();
    await expect(controller.replay()).resolves.toBeUndefined();
    await expect(controller.playSfx("blocked-sfx")).resolves.toBeUndefined();
    await expect(controller.playAmbience("blocked-room")).resolves.toBeUndefined();

    expect(audios.map((audio) => audio.playCalls)).toEqual([2, 1, 1]);
  });
});
