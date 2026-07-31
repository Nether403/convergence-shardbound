import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { EndingRecap } from "../domain/ending-recap";
import { EndingRecord } from "./EndingRecord";

const recap: EndingRecap = {
  ending: "living-weave",
  title: "The Last Pattern",
  subtitle: "A wound kept alive to every witness",
  imageId: "image.scene.finale-living-weave",
  intro: "The Key remains unturned while memory and consent replace the authority of one hand.",
  closing: "The reality remains wounded, but no single voice can force it apart again.",
  playerSummary: {
    name: "Aster Vale",
    pronouns: "they/them",
    origin: "Helix Reach",
    role: "Witness",
    attributes: { force: 1, finesse: 2, insight: 4, spirit: 3 },
    vitality: 3,
  },
  finalStrain: {
    value: 7,
    label: "Burdened",
    summary: "The weight of the joined laws remains difficult to carry.",
  },
  regionRecaps: [
    {
      id: "glass",
      title: "The Glass Orchard",
      status: "resolved",
      outcome: "Larkglass kept the Orchard under a renewed compact.",
      details: ["The Huntsman was starved by withheld attention.", "Gifts require renewed consent."],
    },
    {
      id: "drowned",
      title: "The Drowned Array",
      status: "resolved",
      outcome: "Synthetic personhood was recognized through mutual witness.",
      details: ["Iona-7 chose which memories she would keep."],
    },
    {
      id: "crown",
      title: "The Crown Without a King",
      status: "incomplete",
      outcome: "Cassian Vek received the Crown under public observation.",
      details: ["Theron Voss was exposed as the author of the first shot."],
    },
  ],
  companionRecaps: [
    {
      id: "caldrin",
      name: "Caldrin Vey",
      loyalty: 5,
      standing: "devoted",
      arc: "Caldrin accepted culpability and left his final oath open.",
      summary: "Caldrin stands beside the Anchor by freely chosen loyalty.",
    },
    {
      id: "iona-7",
      name: "Iona-7",
      loyalty: 4,
      standing: "devoted",
      arc: "Iona-7 reclaimed her erased minute.",
      summary: "Iona-7 leaves with durable trust in the Anchor.",
    },
    {
      id: "nettle",
      name: "Nettle",
      loyalty: 2,
      standing: "trusted",
      arc: "Nettle planted a debtless seed.",
      summary: "Nettle chose to remain beside the record.",
    },
  ],
  factionStandings: [
    {
      id: "faction.custodians",
      name: "Custodians",
      value: -2,
      standing: "strained",
      summary: "Custodians end the journey strained toward the Anchor's choices.",
    },
    {
      id: "faction.concord",
      name: "Concord",
      value: 3,
      standing: "favorable",
      summary: "Concord end the journey favorable toward the Anchor's choices.",
    },
    {
      id: "faction.harvesters",
      name: "Harvesters",
      value: 0,
      standing: "neutral",
      summary: "Harvesters retain no strong recorded allegiance.",
    },
    {
      id: "faction.unmade",
      name: "Unmade",
      value: 2,
      standing: "favorable",
      summary: "Unmade end the journey favorable toward the Anchor's choices.",
    },
    {
      id: "faction.independents",
      name: "Independents",
      value: 6,
      standing: "allied",
      summary: "Independents end the journey allied toward the Anchor's choices.",
    },
  ],
  outstandingPromises: [
    { id: "promise.witness-larkglass-compact", label: "Witness the Larkglass compact" },
    { id: "promise.caldrin-testify", label: "See Caldrin testify publicly" },
  ],
  encounterHistory: {
    counts: { guardWins: 2, resolveWins: 1, defeats: 1, total: 4 },
    entries: [
      {
        id: "encounter.prologue.burning-furrow",
        name: "The Wreck's Burning Name",
        outcome: "victory-guard",
        outcomeLabel: "Guard broken",
        summary: "The party broke the wreck's Guard and crossed the burning furrow.",
      },
      {
        id: "encounter.glass.mirror-feast",
        name: "The Mirror Feast",
        outcome: "victory-resolve",
        outcomeLabel: "Resolved through understanding",
        summary: "The feast released its claim when the contradiction was named.",
      },
    ],
  },
  majorDecisions: [
    "The Glass Orchard remained under a compact based on renewed consent.",
    "Synthetic personhood was recognized by the Drowned Array.",
  ],
};

function renderRecord(overrides: Partial<EndingRecap> = {}) {
  const callbacks = {
    onOpenDossier: vi.fn(),
    onRestart: vi.fn(),
    onReturnToTitle: vi.fn(),
    onOpenSaveManager: vi.fn(),
  };
  render(<EndingRecord recap={{ ...recap, ...overrides }} {...callbacks} />);
  return callbacks;
}

