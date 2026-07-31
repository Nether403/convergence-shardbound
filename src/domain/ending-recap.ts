import { fullContent } from "../content/full-content";
import type { Ending } from "../content/schema";
import type { EncounterOutcomeStatus } from "../engine/encounter";
import type { PlayerProfile } from "../engine/save";
import type { Attributes, GameState } from "../engine/state";

export type RegionRecapId = "glass" | "drowned" | "crown";
export type RegionRecapStatus = "resolved" | "incomplete" | "unresolved";
export type CompanionRecapId = "caldrin" | "iona-7" | "nettle";
export type CompanionStanding = "devoted" | "trusted" | "wary" | "estranged";
export type FactionStanding = "allied" | "favorable" | "neutral" | "strained" | "hostile";

export interface PlayerRecap {
  name: string;
  pronouns: string;
  origin: string;
  role: string;
  attributes: Attributes;
  vitality: number;
}

export interface StrainRecap {
  value: number;
  label: string;
  summary: string;
}

export interface RegionRecap {
  id: RegionRecapId;
  title: string;
  status: RegionRecapStatus;
  outcome: string;
  details: string[];
}

export interface CompanionRecap {
  id: CompanionRecapId;
  name: string;
  loyalty: number;
  standing: CompanionStanding;
  arc: string;
  summary: string;
}

export interface FactionStandingRecap {
  id: string;
  name: string;
  value: number;
  standing: FactionStanding;
  summary: string;
}

export interface OutstandingPromiseRecap {
  id: string;
  label: string;
}

export interface EncounterHistoryEntry {
  id: string;
  name: string;
  outcome: EncounterOutcomeStatus;
  outcomeLabel: string;
  summary: string;
}

export interface EncounterHistoryRecap {
  counts: {
    guardWins: number;
    resolveWins: number;
    defeats: number;
    total: number;
  };
  entries: EncounterHistoryEntry[];
}

export interface EndingRecap {
  ending: Ending;
  title: string;
  subtitle: string;
  imageId: string;
  intro: string;
  closing: string;
  playerSummary: PlayerRecap;
  finalStrain: StrainRecap;
  regionRecaps: RegionRecap[];
  companionRecaps: CompanionRecap[];
  factionStandings: FactionStandingRecap[];
  outstandingPromises: OutstandingPromiseRecap[];
  encounterHistory: EncounterHistoryRecap;
  majorDecisions: string[];
}

const ENDING_COPY: Record<Ending, { subtitle: string; intro: string; closing: string }> = {
  severance: {
    subtitle: "A smaller peace behind perfect walls",
    intro: "The Key turns toward separation, and the wounded reality is cut back into familiar skies.",
    closing: "The walls hold. At dusk, they still ring with the names of those the peace could not carry.",
  },
  confluence: {
    subtitle: "One horizon, negotiated every day",
    intro: "Every boundary opens at once, bringing five laws down into one difficult and survivable world.",
    closing: "No law wins forever; survival continues as a bargain renewed beneath a shared horizon.",
  },
  "crowned-engine": {
    subtitle: "The Loom answers to mortal hands",
    intro: "The Engine loses its sealed authority and passes into a council that can be challenged and replaced.",
    closing: "The Engine wears no true crown, while every generation watches the hands resting on its controls.",
  },
  silence: {
    subtitle: "Repair without a master",
    intro: "The final circuit closes without a command, ending the Loom's power to revise contradiction away.",
    closing: "The Nexus goes dark, and ordinary hands raise the first lamps of an uncertain freedom.",
  },
  "living-weave": {
    subtitle: "A wound kept alive to every witness",
    intro: "The Key remains unturned while memory, consent, and shared oaths replace the authority of one hand.",
    closing: "The reality remains wounded, but no single voice can force its living contradictions apart again.",
  },
};

const ORIGIN_WORLDS: Record<PlayerProfile["originId"], string> = {
  march: "world.crowned-march",
  helix: "world.helix-reach",
  briar: "world.briarwild",
  nocturne: "world.hollow-nocturne",
};

const ROLE_NAMES: Record<PlayerProfile["roleId"], string> = {
  warden: "Warden",
  wayfinder: "Wayfinder",
  witness: "Witness",
  mediator: "Mediator",
};

