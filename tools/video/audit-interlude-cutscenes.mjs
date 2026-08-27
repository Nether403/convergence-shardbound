import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const provenance = JSON.parse(readFileSync(path.join(root, "artifacts/interlude-video-provenance.json"), "utf8"));
const definitions = [
  { slug: "nettle-debtless-seed", duration: 26, speaker: "NETTLE" },
  { slug: "iona-unarchived-minute", duration: 24, speaker: "IONA-7" },
  { slug: "caldrin-open-oath", duration: 27, speaker: "CALDRIN" },
];
const requiredSources = new Set([
  ...["nettle", "iona-7", "caldrin"].flatMap((character) => [
    `public/assets/images/image.portrait.${character}.webp`,
    `public/assets/video/interludes/${character}-heygen-source.mp4`,
  ]),
  ...["nettle", "iona-7", "caldrin"].flatMap((character) =>
    ["001", "003", "004", "006"].map((sequence) =>
      `public/assets/audio/voices/audio.hub.interlude-${character}.${sequence}.ogg`
    )
  ),
  "public/assets/audio/ambience/ambience-briar.ogg",
  "public/assets/audio/ambience/ambience-helix.ogg",
  "public/assets/audio/ambience/ambience-march.ogg",
  "public/assets/audio/sfx/law-debt.ogg",
  "public/assets/audio/sfx/law-observation.ogg",
  "public/assets/audio/sfx/law-oath.ogg",
]);

const sha256 = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
function probe(file) {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration,size:stream=codec_name,width,height,sample_rate,channels", "-of", "json", file], { encoding: "utf8", shell: false });
  if (result.status !== 0) throw new Error(result.stderr || `ffprobe failed for ${file}`);
  return JSON.parse(result.stdout);
}

const recordedSources = new Set(provenance.sources.map((source) => source.file));
if (recordedSources.size !== requiredSources.size
  || [...requiredSources].some((source) => !recordedSources.has(source))) {
  throw new Error("Interlude provenance must contain the exact required source set");
}
for (const source of provenance.sources) {
  const file = path.join(root, source.file);
  if (sha256(file) !== source.sha256) throw new Error(`Provenance mismatch: ${source.file}`);
}
if (!Number.isInteger(provenance.creditReceipt?.premiumCreditsRemaining)
  || provenance.creditReceipt.premiumCreditsRemaining < 0) {
  throw new Error("Missing provider credit receipt");
}
for (const review of provenance.identityReview ?? []) {
  if (review.decision !== "approved-canonical-identity-all-sampled-frames"
    || sha256(path.join(root, review.masterFile)) !== review.masterSha256
    || sha256(path.join(root, review.contactSheet)) !== review.contactSheetSha256) {
    throw new Error(`Identity review evidence mismatch: ${review.character}`);
  }
}
if (provenance.identityReview?.length !== 3) throw new Error("All three companion identity reviews are required");
for (const character of ["nettle", "iona-7", "caldrin"]) {
  const file = path.join(root, `public/assets/video/interludes/${character}-heygen-source.mp4`);
  const data = probe(file);
  const video = data.streams.find((stream) => stream.codec_name === "h264");
  if (!video || video.width !== 720 || video.height !== 1280) throw new Error(`Invalid HeyGen source: ${character}`);
}

