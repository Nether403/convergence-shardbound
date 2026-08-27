import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";
import { readFile } from "node:fs/promises";

import { fullContent } from "../src/content/full-content";
import { createSession, parseSessionJson, serializeSession } from "../src/engine/save";
import { createInitialState } from "../src/engine/state";

const consoleIssues = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const issues: string[] = [];
  consoleIssues.set(page, issues);
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      issues.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => issues.push(`pageerror: ${error.message}`));
});

test.afterEach(({ page }) => {
  expect(consoleIssues.get(page) ?? []).toEqual([]);
});

async function openIdentitySetup(page: Page) {
  await page.getByRole("button", { name: "Open the collision atlas" }).click();
  await page.getByRole("button", { name: /The Crowned March/ }).click();
  await page.getByRole("button", { name: "Continue to identity" }).click();
}

async function beginRecord(page: Page) {
  await openIdentitySetup(page);
  await page.getByLabel("Anchor name").fill("Aster Vale");
  await page.getByLabel("Pronouns").fill("they / them");
  await page.getByRole("button", { name: /Warden/ }).click();
  await page.getByRole("button", { name: "Begin the record" }).click();
}

async function revealChoices(page: Page) {
  const continueButton = page.getByRole("button", { name: "Continue dialogue" });
  while (await continueButton.count()) {
    const currentText = await page.locator(".current-beat-copy > p").textContent();
    await continueButton.click();
    await expect.poll(async () =>
      await continueButton.count()
        ? await page.locator(".current-beat-copy > p").textContent()
        : null
    ).not.toBe(currentText);
  }
}

async function resolveEncounterIfPresent(page: Page) {
  let strike = page.getByRole("button", { name: /Strike through the Guard/ });
  while (await strike.count()) {
    await strike.click();
    strike = page.getByRole("button", { name: /Strike through the Guard/ });
  }
}

test("title opens the four-world origin atlas", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Shardbound: The Convergence" })).toBeVisible();

  await page.getByRole("button", { name: "Open the collision atlas" }).focus();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { name: "Choose your origin" })).toBeVisible();
  await expect(page.getByRole("button", { name: /The Crowned March/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Helix Reach/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /The Briarwild/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Hollow Nocturne/ })).toBeVisible();

});

