import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import "./intro-overlay.css";
import { openingCinematic, type CinematicDefinition } from "./cinematics";

const FOCUSABLE = "button:not(:disabled), video[controls], [tabindex]:not([tabindex='-1'])";

export function IntroOverlay({
  returnFocusTo,
  onClose,
  onBegin,
  autoplay,
  voiceEnabled,
  effectsEnabled,
  voiceVolume,
  effectsVolume,
  ambienceVolume,
  cinematic = openingCinematic,
}: {
  returnFocusTo: HTMLElement | null;
  onClose: () => void;
  onBegin: () => void;
  autoplay: boolean;
  voiceEnabled: boolean;
  effectsEnabled: boolean;
  voiceVolume: number;
  effectsVolume: number;
  ambienceVolume: number;
  cinematic?: CinematicDefinition;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const voiceRef = useRef<HTMLAudioElement>(null);
  const effectsRef = useRef<HTMLAudioElement>(null);
  const ambienceRef = useRef<HTMLAudioElement>(null);
  const [videoSource, setVideoSource] = useState(cinematic.hybridVideo);
  const [videoUnavailable, setVideoUnavailable] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    closeRef.current?.focus();
    return () => returnFocusTo?.focus();
  }, [returnFocusTo]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      setReducedMotion(query.matches);
      if (query.matches) {
        videoRef.current?.pause();
        voiceRef.current?.pause();
        effectsRef.current?.pause();
        ambienceRef.current?.pause();
      }
    };
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (voiceRef.current) voiceRef.current.volume = voiceEnabled ? Math.min(1, Math.max(0, voiceVolume)) : 0;
    if (effectsRef.current) effectsRef.current.volume = effectsEnabled ? Math.min(1, Math.max(0, effectsVolume)) : 0;
    if (ambienceRef.current) ambienceRef.current.volume = effectsEnabled ? Math.min(1, Math.max(0, ambienceVolume)) : 0;
  }, [ambienceVolume, effectsEnabled, effectsVolume, voiceEnabled, voiceVolume]);

  function synchronizeStems(play?: boolean): void {
    const video = videoRef.current;
    if (!video) return;
    for (const stem of [voiceRef.current, effectsRef.current, ambienceRef.current]) {
      if (!stem) continue;
      if (Math.abs(stem.currentTime - video.currentTime) > 0.08) stem.currentTime = video.currentTime;
      if (play === true && stem.volume > 0) void stem.play().catch(() => undefined);
      else if (play === false) stem.pause();
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>): void {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="intro-overlay">
      <section
        className="intro-viewer"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="intro-title"
        aria-describedby="intro-description"
        onKeyDown={handleKeyDown}
      >
        <header>
          <div>
            <p>{cinematic.classification}</p>
            <h2 id="intro-title">{cinematic.title}</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose}>Close opening signal</button>
        </header>
        <div className="intro-film-frame">
          {videoUnavailable ? (
            <div className="intro-video-fallback" role="status">
              <img src={cinematic.poster} alt={cinematic.fallbackAlt} />
              <p>The motion record is unavailable. The journey can still begin from this recovered frame.</p>
            </div>
          ) : (
            <video
              ref={videoRef}
              key={videoSource}
              src={videoSource}
              poster={cinematic.poster}
              controls
              muted
              autoPlay={autoplay && !reducedMotion}
              playsInline
              preload="metadata"
              aria-label={`${cinematic.title} cinematic`}
              onPlay={() => synchronizeStems(true)}
              onPause={() => synchronizeStems(false)}
              onSeeking={() => synchronizeStems(false)}
              onSeeked={() => synchronizeStems(!videoRef.current?.paused)}
              onTimeUpdate={() => synchronizeStems()}
              onEnded={() => synchronizeStems(false)}
              onError={() => {
                synchronizeStems(false);
                if (videoSource === cinematic.hybridVideo) setVideoSource(cinematic.localVideo);
                else setVideoUnavailable(true);
              }}
            >
              <track
                kind="captions"
                src={cinematic.captions}
                srcLang="en"
                label="English"
                default
              />
            </video>
          )}
          <audio ref={voiceRef} src={cinematic.voiceStem} preload="metadata" />
          <audio ref={effectsRef} src={cinematic.effectsStem} preload="metadata" />
          <audio ref={ambienceRef} src={cinematic.ambienceStem} preload="metadata" />
          <span aria-hidden="true">ARCHIVE MOTION / {cinematic.duration.toFixed(2)} SEC / 16:9</span>
        </div>
        <footer>
          <p id="intro-description">
            {cinematic.description}
          </p>
          <button type="button" onClick={onBegin}>{cinematic.actionLabel}</button>
        </footer>
      </section>
    </div>
  );
}
