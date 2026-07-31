import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { Dossier } from "../domain/dossier";
import { DossierOverlay } from "./DossierOverlay";

const dossier: Dossier = {
  identity: {
    name: "Aster Vale",
    pronouns: "they / them",
    originId: "helix",
    origin: "Helix Reach",
    roleId: "witness",
    role: "Witness",
    portraitId: "image.portrait.avatar-helix",
  },
  attributes: [
    { id: "force", name: "Force", value: 1, description: "Strength and endurance." },
    { id: "finesse", name: "Finesse", value: 2, description: "Speed and precision." },
    { id: "insight", name: "Insight", value: 4, description: "Pattern reading and investigation." },
    { id: "spirit", name: "Spirit", value: 3, description: "Resolve and empathy." },
  ],
  tags: [
    { id: "tag.helix-trained", label: "Helix Trained" },
    { id: "tag.archive-reader", label: "Archive Reader" },
  ],
  companions: [
    {
      id: "character.caldrin",
      name: "Caldrin Vey",
      portraitId: "image.portrait.caldrin",
      loyalty: -1,
      state: "strained",
      interludeCompleted: false,
      arcNote: "Caldrin must answer for the assault he led.",
    },
    {
      id: "character.iona-7",
      name: "Iona-7",
      portraitId: "image.portrait.iona-7",
      loyalty: 2,
      state: "trusted",
      interludeCompleted: true,
      arcNote: "Iona controls her chosen memories.",
    },
    {
      id: "character.nettle",
      name: "Nettle",
      portraitId: "image.portrait.nettle",
      loyalty: 3,
      state: "devoted",
      interludeCompleted: true,
      arcNote: "Nettle planted a debtless seed.",
    },
  ],
  factions: [
    {
      id: "faction.custodians",
      name: "Custodians",
      reputation: -2,
      standing: "hostile",
      philosophy: "Restore and defend the boundaries between worlds.",
    },
    {
      id: "faction.independents",
      name: "Independent settlements",
      reputation: 3,
      standing: "allied",
      philosophy: "Protect local lives and practical survival.",
    },
  ],
  regions: [
    { id: "glass", name: "Glass Orchard", completed: true, outcome: "The compact was renewed through consent." },
    { id: "drowned", name: "Drowned Array", completed: true, outcome: "Synthetic minds may name themselves." },
    { id: "crown", name: "Crown Without a King", completed: false, outcome: "The region's truth has not yet been recovered." },
  ],
  promises: [
    {
      id: "promise.protect-pip",
      label: "Protect Pip",
      description: "Keep Pip from becoming the next offered child.",
      status: "outstanding",
    },
  ],
  knowledge: [
    {
      id: "knowledge.drowned-array-memory",
      label: "The Drowned Array's Truth",
      description: "Memory must expose revision and preserve erased people.",
    },
  ],
  encounterOutcomes: [
    {
      id: "encounter.glass.hunter",
      name: "The Glass Huntsman",
      outcome: "victory-guard",
      label: "Guard Victory",
    },
  ],
  finaleEligibility: [
    { id: "confluence", name: "Confluence", unlocked: true, unmetRequirements: [] },
    {
      id: "living-weave",
      name: "Living Weave",
      unlocked: false,
      unmetRequirements: [
        "Recover the Crown truth: oaths must be shared by ruler and ruled.",
        "Raise Caldrin's loyalty to at least 2.",
      ],
    },
  ],
};

function DismissibleOverlay({ opener }: { opener: HTMLElement }) {
  const [open, setOpen] = useState(true);
  return open
    ? <DossierOverlay dossier={dossier} returnFocusTo={opener} onClose={() => setOpen(false)} />
    : null;
}

describe("DossierOverlay", () => {
  it("renders the complete archival field record with explicit statuses", () => {
    render(<DossierOverlay dossier={dossier} returnFocusTo={null} onClose={() => undefined} />);

    const dialog = screen.getByRole("dialog", { name: "Anchor dossier" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByRole("heading", { name: "Anchor dossier" })).toBeVisible();
    expect(within(dialog).getByRole("img", { name: "Aster Vale, Helix Reach origin portrait" })).toHaveAttribute(
      "src",
      "/assets/images/image.portrait.avatar-helix.webp",
    );
    expect(within(dialog).getByText("Pattern reading and investigation.")).toBeVisible();
    expect(within(dialog).getByText("Archive Reader")).toBeVisible();

    for (const companion of dossier.companions) {
      expect(within(dialog).getByRole("heading", { name: companion.name })).toBeVisible();
      expect(within(dialog).getByRole("img", { name: `${companion.name} portrait` })).toHaveAttribute(
        "src",
        `/assets/images/${companion.portraitId}.webp`,
      );
    }

    expect(within(dialog).getByText(/Standing: hostile/)).toBeVisible();
    expect(within(dialog).getAllByText("Record complete")).toHaveLength(2);
    expect(within(dialog).getByText("Record incomplete")).toBeVisible();
    expect(within(dialog).getByText("Ending unlocked")).toBeVisible();
    expect(within(dialog).getByText("Ending locked")).toBeVisible();
    expect(within(dialog).getByText("Recover the Crown truth: oaths must be shared by ruler and ruled.")).toBeVisible();
    expect(within(dialog).getByText("The Drowned Array's Truth")).toBeVisible();
    expect(within(dialog).getByText("Protect Pip")).toBeVisible();
    expect(within(dialog).getByText("Guard Victory")).toBeVisible();
  });

  it("focuses the close button and traps Tab in both directions", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Outside before</button>
        <DossierOverlay dossier={dossier} returnFocusTo={null} onClose={() => undefined} />
        <button type="button">Outside after</button>
      </>,
    );
    const closeButton = screen.getByRole("button", { name: "Close dossier" });

    expect(closeButton).toHaveFocus();
    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(closeButton).toHaveFocus();
  });

  it("closes on Escape and restores focus to the opener after unmount", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const opener = document.createElement("button");
    opener.textContent = "Open dossier";
    document.body.append(opener);
    opener.focus();

    const firstRender = render(
      <DossierOverlay dossier={dossier} returnFocusTo={opener} onClose={onClose} />,
    );
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    firstRender.unmount();
    expect(opener).toHaveFocus();

    render(<DismissibleOverlay opener={opener} />);
    await user.click(screen.getByRole("button", { name: "Close dossier" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    opener.remove();
  });
});
