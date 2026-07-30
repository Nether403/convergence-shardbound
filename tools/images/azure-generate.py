#!/usr/bin/env python3
"""Generate the Shardbound image catalog through Azure OpenAI GPT Image."""

from __future__ import annotations

import argparse
import ast
import base64
import binascii
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import tempfile
import time
from typing import Any
from urllib.parse import urlsplit, urlunsplit

import httpx
from PIL import Image, UnidentifiedImageError, features


PROJECT_ROOT = Path(__file__).resolve().parents[2]
WORKSPACE_ROOT = PROJECT_ROOT.parent
CATALOG_PATH = PROJECT_ROOT / "artifacts" / "image-catalog.json"
STATE_PATH = PROJECT_ROOT / "artifacts" / "image-generation-state.json"
CREDENTIALS_PATH = WORKSPACE_ROOT / "Azurecredentials.txt"
OUTPUT_ROOT = PROJECT_ROOT / "public" / "assets" / "images"

EXPECTED_COUNTS = {"world": 5, "portrait": 22, "scene": 42, "title": 1}
RETRYABLE_STATUS_CODES = {408, 409, 429, 500, 502, 503, 504}
REQUEST_TIMEOUT_SECONDS = 600.0
MAX_ATTEMPTS = 3
MIN_REQUEST_INTERVAL_SECONDS = 6.1
WEBP_QUALITY = 88
ID_PATTERN = re.compile(r"^[a-z0-9]+(?:[._-][a-z0-9]+)*$")
ASSIGNMENT_PATTERN = re.compile(
    r"^\s*([A-Za-z][A-Za-z0-9 _.\-]*?)\s*(?::|=)\s*(.*?)\s*$"
)


class ToolError(RuntimeError):
    """A safe, user-facing image tooling error."""


@dataclass(frozen=True)
class CatalogEntry:
    id: str
    kind: str
    file: str
    width: int
    height: int
    prompt: str


@dataclass(frozen=True)
class AzureConfig:
    base_url: str
    api_key: str
    deployment: str


@dataclass(frozen=True)
class CredentialCandidate:
    key: str
    value: str


class RequestPacer:
    """Keep every HTTP attempt at or below the configured request rate."""

    def __init__(self, interval_seconds: float) -> None:
        self._interval_seconds = interval_seconds
        self._last_started: float | None = None

    def wait(self) -> None:
        now = time.monotonic()
        if self._last_started is not None:
            remaining = self._interval_seconds - (now - self._last_started)
            if remaining > 0:
                time.sleep(remaining)
        self._last_started = time.monotonic()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate missing Shardbound catalog images with resumable state."
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Validate credentials, catalog, state, and files without network calls or writes.",
    )
    parser.add_argument(
        "--kind",
        action="append",
        choices=tuple(EXPECTED_COUNTS),
        help="Restrict work to a kind. Repeat to select multiple kinds.",
    )
    parser.add_argument(
        "--limit",
        type=_non_negative_int,
        help="Attempt at most this many pending images after kind filtering.",
    )
    return parser.parse_args()


def _non_negative_int(raw: str) -> int:
    try:
        value = int(raw)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("must be a non-negative integer") from exc
    if value < 0:
        raise argparse.ArgumentTypeError("must be a non-negative integer")
    return value


def _read_json(path: Path, label: str) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8-sig"))
    except FileNotFoundError as exc:
        raise ToolError(f"{label} is missing: {path}") from exc
    except json.JSONDecodeError as exc:
        raise ToolError(f"{label} is not valid JSON at line {exc.lineno}.") from exc
    if not isinstance(payload, dict):
        raise ToolError(f"{label} must contain a JSON object.")
    return payload


def _destination(relative_file: str) -> Path:
    if "\\" in relative_file:
        raise ToolError(f"Catalog output path must use forward slashes: {relative_file}")
    relative = PurePosixPath(relative_file)
    expected_parent = PurePosixPath("public/assets/images")
    if relative.is_absolute() or ".." in relative.parts or relative.parent != expected_parent:
        raise ToolError(
            f"Catalog output must be directly under public/assets/images: {relative_file}"
        )

    destination = PROJECT_ROOT.joinpath(*relative.parts).resolve()
    project_root = PROJECT_ROOT.resolve()
    output_root = OUTPUT_ROOT.resolve()
    if not destination.is_relative_to(project_root) or destination.parent != output_root:
        raise ToolError(f"Catalog output escapes the project root: {relative_file}")
    return destination


