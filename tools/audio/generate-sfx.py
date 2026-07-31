"""Generate and audit deterministic local sound effects with FFmpeg."""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[2]
SFX_ROOT = ROOT / "public" / "assets" / "audio" / "sfx"
AMBIENCE_ROOT = ROOT / "public" / "assets" / "audio" / "ambience"
MANIFEST_PATH = ROOT / "public" / "assets" / "audio" / "sound-manifest.json"

PIPELINE_VERSION = "local-ffmpeg-aeval-opus-v2"
SAMPLE_RATE = 48_000
LOOP_DURATION = 20.0
SFX_BITRATE = "64k"
AMBIENCE_BITRATE = "48k"
SFX_TARGET_PEAK_DB = -4.0
AMBIENCE_TARGET_PEAK_DB = -8.0
LIMITER_CEILING = 0.891250938  # -1 dBFS
MAX_GAIN_DB = 24.0


@dataclass(frozen=True)
class Cue:
    name: str
    category: str
    duration: float
    expression: str
    loop: bool
    description: str

    @property
    def destination(self) -> Path:
        root = SFX_ROOT if self.category == "sfx" else AMBIENCE_ROOT
        return root / f"{self.name}.ogg"

    @property
    def url(self) -> str:
        return f"/assets/audio/{self.category}/{self.name}.ogg"

    @property
    def bitrate(self) -> str:
        return SFX_BITRATE if self.category == "sfx" else AMBIENCE_BITRATE

    @property
    def target_peak_db(self) -> float:
        return SFX_TARGET_PEAK_DB if self.category == "sfx" else AMBIENCE_TARGET_PEAK_DB


def number(value: float) -> str:
    text = f"{value:.6f}".rstrip("0").rstrip(".")
    return text if text not in {"", "-0"} else "0"


def envelope(start: float, length: float, power: int = 2, decay: float = 0.0) -> str:
    """Return a zero-ended envelope; commas are escaped for FFmpeg's graph parser."""
    start_text = number(start)
    length_text = number(length)
    end_text = number(start + length)
    local_time = f"(t-{start_text})"
    value = (
        f"between(t\\,{start_text}\\,{end_text})"
        f"*pow(sin(PI*{local_time}/{length_text})\\,{power})"
    )
    if decay:
        value += f"*exp(-{number(decay)}*{local_time})"
    return f"({value})"


def tone(
    frequency: float,
    amplitude: float,
    start: float,
    length: float,
    *,
    phase: float = 0.0,
    power: int = 2,
    decay: float = 0.0,
) -> str:
    local_time = f"(t-{number(start)})"
    cycles = f"{number(frequency)}*{local_time}+{number(phase)}"
    return (
        f"{number(amplitude)}*{envelope(start, length, power, decay)}"
        f"*sin(2*PI*({cycles}))"
    )


def chirp(
    start_frequency: float,
    end_frequency: float,
    amplitude: float,
    start: float,
    length: float,
    *,
    phase: float = 0.0,
    power: int = 2,
    decay: float = 0.0,
) -> str:
    local_time = f"(t-{number(start)})"
    sweep = (end_frequency - start_frequency) / (2.0 * length)
    cycles = (
        f"{number(start_frequency)}*{local_time}"
        f"+{number(sweep)}*{local_time}*{local_time}+{number(phase)}"
    )
    return (
        f"{number(amplitude)}*{envelope(start, length, power, decay)}"
        f"*sin(2*PI*({cycles}))"
    )


def mix(*parts: str) -> str:
    return "+".join(f"({part})" for part in parts)


def periodic_tone(
    cycles: int,
    amplitude: float,
    *,
    phase: float = 0.0,
    modulation_cycles: int = 0,
    modulation_depth: float = 0.0,
    modulation_phase: float = 0.0,
) -> str:
    """Build a tone with an integer number of cycles per 20-second loop."""
    carrier = f"sin(2*PI*({cycles}*t/{number(LOOP_DURATION)}+{number(phase)}))"
    if not modulation_cycles or not modulation_depth:
        return f"{number(amplitude)}*{carrier}"
    modulation = (
        f"({number(1.0 - modulation_depth)}"
        f"+{number(modulation_depth)}*(0.5+0.5*sin(2*PI*"
        f"({modulation_cycles}*t/{number(LOOP_DURATION)}+{number(modulation_phase)}))))"
    )
    return f"{number(amplitude)}*{modulation}*{carrier}"