describe("EndingRecord", () => {
  it("renders the complete final record with archival structure", () => {
    renderRecord();

    expect(screen.getByText("Final record")).toBeVisible();
    expect(screen.getByRole("heading", { name: recap.title })).toBeVisible();
    expect(screen.getByText(recap.subtitle)).toBeVisible();
    expect(screen.getByText(recap.intro)).toBeVisible();
    expect(screen.getByText(recap.closing)).toBeVisible();
    expect(screen.getByText("Living weave")).toBeVisible();
    expect(screen.getByText(recap.imageId)).toBeVisible();

    const anchor = screen.getByRole("region", { name: "Anchor summary" });
    for (const detail of ["Aster Vale", "they/them", "Helix Reach", "Witness"]) {
      expect(within(anchor).getByText(detail)).toBeVisible();
    }
    const finalAttributes = within(anchor).getByLabelText("Final attributes");
    for (const [label, value] of [["Force", "1"], ["Finesse", "2"], ["Insight", "4"], ["Spirit", "3"]] as const) {
      const recordedAttribute = within(finalAttributes).getByText(label).parentElement;
      expect(recordedAttribute).not.toBeNull();
      expect(within(recordedAttribute as HTMLElement).getByText(value)).toBeVisible();
    }
    const vitality = within(anchor).getByText("Vitality").parentElement;
    expect(vitality).not.toBeNull();
    expect(within(vitality as HTMLElement).getByText("3")).toBeVisible();

    const strain = screen.getByRole("region", { name: "Strain" });
    expect(within(strain).getByText("7")).toBeVisible();
    expect(within(strain).getByText("Burdened")).toBeVisible();
    expect(within(strain).getByText(recap.finalStrain.summary)).toBeVisible();

    const regions = screen.getByRole("region", { name: "Regional dispositions" });
    expect(within(regions).getAllByRole("article")).toHaveLength(3);
    for (const region of recap.regionRecaps) {
      const section = screen.getByRole("article", { name: region.title });
      expect(within(section).getByText(region.status)).toBeVisible();
      expect(within(section).getByText(region.outcome)).toBeVisible();
      for (const detail of region.details) expect(within(section).getByText(detail)).toBeVisible();
    }

    const companions = screen.getByRole("region", { name: "Companion accounts" });
    expect(within(companions).getAllByRole("article")).toHaveLength(3);
    for (const companion of recap.companionRecaps) {
      const section = screen.getByRole("article", { name: companion.name });
      expect(within(section).getByText(companion.standing)).toBeVisible();
      expect(within(section).getByText(String(companion.loyalty))).toBeVisible();
      expect(within(section).getByText(companion.arc)).toBeVisible();
      expect(within(section).getByText(companion.summary)).toBeVisible();
    }

    const factions = screen.getByRole("region", { name: "Faction ledger" });
    expect(within(factions).getAllByRole("listitem")).toHaveLength(5);
    for (const faction of recap.factionStandings) {
      const item = screen.getByRole("listitem", { name: faction.name });
      expect(within(item).getByText(faction.standing)).toBeVisible();
      expect(within(item).getByText(faction.value > 0 ? `+${faction.value}` : String(faction.value))).toBeVisible();
      expect(within(item).getByText(faction.summary)).toBeVisible();
    }

    const encounters = screen.getByRole("region", { name: "Encounter record" });
    for (const value of ["4", "2", "1", "1"]) {
      expect(within(encounters).getAllByText(value).length).toBeGreaterThan(0);
    }
    for (const entry of recap.encounterHistory.entries) {
      const heading = within(encounters).getByRole("heading", { name: entry.name });
      const recordedEncounter = heading.closest("li");
      expect(recordedEncounter).not.toBeNull();
      expect(within(recordedEncounter as HTMLElement).getByText(entry.outcomeLabel)).toBeVisible();
      expect(within(recordedEncounter as HTMLElement).getByText(entry.summary)).toBeVisible();
    }

    for (const promise of recap.outstandingPromises) expect(screen.getByText(promise.label)).toBeVisible();
    for (const decision of recap.majorDecisions) expect(screen.getByText(decision)).toBeVisible();
  });

  it("renders explicit empty states for records with no entries", () => {
    renderRecord({
      regionRecaps: [],
      companionRecaps: [],
      factionStandings: [],
      outstandingPromises: [],
      encounterHistory: {
        counts: { guardWins: 0, resolveWins: 0, defeats: 0, total: 0 },
        entries: [],
      },
      majorDecisions: [],
    });

    expect(screen.getByText("No regional outcomes entered in the final record.")).toBeVisible();
    expect(screen.getByText("No companion accounts entered in the final record.")).toBeVisible();
    expect(screen.getByText("No faction standings entered in the final record.")).toBeVisible();
    expect(screen.getByText("No outstanding promises.")).toBeVisible();
    expect(screen.getByText("No encounters entered in the final record.")).toBeVisible();
    expect(screen.getByText("No major decisions entered in the final record.")).toBeVisible();
  });

  it("invokes every final-record action", async () => {
    const user = userEvent.setup();
    const callbacks = renderRecord();

    await user.click(screen.getByRole("button", { name: "Review Anchor dossier" }));
    await user.click(screen.getByRole("button", { name: "Begin a new Anchor" }));
    await user.click(screen.getByRole("button", { name: "Open save manager" }));
    await user.click(screen.getByRole("button", { name: "Return to title" }));

    expect(callbacks.onOpenDossier).toHaveBeenCalledOnce();
    expect(callbacks.onRestart).toHaveBeenCalledOnce();
    expect(callbacks.onOpenSaveManager).toHaveBeenCalledOnce();
    expect(callbacks.onReturnToTitle).toHaveBeenCalledOnce();
  });
});