const FACTIONS = [
  ["faction.custodians", "Custodians"],
  ["faction.concord", "Concord"],
  ["faction.harvesters", "Harvesters"],
  ["faction.unmade", "Unmade"],
  ["faction.independents", "Independents"],
] as const;

const PROMISE_LABELS: Record<string, string> = {
  "promise.answer-dead-anchor": "Answer the dead Anchor",
  "promise.preserve-separation": "Preserve the separate worlds",
  "promise.seek-confluence": "Seek one survivable reality",
  "promise.break-divine-control": "Take the Loom from divine control",
  "promise.refuse-erasure": "Refuse acceptable erasure",
  "promise.attend-larkglass-feast": "Attend the Larkglass feast",
  "promise.keep-nettle-free": "Keep Nettle free",
  "promise.answer-larkglass-debt": "Answer the Larkglass debt",
  "promise.protect-pip": "Protect Pip",
  "promise.witness-larkglass-compact": "Witness the Larkglass compact",
  "promise.no-soul-as-salvage": "Take no soul as salvage",
  "promise.answer-nerion": "Answer Nerion",
  "promise.prove-iona-person": "Prove Iona-7 is a person",
  "promise.honor-synthetic-consent": "Honor synthetic consent",
  "promise.return-iona-memories": "Return Iona-7's memories",
  "promise.iona-guards-array": "Uphold Iona-7's guardianship of the Array",
  "promise.crown-protect-civilians": "Protect the Crown's civilians",
  "promise.cassian-open-array": "Make Cassian open the Array",
  "promise.crown-defend-consent": "Defend consent beneath Elowen's crown",
  "promise.crown-keep-evidence-public": "Keep Cassian's evidence public",
  "promise.caldrin-testify": "See Caldrin testify publicly",
};

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function finalStrain(value: number): StrainRecap {
  if (value <= 2) {
    return { value, label: "Steady", summary: "The contradictions left marks, but the Anchor remains grounded." };
  }
  if (value <= 5) {
    return { value, label: "Frayed", summary: "Several incompatible truths still pull at the Anchor." };
  }
  if (value <= 8) {
    return { value, label: "Burdened", summary: "The weight of the joined laws remains difficult to carry." };
  }
  return { value, label: "At the breaking point", summary: "The final choice was made under nearly unbearable contradiction." };
}

function regionStatus(flags: Record<string, boolean>, completionFlag: string): RegionRecapStatus {
  if (!hasOwn(flags, completionFlag)) return "unresolved";
  return flags[completionFlag] ? "resolved" : "incomplete";
}