def periodic_pulse(
    carrier_cycles: int,
    pulse_cycles: int,
    amplitude: float,
    *,
    carrier_phase: float = 0.0,
    pulse_phase: float = 0.0,
    sharpness: int = 6,
) -> str:
    pulse = (
        f"pow(0.5+0.5*sin(2*PI*"
        f"({pulse_cycles}*t/{number(LOOP_DURATION)}+{number(pulse_phase)}))\\,{sharpness})"
    )
    carrier = (
        f"sin(2*PI*({carrier_cycles}*t/{number(LOOP_DURATION)}"
        f"+{number(carrier_phase)}))"
    )
    return f"{number(amplitude)}*{pulse}*{carrier}"


ROLL_PARTS = tuple(
    mix(
        chirp(150 - index * 8, 85 - index * 5, 0.13, start, 0.24, power=1, decay=4),
        tone(620 + index * 41, 0.035, start, 0.12, phase=0.1, power=1, decay=8),
    )
    for index, start in enumerate((0.0, 0.13, 0.28, 0.45, 0.64, 0.85))
)

FLICKER_PARTS = tuple(
    chirp(
        1050 + index * 90,
        720 + index * 45,
        0.07,
        index * 0.065,
        0.13,
        phase=index * 0.17,
        power=1,
        decay=7,
    )
    for index in range(7)
)


