export interface AudioSettings {
  voiceEnabled: boolean;
  autoplay: boolean;
  sfxEnabled: boolean;
  voiceVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
}

export const DEFAULT_AUDIO_SETTINGS: Readonly<AudioSettings> = Object.freeze({
  voiceEnabled: true,
  autoplay: true,
  sfxEnabled: true,
  voiceVolume: 0.85,
  sfxVolume: 0.65,
  ambienceVolume: 0.35,
});

export interface AudioHandle {
  src: string;
  volume: number;
  currentTime: number;
  loop: boolean;
  play(): Promise<void>;
  pause(): void;
}

export type AudioFactory = () => AudioHandle;

const browserAudioFactory: AudioFactory = () => new Audio();

function clampVolume(volume: number): number {
  return Math.min(1, Math.max(0, volume));
}

function playSafely(audio: AudioHandle): Promise<void> {
  try {
    return audio.play().catch(() => undefined);
  } catch {
    return Promise.resolve();
  }
}

function stopAudio(audio: AudioHandle): void {
  audio.pause();
  audio.src = "";
}

export class AudioController {
  private readonly createAudio: AudioFactory;
  private audioSettings: AudioSettings;
  private currentVoice: AudioHandle | null = null;
  private currentAmbience: AudioHandle | null = null;
  private voiceId: string | null = null;
  private ambienceId: string | null = null;

  constructor(
    createAudio: AudioFactory = browserAudioFactory,
    settings: Partial<AudioSettings> = {},
  ) {
    this.createAudio = createAudio;
    this.audioSettings = {
      ...DEFAULT_AUDIO_SETTINGS,
      ...settings,
      voiceVolume: clampVolume(settings.voiceVolume ?? DEFAULT_AUDIO_SETTINGS.voiceVolume),
      sfxVolume: clampVolume(settings.sfxVolume ?? DEFAULT_AUDIO_SETTINGS.sfxVolume),
      ambienceVolume: clampVolume(
        settings.ambienceVolume ?? DEFAULT_AUDIO_SETTINGS.ambienceVolume,
      ),
    };
  }

  get settings(): AudioSettings {
    return { ...this.audioSettings };
  }

  get currentVoiceId(): string | null {
    return this.voiceId;
  }

  get currentAmbienceId(): string | null {
    return this.ambienceId;
  }

  updateSettings(settings: Partial<AudioSettings>): void {
    const nextSettings: AudioSettings = {
      ...this.audioSettings,
      ...settings,
      voiceVolume: clampVolume(settings.voiceVolume ?? this.audioSettings.voiceVolume),
      sfxVolume: clampVolume(settings.sfxVolume ?? this.audioSettings.sfxVolume),
      ambienceVolume: clampVolume(settings.ambienceVolume ?? this.audioSettings.ambienceVolume),
    };

    this.audioSettings = nextSettings;

    if (!nextSettings.voiceEnabled) {
      this.stop();
    } else if (this.currentVoice) {
      this.currentVoice.volume = nextSettings.voiceVolume;
    }

    if (this.currentAmbience) {
      this.currentAmbience.volume = nextSettings.ambienceVolume;
    }
  }

  setVoiceEnabled(enabled: boolean): void {
    this.updateSettings({ voiceEnabled: enabled });
  }

  setAutoplay(enabled: boolean): void {
    this.updateSettings({ autoplay: enabled });
  }

  setSfxEnabled(enabled: boolean): void {
    this.updateSettings({ sfxEnabled: enabled });
  }

  setVoiceVolume(volume: number): void {
    this.updateSettings({ voiceVolume: volume });
  }

  setSfxVolume(volume: number): void {
    this.updateSettings({ sfxVolume: volume });
  }

  setAmbienceVolume(volume: number): void {
    this.updateSettings({ ambienceVolume: volume });
  }

  playVoice(audioId: string): Promise<void> {
    this.stop();

    if (!this.audioSettings.voiceEnabled) {
      return Promise.resolve();
    }

    const voice = this.createAudio();
    voice.src = `/assets/audio/voices/${audioId}.ogg`;
    voice.volume = this.audioSettings.voiceVolume;
    this.currentVoice = voice;
    this.voiceId = audioId;

    if (!this.audioSettings.autoplay) {
      return Promise.resolve();
    }

    return playSafely(voice);
  }

  replay(): Promise<void> {
    if (!this.audioSettings.voiceEnabled || !this.currentVoice) {
      return Promise.resolve();
    }

    this.currentVoice.currentTime = 0;
    return playSafely(this.currentVoice);
  }

  pause(): void {
    this.currentVoice?.pause();
  }

  stop(): void {
    if (this.currentVoice) {
      stopAudio(this.currentVoice);
    }

    this.currentVoice = null;
    this.voiceId = null;
  }

  playSfx(cueId: string): Promise<void> {
    if (!this.audioSettings.sfxEnabled) {
      return Promise.resolve();
    }

    const sfx = this.createAudio();
    sfx.src = `/assets/audio/sfx/${cueId}.ogg`;
    sfx.volume = this.audioSettings.sfxVolume;
    return playSafely(sfx);
  }

  playAmbience(ambienceId: string): Promise<void> {
    this.stopAmbience();

    const ambience = this.createAudio();
    ambience.src = `/assets/audio/ambience/${ambienceId}.ogg`;
    ambience.volume = this.audioSettings.ambienceVolume;
    ambience.loop = true;
    this.currentAmbience = ambience;
    this.ambienceId = ambienceId;
    return playSafely(ambience);
  }

  stopAmbience(): void {
    if (this.currentAmbience) {
      this.currentAmbience.loop = false;
      stopAudio(this.currentAmbience);
    }

    this.currentAmbience = null;
    this.ambienceId = null;
  }
}
