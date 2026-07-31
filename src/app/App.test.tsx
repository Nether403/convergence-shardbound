import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AudioController, type AudioFactory } from "../audio/audio-controller";
import { App, createAnchorState } from "./App";

class FakeAudio {
  src = "";
  volume = 1;
  currentTime = 0;
  loop = false;
  playCalls = 0;
  pauseCalls = 0;

  play(): Promise<void> {
    this.playCalls += 1;
    return Promise.resolve();
  }

  pause(): void {
    this.pauseCalls += 1;
  }
}

function testAudioController(settings: { autoplay?: boolean } = {}) {
  const audios: FakeAudio[] = [];
  const factory: AudioFactory = () => {
    const audio = new FakeAudio();
    audios.push(audio);
    return audio;
  };
  return { audios, controller: new AudioController(factory, settings) };
}

async function reachIdentitySetup(audioController?: AudioController) {
  const user = userEvent.setup();
  const controller = audioController ?? testAudioController({ autoplay: false }).controller;
  render(<App audioController={controller} persistAudioSettings={false} />);

  await user.click(screen.getByRole("button", { name: "Open the collision atlas" }));
  await user.click(screen.getByRole("button", { name: /The Crowned March/ }));
  await user.click(screen.getByRole("button", { name: "Continue to identity" }));

  return user;
}

async function beginAsMarchWarden(audioController?: AudioController) {
  const user = await reachIdentitySetup(audioController);

  await user.type(screen.getByLabelText("Anchor name"), "Aster Vale");
  await user.type(screen.getByLabelText("Pronouns"), "they / them");
  await user.click(screen.getByRole("button", { name: /Warden/ }));
  await user.click(screen.getByRole("button", { name: "Begin the record" }));

  return user;
}

async function revealChoices(user: ReturnType<typeof userEvent.setup>) {
  let continueButton = screen.queryByRole("button", { name: "Continue dialogue" });
  while (continueButton) {
    await user.click(continueButton);
    continueButton = screen.queryByRole("button", { name: "Continue dialogue" });
  }
}

describe("App", () => {
  it("derives the same initial engine state for the same origin and role", () => {
    const first = createAnchorState("march", "warden");
    const repeated = createAnchorState("march", "warden");

    expect(repeated).toEqual(first);
    expect(first).toMatchObject({
      attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
      tags: expect.arrayContaining(["tag.emberwake-born", "tag.vanguard"]),
      vitality: 4,
      strain: 0,
      rollCount: 0,
    });
  });

  it("opens the four-origin atlas from the title screen", async () => {
    const user = userEvent.setup();
    const { controller } = testAudioController({ autoplay: false });
    render(<App audioController={controller} persistAudioSettings={false} />);

    expect(screen.getByRole("heading", { name: "Shardbound: The Convergence" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Open the collision atlas" }));

    expect(screen.getByRole("heading", { name: "Choose your origin" })).toBeVisible();
    expect(screen.getByRole("button", { name: /The Crowned March/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Helix Reach/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /The Briarwild/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Hollow Nocturne/ })).toBeVisible();
  });

  it("creates an Anchor and opens the deterministic first scene", async () => {
    await beginAsMarchWarden();

    expect(screen.getByRole("heading", { name: "The Dragon That Fell" })).toBeVisible();
    expect(screen.getByRole("img", { name: "Illustration for The Dragon That Fell" })).toHaveAttribute(
      "src",
      "/assets/images/image.scene.falling-dragon.webp",
    );
    expect(screen.getByLabelText("Vitality 4 of 4")).toBeVisible();
    expect(screen.getByLabelText("Strain 0 of 10")).toBeVisible();
    expect(screen.getByText("Aster Vale", { selector: ".player-name" })).toBeVisible();
  });

  it("loads the authored voice line and exposes replay, pause, and mute controls", async () => {
    const { audios, controller } = testAudioController({ autoplay: false });
    const user = await beginAsMarchWarden(controller);

    const voice = audios.find((audio) => audio.src.includes("/voices/"));
    expect(voice?.src).toBe(
      "/assets/audio/voices/audio.prologue.falling-dragon.001.ogg",
    );
    expect(voice?.playCalls).toBe(0);

    await user.click(screen.getByRole("button", { name: "Replay voice line" }));
    expect(voice?.playCalls).toBe(1);

    await user.click(screen.getByRole("button", { name: "Pause voice line" }));
    expect(voice?.pauseCalls).toBe(1);

    await user.click(screen.getByRole("button", { name: "Mute voices" }));
    expect(controller.settings.voiceEnabled).toBe(false);
    expect(voice?.src).toBe("");
  });

  it("can follow the complete prologue record to the Stillpoint", async () => {
    const user = await beginAsMarchWarden();

    for (let sceneCount = 0; sceneCount < 8; sceneCount += 1) {
      if (screen.queryByRole("heading", { name: "The Stillpoint" })) break;

      await revealChoices(user);
      const choices = screen.getByRole("group", { name: "Available choices" });
      const choiceButtons = within(choices).getAllByRole("button");
      const crossesFire = Boolean(screen.queryByRole("heading", { name: "The Burning Furrow" }));
      await user.click(crossesFire ? choiceButtons[choiceButtons.length - 1]! : choiceButtons[0]!);
      if (crossesFire) expect(screen.getByText(/CHECK RESOLVED/)).toBeVisible();
    }

    expect(screen.getByRole("heading", { name: "The Stillpoint" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Continue dialogue" }));
    expect(screen.getByText(/Your oath reached it before you did/)).toBeVisible();
  }, 15_000);
});