CUES = (
    Cue(
        "ui-focus",
        "sfx",
        0.24,
        mix(
            tone(880, 0.24, 0.0, 0.18, power=1, decay=5),
            tone(1320, 0.11, 0.025, 0.18, phase=0.08, decay=7),
        ),
        False,
        "A brief glassy tick indicates that an interface control has focus.",
    ),
    Cue(
        "ui-confirm",
        "sfx",
        0.52,
        mix(
            tone(523.25, 0.22, 0.0, 0.31, power=1, decay=2.5),
            tone(783.99, 0.2, 0.13, 0.34, power=1, decay=2.8),
            tone(1567.98, 0.05, 0.15, 0.28, phase=0.12, decay=5),
        ),
        False,
        "A warm two-note chime confirms a selection.",
    ),
    Cue(
        "roll",
        "sfx",
        1.25,
        mix(*ROLL_PARTS, tone(54, 0.09, 0.0, 1.12, power=1, decay=1.4)),
        False,
        "A tumbling sequence of low knocks accompanies a randomized roll.",
    ),
    Cue(
        "success",
        "sfx",
        1.4,
        mix(
            tone(392, 0.15, 0.0, 0.48, power=1, decay=2),
            tone(523.25, 0.16, 0.2, 0.48, power=1, decay=2),
            tone(659.25, 0.17, 0.4, 0.52, power=1, decay=2),
            tone(987.77, 0.13, 0.65, 0.65, phase=0.05, decay=2.2),
        ),
        False,
        "An ascending four-note flourish announces success.",
    ),
    Cue(
        "failure",
        "sfx",
        1.15,
        mix(
            chirp(330, 205, 0.2, 0.0, 0.62, power=1, decay=2.2),
            chirp(210, 92, 0.22, 0.23, 0.82, phase=0.12, power=1, decay=2.1),
            tone(141, 0.11, 0.28, 0.72, phase=0.25, decay=2.5),
        ),
        False,
        "A descending, unsettled tone signals failure.",
    ),
    Cue(
        "law-oath",
        "sfx",
        1.7,
        mix(
            tone(110, 0.21, 0.0, 1.56, power=1, decay=1.1),
            tone(165, 0.13, 0.08, 1.43, phase=0.25, decay=1.3),
            tone(440, 0.12, 0.15, 1.2, phase=0.05, decay=2.2),
            tone(880, 0.04, 0.19, 0.9, phase=0.18, decay=3.5),
        ),
        False,
        "A solemn low bell marks an oath taking effect.",
    ),
    Cue(
        "law-observation",
        "sfx",
        1.35,
        mix(
            chirp(710, 930, 0.18, 0.0, 0.52, power=1, decay=2.8),
            tone(1110, 0.1, 0.27, 0.62, phase=0.1, decay=3.2),
            tone(74, 0.1, 0.0, 1.22, phase=0.25, decay=1.5),
            tone(148, 0.06, 0.35, 0.82, phase=0.2, decay=2.2),
        ),
        False,
        "A searching ping and quiet echo indicate that an action is being observed.",
    ),
    Cue(
        "law-debt",
        "sfx",
        1.6,
        mix(
            tone(1180, 0.12, 0.0, 0.48, power=1, decay=5),
            tone(930, 0.12, 0.2, 0.52, phase=0.17, power=1, decay=5),
            tone(690, 0.12, 0.42, 0.56, phase=0.31, power=1, decay=4.5),
            tone(82, 0.2, 0.15, 1.36, phase=0.25, decay=1.35),
            tone(123, 0.08, 0.38, 1.02, phase=0.08, decay=2),
        ),
        False,
        "Three falling metallic notes register a debt or deferred cost.",
    ),
    Cue(
        "law-attention",
        "sfx",
        1.05,
        mix(
            tone(740, 0.18, 0.0, 0.25, power=1, decay=5),
            tone(880, 0.18, 0.23, 0.27, phase=0.08, power=1, decay=5),
            tone(1110, 0.2, 0.48, 0.42, phase=0.15, power=1, decay=4),
            tone(92, 0.09, 0.0, 0.92, phase=0.25, decay=2.5),
        ),
        False,
        "Three urgent tones call attention to a law trigger.",
    ),
    Cue(
        "strain-flicker",
        "sfx",
        0.58,
        mix(*FLICKER_PARTS, tone(96, 0.08, 0.0, 0.52, phase=0.25, power=1, decay=3)),
        False,
        "A rapid unstable flutter warns that strain is rising.",
    ),
    Cue(
        "strain-fracture",
        "sfx",
        1.2,
        mix(
            chirp(1650, 510, 0.16, 0.0, 0.42, power=1, decay=6),
            tone(1220, 0.1, 0.09, 0.34, phase=0.21, power=1, decay=7),
            tone(1777, 0.08, 0.16, 0.31, phase=0.37, power=1, decay=8),
            chirp(150, 42, 0.25, 0.03, 1.05, phase=0.25, power=1, decay=2.2),
            tone(263, 0.09, 0.32, 0.7, phase=0.12, decay=3),
        ),
        False,
        "A brittle snap followed by a low collapse marks a strain fracture.",
    ),
    Cue(
        "convergence",
        "sfx",
        2.8,
        mix(
            chirp(44, 118, 0.2, 0.0, 2.68, power=1, decay=0.35),
            chirp(145, 510, 0.14, 0.1, 2.5, phase=0.25, power=1, decay=0.28),
            chirp(330, 990, 0.1, 0.25, 2.25, phase=0.08, decay=0.25),
            tone(1320, 0.07, 1.48, 1.15, phase=0.2, power=1, decay=1.2),
            tone(66, 0.11, 1.7, 0.95, phase=0.25, power=1, decay=1.1),
        ),
        False,
        "Layered rising tones gather into a single convergence surge.",
    ),
    Cue(
        "portal",
        "sfx",
        2.3,
        mix(
            chirp(72, 240, 0.17, 0.0, 2.18, phase=0.25, power=1, decay=0.45),
            chirp(980, 310, 0.1, 0.05, 2.08, phase=0.1, power=1, decay=0.55),
            tone(515, 0.09, 0.2, 1.85, phase=0.18, decay=0.75),
            tone(1030, 0.05, 0.65, 1.35, phase=0.32, decay=1.1),
            tone(48, 0.12, 0.0, 2.2, phase=0.25, power=1, decay=0.5),
        ),
        False,
        "A deep opening sweep and circling shimmer signal portal travel.",
    ),
    Cue(
        "impact",
        "sfx",
        0.55,
        mix(
            chirp(132, 36, 0.3, 0.0, 0.48, phase=0.25, power=1, decay=6),
            tone(219, 0.13, 0.0, 0.31, phase=0.14, power=1, decay=9),
            tone(337, 0.1, 0.012, 0.27, phase=0.33, power=1, decay=10),
            tone(71, 0.12, 0.08, 0.42, phase=0.25, power=1, decay=5),
        ),
        False,
        "A compact low thud marks a solid impact.",
    ),
    Cue(
        "guard-break",
        "sfx",
        0.95,
        mix(
            chirp(910, 235, 0.17, 0.0, 0.54, phase=0.12, power=1, decay=5),
            tone(1370, 0.09, 0.04, 0.34, phase=0.3, power=1, decay=8),
            tone(1840, 0.07, 0.1, 0.3, phase=0.17, power=1, decay=9),
            chirp(180, 55, 0.23, 0.0, 0.84, phase=0.25, power=1, decay=3.1),
        ),
        False,
        "A metallic crack and short drop signal a broken guard.",
    ),
    Cue(
        "resolve-break",
        "sfx",
        1.25,
        mix(
            tone(196, 0.15, 0.0, 0.78, phase=0.25, power=1, decay=2.5),
            chirp(147, 73, 0.21, 0.17, 0.98, phase=0.1, power=1, decay=2.1),
            tone(103, 0.14, 0.32, 0.82, phase=0.34, decay=2.4),
            tone(49, 0.13, 0.1, 1.05, phase=0.25, power=1, decay=1.8),
        ),
        False,
        "A heavy, descending chord marks resolve giving way.",
    ),
    Cue(
        "vitality-damage",
        "sfx",
        0.75,
        mix(
            chirp(420, 128, 0.15, 0.0, 0.43, phase=0.18, power=1, decay=5),
            tone(68, 0.24, 0.0, 0.38, phase=0.25, power=1, decay=6),
            tone(61, 0.17, 0.25, 0.42, phase=0.25, power=1, decay=5),
        ),
        False,
        "Two muted pulses and a downward scrape indicate vitality damage.",
    ),
    Cue(
        "vitality-heal",
        "sfx",
        1.25,
        mix(
            tone(220, 0.13, 0.0, 0.65, power=1, decay=1.8),
            tone(330, 0.14, 0.18, 0.68, phase=0.05, power=1, decay=1.8),
            tone(440, 0.14, 0.36, 0.7, phase=0.1, power=1, decay=1.8),
            tone(660, 0.11, 0.56, 0.62, phase=0.15, power=1, decay=2),
        ),
        False,
        "A gentle rising harmony indicates restored vitality.",
    ),
    Cue(
        "ambience-nexus",
        "ambience",
        LOOP_DURATION,
        mix(
            periodic_tone(1100, 0.11, modulation_cycles=2, modulation_depth=0.35),
            periodic_tone(1650, 0.08, modulation_cycles=3, modulation_depth=0.4),
            periodic_tone(2200, 0.055, modulation_cycles=5, modulation_depth=0.5),
            periodic_tone(8800, 0.018, modulation_cycles=2, modulation_depth=0.7),
            periodic_pulse(13200, 4, 0.018, pulse_phase=0.25, sharpness=8),
        ),
        True,
        "A steady resonant hub with slow harmonic pulses for the Nexus.",
    ),
    Cue(
        "ambience-march",
        "ambience",
        LOOP_DURATION,
        mix(
            periodic_tone(900, 0.11, modulation_cycles=2, modulation_depth=0.25),
            periodic_pulse(1200, 40, 0.14, pulse_phase=0.25, sharpness=8),
            periodic_pulse(2400, 20, 0.055, pulse_phase=0.1, sharpness=10),
            periodic_tone(1800, 0.045, modulation_cycles=5, modulation_depth=0.5),
            periodic_tone(6300, 0.018, modulation_cycles=4, modulation_depth=0.65),
        ),
        True,
        "A distant measured tread over a restrained low drone for the March.",
    ),
    Cue(
        "ambience-helix",
        "ambience",
        LOOP_DURATION,
        mix(
            periodic_tone(1460, 0.085, modulation_cycles=3, modulation_depth=0.35),
            periodic_tone(1470, 0.075, modulation_cycles=2, modulation_depth=0.3),
            periodic_tone(2930, 0.045, modulation_cycles=5, modulation_depth=0.55),
            periodic_tone(4390, 0.03, modulation_cycles=7, modulation_depth=0.6),
            periodic_pulse(11720, 6, 0.018, pulse_phase=0.25, sharpness=6),
        ),
        True,
        "Interweaving tones slowly beat and spiral through the Helix ambience.",
    ),
    Cue(
        "ambience-briar",
        "ambience",
        LOOP_DURATION,
        mix(
            periodic_tone(860, 0.11, modulation_cycles=3, modulation_depth=0.4),
            periodic_tone(1290, 0.07, modulation_cycles=5, modulation_depth=0.55),
            periodic_tone(2150, 0.04, modulation_cycles=7, modulation_depth=0.65),
            periodic_pulse(5160, 5, 0.026, pulse_phase=0.15, sharpness=8),
            periodic_pulse(7740, 9, 0.016, pulse_phase=0.4, sharpness=10),
        ),
        True,
        "An organic low hum with periodic rustling overtones for the Briar.",
    ),
    Cue(
        "ambience-nocturne",
        "ambience",
        LOOP_DURATION,
        mix(
            periodic_tone(720, 0.115, modulation_cycles=2, modulation_depth=0.3),
            periodic_tone(1080, 0.075, modulation_cycles=3, modulation_depth=0.4),
            periodic_tone(1440, 0.045, modulation_cycles=4, modulation_depth=0.5),
            periodic_tone(3600, 0.025, modulation_cycles=5, modulation_depth=0.65),
            periodic_pulse(10080, 3, 0.014, pulse_phase=0.25, sharpness=8),
        ),
        True,
        "A dark, spacious drone with faint recurring high tones for Nocturne.",
    ),
    Cue(
        "title-drone",
        "ambience",
        LOOP_DURATION,
        mix(
            periodic_tone(960, 0.12, modulation_cycles=2, modulation_depth=0.25),
            periodic_tone(1440, 0.08, modulation_cycles=3, modulation_depth=0.35),
            periodic_tone(1920, 0.055, modulation_cycles=4, modulation_depth=0.45),
            periodic_tone(2400, 0.035, modulation_cycles=5, modulation_depth=0.55),
            periodic_tone(7680, 0.018, modulation_cycles=2, modulation_depth=0.7),
        ),
        True,
        "A broad, slowly breathing chord establishes the title screen atmosphere.",
    ),
)