function buildRegionRecaps(flags: Record<string, boolean>, knowledge: ReadonlySet<string>): RegionRecap[] {
  const glassStatus = regionStatus(flags, "flag.region.glass-complete");
  let glassOutcome = "The record does not show whether Larkglass returned the Orchard or formed a new compact.";
  if (flags["flag.glass-orchard-compact"]) {
    glassOutcome = "Larkglass kept the Glass Orchard under a compact renewed by consenting households.";
  } else if (flags["flag.glass-orchard-returned"]) {
    glassOutcome = "Larkglass returned the Glass Orchard and accepted the work of rebuilding without its gifts.";
  } else if (glassStatus === "incomplete") {
    glassOutcome = "The Orchard's debt remained unsettled when the journey moved on.";
  }

  const glassDetails = [
    knowledge.has("knowledge.hunter-starves-without-attention")
      ? "The Glass Huntsman was understood as a terror starved by withheld attention."
      : "How the Glass Huntsman was finally understood is not preserved in the record.",
    knowledge.has("knowledge.glass-orchard-consent") || knowledge.has("knowledge.gifts-require-renewed-consent")
      ? "The region carried forward the truth that gifts require renewed consent."
      : "No final regional truth about consent is recorded.",
  ];

  const drownedStatus = regionStatus(flags, "flag.region.drowned-complete");
  let drownedOutcome = "The record does not show how the Drowned Array settled synthetic personhood.";
  if (flags["flag.synthetic-personhood-recognized"]) {
    drownedOutcome = knowledge.has("knowledge.personhood-is-mutual-witness")
      ? "Synthetic personhood was recognized through mutual witness and responsibility."
      : "Synthetic personhood was recognized, with chosen continuity standing above ownership.";
  } else if (flags["flag.synthetic-self-naming"]) {
    drownedOutcome = "The old personhood categories were rejected so each synthetic mind could name itself.";
  } else if (drownedStatus === "incomplete") {
    drownedOutcome = "The personhood audit remained unresolved when the journey moved on.";
  }

  const drownedDetails = [
    flags["flag.iona-controls-memory"]
      ? "Iona-7 received control over which memories she would keep."
      : hasOwn(flags, "flag.iona-controls-memory")
        ? "Control of Iona-7's memories was not placed in her hands."
        : "The record does not say who controlled Iona-7's memories.",
    flags["flag.array-shared-witness"]
      ? "Mara, Lattice-Nine, and the surviving copies shared the Array's consequence."
      : flags["flag.lattice-bound-to-witnesses"]
        ? "Lattice-Nine was bound to answer for the synthetic witnesses in its records."
        : "The bearer of the Array's accumulated consequence is unresolved.",
  ];

  const crownStatus = regionStatus(flags, "flag.region.crown-complete");
  let crownOutcome = "The record does not show whether Elowen or Cassian became the Crown's ruler.";
  if (flags["flag.region.crown-oath-ruler"]) {
    crownOutcome = "Elowen Marr became ruler beneath an oath that the people may freely renew or refuse.";
  } else if (flags["flag.region.crown-observed-ruler"]) {
    crownOutcome = "Cassian Vek became ruler under public observation and evidence that may overturn him.";
  } else if (crownStatus === "incomplete") {
    crownOutcome = "The divided crown remained unsettled when the journey moved on.";
  }

  const crownDetails = [
    knowledge.has("knowledge.theron-ordered-first-shot")
      ? "Theron Voss was exposed as the author of the first shot."
      : "Responsibility for the first shot was not established in the surviving record.",
    knowledge.has("knowledge.oaths-can-require-consent")
      ? "The Crown learned that protection oaths can require renewed consent."
      : "Whether the coerced protection oaths were rewritten remains unclear.",
  ];

  return [
    { id: "glass", title: "The Glass Orchard", status: glassStatus, outcome: glassOutcome, details: glassDetails },
    { id: "drowned", title: "The Drowned Array", status: drownedStatus, outcome: drownedOutcome, details: drownedDetails },
    { id: "crown", title: "The Crown Without a King", status: crownStatus, outcome: crownOutcome, details: crownDetails },
  ];
}

function companionStanding(loyalty: number): CompanionStanding {
  if (loyalty >= 4) return "devoted";
  if (loyalty >= 2) return "trusted";
  if (loyalty <= -2) return "estranged";
  return "wary";
}

function companionSummary(name: string, standing: CompanionStanding): string {
  switch (standing) {
    case "devoted":
      return `${name} stands beside the Anchor by freely chosen loyalty.`;
    case "trusted":
      return `${name} leaves the journey with durable trust in the Anchor.`;
    case "wary":
      return `${name} remains beside the record, but trust is cautious and unfinished.`;
    case "estranged":
      return `Distance remains between ${name} and the Anchor after the choices they survived.`;
  }
}

