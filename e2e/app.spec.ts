import { expect, test, type Page } from "@playwright/test";
import axe from "axe-core";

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
  while (await continueButton.count()) await continueButton.click();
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

test("the full prologue reaches the Stillpoint", async ({ page }) => {
  await page.goto("/");
  await beginRecord(page);

  for (let sceneCount = 0; sceneCount < 8; sceneCount += 1) {
    if (await page.getByRole("heading", { name: "The Stillpoint" }).count()) break;

    await revealChoices(page);
    const choices = page.getByRole("group", { name: "Available choices" }).getByRole("button");
    const crossesFire = await page.getByRole("heading", { name: "The Burning Furrow" }).count();
    await (crossesFire ? choices.last() : choices.first()).click();
    if (crossesFire) await expect(page.getByText(/CHECK RESOLVED/)).toBeVisible();
  }

  await expect(page.getByRole("heading", { name: "The Stillpoint" })).toBeVisible();
  await revealChoices(page);
  await expect(page.getByText(/This is the Stillpoint/)).toBeVisible();
});