EXPECTED_SFX = (
    "ui-focus",
    "ui-confirm",
    "roll",
    "success",
    "failure",
    "law-oath",
    "law-observation",
    "law-debt",
    "law-attention",
    "strain-flicker",
    "strain-fracture",
    "convergence",
    "portal",
    "impact",
    "guard-break",
    "resolve-break",
    "vitality-damage",
    "vitality-heal",
)
EXPECTED_AMBIENCE = (
    "ambience-nexus",
    "ambience-march",
    "ambience-helix",
    "ambience-briar",
    "ambience-nocturne",
    "title-drone",
)


def validate_catalog() -> None:
    names = tuple(cue.name for cue in CUES)
    if len(CUES) != 24 or len(set(names)) != 24:
        raise RuntimeError("The sound catalog must contain exactly 24 unique cues")
    if names[:18] != EXPECTED_SFX or names[18:] != EXPECTED_AMBIENCE:
        raise RuntimeError("The sound catalog names or ordering do not match the required cue list")
    for index, cue in enumerate(CUES):
        expected_category = "sfx" if index < 18 else "ambience"
        if cue.category != expected_category:
            raise RuntimeError(f"{cue.name} must be in {expected_category}")
        if cue.category == "sfx" and not 0.15 <= cue.duration <= 3.0:
            raise RuntimeError(f"{cue.name} has an invalid SFX duration")
        if cue.category == "ambience" and cue.duration != LOOP_DURATION:
            raise RuntimeError(f"{cue.name} must be exactly {LOOP_DURATION:g} seconds")
        if cue.loop != (cue.category == "ambience"):
            raise RuntimeError(f"{cue.name} has an invalid loop setting")


