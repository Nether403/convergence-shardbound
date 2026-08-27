"""Round-trip representative generated voices through Deepgram Nova-3."""

from __future__ import annotations

import json
import hashlib
import os
import re
import shutil
import subprocess
import time
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "artifacts" / "voice-catalog.json"
REPORT = ROOT / "artifacts" / "voice-stt-audit.json"
TERM_REQUIREMENTS: dict[str, tuple[str, ...]] = {
    "Iona": (
        "iona",
        "i oh na",
        "i o na",
        "io na",
        "i o n a",
        "ionu",
        "ionus",
        "ayo na",
        "ione",
        "eye oh na",
    ),
    "Lattice-Nine": ("lattice nine", "lattice 9"),
    "Echo-of-Ash": ("echo of ash",),
    "Shardbound": ("shardbound", "shard bound"),
    "Caldrin": (
        "caldrin",
        "cal drin",
        "kaldren",
        "caldron",
        "cauldron",
        "caldrian",
        "caldryn",
    ),
    "Axis Engine": ("axis engine", "ax iss engine"),
}


def normalize(value: str) -> str:
    return " ".join(re.sub(r"[^a-z0-9 ]+", " ", value.lower()).split())


def contains_phrase(value: str, alternatives: tuple[str, ...]) -> bool:
    normalized = f" {normalize(value)} "
    return any(f" {normalize(alternative)} " in normalized for alternative in alternatives)


def validate_term_matcher() -> None:
    iona = TERM_REQUIREMENTS["Iona"]
    if contains_phrase("the regional archive", iona) or contains_phrase("a pioneer", iona):
        raise RuntimeError("Term matcher accepted a substring-only Iona false positive")
    if not contains_phrase("Iona Seven", iona) or not contains_phrase("Eye oh na Seven", iona):
        raise RuntimeError("Term matcher rejected a supported Iona pronunciation")


def run_deepgram(executable: str, audio_path: Path) -> dict[str, Any]:
    environment = os.environ.copy()
    environment["PYTHONUTF8"] = "1"
    environment["PYTHONIOENCODING"] = "utf-8"
    command = [
        executable,
        "-o",
        "json",
        "listen",
        str(audio_path),
        "--model",
        "nova-3",
        "--language",
        "en-US",
        "--non-interactive",
    ]
    last_error = "Deepgram STT failed"
    for attempt in range(3):
        result = subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=180,
            env=environment,
            shell=False,
        )
        output = (result.stderr or result.stdout or "Deepgram STT failed").strip()
        if result.returncode == 0:
            try:
                return json.loads(result.stdout)
            except json.JSONDecodeError:
                last_error = f"Deepgram STT returned invalid JSON: {result.stdout[-800:]}"
        else:
            last_error = output[-1200:]
        retryable = any(status in output for status in ("HTTP 429", "HTTP 500", "HTTP 502", "HTTP 503", "HTTP 504"))
        if not retryable or attempt == 2:
            break
        time.sleep(2 ** attempt)
    raise RuntimeError(last_error)


def transcript(payload: dict[str, Any]) -> tuple[str, float]:
    alternatives = payload["results"]["channels"][0]["alternatives"]
    if not alternatives:
        return "", 0.0
    return str(alternatives[0].get("transcript", "")), float(alternatives[0].get("confidence", 0))


def select_jobs(jobs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    selected: dict[str, dict[str, Any]] = {}
    by_speaker: dict[str, list[dict[str, Any]]] = {}
    for job in jobs:
        by_speaker.setdefault(job["speakerId"], []).append(job)
    for speaker_jobs in by_speaker.values():
        representative = min(speaker_jobs, key=lambda job: abs(len(job["spokenText"]) - 90))
        selected[representative["audioId"]] = representative
    for job in jobs:
        if any(term in job["displayText"] for term in TERM_REQUIREMENTS):
            selected[job["audioId"]] = job
    return list(selected.values())


def main() -> int:
    validate_term_matcher()
    executable = shutil.which("deepgram")
    if not executable:
        raise RuntimeError("Deepgram CLI is not available")
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    jobs = select_jobs(catalog["jobs"])
    records: list[dict[str, Any]] = []
    failed = 0

    for index, job in enumerate(jobs, start=1):
        audio_path = (ROOT / job["outputFile"]).resolve()
        if not audio_path.is_file():
            raise RuntimeError(f"Missing runtime audio: {job['audioId']}")
        print(f"[{index}/{len(jobs)}] Transcribing {job['audioId']}...")
        payload = run_deepgram(executable, audio_path)
        actual, confidence = transcript(payload)
        expected_normalized = normalize(job["spokenText"])
        actual_normalized = normalize(actual)
        similarity = round(SequenceMatcher(None, expected_normalized, actual_normalized).ratio(), 4)
        required_terms = {
            term: alternatives
            for term, alternatives in TERM_REQUIREMENTS.items()
            if term in job["displayText"]
        }
        term_results = {
            term: contains_phrase(actual_normalized, alternatives)
            for term, alternatives in required_terms.items()
        }
        required_terms_passed = all(term_results.values())
        passed = similarity >= 0.82 and confidence >= 0.75 and required_terms_passed
        if not passed:
            failed += 1
        records.append(
            {
                "audioId": job["audioId"],
                "speakerId": job["speakerId"],
                "jobHash": job["hash"],
                "audioSha256": hashlib.sha256(audio_path.read_bytes()).hexdigest(),
                "expected": job["spokenText"],
                "transcript": actual,
                "confidence": round(confidence, 4),
                "similarity": similarity,
                "requiredTerms": term_results,
                "requiredTermsPassed": required_terms_passed,
                "passed": passed,
            }
        )

    report = {
        "version": 1,
        "model": "nova-3",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "catalogSha256": hashlib.sha256(CATALOG.read_bytes()).hexdigest(),
        "catalogPipelineVersion": catalog["pipelineVersion"],
        "sampleCount": len(records),
        "failedCount": failed,
        "records": records,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"STT audit: {len(records) - failed}/{len(records)} passed; report written to {REPORT}.")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
