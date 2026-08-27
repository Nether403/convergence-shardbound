import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const RECEIPT = path.join(ROOT, "RELEASE-RECEIPT.json");
const argumentsList = process.argv.slice(2);
const archiveIndex = argumentsList.indexOf("--archive");

function sha256(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

if (archiveIndex >= 0) {
  const archiveValue = argumentsList[archiveIndex + 1];
  if (!archiveValue) throw new Error("--archive requires a file path");
  const archivePath = path.resolve(archiveValue);
  const receipt = JSON.parse(readFileSync(RECEIPT, "utf8"));
  receipt.backup = {
    path: archivePath,
    bytes: statSync(archivePath).size,
    sha256: sha256(archivePath),
  };
  writeFileSync(RECEIPT, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
  console.log(`Recorded backup ${archivePath} in ${RECEIPT}.`);
  process.exit(0);
}

const excludedDirectories = new Set([
  ".git",
  "artifacts",
  "coverage",
  "node_modules",
  "playwright-report",
  "test-results",
]);
const excludedFiles = new Set(["RECOVERY-INVENTORY.json", "RELEASE-RECEIPT.json"]);

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) return [];
    if (entry.isFile() && excludedFiles.has(entry.name)) return [];
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

function stripAnsi(value) {
  return value.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "");
}

function execute(label, command, args) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 1_800_000,
    windowsHide: true,
    shell: false,
  });
  const output = stripAnsi(`${result.stdout ?? ""}\n${result.stderr ?? ""}`).trim();
  return {
    label,
    command: [command, ...args].join(" "),
    exitCode: result.status,
    signal: result.signal,
    error: result.error?.message ?? null,
    output: output.slice(-12_000),
  };
}

const npmCandidates = [
  path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"),
  path.join(process.env.APPDATA ?? "", "npm", "node_modules", "npm", "bin", "npm-cli.js"),
];
const npmCli = npmCandidates.find((candidate) => existsSync(candidate));
if (!npmCli) throw new Error("Could not locate npm-cli.js");
const python = process.platform === "win32" ? "python.exe" : "python";
const commands = [
  execute("rebuild voice catalog from authored content", process.execPath, [npmCli, "run", "assets:voice-catalog"]),
  execute("offline voice asset audit", python, ["tools/audio/generate-voices.py", "--check"]),
  execute("opening cinematic asset audit", process.execPath, [npmCli, "run", "assets:intro:audit"]),
  execute("companion interlude cutscene audit", process.execPath, [npmCli, "run", "assets:interludes:audit"]),
  execute("static checks and production build", process.execPath, [npmCli, "run", "check"]),
  execute("desktop and mobile browser journeys", process.execPath, [npmCli, "run", "test:e2e"]),
  execute("offline sound library audit", python, ["tools/audio/generate-sfx.py", "--check"]),
  execute("image asset audit", process.execPath, [npmCli, "run", "assets:images", "--", "--check"]),
  execute("production dependency audit", process.execPath, [npmCli, "audit", "--omit=dev", "--audit-level=high"]),
];

const projectFiles = walk(ROOT).sort((left, right) => left.localeCompare(right));
const fingerprint = createHash("sha256");
for (const filePath of projectFiles) {
  const relative = path.relative(ROOT, filePath).replaceAll("\\", "/");
  fingerprint.update(relative).update("\0").update(readFileSync(filePath)).update("\0");
}

const textExtensions = new Set([
  ".css", ".html", ".js", ".json", ".md", ".mjs", ".py", ".toml", ".ts", ".tsx", ".txt", ".yaml", ".yml",
]);
const secretPatterns = [
  /DEEPGRAM_API_KEY\s*=/i,
  /AZURE_OPENAI_API_KEY\s*=/i,
  /AIza[0-9A-Za-z_-]{20,}/,
  new RegExp("-----BEGIN " + "PRIVATE KEY-----"),
];
const secretMatches = [];
const artifactFiles = walk(path.join(ROOT, "artifacts"));
const secretScanFiles = [...new Set([...projectFiles, ...artifactFiles])];
for (const filePath of secretScanFiles) {
  if (!textExtensions.has(path.extname(filePath).toLowerCase())) continue;
  const contents = readFileSync(filePath, "utf8");
  if (secretPatterns.some((pattern) => pattern.test(contents))) {
    secretMatches.push(path.relative(ROOT, filePath).replaceAll("\\", "/"));
  }
}

function filesIn(relative, suffix) {
  const directory = path.join(ROOT, relative);
  return walk(directory).filter((file) => file.endsWith(suffix)).length;
}

function directoryBytes(relative) {
  const directory = path.join(ROOT, relative);
  return walk(directory).reduce((total, filePath) => total + statSync(filePath).size, 0);
}