def command_path(name: str) -> str:
    executable = shutil.which(name)
    if not executable:
        raise RuntimeError(f"Required executable is not available: {name}")
    return executable


def run_text(command: list[str], *, timeout: int) -> subprocess.CompletedProcess[str]:
    environment = os.environ.copy()
    environment["PYTHONUTF8"] = "1"
    environment["PYTHONIOENCODING"] = "utf-8"
    return subprocess.run(
        command,
        check=False,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        env=environment,
        shell=False,
    )


def require_success(result: subprocess.CompletedProcess[str], label: str) -> None:
    if result.returncode == 0:
        return
    detail = (result.stderr or result.stdout or "unknown error").strip()
    raise RuntimeError(f"{label} failed: {detail[-1600:]}")


def lavfi_source(cue: Cue) -> str:
    return (
        f"aevalsrc=exprs={cue.expression}:sample_rate={SAMPLE_RATE}:"
        f"duration={number(cue.duration)}:channel_layout=mono"
    )


def parse_volume(output: str, label: str) -> dict[str, float]:
    mean_match = re.search(r"mean_volume:\s*(-?[0-9.]+) dB", output)
    max_match = re.search(r"max_volume:\s*(-?[0-9.]+) dB", output)
    if not mean_match or not max_match:
        raise RuntimeError(f"Could not read volume metrics for {label}")
    return {
        "meanVolumeDb": float(mean_match.group(1)),
        "maxVolumeDb": float(max_match.group(1)),
    }