const reports = [];
for (const definition of definitions) {
  const base = path.join(root, "public/assets/video/interludes", definition.slug);
  const masterHashes = [];
  for (const mode of ["hybrid", "local"]) {
    const file = `${base}-${mode}.mp4`;
    const data = probe(file);
    const video = data.streams.find((stream) => stream.codec_name === "h264");
    const audio = data.streams.find((stream) => stream.codec_name === "aac");
    if (!video || video.width !== 1280 || video.height !== 720 || !audio) throw new Error(`Invalid master: ${file}`);
    if (Math.abs(Number(data.format.duration) - definition.duration) > 0.05) throw new Error(`Invalid duration: ${file}`);
    const header = readFileSync(file).subarray(0, 100_000).toString("latin1");
    if (header.indexOf("moov") < 0 || header.indexOf("moov") > header.indexOf("mdat")) throw new Error(`Missing faststart: ${file}`);
    const keyframes = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=best_effort_timestamp_time", "-of", "csv=p=0", file], { encoding: "utf8", shell: false });
    const times = keyframes.stdout.split(/\r?\n/).filter((value) => value.trim()).map((value) => Number(value.replace(/,$/, ""))).filter(Number.isFinite);
    if (keyframes.status !== 0 || times.length !== definition.duration || times.some((time, index) => Math.abs(time - index) > 0.05)) throw new Error(`Invalid keyframes: ${file}`);
    const hash = sha256(file);
    masterHashes.push(hash);
    reports.push({ file: path.relative(root, file), bytes: statSync(file).size, sha256: hash });
  }
  if (masterHashes[0] === masterHashes[1]) throw new Error(`Hybrid and local masters must differ: ${definition.slug}`);
  const nullTarget = process.platform === "win32" ? "NUL" : "/dev/null";
  const comparison = spawnSync("ffmpeg", ["-hide_banner", "-i", `${base}-hybrid.mp4`, "-i", `${base}-local.mp4`, "-lavfi", "ssim", "-f", "null", nullTarget], { encoding: "utf8", shell: false });
  const ssim = Number(`${comparison.stdout}\n${comparison.stderr}`.match(/All:([0-9.]+)/)?.[1]);
  if (comparison.status !== 0 || !Number.isFinite(ssim) || ssim >= 0.9999 || ssim < 0.8) {
    throw new Error(`Hybrid/local perceptual comparison failed: ${definition.slug} (${ssim})`);
  }
  const stemHashes = [];
  for (const stem of ["voices", "effects", "ambience"]) {
    const file = `${base}-${stem}.m4a`;
    const data = probe(file);
    const audio = data.streams.find((stream) => stream.codec_name === "aac");
    if (!audio || Number(audio.sample_rate) !== 48_000 || audio.channels !== 2) throw new Error(`Invalid stem: ${file}`);
    if (Math.abs(Number(data.format.duration) - definition.duration) > 0.05) throw new Error(`Invalid stem duration: ${file}`);
    if (statSync(file).size < 20_000) throw new Error(`Stem is unexpectedly small: ${file}`);
    const volume = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "volumedetect", "-f", "null", nullTarget], { encoding: "utf8", shell: false });
    const meanVolume = Number(`${volume.stdout}\n${volume.stderr}`.match(/mean_volume:\s*(-?[0-9.]+) dB/)?.[1]);
    if (volume.status !== 0 || !Number.isFinite(meanVolume) || meanVolume < -55) throw new Error(`Stem is silent or too quiet: ${file}`);
    stemHashes.push(sha256(file));
  }
  if (new Set(stemHashes).size !== stemHashes.length) throw new Error(`Audio stems must differ: ${definition.slug}`);
  const captions = readFileSync(`${base}.en.vtt`, "utf8");
  const narratorLabels = captions.match(/NARRATOR:/g)?.length ?? 0;
  const speakerLabels = captions.match(new RegExp(`${definition.speaker}:`, "g"))?.length ?? 0;
  if (!captions.startsWith("WEBVTT") || captions.split("-->").length !== 5 || narratorLabels !== 2 || speakerLabels !== 2) throw new Error(`Invalid captions: ${definition.slug}`);
  const poster = `${base}-poster.webp`;
  const posterData = probe(poster);
  const posterStream = posterData.streams[0];
  if (statSync(poster).size < 10_000 || posterStream?.width !== 1280 || posterStream?.height !== 720) throw new Error(`Invalid poster: ${definition.slug}`);
}

console.log(JSON.stringify({ status: "pass", cutscenes: reports }, null, 2));