def load_catalog() -> list[CatalogEntry]:
    payload = _read_json(CATALOG_PATH, "Image catalog")
    if payload.get("version") != 1:
        raise ToolError("Image catalog version must be 1.")

    descriptions = payload.get("characterVisualDescriptions")
    if not isinstance(descriptions, dict) or len(descriptions) != 22:
        raise ToolError("Image catalog must define 22 stable character visual descriptions.")
    if any(not isinstance(value, str) or not value.strip() for value in descriptions.values()):
        raise ToolError("Every character visual description must be a non-empty string.")

    raw_entries = payload.get("entries")
    if not isinstance(raw_entries, list):
        raise ToolError("Image catalog entries must be an array.")

    entries: list[CatalogEntry] = []
    seen_ids: set[str] = set()
    for index, raw_entry in enumerate(raw_entries):
        if not isinstance(raw_entry, dict):
            raise ToolError(f"Catalog entry {index} must be an object.")

        image_id = raw_entry.get("id")
        kind = raw_entry.get("kind")
        relative_file = raw_entry.get("file")
        width = raw_entry.get("width")
        height = raw_entry.get("height")
        prompt = raw_entry.get("prompt")
        if not isinstance(image_id, str) or not ID_PATTERN.fullmatch(image_id):
            raise ToolError(f"Catalog entry {index} has an invalid ID.")
        if image_id in seen_ids:
            raise ToolError(f"Catalog contains duplicate ID: {image_id}")
        if kind not in EXPECTED_COUNTS:
            raise ToolError(f"Catalog entry {image_id} has an invalid kind.")
        if not isinstance(relative_file, str):
            raise ToolError(f"Catalog entry {image_id} has no output file.")
        if type(width) is not int or type(height) is not int:
            raise ToolError(f"Catalog entry {image_id} has invalid dimensions.")
        if not isinstance(prompt, str) or not prompt.strip():
            raise ToolError(f"Catalog entry {image_id} has an empty prompt.")

        expected_size = (1024, 1536) if kind == "portrait" else (1536, 1024)
        if (width, height) != expected_size:
            raise ToolError(
                f"Catalog entry {image_id} must be {expected_size[0]}x{expected_size[1]}."
            )
        if PurePosixPath(relative_file).name != f"{image_id}.webp":
            raise ToolError(f"Catalog entry {image_id} has a mismatched filename.")
        _destination(relative_file)

        entries.append(
            CatalogEntry(
                id=image_id,
                kind=kind,
                file=relative_file,
                width=width,
                height=height,
                prompt=prompt,
            )
        )
        seen_ids.add(image_id)

    counts = Counter(entry.kind for entry in entries)
    if len(entries) != 70 or dict(counts) != EXPECTED_COUNTS:
        raise ToolError(
            f"Catalog must contain exactly 70 entries with counts {EXPECTED_COUNTS}; got {dict(counts)}."
        )
    return entries