def source_peak(ffmpeg: str, cue: Cue) -> float:
    null_target = "NUL" if os.name == "nt" else "/dev/null"
    result = run_text(
        [
            ffmpeg,
            "-hide_banner",
            "-nostdin",
            "-loglevel",
            "info",
            "-f",
            "lavfi",
            "-i",
            lavfi_source(cue),
            "-af",
            "volumedetect",
            "-f",
            "null",
            null_target,
        ],
        timeout=60,
    )
    require_success(result, f"FFmpeg peak analysis for {cue.name}")
    return parse_volume(f"{result.stdout}\n{result.stderr}", cue.name)["maxVolumeDb"]


def volume_metrics(ffmpeg: str, audio_path: Path) -> dict[str, float]:
    null_target = "NUL" if os.name == "nt" else "/dev/null"
    result = run_text(
        [
            ffmpeg,
            "-hide_banner",
            "-nostdin",
            "-loglevel",
            "info",
            "-i",
            str(audio_path),
            "-af",
            "volumedetect",
            "-f",
            "null",
            null_target,
        ],
        timeout=60,
    )
    require_success(result, f"FFmpeg volume audit for {audio_path.name}")
    metrics = parse_volume(f"{result.stdout}\n{result.stderr}", audio_path.name)
    if metrics["maxVolumeDb"] > -0.1:
        raise RuntimeError(f"{audio_path.name} may clip at {metrics['maxVolumeDb']} dBFS")
    if metrics["maxVolumeDb"] < -18.0 or metrics["meanVolumeDb"] < -45.0:
        raise RuntimeError(f"{audio_path.name} is unexpectedly quiet")
    return metrics


def probe(ffprobe: str, cue: Cue, audio_path: Path) -> dict[str, Any]:
    result = run_text(
        [
            ffprobe,
            "-v",
            "error",
            "-show_entries",
            (
                "format=format_name,size:"
                "stream=codec_type,codec_name,sample_rate,channels,"
                "duration_ts,time_base,initial_padding"
            ),
            "-of",
            "json",
            str(audio_path),
        ],
        timeout=30,
    )
    require_success(result, f"ffprobe {audio_path.name}")
    payload = json.loads(result.stdout)
    streams = payload.get("streams", [])
    if len(streams) != 1 or streams[0].get("codec_type") != "audio":
        raise RuntimeError(f"{audio_path.name} must contain exactly one audio stream")

    stream = streams[0]
    format_data = payload.get("format", {})
    format_names = str(format_data.get("format_name", "")).split(",")
    duration_ticks = int(stream.get("duration_ts", 0)) - int(stream.get("initial_padding", 0))
    playable_duration = float(duration_ticks * Fraction(str(stream.get("time_base", "0/1"))))
    metadata = {
        "codec": str(stream.get("codec_name", "")),
        "sampleRate": int(stream.get("sample_rate", 0)),
        "channels": int(stream.get("channels", 0)),
        "duration": round(playable_duration, 3),
        "sizeBytes": int(format_data.get("size", 0)),
    }
    if "ogg" not in format_names:
        raise RuntimeError(f"{audio_path.name} is not an Ogg container")
    if metadata["codec"] != "opus":
        raise RuntimeError(f"{audio_path.name} uses {metadata['codec']}, expected Opus")
    if metadata["sampleRate"] != SAMPLE_RATE or metadata["channels"] != 1:
        raise RuntimeError(f"{audio_path.name} must be mono {SAMPLE_RATE // 1000} kHz")
    if abs(metadata["duration"] - cue.duration) > 0.03:
        raise RuntimeError(
            f"{audio_path.name} is {metadata['duration']}s, expected {cue.duration:g}s"
        )
    if cue.category == "sfx" and not 0.15 <= metadata["duration"] <= 3.0:
        raise RuntimeError(f"{audio_path.name} is outside the 0.15-3s SFX range")
    if cue.category == "ambience" and abs(metadata["duration"] - LOOP_DURATION) > 0.03:
        raise RuntimeError(f"{audio_path.name} must be a {LOOP_DURATION:g}s ambience loop")
    if metadata["sizeBytes"] != audio_path.stat().st_size:
        raise RuntimeError(f"ffprobe size disagrees with the file size for {audio_path.name}")
    minimum_size = 40_000 if cue.loop else 1_000
    if metadata["sizeBytes"] < minimum_size:
        raise RuntimeError(f"{audio_path.name} is unexpectedly small")
    return metadata


