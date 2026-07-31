"""Generate and audit Shardbound dialogue through the authenticated Deepgram CLI."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CATALOG = ROOT / "artifacts" / "voice-catalog.json"
DEFAULT_STATE = ROOT / "artifacts" / "voice-generation-state.json"
TEXT_ROOT = ROOT / "artifacts" / "audio" / "text"
WAV_ROOT = ROOT / "artifacts" / "audio" / "wav"
RUNTIME_MANIFEST = ROOT / "public" / "assets" / "audio" / "voice-manifest.json"


def atomic_json(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def command_path(name: str) -> str:
    executable = shutil.which(name)
    if not executable:
        raise RuntimeError(f"Required executable is not available: {name}")
    return executable


def run(command: list[str], *, timeout: int, capture: bool = True) -> subprocess.CompletedProcess[str]:
    environment = os.environ.copy()
    environment["PYTHONUTF8"] = "1"
    environment["PYTHONIOENCODING"] = "utf-8"
    return subprocess.run(
        command,
        check=False,
        capture_output=capture,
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
    raise RuntimeError(f"{label} failed: {detail[-1200:]}")


def safe_project_path(relative: str) -> Path:
    destination = (ROOT / relative).resolve()
    if destination != ROOT and ROOT not in destination.parents:
        raise RuntimeError(f"Refusing path outside project root: {relative}")
    return destination


def probe(ffprobe: str, audio_path: Path) -> dict[str, Any]:
    result = run(
        [
            ffprobe,
            "-v",
            "error",
            "-show_entries",
            "format=format_name,duration,size:stream=codec_name,sample_rate,channels",
            "-of",
            "json",
            str(audio_path),
        ],
        timeout=30,
    )
    require_success(result, f"ffprobe {audio_path.name}")
    payload = json.loads(result.stdout)
    streams = payload.get("streams", [])
    if len(streams) != 1:
        raise RuntimeError(f"{audio_path.name} must contain exactly one audio stream")
    stream = streams[0]
    format_data = payload.get("format", {})
    metadata = {
        "container": str(format_data.get("format_name", "")),
        "codec": str(stream.get("codec_name", "")),
        "sampleRate": int(stream.get("sample_rate", 0)),
        "channels": int(stream.get("channels", 0)),
        "duration": round(float(format_data.get("duration", 0)), 3),
        "sizeBytes": int(format_data.get("size", 0)),
    }
    if metadata["codec"] != "opus":
        raise RuntimeError(f"{audio_path.name} uses {metadata['codec']}, expected Opus")
    if metadata["container"] != "ogg":
        raise RuntimeError(f"{audio_path.name} uses {metadata['container']}, expected Ogg")
    if metadata["sampleRate"] != 48_000 or metadata["channels"] != 1:
        raise RuntimeError(f"{audio_path.name} must be mono 48 kHz")
    if not 0.25 <= metadata["duration"] <= 120:
        raise RuntimeError(f"{audio_path.name} has invalid duration {metadata['duration']}s")
    if metadata["sizeBytes"] < 1_000:
        raise RuntimeError(f"{audio_path.name} is unexpectedly small")
    return metadata


def volume_metrics(ffmpeg: str, audio_path: Path) -> dict[str, float]:
    null_target = "NUL" if os.name == "nt" else "/dev/null"
    result = run(
        [ffmpeg, "-hide_banner", "-i", str(audio_path), "-af", "volumedetect", "-f", "null", null_target],
        timeout=60,
    )
    output = f"{result.stdout}\n{result.stderr}"
    mean_match = re.search(r"mean_volume:\s*(-?[0-9.]+) dB", output)
    max_match = re.search(r"max_volume:\s*(-?[0-9.]+) dB", output)
    if not mean_match or not max_match:
        raise RuntimeError(f"Could not read volume metrics for {audio_path.name}")
    metrics = {
        "meanVolumeDb": float(mean_match.group(1)),
        "maxVolumeDb": float(max_match.group(1)),
    }
    if metrics["maxVolumeDb"] > -0.1:
        raise RuntimeError(f"{audio_path.name} may clip at {metrics['maxVolumeDb']} dB")
    if metrics["meanVolumeDb"] < -38:
        raise RuntimeError(f"{audio_path.name} is too quiet at {metrics['meanVolumeDb']} dB")
    return metrics


def synthesize(
    deepgram: str,
    ffmpeg: str,
    ffprobe: str,
    job: dict[str, Any],
    destination: Path,
) -> dict[str, Any]:
    audio_id = str(job["audioId"])
    text_path = TEXT_ROOT / f"{audio_id}.txt"
    wav_path = WAV_ROOT / f"{audio_id}.wav"
    wav_temporary = wav_path.with_suffix(".tmp.wav")
    ogg_temporary = destination.with_suffix(".tmp.ogg")
    text_path.parent.mkdir(parents=True, exist_ok=True)
    wav_path.parent.mkdir(parents=True, exist_ok=True)
    destination.parent.mkdir(parents=True, exist_ok=True)
    text_path.write_text(str(job["spokenText"]) + "\n", encoding="utf-8")
    wav_temporary.unlink(missing_ok=True)
    ogg_temporary.unlink(missing_ok=True)

    speech = run(
        [
            deepgram,
            "speak",
            "--file",
            str(text_path),
            "--model",
            str(job["model"]),
            "--output",
            str(wav_temporary),
            "--encoding",
            "linear16",
            "--container",
            "wav",
            "--non-interactive",
        ],
        timeout=180,
    )
    require_success(speech, f"Deepgram {audio_id}")
    if not wav_temporary.is_file() or wav_temporary.stat().st_size < 1_000:
        raise RuntimeError(f"Deepgram produced no usable WAV for {audio_id}")
    os.replace(wav_temporary, wav_path)

    encoded = run(
        [
            ffmpeg,
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(wav_path),
            "-af",
            "loudnorm=I=-19:TP=-2:LRA=11",
            "-ac",
            "1",
            "-ar",
            "48000",
            "-c:a",
            "libopus",
            "-b:a",
            "72k",
            "-vbr",
            "on",
            "-application",
            "audio",
            str(ogg_temporary),
        ],
        timeout=180,
    )
    require_success(encoded, f"FFmpeg encode {audio_id}")
    metadata = probe(ffprobe, ogg_temporary)
    metadata.update(volume_metrics(ffmpeg, ogg_temporary))
    os.replace(ogg_temporary, destination)
    return metadata


def runtime_manifest(catalog: dict[str, Any], state: dict[str, Any]) -> dict[str, Any]:
    entries: dict[str, Any] = {}
    for job in catalog["jobs"]:
        completed = state["completed"].get(job["audioId"])
        destination = safe_project_path(job["outputFile"])
        if (
            not completed
            or completed.get("hash") != job["hash"]
            or not destination.is_file()
        ):
            continue
        entries[job["audioId"]] = {
            "file": f"/assets/audio/voices/{job['audioId']}.ogg",
            "speakerId": job["speakerId"],
            "duration": completed["duration"],
        }
    return {"version": 1, "pipelineVersion": catalog["pipelineVersion"], "entries": entries}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    parser.add_argument("--state", type=Path, default=DEFAULT_STATE)
    parser.add_argument("--speaker", action="append", default=[])
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--check", action="store_true")
    arguments = parser.parse_args()

    ffmpeg = command_path("ffmpeg")
    ffprobe = command_path("ffprobe")
    catalog = json.loads(arguments.catalog.resolve().read_text(encoding="utf-8"))
    jobs: list[dict[str, Any]] = catalog["jobs"]
    if arguments.speaker:
        allowed = set(arguments.speaker)
        jobs = [job for job in jobs if job["speakerId"] in allowed]

    state: dict[str, Any] = {
        "version": 1,
        "pipelineVersion": catalog["pipelineVersion"],
        "completed": {},
        "failed": {},
    }
    if arguments.state.is_file():
        state = json.loads(arguments.state.read_text(encoding="utf-8"))
    if state.get("pipelineVersion") != catalog["pipelineVersion"]:
        state = {
            "version": 1,
            "pipelineVersion": catalog["pipelineVersion"],
            "completed": {},
            "failed": {},
        }

    pending: list[tuple[dict[str, Any], Path]] = []
    invalid: list[str] = []
    for job in jobs:
        destination = safe_project_path(job["outputFile"])
        completed = state["completed"].get(job["audioId"])
        if completed and completed.get("hash") == job["hash"] and destination.is_file():
            try:
                probe(ffprobe, destination)
                volume_metrics(ffmpeg, destination)
            except Exception as error:
                invalid.append(f"{job['audioId']}: {error}")
                pending.append((job, destination))
            continue
        pending.append((job, destination))

    if arguments.check:
        manifest = runtime_manifest(catalog, state)
        missing = len(pending)
        valid = len(jobs) - missing
        manifest_matches = False
        try:
            manifest_matches = json.loads(RUNTIME_MANIFEST.read_text(encoding="utf-8")) == manifest
        except (OSError, json.JSONDecodeError):
            manifest_matches = False
        print(
            f"CHECK {'OK' if missing == 0 and not invalid and manifest_matches else 'INCOMPLETE'}: "
            f"{valid}/{len(jobs)} selected runtime clips valid; {missing} missing. "
            f"Runtime manifest contains {len(manifest['entries'])}/{len(catalog['jobs'])} total entries "
            f"and {'matches' if manifest_matches else 'does not match'} the expected manifest."
        )
        return 0 if missing == 0 and not invalid and manifest_matches else 1

    if arguments.limit > 0:
        pending = pending[: arguments.limit]

    deepgram = command_path("deepgram")
    auth = run([deepgram, "whoami"], timeout=120)
    require_success(auth, "Deepgram authentication check")
    print(
        f"Voice plan: {len(jobs)} selected, {len(pending)} pending, "
        f"{len(invalid)} invalid existing clips; credentials remain in the Deepgram keyring."
    )

    succeeded = 0
    for index, (job, destination) in enumerate(pending, start=1):
        audio_id = job["audioId"]
        print(f"[{index}/{len(pending)}] {job['speakerName']}: {audio_id}")
        try:
            metadata = synthesize(deepgram, ffmpeg, ffprobe, job, destination)
            state["completed"][audio_id] = {
                "hash": job["hash"],
                "file": job["outputFile"],
                "model": job["model"],
                "speakerId": job["speakerId"],
                **metadata,
            }
            state["failed"].pop(audio_id, None)
            succeeded += 1
        except Exception as error:
            state["failed"][audio_id] = {"hash": job["hash"], "error": str(error)}
            print(f"FAILED {audio_id}: {error}", file=sys.stderr)
        atomic_json(arguments.state, state)
        atomic_json(RUNTIME_MANIFEST, runtime_manifest(catalog, state))

    print(f"Generation finished: {succeeded} succeeded, {len(pending) - succeeded} failed.")
    return 0 if succeeded == len(pending) else 1


if __name__ == "__main__":
    raise SystemExit(main())