function buildCompanionRecaps(
  flags: Record<string, boolean>,
  knowledge: ReadonlySet<string>,
  loyalty: Record<string, number>,
): CompanionRecap[] {
  let caldrinArc = "No final judgment of Caldrin's broken order is recorded.";
  if (flags["flag.caldrin-absolved"]) {
    caldrinArc = "Caldrin was absolved for warning the chapel before the assault.";
  } else if (flags["flag.caldrin-culpable"] && flags["flag.caldrin-left-oath-open"]) {
    caldrinArc = "Caldrin accepted culpability, and left his final oath open for the living to answer.";
  } else if (flags["flag.caldrin-culpable"]) {
    caldrinArc = "Caldrin was held culpable for leading the assault after his warning.";
  } else if (flags["flag.caldrin-left-oath-open"]) {
    caldrinArc = "Caldrin left his impossible oath open rather than hide inside false certainty.";
  }

  let ionaArc = "No final account of Iona-7's memory and self-determination is recorded.";
  if (flags["flag.iona-shared-erased-minute"]) {
    ionaArc = "Iona-7 reclaimed her erased minute while the Anchor witnessed without directing her choice.";
  } else if (flags["flag.iona-controls-memory"]) {
    ionaArc = "Iona-7 received control over her memories and the continuity she chose to claim.";
  } else if (hasOwn(flags, "flag.iona-controls-memory") && !flags["flag.iona-controls-memory"]) {
    ionaArc = "Control of Iona-7's memories was not placed in her hands.";
  } else if (flags["flag.iona-named-person"] || knowledge.has("knowledge.iona-testimony-preserved")) {
    ionaArc = "Iona-7's chosen name and testimony were preserved as a person's, never as property.";
  }

  let nettleArc = "No final account of Nettle's reclaimed name or debtless seed is recorded.";
  if (flags["flag.nettle-shared-debtless-seed"]) {
    nettleArc = "Nettle planted a debtless seed and shared a kindness that asked for no promise.";
  } else if (knowledge.has("knowledge.nettle-was-nell-third-child")) {
    nettleArc = "Nettle reclaimed Nell as her history without surrendering the name she chose.";
  }

  const companions = [
    ["caldrin", "character.caldrin", "Caldrin Vey", caldrinArc],
    ["iona-7", "character.iona-7", "Iona-7", ionaArc],
    ["nettle", "character.nettle", "Nettle", nettleArc],
  ] as const;

  return companions.map(([id, characterId, name, arc]) => {
    const score = loyalty[characterId] ?? 0;
    const standing = companionStanding(score);
    return { id, name, loyalty: score, standing, arc, summary: companionSummary(name, standing) };
  });
}

function factionStanding(value: number): FactionStanding {
  if (value >= 4) return "allied";
  if (value >= 1) return "favorable";
  if (value <= -4) return "hostile";
  if (value <= -1) return "strained";
  return "neutral";
}

function buildFactionStandings(reputation: Record<string, number>): FactionStandingRecap[] {
  return FACTIONS.map(([id, name]) => {
    const value = reputation[id] ?? 0;
    const standing = factionStanding(value);
    const summary = standing === "neutral"
      ? `${name} retain no strong recorded allegiance to or grievance against the Anchor.`
      : `${name} end the journey ${standing} toward the Anchor's choices.`;
    return { id, name, value, standing, summary };
  });
}

