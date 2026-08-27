import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const provenance = JSON.parse(readFileSync(path.join(root, "artifacts/intro-video-provenance.json"), "utf8"));
const outputs = [
  "public/assets/video/shardbound-intro-pilot-hybrid.mp4",
  "public/assets/video/shardbound-intro-pilot-local.mp4",
];
const stems = [
  "public/assets/video/shardbound-intro-pilot-voices.m4a",
  "public/assets/video/shardbound-intro-pilot-effects.m4a",
  "public/assets/video/shardbound-intro-pilot-ambience.m4a",
];

function probe(relative) {
  const absolute = path.join(root, relative);
  const result = spawnSync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration,size:stream=codec_name,width,height,sample_rate,channels",
    "-of", "json",
    absolute,
  ], { encoding: "utf8", shell: false });
  if (result.status !== 0) throw new Error(result.stderr || `ffprobe failed for ${relative}`);
  return JSON.parse(result.stdout);
}

const reports = outputs.map((relative) => {
  const absolute = path.join(root, relative);
  const data = probe(relative);
  const video = data.streams.find((stream) => stream.codec_name === "h264");
  const audio = data.streams.find((stream) => stream.codec_name === "aac");
  const duration = Number(data.format.duration);
  if (!video || video.width !== 1280 || video.height !== 720) throw new Error(`${relative} must be H.264 1280x720`);
  if (!audio || Number(audio.sample_rate) !== 48_000 || audio.channels !== 2) throw new Error(`${relative} must use stereo 48 kHz AAC`);
  if (Math.abs(duration - 25) > 0.05) throw new Error(`${relative} has unexpected duration ${duration}`);
  return {
    file: relative,
    duration,
    bytes: statSync(absolute).size,
    sha256: createHash("sha256").update(readFileSync(absolute)).digest("hex"),
  };
});

const source = probe("public/assets/video/shardbound-intro-iona-heygen-source.mp4");
const sourceVideo = source.streams.find((stream) => stream.codec_name === "h264");
if (!sourceVideo || sourceVideo.width !== 720 || sourceVideo.height !== 1280) {
  throw new Error("HeyGen source must remain a 720x1280 H.264 portrait clip");
}
for (const sourceRecord of provenance.sources) {
  const sourcePath = path.join(root, sourceRecord.file);
  if (sha256(sourcePath) !== sourceRecord.sha256) {
    throw new Error(`Intro source hash does not match approved provenance: ${sourceRecord.file}`);
  }
}
const poster = path.join(root, "public/assets/video/shardbound-intro-pilot-poster.webp");
if (statSync(poster).size < 10_000) throw new Error("Intro poster is missing or unexpectedly small");

const stemReports = stems.map((relative) => {
  const absolute = path.join(root, relative);
  const data = probe(relative);
  const audio = data.streams.find((stream) => stream.codec_name === "aac");
  const duration = Number(data.format.duration);
  if (!audio || Number(audio.sample_rate) !== 48_000 || audio.channels !== 2) throw new Error(`${relative} must use stereo 48 kHz AAC`);
  if (Math.abs(duration - 25) > 0.05) throw new Error(`${relative} has unexpected duration ${duration}`);
  return { file: relative, duration, bytes: statSync(absolute).size, sha256: sha256(absolute) };
});

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

for (const relative of outputs) {
  const absolute = path.join(root, relative);
  const keyframes = spawnSync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey",
    "-show_entries", "frame=best_effort_timestamp_time", "-of", "csv=p=0", absolute,
  ], { encoding: "utf8", shell: false });
  if (keyframes.status !== 0) throw new Error(`Could not inspect keyframes for ${relative}`);
  const times = keyframes.stdout
    .split(/\r?\n/)
    .filter((value) => value.trim().length > 0)
    .map((value) => Number(value.replace(/,$/, "")))
    .filter(Number.isFinite);
  if (times.length !== 25 || times.some((time, index) => Math.abs(time - index) > 0.05)) {
    throw new Error(`${relative} must have one-second keyframes`);
  }
  const header = readFileSync(absolute).subarray(0, 100_000).toString("latin1");
  if (!header.includes("moov") || !header.includes("mdat") || header.indexOf("moov") > header.indexOf("mdat")) {
    throw new Error(`${relative} must place moov before mdat for faststart`);
  }
}

console.log(JSON.stringify({ status: "pass", outputs: reports, stems: stemReports }, null, 2));