const voiceState = JSON.parse(readFileSync(path.join(ROOT, "artifacts/voice-generation-state.json"), "utf8"));
const voiceManifest = JSON.parse(readFileSync(path.join(ROOT, "public/assets/audio/voice-manifest.json"), "utf8"));
const voiceCatalog = JSON.parse(readFileSync(path.join(ROOT, "artifacts/voice-catalog.json"), "utf8"));
const soundManifest = JSON.parse(readFileSync(path.join(ROOT, "public/assets/audio/sound-manifest.json"), "utf8"));
const sttAudit = JSON.parse(readFileSync(path.join(ROOT, "artifacts/voice-stt-audit.json"), "utf8"));
const voiceCatalogPath = path.join(ROOT, "artifacts/voice-catalog.json");
const voiceStatePath = path.join(ROOT, "artifacts/voice-generation-state.json");
const sttAuditPath = path.join(ROOT, "artifacts/voice-stt-audit.json");
const introProvenancePath = path.join(ROOT, "artifacts/intro-video-provenance.json");
const interludeProvenancePath = path.join(ROOT, "artifacts/interlude-video-provenance.json");
const catalogJobs = new Map(voiceCatalog.jobs.map((job) => [job.audioId, job]));
const sttCatalogCurrent = sttAudit.records.every(
  (record) => catalogJobs.get(record.audioId)?.hash === record.jobHash,
);
const highRiskTerms = ["Iona", "Lattice-Nine", "Echo-of-Ash", "Shardbound", "Caldrin", "Axis Engine"];
const expectedSttJobs = new Map();
const jobsBySpeaker = new Map();
for (const job of voiceCatalog.jobs) {
  const speakerJobs = jobsBySpeaker.get(job.speakerId) ?? [];
  speakerJobs.push(job);
  jobsBySpeaker.set(job.speakerId, speakerJobs);
}
for (const speakerJobs of jobsBySpeaker.values()) {
  const representative = speakerJobs.reduce((best, job) =>
    Math.abs(job.spokenText.length - 90) < Math.abs(best.spokenText.length - 90) ? job : best
  );
  expectedSttJobs.set(representative.audioId, representative);
}
for (const job of voiceCatalog.jobs) {
  if (highRiskTerms.some((term) => job.displayText.includes(term))) {
    expectedSttJobs.set(job.audioId, job);
  }
}
const reportedSttIds = new Set(sttAudit.records.map((record) => record.audioId));
const sttSampleSetCurrent = reportedSttIds.size === expectedSttJobs.size
  && [...expectedSttJobs.keys()].every((audioId) => reportedSttIds.has(audioId));
const sttAudioCurrent = sttAudit.records.every((record) => {
  const job = catalogJobs.get(record.audioId);
  return job && sha256(path.resolve(ROOT, job.outputFile)) === record.audioSha256;
});

const gitHead = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8", shell: false });
const gitStatus = spawnSync("git", ["status", "--porcelain"], { cwd: ROOT, encoding: "utf8", shell: false });
const receipt = {
  format: "shardbound-release-receipt",
  version: 1,
  generatedAt: new Date().toISOString(),
  git: {
    head: gitHead.stdout.trim(),
    status: gitStatus.stdout.replace(/\r?\n$/, "").split(/\r?\n/).filter(Boolean),
  },
  sourceFingerprint: fingerprint.digest("hex"),
  fingerprintedFiles: projectFiles.length,
  commands,
  assets: {
    images: filesIn("public/assets/images", ".webp"),
    voices: filesIn("public/assets/audio/voices", ".ogg"),
    soundEffects: filesIn("public/assets/audio/sfx", ".ogg"),
    ambience: filesIn("public/assets/audio/ambience", ".ogg"),
    videos: filesIn("public/assets/video", ".mp4"),
    voiceManifestEntries: Object.keys(voiceManifest.entries).length,
    voiceStateCompleted: Object.keys(voiceState.completed).length,
    voiceStateFailed: Object.keys(voiceState.failed).length,
    soundManifestEntries: Object.keys(soundManifest.entries).length,
    sttSamples: sttAudit.sampleCount,
    sttFailures: sttAudit.failedCount,
    voiceCatalogSha256: sha256(voiceCatalogPath),
    voiceStateSha256: sha256(voiceStatePath),
    sttAuditSha256: sha256(sttAuditPath),
    sttCatalogSha256: sttAudit.catalogSha256,
    sttCatalogCurrent,
    sttSampleSetCurrent,
    sttAudioCurrent,
    introProvenanceSha256: sha256(introProvenancePath),
    interludeProvenanceSha256: sha256(interludeProvenancePath),
    productionBundleBytes: directoryBytes("dist"),
  },
  secretScan: {
    patterns: secretPatterns.map((pattern) => pattern.source),
    scannedTextFiles: secretScanFiles.filter((filePath) =>
      textExtensions.has(path.extname(filePath).toLowerCase())
    ).length,
    matches: secretMatches,
  },
};

const expectedCounts =
  receipt.assets.images === 70
  && receipt.assets.voices === voiceCatalog.jobs.length
  && receipt.assets.soundEffects === 18
  && receipt.assets.ambience === 6
  && receipt.assets.videos === 12
  && receipt.assets.voiceManifestEntries === voiceCatalog.jobs.length
  && receipt.assets.voiceStateCompleted === voiceCatalog.jobs.length
  && receipt.assets.voiceStateFailed === 0
  && receipt.assets.soundManifestEntries === 24
  && receipt.assets.sttSamples === expectedSttJobs.size
  && receipt.assets.sttFailures === 0
  && receipt.assets.sttCatalogCurrent
  && receipt.assets.sttSampleSetCurrent
  && receipt.assets.sttAudioCurrent;
const passed = commands.every((command) => command.exitCode === 0)
  && secretMatches.length === 0
  && expectedCounts;
receipt.passed = passed;

writeFileSync(RECEIPT, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
console.log(`Release receipt: ${passed ? "PASS" : "FAIL"} -> ${RECEIPT}`);
process.exit(passed ? 0 : 1);