test("opening signal streams the hybrid cinematic and enters the atlas", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    if (localStorage.getItem("shardbound.intro-test.second-profile")) return;
    localStorage.setItem("shardbound.audio.v1", JSON.stringify({
      voiceEnabled: false,
      autoplay: true,
      sfxEnabled: true,
      voiceVolume: 0.85,
      sfxVolume: 0.1,
      ambienceVolume: 0.9,
    }));
  });
  await page.goto("/");
  const opener = page.getByRole("button", { name: "Watch opening signal" });
  await opener.click();

  await expect(page.getByRole("dialog", { name: "The Falling Dragon" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Close opening signal" })).toBeFocused();
  const video = page.getByLabel("The Falling Dragon cinematic");
  await expect(video).toHaveAttribute("src", "/assets/video/shardbound-intro-pilot-hybrid.mp4");
  expect(await video.evaluate((element: HTMLVideoElement) => ({
    autoplay: element.autoplay,
    muted: element.muted,
  }))).toEqual({ autoplay: false, muted: true });
  expect(await page.locator("audio").evaluateAll((elements) => elements.map((element) => ({
    source: (element as HTMLAudioElement).src.split("/").at(-1),
    volume: (element as HTMLAudioElement).volume,
  })))).toEqual([
    { source: "shardbound-intro-pilot-voices.m4a", volume: 0 },
    { source: "shardbound-intro-pilot-effects.m4a", volume: 0.1 },
    { source: "shardbound-intro-pilot-ambience.m4a", volume: 0.9 },
  ]);
  const response = await page.request.get("/assets/video/shardbound-intro-pilot-hybrid.mp4", {
    headers: { Range: "bytes=0-1023" },
  });
  expect(response.status()).toBe(206);
  expect(response.headers()["content-type"]).toContain("video/mp4");
  expect(response.headers()["content-range"]).toMatch(/^bytes 0-1023\/\d+$/);
  expect((await response.body()).byteLength).toBe(1024);
  const captions = await page.request.get("/assets/video/shardbound-intro-pilot.en.vtt");
  expect(captions.ok()).toBe(true);
  expect(await captions.text()).toContain("Its distress call is nine centuries early.");

  await page.addScriptTag({ content: axe.source });
  const accessibility = await page.evaluate(async () => {
    const runtime = (globalThis as typeof globalThis & {
      axe: { run(): Promise<{ violations: unknown[] }> };
    }).axe;
    return runtime.run();
  });
  expect(accessibility.violations).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await page.evaluate(() => {
    localStorage.setItem("shardbound.intro-test.second-profile", "true");
    localStorage.setItem("shardbound.audio.v1", JSON.stringify({
      voiceEnabled: true,
      autoplay: true,
      sfxEnabled: false,
      voiceVolume: 0.85,
      sfxVolume: 0.65,
      ambienceVolume: 0.35,
    }));
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  const reopened = page.getByRole("button", { name: "Watch opening signal" });
  await reopened.click();
  const replayingVideo = page.getByLabel("The Falling Dragon cinematic");
  await replayingVideo.evaluate(async (element: HTMLVideoElement) => element.play());
  await expect.poll(() => replayingVideo.evaluate((element: HTMLVideoElement) => element.paused)).toBe(false);
  expect(await page.locator("audio").evaluateAll((elements) => elements.map((element) => (element as HTMLAudioElement).volume))).toEqual([0.85, 0, 0]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => replayingVideo.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);
  await page.getByRole("button", { name: "Close opening signal" }).click();
  await expect(reopened).toBeFocused();
  await opener.click();
  await page.getByRole("button", { name: "Begin the journey" }).click();
  await expect(page.getByRole("heading", { name: "Choose your origin" })).toBeVisible();
});

test("identity and role setup opens the illustrated first scene", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);

  await expect(page.getByRole("heading", { name: "The Dragon That Fell" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Illustration for The Dragon That Fell" })).toHaveAttribute(
    "src",
    "/assets/images/image.scene.falling-dragon.webp",
  );
  await expect(page.getByLabel("Vitality 4 of 4")).toBeVisible();
  await expect(page.getByLabel("Strain 0 of 10")).toBeVisible();
});

test("portraits and the living dossier expose the current record accessibly", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);

  await expect(page.getByRole("img", { name: "Aster Vale origin portrait" })).toBeVisible();
  await page.getByRole("button", { name: "Continue dialogue" }).click();
  await expect(page.getByRole("img", { name: "Caldrin Vey portrait" })).toBeVisible();

  const opener = page.getByRole("button", { name: "Open Anchor dossier" });
  await opener.click();
  await expect(page.getByRole("button", { name: /Close dossier/ })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Finale eligibility" })).toBeVisible();
  await expect(page.getByText(/Recover the Glass Orchard truth/)).toBeVisible();
  await page.addScriptTag({ content: axe.source });
  const accessibility = await page.evaluate(async () => {
    const runtime = (globalThis as typeof globalThis & {
      axe: { run(): Promise<{ violations: unknown[] }> };
    }).axe;
    return runtime.run();
  });
  expect(accessibility.violations).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});

test("conditional dialogue reacts to persisted history and survives reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Manage saves" }).click();
  const imported = createSession({
    profile: {
      name: "Signal Anchor",
      pronouns: "they / them",
      originId: "helix",
      roleId: "witness",
    },
    state: {
      ...createInitialState({
        currentSceneId: "prologue.other-anchor",
        seed: 29,
        attributes: { force: 1, finesse: 1, insight: 4, spirit: 1 },
        tags: ["tag.helix-trained", "tag.signal-reader", "tag.archive-reader"],
      }),
      encounterOutcomes: {
        "encounter.prologue.burning-furrow": "victory-resolve",
      },
    },
    screen: "story",
    beatIndex: 0,
    playtimeMs: 25_000,
  });
  await page.getByLabel("Import save file").setInputFiles({
    name: "reactive-anchor.json",
    mimeType: "application/json",
    buffer: Buffer.from(serializeSession(imported)),
  });
  await page.getByRole("button", { name: "Confirm import" }).click();

  await expect(page.getByText(/Signal-reader, that spindle was waiting/)).toBeVisible();
  await expect(page.getByText("Iona-7", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Iona-7 portrait" })).toBeVisible();
  await expect(page.getByText("01 / 04")).toBeVisible();
  const reactionVoice = await page.request.get(
    "/assets/audio/voices/audio.prologue.other-anchor.001.reaction-resolve-signal-reader.ogg",
  );
  expect(reactionVoice.ok()).toBe(true);
  expect(reactionVoice.headers()["content-type"]).toContain("audio/ogg");

  await page.reload();
  await page.getByRole("button", { name: /Continue Signal Anchor/ }).click();
  await expect(page.getByText(/Signal-reader, that spindle was waiting/)).toBeVisible();
});

test("companion interludes expose their matching captioned cutscenes", async ({ page }) => {
  const records = [
    { sceneId: "hub.interlude-nettle", slug: "nettle-debtless-seed", title: "A Gift With No Teeth" },
    { sceneId: "hub.interlude-iona-7", slug: "iona-unarchived-minute", title: "The Unarchived Minute" },
    { sceneId: "hub.interlude-caldrin", slug: "caldrin-open-oath", title: "The Oath Left Open" },
  ];
  await page.goto("/");

  for (const [index, record] of records.entries()) {
    if (index > 0) await page.getByRole("button", { name: "Open save manager" }).click();
    else await page.getByRole("button", { name: "Manage saves" }).click();
    const imported = createSession({
      profile: { name: "Nexus Anchor", pronouns: "they / them", originId: "briar", roleId: "mediator" },
      state: createInitialState({
        currentSceneId: record.sceneId,
        seed: 91 + index,
        attributes: { force: 1, finesse: 2, insight: 1, spirit: 3 },
        tags: ["tag.briarwise", "tag.commanding"],
      }),
      screen: "story",
      beatIndex: 0,
      playtimeMs: 60_000,
    });
    await page.getByLabel("Import save file").setInputFiles({
      name: `${record.slug}.json`,
      mimeType: "application/json",
      buffer: Buffer.from(serializeSession(imported)),
    });
    await page.getByRole("button", { name: "Confirm import" }).click();
    await page.getByRole("button", { name: new RegExp(`Watch ${record.title}`) }).click();
    await expect(page.getByRole("dialog", { name: record.title })).toBeVisible();
    await expect(page.getByLabel(`${record.title} cinematic`)).toHaveAttribute(
      "src",
      `/assets/video/interludes/${record.slug}-hybrid.mp4`,
    );
    const range = await page.request.get(`/assets/video/interludes/${record.slug}-hybrid.mp4`, {
      headers: { Range: "bytes=0-1023" },
    });
    expect(range.status()).toBe(206);
    expect((await range.body()).byteLength).toBe(1024);
    const localFallback = await page.request.get(`/assets/video/interludes/${record.slug}-local.mp4`, {
      headers: { Range: "bytes=0-1023" },
    });
    expect(localFallback.status()).toBe(206);
    expect((await localFallback.body()).byteLength).toBe(1024);
    const poster = await page.request.get(`/assets/video/interludes/${record.slug}-poster.webp`);
    expect(poster.ok()).toBe(true);
    expect(poster.headers()["content-type"]).toContain("image/webp");
    for (const asset of ["voices.m4a", "effects.m4a", "ambience.m4a"]) {
      expect((await page.request.get(`/assets/video/interludes/${record.slug}-${asset}`)).ok()).toBe(true);
    }
    expect((await page.request.get(`/assets/video/interludes/${record.slug}.en.vtt`)).ok()).toBe(true);
    await page.getByRole("button", { name: "Return to the record" }).click();
    await expect(page.getByRole("heading", { name: record.title })).toBeVisible();
  }
});

test("a completed journey renders its personalized final record and replay actions", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Manage saves" }).click();
  const ending = fullContent.scenes.find((scene) => scene.id === "finale.living-weave")!;
  const imported = createSession({
    profile: {
      name: "Aster Vale",
      pronouns: "they / them",
      originId: "march",
      roleId: "warden",
    },
    state: {
      ...createInitialState({
        currentSceneId: ending.id,
        seed: 117,
        attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
        tags: ["tag.emberwake-born", "tag.vanguard", "tag.shardbound"],
      }),
      strain: 7,
      flags: {
        "flag.region.glass-complete": true,
        "flag.glass-orchard-compact": true,
        "flag.region.drowned-complete": true,
        "flag.synthetic-personhood-recognized": true,
        "flag.region.crown-complete": true,
        "flag.region.crown-oath-ruler": true,
      },
      loyalty: {
        "character.caldrin": 3,
        "character.iona-7": 3,
        "character.nettle": 3,
      },
      reputation: { "faction.independents": 3 },
      encounterOutcomes: {
        "encounter.prologue.burning-furrow": "victory-resolve",
        "encounter.glass.hunter": "victory-guard",
      },
    },
    screen: "story",
    beatIndex: ending.beats.length,
    playtimeMs: 600_000,
  });
  await page.getByLabel("Import save file").setInputFiles({
    name: "living-weave.json",
    mimeType: "application/json",
    buffer: Buffer.from(serializeSession(imported)),
  });
  await page.getByRole("button", { name: "Confirm import" }).click();

  await expect(page.getByText("Final record", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Anchor summary" })).toBeVisible();
  await expect(page.getByText("Resolved through understanding")).toBeVisible();
  await expect(page.locator(".ending-coda__encounters strong", { hasText: "Guard broken" })).toBeVisible();
  await page.addScriptTag({ content: axe.source });
  const accessibility = await page.evaluate(async () => {
    const runtime = (globalThis as typeof globalThis & {
      axe: { run(): Promise<{ violations: unknown[] }> };
    }).axe;
    return runtime.run();
  });
  expect(accessibility.violations).toEqual([]);
  await page.getByRole("button", { name: "Begin a new Anchor" }).click();
  await expect(page.getByRole("heading", { name: "Choose your origin" })).toBeVisible();
});

test("voice playback and audio mix controls are available in the story", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);

  const voiceResponse = await page.request.get(
    "/assets/audio/voices/audio.prologue.falling-dragon.001.ogg",
  );
  expect(voiceResponse.ok()).toBe(true);
  expect(voiceResponse.headers()["content-type"]).toContain("audio/ogg");

  await expect(page.getByRole("button", { name: "Replay voice line" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause voice line" })).toBeVisible();
  await page.getByRole("button", { name: "Mute voices" }).click();
  await expect(page.getByRole("button", { name: "Enable voices" })).toBeVisible();

  await page.getByText("Mix", { exact: true }).click();
  await expect(page.getByLabel("Autoplay voice")).toBeVisible();
  await expect(page.getByLabel("Voice volume")).toHaveValue("0.85");
  await expect(page.getByLabel("Effects volume")).toHaveValue("0.65");
  await expect(page.getByLabel("Ambience volume")).toHaveValue("0.35");

  await page.addScriptTag({ content: axe.source });
  const accessibility = await page.evaluate(async () => {
    const runtime = (globalThis as typeof globalThis & {
      axe: { run(): Promise<{ violations: unknown[] }> };
    }).axe;
    return runtime.run();
  });
  expect(accessibility.violations).toEqual([]);
});

test("autosave survives reload and Continue restores the story checkpoint", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);
  await page.getByRole("button", { name: "Continue dialogue" }).click();
  await page.reload();

  await page.getByRole("button", { name: /Continue Aster Vale/ }).click();
  await expect(page.getByRole("heading", { name: "The Dragon That Fell" })).toBeVisible();
  await expect(page.getByText(/No blood. No breath/)).toBeVisible();
});

test("Burning Furrow exposes intent, zones, Guard, Resolve, and both victory approaches", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);
  await revealChoices(page);
  await page.getByRole("group", { name: "Available choices" }).getByRole("button").first().click();
  await revealChoices(page);

  await expect(page.getByRole("heading", { name: "The Wreck's Burning Name" })).toBeVisible();
  await expect(page.getByLabel("Guard 3 of 3")).toBeVisible();
  await expect(page.getByLabel("Resolve 3 of 3")).toBeVisible();
  await expect(page.getByText(/split flank drinks in the runes/)).toBeVisible();
  await page.addScriptTag({ content: axe.source });
  const encounterAccessibility = await page.evaluate(async () => {
    const runtime = (globalThis as typeof globalThis & {
      axe: { run(): Promise<{ violations: unknown[] }> };
    }).axe;
    return runtime.run();
  });
  expect(encounterAccessibility.violations).toEqual([]);
  await page.getByRole("button", { name: /Defend against the intent/ }).click();
  await expect(page.getByRole("button", { name: /Defend against the intent/ })).toBeDisabled();
  await page.getByRole("button", { name: /close zone/ }).click();
  await page.getByRole("button", { name: /Name the breach a door/ }).click();
  await expect(page.getByLabel("Resolve 1 of 3")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Continue Aster Vale/ }).click();
  await expect(page.getByLabel("Resolve 1 of 3")).toBeVisible();
  await page.getByRole("button", { name: /Reason through the contradiction/ }).click();
  await expect(page.getByRole("heading", { name: "The Other Anchor" })).toBeVisible();
});