function readableId(id: string): string {
  const value = id.includes(".") ? id.slice(id.lastIndexOf(".") + 1) : id;
  return value.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function buildOutstandingPromises(promises: readonly string[]): OutstandingPromiseRecap[] {
  return [...new Set(promises)].map((id) => ({ id, label: PROMISE_LABELS[id] ?? readableId(id) }));
}

const OUTCOME_LABELS: Record<EncounterOutcomeStatus, string> = {
  "victory-guard": "Guard broken",
  "victory-resolve": "Resolved through understanding",
  defeated: "Party defeated",
};

function buildEncounterHistory(outcomes: Record<string, EncounterOutcomeStatus>): EncounterHistoryRecap {
  const definitionOrder = new Map(fullContent.encounters.map((encounter, index) => [encounter.id, index]));
  const entries = Object.entries(outcomes)
    .sort(([left], [right]) => {
      const leftIndex = definitionOrder.get(left) ?? Number.MAX_SAFE_INTEGER;
      const rightIndex = definitionOrder.get(right) ?? Number.MAX_SAFE_INTEGER;
      return leftIndex - rightIndex || left.localeCompare(right);
    })
    .map(([id, outcome]): EncounterHistoryEntry => {
      const definition = fullContent.encounters.find((encounter) => encounter.id === id);
      const outcomeKey = outcome === "victory-guard"
        ? "guard"
        : outcome === "victory-resolve"
          ? "resolve"
          : "defeated";
      return {
        id,
        name: definition?.name ?? readableId(id),
        outcome,
        outcomeLabel: OUTCOME_LABELS[outcome],
        summary: definition?.outcomes[outcomeKey].summary
          ?? `The record marks this confrontation as ${OUTCOME_LABELS[outcome].toLowerCase()}, but preserves no further account.`,
      };
    });

  const guardWins = entries.filter((entry) => entry.outcome === "victory-guard").length;
  const resolveWins = entries.filter((entry) => entry.outcome === "victory-resolve").length;
  const defeats = entries.filter((entry) => entry.outcome === "defeated").length;
  return { counts: { guardWins, resolveWins, defeats, total: entries.length }, entries };
}

function buildMajorDecisions(
  flags: Record<string, boolean>,
  knowledge: ReadonlySet<string>,
): string[] {
  const decisions: string[] = [];

  if (flags["flag.glass-orchard-compact"]) {
    decisions.push("The Glass Orchard remained under a compact based on renewed household consent.");
  } else if (flags["flag.glass-orchard-returned"]) {
    decisions.push("Larkglass returned the Orchard and chose to rebuild without its inherited gifts.");
  } else {
    decisions.push("The final settlement of the Glass Orchard is not recorded.");
  }

  if (flags["flag.synthetic-personhood-recognized"]) {
    decisions.push("Synthetic personhood was recognized by the Drowned Array.");
  } else if (flags["flag.synthetic-self-naming"]) {
    decisions.push("Synthetic minds were permitted to name themselves beyond the old audit categories.");
  } else {
    decisions.push("The Drowned Array's personhood verdict is not recorded.");
  }

  if (flags["flag.region.crown-oath-ruler"]) {
    decisions.push("Elowen Marr received the Crown beneath a freely renewed oath.");
  } else if (flags["flag.region.crown-observed-ruler"]) {
    decisions.push("Cassian Vek received the Crown under public and reversible observation.");
  } else {
    decisions.push("The final ruler of the divided Crown is not recorded.");
  }

  if (flags["flag.caldrin-absolved"]) {
    decisions.push("Caldrin was absolved for the warning that saved the chapel's civilians.");
  } else if (flags["flag.caldrin-culpable"]) {
    decisions.push("Caldrin was held culpable for his part in the forced assault.");
  } else {
    decisions.push("The judgment of Caldrin's broken order is not recorded.");
  }

  if (flags["flag.quiet-ledger-copied"] || knowledge.has("knowledge.loom-hidden-ledger")) {
    decisions.push("The Quiet Ledger's erased accounts were carried to the Axis Engine.");
  } else {
    decisions.push("The record does not show whether the Quiet Ledger's missing lives were copied.");
  }

  return decisions;
}

export function buildEndingRecap(
  ending: Ending,
  profile: PlayerProfile,
  state: GameState,
): EndingRecap {
  const flags = state.flags ?? {};
  const knowledge = new Set(state.knowledge ?? []);
  const loyalty = state.loyalty ?? {};
  const reputation = state.reputation ?? {};
  const promises = state.promises ?? [];
  const encounterOutcomes = state.encounterOutcomes ?? {};
  const scene = fullContent.scenes.find((candidate) => candidate.ending === ending);
  const copy = ENDING_COPY[ending];
  const originWorldId = ORIGIN_WORLDS[profile.originId];
  const origin = fullContent.worlds.find((world) => world.id === originWorldId)?.name
    ?? readableId(profile.originId);

  return {
    ending,
    title: scene?.title ?? readableId(ending),
    subtitle: copy.subtitle,
    imageId: scene?.imageId ?? `image.scene.finale-${ending}`,
    intro: copy.intro,
    closing: copy.closing,
    playerSummary: {
      name: profile.name,
      pronouns: profile.pronouns,
      origin,
      role: ROLE_NAMES[profile.roleId],
      attributes: { ...state.attributes },
      vitality: state.vitality,
    },
    finalStrain: finalStrain(state.strain),
    regionRecaps: buildRegionRecaps(flags, knowledge),
    companionRecaps: buildCompanionRecaps(flags, knowledge, loyalty),
    factionStandings: buildFactionStandings(reputation),
    outstandingPromises: buildOutstandingPromises(promises),
    encounterHistory: buildEncounterHistory(encounterOutcomes),
    majorDecisions: buildMajorDecisions(flags, knowledge),
  };
}