def audit_file(ffmpeg: str, ffprobe: str, cue: Cue, audio_path: Path) -> dict[str, Any]:
    if not audio_path.is_file():
        raise RuntimeError(f"Missing {audio_path}")
    metadata = probe(ffprobe, cue, audio_path)
    metadata.update(volume_metrics(ffmpeg, audio_path))
    return metadata


def synthesize(ffmpeg: str, ffprobe: str, cue: Cue) -> dict[str, Any]:
    destination = cue.destination
    temporary = destination.with_name(f".{destination.stem}.tmp.ogg")
    temporary.unlink(missing_ok=True)

    peak_db = source_peak(ffmpeg, cue)
    gain_db = cue.target_peak_db - peak_db
    if not math.isfinite(gain_db) or gain_db > MAX_GAIN_DB:
        raise RuntimeError(f"Unsafe normalization gain for {cue.name}: {gain_db} dB")

    audio_filter = (
        f"volume={number(gain_db)}dB,"
        f"alimiter=limit={number(LIMITER_CEILING)}:level=false:attack=1:release=20:latency=true,"
        f"aresample={SAMPLE_RATE}"
    )
    try:
        result = run_text(
            [
                ffmpeg,
                "-hide_banner",
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                lavfi_source(cue),
                "-af",
                audio_filter,
                "-map_metadata",
                "-1",
                "-fflags",
                "+bitexact",
                "-threads",
                "1",
                "-ac",
                "1",
                "-ar",
                str(SAMPLE_RATE),
                "-c:a",
                "libopus",
                "-application",
                "audio",
                "-frame_duration",
                "20",
                "-b:a",
                cue.bitrate,
                "-vbr",
                "off",
                "-compression_level",
                "10",
                "-serial_offset",
                "0",
                "-f",
                "ogg",
                str(temporary),
            ],
            timeout=120,
        )
        require_success(result, f"FFmpeg synthesis for {cue.name}")
        metadata = audit_file(ffmpeg, ffprobe, cue, temporary)
        os.replace(temporary, destination)
        return metadata
    finally:
        temporary.unlink(missing_ok=True)


def manifest_for(metadata: dict[str, dict[str, Any]]) -> dict[str, Any]:
    entries: dict[str, Any] = {}
    for cue in CUES:
        entries[cue.name] = {
            "url": cue.url,
            "duration": metadata[cue.name]["duration"],
            "loop": cue.loop,
            "description": cue.description,
        }
    return {
        "version": 1,
        "pipelineVersion": PIPELINE_VERSION,
        "format": {
            "container": "ogg",
            "codec": "opus",
            "sampleRate": SAMPLE_RATE,
            "channels": 1,
        },
        "entries": entries,
    }


def serialized_json(value: dict[str, Any]) -> str:
    return json.dumps(value, indent=2, ensure_ascii=True) + "\n"


def write_manifest(value: dict[str, Any]) -> bool:
    content = serialized_json(value)
    if MANIFEST_PATH.is_file() and MANIFEST_PATH.read_text(encoding="utf-8") == content:
        return False
    temporary = MANIFEST_PATH.with_suffix(".json.tmp")
    temporary.write_text(content, encoding="utf-8")
    os.replace(temporary, MANIFEST_PATH)
    return True


def load_manifest() -> dict[str, Any] | None:
    if not MANIFEST_PATH.is_file():
        return None
    try:
        value = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return value if isinstance(value, dict) else None


def expected_files() -> dict[Path, set[str]]:
    return {
        SFX_ROOT: {f"{name}.ogg" for name in EXPECTED_SFX},
        AMBIENCE_ROOT: {f"{name}.ogg" for name in EXPECTED_AMBIENCE},
    }