test("manual slots and validated file import restore complete sessions", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);
  await page.getByRole("button", { name: "Open save manager" }).click();
  await expect(page.getByRole("button", { name: "Close save manager" })).toBeFocused();
  await page.addScriptTag({ content: axe.source });
  const saveAccessibility = await page.evaluate(async () => {
    const runtime = (globalThis as typeof globalThis & {
      axe: { run(): Promise<{ violations: unknown[] }> };
    }).axe;
    return runtime.run();
  });
  expect(saveAccessibility.violations).toEqual([]);
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("[role='dialog'] :focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open save manager" })).toBeFocused();
  await page.getByRole("button", { name: "Open save manager" }).click();
  await page.getByRole("button", { name: "Save to slot 1" }).click();
  await expect(page.getByText(/Slot 1 · Aster Vale/)).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export current save" }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const exported = parseSessionJson(await readFile(downloadPath, "utf8"));
  expect(exported.profile.name).toBe("Aster Vale");
  await page.getByRole("button", { name: "Close save manager" }).click();
  await page.getByRole("button", { name: "Return to title" }).click();
  await page.getByRole("button", { name: "Manage saves" }).click();
  await page.getByRole("button", { name: "Load slot 1" }).click();
  await expect(page.getByRole("heading", { name: "The Dragon That Fell" })).toBeVisible();

  await page.getByRole("button", { name: "Return to title" }).click();
  await page.getByRole("button", { name: "Manage saves" }).click();
  const imported = createSession({
    profile: {
      name: "Imported Anchor",
      pronouns: "she / her",
      originId: "helix",
      roleId: "witness",
    },
    state: createInitialState({
      currentSceneId: "prologue.other-anchor",
      seed: 99,
      attributes: { force: 1, finesse: 1, insight: 4, spirit: 1 },
      tags: ["tag.helix-trained", "tag.archive-reader"],
    }),
    screen: "story",
    beatIndex: 2,
    playtimeMs: 10_000,
  });
  await page.getByLabel("Import save file").setInputFiles({
    name: "imported-shardbound.json",
    mimeType: "application/json",
    buffer: Buffer.from(serializeSession(imported)),
  });
  await expect(page.getByText(/Import Imported Anchor/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.getByRole("heading", { name: "The Other Anchor" })).toBeVisible();
  await expect(page.getByText("Imported Anchor", { exact: true })).toBeVisible();
});

test("the full prologue reaches the Stillpoint", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);

  for (let sceneCount = 0; sceneCount < 12; sceneCount += 1) {
    if (await page.getByRole("heading", { name: "The Stillpoint" }).count()) break;

    await revealChoices(page);
    await resolveEncounterIfPresent(page);
    if (await page.getByRole("button", { name: "Continue dialogue" }).count()) continue;
    const choices = page.getByRole("group", { name: "Available choices" }).getByRole("button");
    const crossesFire = await page.getByRole("heading", { name: "The Burning Furrow" }).count();
    await (crossesFire ? choices.last() : choices.first()).click();
    if (crossesFire) await expect(page.getByText(/CHECK RESOLVED/)).toBeVisible();
  }

  await expect(page.getByRole("heading", { name: "The Stillpoint" })).toBeVisible();
  await revealChoices(page);
  await expect(page.getByText(/This is the Stillpoint/)).toBeVisible();
});
