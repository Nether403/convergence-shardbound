import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AudioController, type AudioFactory } from "../audio/audio-controller";
import { fullContent } from "../content/full-content";
import { createSession, parseSessionJson, serializeSession } from "../engine/save";
import { SessionStore, type KeyValueStorage } from "../engine/session-store";
import { createInitialState } from "../engine/state";
import { App, createAnchorState, ORIGINS, ROLES } from "./App";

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

class MemoryStorage implements KeyValueStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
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

async function reachIdentitySetup(
  audioController?: AudioController,
  sessionStore: SessionStore | null = null,
) {
  const user = userEvent.setup();
  const controller = audioController ?? testAudioController({ autoplay: false }).controller;
  render(
    <App
      audioController={controller}
      persistAudioSettings={false}
      sessionStore={sessionStore}
    />,
  );

  await user.click(screen.getByRole("button", { name: "Open the collision atlas" }));
  await user.click(screen.getByRole("button", { name: /The Crowned March/ }));
  await user.click(screen.getByRole("button", { name: "Continue to identity" }));

  return user;
}

async function beginAsMarchWarden(
  audioController?: AudioController,
  sessionStore: SessionStore | null = null,
) {
  const user = await reachIdentitySetup(audioController, sessionStore);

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

async function resolveEncounterIfPresent(user: ReturnType<typeof userEvent.setup>) {
  const encounterScene = Boolean(
    screen.queryByRole("heading", { name: "The Burning Furrow" }),
  );
  let strike = encounterScene
    ? await screen.findByRole("button", { name: /Strike through the Guard/ })
    : screen.queryByRole("button", { name: /Strike through the Guard/ });
  while (strike) {
    await user.click(strike);
    strike = screen.queryByRole("button", { name: /Strike through the Guard/ });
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

    for (const origin of ORIGINS) {
      for (const role of ROLES) {
        const state = createAnchorState(origin.id, role.id);
        const session = createSession({
          profile: {
            name: "Build Test",
            pronouns: "they / them",
            originId: origin.id,
            roleId: role.id,
          },
          state,
          screen: "story",
          beatIndex: 0,
          playtimeMs: 0,
        });
        expect(() => parseSessionJson(serializeSession(session))).not.toThrow();
      }
    }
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

  it("opens the cinematic signal and can continue into origin setup", async () => {
    const user = userEvent.setup();
    const { controller } = testAudioController({ autoplay: false });
    render(<App audioController={controller} persistAudioSettings={false} />);

    await user.click(screen.getByRole("button", { name: "Watch opening signal" }));
    expect(screen.getByRole("dialog", { name: "The Falling Dragon" })).toBeVisible();
    expect(screen.getByLabelText("The Falling Dragon cinematic")).toHaveAttribute(
      "src",
      "/assets/video/shardbound-intro-pilot-hybrid.mp4",
    );
    await user.click(screen.getByRole("button", { name: "Begin the journey" }));
    expect(screen.getByRole("heading", { name: "Choose your origin" })).toBeVisible();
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

  it("shows origin and speaker portraits and opens the live dossier with restored focus", async () => {
    const user = await beginAsMarchWarden();

    expect(screen.getByRole("img", { name: "Aster Vale origin portrait" })).toHaveAttribute(
      "src",
      "/assets/images/image.portrait.avatar-march.webp",
    );
    await user.click(screen.getByRole("button", { name: "Continue dialogue" }));
    expect(screen.getByRole("img", { name: "Caldrin Vey portrait" })).toHaveAttribute(
      "src",
      "/assets/images/image.portrait.caldrin.webp",
    );

    const dossierButton = screen.getByRole("button", { name: "Open Anchor dossier" });
    await user.click(dossierButton);
    expect(screen.getByRole("dialog", { name: "Anchor dossier" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Finale eligibility" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Close dossier/ })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(dossierButton).toHaveFocus();
  });

  it("restores a conditional reaction with matching text, speaker portrait, and voice", async () => {
    const store = new SessionStore(new MemoryStorage());
    store.saveAutosave(createSession({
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
    }));
    const { audios, controller } = testAudioController({ autoplay: false });
    render(<App audioController={controller} persistAudioSettings={false} sessionStore={store} />);

    await userEvent.click(screen.getByRole("button", { name: /Continue Signal Anchor/ }));

    expect(screen.getByText(/Signal-reader, that spindle was waiting/)).toBeVisible();
    expect(screen.getByText("Iona-7", { selector: ".speaker-line span" })).toBeVisible();
    expect(screen.getByRole("img", { name: "Iona-7 portrait" })).toBeVisible();
    expect(audios.find((audio) => audio.src.includes("reaction-resolve-signal-reader"))?.src).toBe(
      "/assets/audio/voices/audio.prologue.other-anchor.001.reaction-resolve-signal-reader.ogg",
    );
    expect(screen.getByText("01 / 04")).toBeVisible();
  });

  it("offers the matching companion cutscene without advancing the story", async () => {
    const store = new SessionStore(new MemoryStorage());
    store.saveAutosave(createSession({
      profile: { name: "Nexus Anchor", pronouns: "they / them", originId: "briar", roleId: "mediator" },
      state: createInitialState({
        currentSceneId: "hub.interlude-nettle",
        seed: 31,
        attributes: { force: 1, finesse: 2, insight: 1, spirit: 3 },
        tags: ["tag.briarwise", "tag.commanding"],
      }),
      screen: "story",
      beatIndex: 0,
      playtimeMs: 50_000,
    }));
    const { controller } = testAudioController({ autoplay: false });
    const user = userEvent.setup();
    render(<App audioController={controller} persistAudioSettings={false} sessionStore={store} />);

    await user.click(screen.getByRole("button", { name: /Continue Nexus Anchor/ }));
    const cutscene = screen.getByRole("button", { name: /Watch A Gift With No Teeth/ });
    await user.click(cutscene);
    expect(screen.getByRole("dialog", { name: "A Gift With No Teeth" })).toBeVisible();
    expect(screen.getByLabelText("A Gift With No Teeth cinematic")).toHaveAttribute(
      "src",
      "/assets/video/interludes/nettle-debtless-seed-hybrid.mp4",
    );
    await user.click(screen.getByRole("button", { name: "Return to the record" }));
    expect(screen.getByRole("heading", { name: "A Gift With No Teeth" })).toBeVisible();
    expect(screen.getByText("01 / 06")).toBeVisible();
  });

  it("shows all finale requirements at the last pattern", async () => {
    const store = new SessionStore(new MemoryStorage());
    const finale = fullContent.scenes.find((scene) => scene.id === "finale.last-pattern")!;
    store.saveAutosave(createSession({
      profile: {
        name: "Aster Vale",
        pronouns: "they / them",
        originId: "march",
        roleId: "warden",
      },
      state: createInitialState({
        currentSceneId: finale.id,
        seed: 17,
        attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
        tags: ["tag.emberwake-born", "tag.vanguard"],
      }),
      screen: "story",
      beatIndex: finale.beats.length,
      playtimeMs: 40_000,
    }));
    const { controller } = testAudioController({ autoplay: false });
    render(<App audioController={controller} persistAudioSettings={false} sessionStore={store} />);

    await userEvent.click(screen.getByRole("button", { name: /Continue Aster Vale/ }));
    const eligibility = screen.getByRole("complementary", { name: "Ending eligibility" });
    expect(within(eligibility).getByText("The Living Weave")).toBeVisible();
    expect(within(eligibility).getAllByText("Locked").length).toBeGreaterThan(0);
    expect(within(eligibility).getByText(/Recover the Glass Orchard truth/)).toBeVisible();
    expect(within(eligibility).getByText(/Raise Nettle's loyalty/)).toBeVisible();
  });

  it("renders the personalized final record and can begin a new Anchor", async () => {
    const store = new SessionStore(new MemoryStorage());
    const ending = fullContent.scenes.find((scene) => scene.id === "finale.severance")!;
    store.saveAutosave(createSession({
      profile: {
        name: "Aster Vale",
        pronouns: "they / them",
        originId: "march",
        roleId: "warden",
      },
      state: {
        ...createInitialState({
          currentSceneId: ending.id,
          seed: 23,
          attributes: { force: 4, finesse: 1, insight: 1, spirit: 1 },
          tags: ["tag.emberwake-born", "tag.vanguard"],
        }),
        strain: 5,
        loyalty: { "character.caldrin": 2 },
        encounterOutcomes: { "encounter.prologue.burning-furrow": "victory-resolve" },
      },
      screen: "story",
      beatIndex: ending.beats.length,
      playtimeMs: 120_000,
    }));
    const { controller } = testAudioController({ autoplay: false });
    const user = userEvent.setup();
    render(<App audioController={controller} persistAudioSettings={false} sessionStore={store} />);

    await user.click(screen.getByRole("button", { name: /Continue Aster Vale/ }));
    expect(screen.getByText("Final record", { selector: ".ending-coda__folio p" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Anchor summary" })).toBeVisible();
    expect(screen.getByText("Resolved through understanding")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Begin a new Anchor" }));
    expect(screen.getByRole("heading", { name: "Choose your origin" })).toBeVisible();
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

  it("resolves the Burning Furrow through Guard or Resolve instead of a normal choice", async () => {
    const { controller } = testAudioController({ autoplay: false });
    const user = await beginAsMarchWarden(controller);
    await revealChoices(user);
    await user.click(screen.getAllByRole("button", { name: /Follow Caldrin/ })[0]!);
    await revealChoices(user);

    expect(await screen.findByRole("heading", { name: "The Wreck's Burning Name" })).toBeVisible();
    expect(screen.getByText(/split flank drinks in the runes/)).toBeVisible();
    expect(screen.getByLabelText("Guard 3 of 3")).toBeVisible();
    expect(screen.getByLabelText("Resolve 3 of 3")).toBeVisible();
    expect(screen.getByRole("button", { name: /Follow Caldrin's shield line/ })).toBeVisible();

    await user.click(screen.getByRole("button", { name: /Defend against the intent/ }));
    expect(screen.getByRole("button", { name: /Defend against the intent/ })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /close zone/ }));

    await user.click(screen.getByRole("button", { name: /Name the breach a door/ }));
    expect(screen.getByLabelText("Resolve 1 of 3")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Reason through the contradiction/ }));

    expect(screen.getByRole("heading", { name: "The Other Anchor" })).toBeVisible();
  });

  it("autosaves the complete session and continues from the title screen", async () => {
    const storage = new MemoryStorage();
    const store = new SessionStore(storage);
    const { controller } = testAudioController({ autoplay: false });
    await beginAsMarchWarden(controller, store);

    expect(store.loadAutosave()).toMatchObject({
      profile: { name: "Aster Vale", originId: "march", roleId: "warden" },
      presentation: { screen: "story", beatIndex: 0 },
      state: { currentSceneId: "prologue.falling-dragon" },
    });

    cleanup();
    render(
      <App audioController={controller} persistAudioSettings={false} sessionStore={store} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Continue Aster Vale/ }));

    expect(screen.getByRole("heading", { name: "The Dragon That Fell" })).toBeVisible();
    expect(screen.getByText("Aster Vale", { selector: ".player-name" })).toBeVisible();
  });

  it("saves and reloads a named manual slot", async () => {
    const store = new SessionStore(new MemoryStorage());
    const { controller } = testAudioController({ autoplay: false });
    const user = await beginAsMarchWarden(controller, store);

    await user.click(screen.getByRole("button", { name: "Open save manager" }));
    await user.click(screen.getByRole("button", { name: "Save to slot 1" }));
    expect(screen.getByText(/Slot 1.*Aster Vale/)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Close save manager" }));
    await user.click(screen.getByRole("button", { name: "Return to title" }));
    await user.click(screen.getByRole("button", { name: "Manage saves" }));
    await user.click(screen.getByRole("button", { name: "Load slot 1" }));

    expect(screen.getByRole("heading", { name: "The Dragon That Fell" })).toBeVisible();
  });

  it("validates and confirms an imported complete session before replacing the game", async () => {
    const store = new SessionStore(new MemoryStorage());
    const { controller } = testAudioController({ autoplay: false });
    render(
      <App audioController={controller} persistAudioSettings={false} sessionStore={store} />,
    );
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
    const file = new File([serializeSession(imported)], "imported-shardbound.json", {
      type: "application/json",
    });

    await userEvent.click(screen.getByRole("button", { name: "Manage saves" }));
    const oversized = new File(["x".repeat(100_001)], "oversized.json", {
      type: "application/json",
    });
    await userEvent.upload(screen.getByLabelText("Import save file"), oversized);
    expect(await screen.findByText("Save file exceeds the 100000 byte limit.")).toBeVisible();
    await userEvent.upload(screen.getByLabelText("Import save file"), file);
    expect(await screen.findByText(/Import Imported Anchor/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Confirm import" }));

    expect(screen.getByRole("heading", { name: "The Other Anchor" })).toBeVisible();
    expect(screen.getByText("Imported Anchor", { selector: ".player-name" })).toBeVisible();
  });

  it("can follow the complete prologue record to the Stillpoint", async () => {
    const user = await beginAsMarchWarden();

    for (let sceneCount = 0; sceneCount < 8; sceneCount += 1) {
      if (screen.queryByRole("heading", { name: "The Stillpoint" })) break;

      await revealChoices(user);
      await resolveEncounterIfPresent(user);
      if (screen.queryByRole("heading", { name: "The Stillpoint" })) break;
      if (screen.queryByRole("button", { name: "Continue dialogue" })) continue;
      const choices = screen.getByRole("group", { name: "Available choices" });
      const choiceButtons = within(choices).getAllByRole("button");
      const crossesFire = Boolean(screen.queryByRole("heading", { name: "The Burning Furrow" }));
      await user.click(crossesFire ? choiceButtons[choiceButtons.length - 1]! : choiceButtons[0]!);
      if (crossesFire) expect(screen.getByText(/CHECK RESOLVED/)).toBeVisible();
    }

    expect(screen.getByRole("heading", { name: "The Stillpoint" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Continue dialogue" }));
    expect(screen.getByText(/Your oath reached it before you did/)).toBeVisible();
  }, 30_000);
});