def _normalize_key(raw: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", raw.lower()).strip("_")


def _literal_credential(raw: str) -> str | None:
    value = raw.strip().rstrip(",").strip()
    if not value:
        return None
    if value[:1] in {'"', "'"}:
        try:
            parsed = ast.literal_eval(value)
        except (SyntaxError, ValueError):
            return None
        return parsed.strip() if isinstance(parsed, str) and parsed.strip() else None
    if value.isidentifier():
        return None
    if value.startswith("https://"):
        return value
    if re.fullmatch(r"[A-Za-z0-9._~+/=\-]{6,}", value):
        return value
    return None


def _credential_candidates(text: str) -> list[CredentialCandidate]:
    candidates: list[CredentialCandidate] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        match = ASSIGNMENT_PATTERN.match(line)
        if match is None:
            continue
        value = _literal_credential(match.group(2))
        if value is not None:
            candidates.append(
                CredentialCandidate(key=_normalize_key(match.group(1)), value=value)
            )
    return candidates


def _choose_credential(
    candidates: list[CredentialCandidate], aliases: tuple[str, ...]
) -> str | None:
    for alias in aliases:
        for candidate in candidates:
            if candidate.key == alias:
                return candidate.value
    return None


def _normalize_base_url(endpoint: str) -> str:
    value = endpoint.strip().rstrip("/")
    parts = urlsplit(value)
    if parts.scheme != "https" or not parts.netloc or parts.username or parts.password:
        raise ToolError("Azure endpoint must be a credential-free HTTPS URL.")

    path = parts.path.rstrip("/")
    for suffix in ("/images/generations", "/images/edits", "/images"):
        if path.endswith(suffix):
            path = path[: -len(suffix)]
            break
    if not path.endswith("/openai/v1"):
        path = f"{path}/openai/v1" if path else "/openai/v1"
    return urlunsplit((parts.scheme, parts.netloc, path, "", ""))


def load_credentials() -> AzureConfig:
    try:
        text = CREDENTIALS_PATH.read_text(encoding="utf-8-sig")
    except FileNotFoundError as exc:
        raise ToolError(f"Azure credential file is missing: {CREDENTIALS_PATH}") from exc
    except OSError as exc:
        raise ToolError("Azure credential file could not be read.") from exc

    candidates = _credential_candidates(text)
    endpoint = _choose_credential(
        candidates,
        (
            "endpoint",
            "azure_openai_endpoint",
            "azure_endpoint",
            "base_url",
        ),
    )
    deployment = _choose_credential(
        candidates,
        (
            "deployment_name",
            "azure_openai_deployment",
            "deployment",
            "model",
        ),
    )
    api_key = _choose_credential(
        candidates,
        ("api_key", "azure_openai_api_key", "azure_api_key", "key"),
    )
    if endpoint is None or deployment is None or api_key is None:
        raise ToolError(
            "Azurecredentials.txt must provide endpoint, api_key, and deployment_name values."
        )
    if not re.fullmatch(r"[A-Za-z0-9._\-]{1,128}", deployment):
        raise ToolError("Azure deployment name contains unsupported characters.")
    if len(api_key) < 16:
        raise ToolError("Azure API key is unexpectedly short.")
    return AzureConfig(
        base_url=_normalize_base_url(endpoint),
        api_key=api_key,
        deployment=deployment,
    )


def load_state() -> dict[str, Any]:
    if not STATE_PATH.exists():
        return {"version": 1, "completed": {}, "failed": {}}
    state = _read_json(STATE_PATH, "Image generation state")
    if state.get("version") != 1:
        raise ToolError("Image generation state version must be 1.")
    if not isinstance(state.get("completed"), dict) or not isinstance(
        state.get("failed"), dict
    ):
        raise ToolError("Image generation state must contain completed and failed objects.")
    return state


def save_state(state: dict[str, Any]) -> None:
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=STATE_PATH.parent,
            prefix=f".{STATE_PATH.name}.",
            suffix=".tmp",
            delete=False,
        ) as handle:
            temporary_path = Path(handle.name)
            json.dump(state, handle, indent=2, ensure_ascii=True)
            handle.write("\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary_path, STATE_PATH)
        temporary_path = None
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def classify_entries(
    entries: list[CatalogEntry], state: dict[str, Any]
) -> tuple[list[CatalogEntry], list[CatalogEntry], list[CatalogEntry], list[CatalogEntry]]:
    completed = state["completed"]
    ready: list[CatalogEntry] = []
    stale: list[CatalogEntry] = []
    untracked_files: list[CatalogEntry] = []
    pending: list[CatalogEntry] = []
    for entry in entries:
        exists = _destination(entry.file).is_file()
        manifest_completed = entry.id in completed
        if manifest_completed and exists:
            ready.append(entry)
            continue
        pending.append(entry)
        if manifest_completed:
            stale.append(entry)
        elif exists:
            untracked_files.append(entry)
    return ready, stale, untracked_files, pending


def print_check(
    entries: list[CatalogEntry],
    state: dict[str, Any],
    selected_entries: list[CatalogEntry],
) -> None:
    ready, stale, untracked_files, pending = classify_entries(entries, state)
    selected_ids = {entry.id for entry in selected_entries}
    selected_pending = [entry for entry in pending if entry.id in selected_ids]
    catalog_ids = {entry.id for entry in entries}
    unknown_completed = set(state["completed"]) - catalog_ids
    unknown_failed = set(state["failed"]) - catalog_ids

    print("CHECK OK: provider calls disabled; no files or state were changed.")
    print("Catalog: 70 entries (5 world, 22 portrait, 42 scene, 1 title).")
    print("Credentials: endpoint, API key, and deployment parsed successfully (values hidden).")
    print(
        "Reconciliation: "
        f"{len(ready)} skippable, {len(stale)} state-completed but missing, "
        f"{len(untracked_files)} existing but not state-completed, {len(pending)} pending."
    )
    print(f"Selected pending after --kind filtering: {len(selected_pending)}.")
    if unknown_completed or unknown_failed:
        print(
            "State warning: "
            f"{len(unknown_completed)} unknown completed and {len(unknown_failed)} unknown failed IDs."
        )


def _azure_error(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return "unparseable error response"
    if not isinstance(payload, dict):
        return "unparseable error response"
    error = payload.get("error")
    if isinstance(error, str):
        return _bounded_message(error)
    if isinstance(error, dict):
        code = error.get("code")
        message = error.get("message")
        parts = [str(value) for value in (code, message) if value]
        return _bounded_message(": ".join(parts) or "unknown Azure error")
    return "unknown Azure error"


def _bounded_message(message: str) -> str:
    return " ".join(message.split())[:500]


def _retry_delay(response: httpx.Response, attempt: int) -> float:
    retry_after = response.headers.get("retry-after")
    if retry_after:
        try:
            return max(0.0, float(retry_after))
        except ValueError:
            pass
    retry_after_ms = response.headers.get("retry-after-ms")
    if retry_after_ms:
        try:
            return max(0.0, float(retry_after_ms) / 1000.0)
        except ValueError:
            pass
    return min(60.0, 5.0 * (2**attempt))


def request_image(
    client: httpx.Client,
    config: AzureConfig,
    entry: CatalogEntry,
    pacer: RequestPacer,
) -> Image.Image:
    url = f"{config.base_url}/images/generations?api-version=preview"
    headers = {
        "api-key": config.api_key,
        "User-Agent": "shardbound-image-recovery/1.0",
    }
    payload = {
        "model": config.deployment,
        "prompt": entry.prompt,
        "n": 1,
        "size": f"{entry.width}x{entry.height}",
        "quality": "high",
        "output_format": "png",
    }

    response: httpx.Response | None = None
    for attempt in range(MAX_ATTEMPTS):
        pacer.wait()
        try:
            response = client.post(
                url,
                headers=headers,
                json=payload,
                timeout=REQUEST_TIMEOUT_SECONDS,
            )
        except httpx.TimeoutException as exc:
            if attempt < MAX_ATTEMPTS - 1:
                time.sleep(min(60.0, 5.0 * (2**attempt)))
                continue
            raise ToolError(
                f"Azure image request timed out after {REQUEST_TIMEOUT_SECONDS:g} seconds."
            ) from exc
        except httpx.HTTPError as exc:
            if attempt < MAX_ATTEMPTS - 1:
                time.sleep(min(60.0, 5.0 * (2**attempt)))
                continue
            raise ToolError(
                f"Azure image transport failed after {MAX_ATTEMPTS} attempts ({type(exc).__name__})."
            ) from exc

        if response.is_success:
            break
        if response.status_code in RETRYABLE_STATUS_CODES and attempt < MAX_ATTEMPTS - 1:
            time.sleep(_retry_delay(response, attempt))
            continue
        raise ToolError(
            f"Azure image request returned HTTP {response.status_code}: {_azure_error(response)}"
        )

    if response is None or not response.is_success:
        raise ToolError("Azure image request exhausted its retry policy.")

    try:
        response_payload = response.json()
        encoded = response_payload["data"][0]["b64_json"]
        if not isinstance(encoded, str):
            raise TypeError
        raw_image = base64.b64decode(encoded, validate=True)
    except (KeyError, IndexError, TypeError, ValueError, binascii.Error) as exc:
        raise ToolError("Azure response contained no valid base64 image data.") from exc

    try:
        with Image.open(io.BytesIO(raw_image)) as source:
            source.load()
            mode = "RGBA" if "A" in source.getbands() else "RGB"
            image = source.convert(mode)
    except (UnidentifiedImageError, OSError) as exc:
        raise ToolError("Azure returned malformed image data.") from exc

    if image.size != (entry.width, entry.height):
        raise ToolError(
            f"Azure returned {image.width}x{image.height} for {entry.id}; expected {entry.width}x{entry.height}."
        )
    return image


def save_webp(image: Image.Image, entry: CatalogEntry) -> None:
    destination = _destination(entry.file)
    destination.parent.mkdir(parents=True, exist_ok=True)
    file_descriptor, temporary_name = tempfile.mkstemp(
        dir=destination.parent,
        prefix=f".{destination.name}.",
        suffix=".tmp.webp",
    )
    os.close(file_descriptor)
    temporary_path = Path(temporary_name)
    try:
        image.save(
            temporary_path,
            format="WEBP",
            quality=WEBP_QUALITY,
            method=6,
            exact=True,
        )
        with Image.open(temporary_path) as verification:
            verification.load()
            if verification.format != "WEBP" or verification.size != (
                entry.width,
                entry.height,
            ):
                raise ToolError(f"WebP verification failed for {entry.id}.")
        os.replace(temporary_path, destination)
    finally:
        temporary_path.unlink(missing_ok=True)


def state_success(
    state: dict[str, Any], entry: CatalogEntry, deployment: str
) -> None:
    state["completed"][entry.id] = {
        "file": entry.file,
        "width": entry.width,
        "height": entry.height,
        "model": deployment,
    }
    state["failed"].pop(entry.id, None)
    save_state(state)


def state_failure(
    state: dict[str, Any], entry: CatalogEntry, deployment: str, error: str
) -> None:
    state["completed"].pop(entry.id, None)
    state["failed"][entry.id] = {
        "file": entry.file,
        "width": entry.width,
        "height": entry.height,
        "model": deployment,
        "error": _bounded_message(error),
        "attemptedAt": datetime.now(timezone.utc).isoformat(),
    }
    save_state(state)


def generate(
    entries: list[CatalogEntry],
    state: dict[str, Any],
    config: AzureConfig,
    limit: int | None,
) -> int:
    _, stale, untracked_files, pending = classify_entries(entries, state)
    if limit is not None:
        pending = pending[:limit]
    print(
        f"Generation plan: {len(pending)} pending; "
        f"{len(stale)} have stale completion records and "
        f"{len(untracked_files)} have untracked files that will be regenerated."
    )
    if not pending:
        print("Nothing to generate.")
        return 0

    pacer = RequestPacer(MIN_REQUEST_INTERVAL_SECONDS)
    failures = 0
    with httpx.Client() as client:
        for index, entry in enumerate(pending, start=1):
            print(
                f"[{index}/{len(pending)}] Generating {entry.id} "
                f"({entry.kind}, {entry.width}x{entry.height})"
            )
            try:
                image = request_image(client, config, entry, pacer)
                save_webp(image, entry)
                state_success(state, entry, config.deployment)
                print(f"[{index}/{len(pending)}] Saved {entry.file}")
            except (ToolError, OSError) as exc:
                failures += 1
                safe_error = _bounded_message(str(exc)).replace(
                    config.api_key, "[redacted]"
                )
                state_failure(state, entry, config.deployment, safe_error)
                print(f"[{index}/{len(pending)}] FAILED {entry.id}: {safe_error}")

    print(f"Generation finished: {len(pending) - failures} succeeded, {failures} failed.")
    return 1 if failures else 0


def main() -> int:
    args = parse_args()
    entries = load_catalog()
    config = load_credentials()
    state = load_state()
    selected_kinds = set(args.kind or EXPECTED_COUNTS)
    selected_entries = [entry for entry in entries if entry.kind in selected_kinds]

    if not features.check("webp"):
        raise ToolError("Pillow was built without WebP support.")
    if args.check:
        print_check(entries, state, selected_entries)
        return 0
    return generate(selected_entries, state, config, args.limit)


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except ToolError as exc:
        print(f"ERROR: {exc}")
        raise SystemExit(2) from None