def prepare_output_directories() -> int:
    removed = 0
    for directory, expected_names in expected_files().items():
        directory.mkdir(parents=True, exist_ok=True)
        for child in directory.iterdir():
            if child.is_dir():
                raise RuntimeError(f"Unexpected subdirectory in generated audio output: {child}")
            if child.name not in expected_names:
                child.unlink()
                removed += 1
    return removed


def output_set_errors() -> list[str]:
    errors: list[str] = []
    for directory, expected_names in expected_files().items():
        if not directory.is_dir():
            errors.append(f"Missing output directory: {directory}")
            continue
        actual_names = {child.name for child in directory.iterdir()}
        missing = sorted(expected_names - actual_names)
        extra = sorted(actual_names - expected_names)
        if missing:
            errors.append(f"Missing files in {directory}: {', '.join(missing)}")
        if extra:
            errors.append(f"Unexpected files in {directory}: {', '.join(extra)}")
    return errors


def generate(ffmpeg: str, ffprobe: str) -> int:
    removed = prepare_output_directories()
    previous_manifest = load_manifest()
    may_reuse = bool(
        previous_manifest and previous_manifest.get("pipelineVersion") == PIPELINE_VERSION
    )
    metadata: dict[str, dict[str, Any]] = {}
    generated = 0
    reused = 0

    for index, cue in enumerate(CUES, start=1):
        if may_reuse and cue.destination.is_file():
            try:
                metadata[cue.name] = audit_file(ffmpeg, ffprobe, cue, cue.destination)
                reused += 1
                print(f"[{index:02d}/24] reuse    {cue.category}/{cue.name}.ogg")
                continue
            except (OSError, RuntimeError, ValueError, json.JSONDecodeError):
                pass

        print(f"[{index:02d}/24] generate {cue.category}/{cue.name}.ogg")
        metadata[cue.name] = synthesize(ffmpeg, ffprobe, cue)
        generated += 1

    changed = write_manifest(manifest_for(metadata))
    print(
        f"GENERATION OK: {len(metadata)}/24 valid cues "
        f"(18 SFX, 6 ambience); generated {generated}, reused {reused}, removed {removed}."
    )
    print(f"SFX: {SFX_ROOT}")
    print(f"Ambience: {AMBIENCE_ROOT}")
    print(f"Manifest: {MANIFEST_PATH} ({'updated' if changed else 'unchanged'})")
    return 0


def check(ffmpeg: str, ffprobe: str) -> int:
    errors = output_set_errors()
    metadata: dict[str, dict[str, Any]] = {}

    for cue in CUES:
        try:
            metadata[cue.name] = audit_file(ffmpeg, ffprobe, cue, cue.destination)
        except (OSError, RuntimeError, ValueError, json.JSONDecodeError) as error:
            errors.append(f"{cue.name}: {error}")

    manifest = load_manifest()
    if manifest is None:
        errors.append(f"Missing or invalid manifest: {MANIFEST_PATH}")
    elif len(metadata) == len(CUES) and manifest != manifest_for(metadata):
        errors.append("Manifest content does not match the probed audio catalog")

    for error in errors:
        print(f"ERROR: {error}", file=sys.stderr)
    status = "OK" if not errors and len(metadata) == len(CUES) else "FAILED"
    print(
        f"CHECK {status}: {len(metadata)}/24 valid cues "
        f"({sum(cue.name in metadata for cue in CUES[:18])}/18 SFX, "
        f"{sum(cue.name in metadata for cue in CUES[18:])}/6 ambience)."
    )
    print(f"SFX: {SFX_ROOT}")
    print(f"Ambience: {AMBIENCE_ROOT}")
    print(f"Manifest: {MANIFEST_PATH}")
    return 0 if status == "OK" else 1


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate deterministic Shardbound sound effects with local FFmpeg."
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="audit all generated files and the manifest without rewriting anything",
    )
    arguments = parser.parse_args()

    validate_catalog()
    ffmpeg = command_path("ffmpeg")
    ffprobe = command_path("ffprobe")
    return check(ffmpeg, ffprobe) if arguments.check else generate(ffmpeg, ffprobe)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, RuntimeError, subprocess.SubprocessError, ValueError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
