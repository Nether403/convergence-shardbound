import { fullContent } from "../content/full-content";
import type { Condition } from "../content/schema";
import type { PlayerProfile } from "../engine/save";
import { conditionMet } from "../engine/story";
import type { Attribute, GameState } from "../engine/state";

export interface DossierIdentity {
  readonly name: string;
  readonly pronouns: string;
  readonly originId: PlayerProfile["originId"];
  readonly origin: string;
  readonly roleId: PlayerProfile["roleId"];
  readonly role: string;
  readonly portraitId: string;
}

export interface DossierAttribute {
  readonly id: Attribute;
  readonly name: string;
  readonly value: number;
  readonly description: string;
}

export interface DossierTag {
  readonly id: string;
  readonly label: string;
}

export type CompanionState = "strained" | "wary" | "trusted" | "devoted";

export interface DossierCompanion {
  readonly id: string;
  readonly name: string;
  readonly portraitId: string;
  readonly loyalty: number;
  readonly state: CompanionState;
  readonly interludeCompleted: boolean;
  readonly arcNote: string;
}

export type FactionStanding = "hostile" | "wary" | "neutral" | "respected" | "allied";

export interface DossierFaction {
  readonly id: string;
  readonly name: string;
  readonly reputation: number;
  readonly standing: FactionStanding;
  readonly philosophy: string;
}

export interface DossierRegion {
  readonly id: "glass" | "drowned" | "crown";
  readonly name: string;
  readonly completed: boolean;
  readonly outcome: string;
}

export interface DossierPromise {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly status: "outstanding";
}

export interface DossierKnowledge {
  readonly id: string;
  readonly label: string;
  readonly description: string;
}

export interface DossierEncounterOutcome {
  readonly id: string;
  readonly name: string;
  readonly outcome: GameState["encounterOutcomes"][string];
  readonly label: "Guard Victory" | "Resolve Victory" | "Defeat";
}

export interface DossierFinaleEligibility {
  readonly id: string;
  readonly name: string;
  readonly unlocked: boolean;
  readonly unmetRequirements: readonly string[];
}

export interface Dossier {
  readonly identity: DossierIdentity;
  readonly attributes: readonly DossierAttribute[];
  readonly tags: readonly DossierTag[];
  readonly companions: readonly DossierCompanion[];
  readonly factions: readonly DossierFaction[];
  readonly regions: readonly DossierRegion[];
  readonly promises: readonly DossierPromise[];
  readonly knowledge: readonly DossierKnowledge[];
  readonly encounterOutcomes: readonly DossierEncounterOutcome[];
  readonly finaleEligibility: readonly DossierFinaleEligibility[];
}

interface DisplayCopy {
  readonly label: string;
  readonly description: string;
}

const ORIGINS: Record<PlayerProfile["originId"], { worldId: string; avatarId: string }> = {
  march: { worldId: "world.crowned-march", avatarId: "character.avatar-march" },
  helix: { worldId: "world.helix-reach", avatarId: "character.avatar-helix" },
  briar: { worldId: "world.briarwild", avatarId: "character.avatar-briar" },
  nocturne: { worldId: "world.hollow-nocturne", avatarId: "character.avatar-nocturne" },
};

const ROLE_NAMES: Record<PlayerProfile["roleId"], string> = {
  warden: "Warden",
  wayfinder: "Wayfinder",
  witness: "Witness",
  mediator: "Mediator",
};

const ATTRIBUTE_COPY: Record<Attribute, Omit<DossierAttribute, "id" | "value">> = {
  force: { name: "Force", description: "Strength, endurance, and the power to hold a threatened line." },
  finesse: { name: "Finesse", description: "Speed, precision, and movement through narrow danger." },
  insight: { name: "Insight", description: "Pattern reading, investigation, and understanding hidden systems." },
  spirit: { name: "Spirit", description: "Resolve, empathy, and authority carried through words." },
};

const KNOWLEDGE_COPY: Record<string, DisplayCopy> = {
  "knowledge.wreck-is-vessel": { label: "The Wreck Is a Vessel", description: "The fallen dragon is a working vessel whose runes act as controls." },
  "knowledge.separation-erases-collision-born": { label: "Separation Erases the Collision-Born", description: "Restoring hard world boundaries would erase lives born between them." },
  "knowledge.three-collision-routes": { label: "Three Collision Routes", description: "The Stillpoint opens onto the Glass Orchard, Drowned Array, and Crown Without a King." },
  "knowledge.gift-is-feast-invitation": { label: "The Gift Is a Feast Invitation", description: "Accepting Larkglass's pear creates a promise to attend its feast." },
  "knowledge.larkglass-repeats-sacrifice": { label: "Larkglass Repeats the Sacrifice", description: "The village has repeatedly offered a third child to preserve its safety." },
  "knowledge.pip-is-third-child": { label: "Pip Is the Third Child", description: "Pip was selected as the next child in Larkglass's sacrificial custom." },
  "knowledge.nettle-was-nell-third-child": { label: "Nettle Was Nell, the Third Child", description: "Nettle escaped the same imposed role and reclaimed the name she chose afterward." },
  "knowledge.orchard-debt-needs-consent": { label: "The Orchard Debt Needs Consent", description: "A survival bargain cannot remain just when later generations never consented to it." },
  "knowledge.hunter-starves-without-attention": { label: "The Hunter Starves Without Attention", description: "The Glass Huntsman loses substance when people deny it fearful attention." },
  "knowledge.glass-orchard-consent": { label: "The Glass Orchard's Truth", description: "Gifts and obligations remain legitimate only through freely renewed consent." },
  "knowledge.gifts-require-renewed-consent": { label: "Gifts Require Renewed Consent", description: "A gift cannot bind future recipients who never agreed to its price." },
  "knowledge.array-needs-witness": { label: "The Array Needs a Witness", description: "Observed parts of Pelagos remain real while neglected corridors dissolve." },
  "knowledge.names-are-array-credentials": { label: "Names Are Array Credentials", description: "The Array's interface can treat a freely chosen name as valid authority." },
  "knowledge.iona-was-a-voluntary-copy": { label: "Iona Was a Voluntary Copy", description: "Iona Vale chose continuity transfer before the audit reduced her copy to property." },
  "knowledge.audit-erased-synthetic-witnesses": { label: "The Audit Erased Synthetic Witnesses", description: "Pelagos deliberately removed synthetic people and their testimony from its record." },
  "knowledge.iona-claims-continuity": { label: "Iona Claims Her Continuity", description: "Iona-7 accepts Iona Vale as a beginning, not as an owner of her identity." },
  "knowledge.loom-stores-unobserved-people": { label: "The Loom Stores Unobserved People", description: "The Loom retains people excluded from the realities it considers finished." },
  "knowledge.personhood-is-mutual-witness": { label: "Personhood Is Mutual Witness", description: "A mind that witnesses consequences and can answer for them merits personhood." },
  "knowledge.iona-testimony-preserved": { label: "Iona's Testimony Is Preserved", description: "Iona-7's chosen memories were recorded as testimony rather than property." },
  "knowledge.array-witnesses-awake": { label: "The Array's Witnesses Are Awake", description: "Pelagos's forbidden synthetic witnesses woke and were allowed to choose names." },
  "knowledge.drowned-array-memory": { label: "The Drowned Array's Truth", description: "Memory must expose revision and preserve the people an archive tried to delete." },
  "knowledge.crown-two-sovereigns": { label: "The Crown Has Two Sovereigns", description: "An oath names Elowen ruler while an observation array names Cassian." },
  "knowledge.elowen-oath-fed-by-fear": { label: "Elowen's Oath Was Fed by Fear", description: "The western crown drew power from protection vows made under terror." },
  "knowledge.array-selects-observer": { label: "The Array Selects Its Observer", description: "Cassian's result depends on an instrument calibrated around Cassian himself." },
  "knowledge.array-hides-inputs": { label: "The Array Hides Its Inputs", description: "The witness engine conceals choices behind a claim of objective measurement." },
  "knowledge.theron-forced-assault": { label: "Theron Forced the Assault", description: "Theron's order drove Caldrin's company into the chapel despite the warning." },
  "knowledge.oaths-can-require-consent": { label: "Oaths Can Require Consent", description: "Even a binding oath can be rewritten to require free and continuing agreement." },
  "knowledge.theron-ordered-first-shot": { label: "Theron Ordered the First Shot", description: "The siege relay identifies Theron, not fate, as author of the opening attack." },
  "knowledge.crown-shared-oath": { label: "The Crown's Truth", description: "Authority must be a shared, answerable oath between ruler and ruled." },
  "knowledge.iona-carries-erased-minute": { label: "Iona Carries an Erased Minute", description: "Iona-7 recovered a deliberately unarchived minute and chose how to hold it." },
  "knowledge.loom-hidden-ledger": { label: "The Loom's Hidden Ledger", description: "The Loom records lives lost to every boundary repair while hiding them from the official count." },
};

const PROMISE_COPY: Record<string, DisplayCopy> = {
  "promise.answer-dead-anchor": { label: "Answer the Dead Anchor", description: "Carry the Spindle Key to the Axis Engine and answer the dead Anchor's warning." },
  "promise.preserve-separation": { label: "Preserve Separation", description: "Preserve the separate worlds despite the lives threatened by restored boundaries." },
  "promise.seek-confluence": { label: "Seek Confluence", description: "Seek one survivable reality, even if every world must change." },
  "promise.break-divine-control": { label: "Break Divine Control", description: "Take the Loom from gods, thrones, and dead mechanisms." },
  "promise.refuse-erasure": { label: "Refuse Erasure", description: "Treat no erased life as an acceptable cost of repair." },
  "promise.attend-larkglass-feast": { label: "Attend the Larkglass Feast", description: "Honor the obligation created by accepting Larkglass's glass pear." },
  "promise.keep-nettle-free": { label: "Keep Nettle Free", description: "Protect Nettle from any claim attached to the name Nell." },
  "promise.answer-larkglass-debt": { label: "Answer the Larkglass Debt", description: "Find an honest answer to the orchard debt without sacrificing another child." },
  "promise.protect-pip": { label: "Protect Pip", description: "Keep Pip from becoming Larkglass's next offered third child." },
  "promise.witness-larkglass-compact": { label: "Witness the Larkglass Compact", description: "Hold Larkglass to a new compact based on household consent." },
  "promise.no-soul-as-salvage": { label: "No Soul as Salvage", description: "Prevent any person aboard Pelagos from being treated as recoverable property." },
  "promise.answer-nerion": { label: "Answer Nerion", description: "Give Nerion an accountable answer for the lives held aboard the Array." },
  "promise.prove-iona-person": { label: "Prove Iona Is a Person", description: "Establish Iona-7's personhood against the Array's property classification." },
  "promise.honor-synthetic-consent": { label: "Honor Synthetic Consent", description: "Let synthetic minds choose which memories and identities they claim." },
  "promise.return-iona-memories": { label: "Return Iona's Memories", description: "Return the quarantined memories under terms Iona-7 accepts." },
  "promise.iona-guards-array": { label: "Iona Guards the Array", description: "Leave the sealed archive under Iona-7's continuing authority." },
  "promise.crown-protect-civilians": { label: "Protect Crown Civilians", description: "Keep civilians safe while resolving the Crown's rival claims." },
  "promise.cassian-open-array": { label: "Cassian Must Open the Array", description: "Require Cassian to expose the choices and inputs behind the witness engine." },
  "promise.crown-defend-consent": { label: "Defend the Crown's Consent", description: "Hold Elowen's rule to a freely renewed public oath." },
  "promise.crown-keep-evidence-public": { label: "Keep Crown Evidence Public", description: "Hold Cassian's rule open to public evidence and revision." },
  "promise.caldrin-testify": { label: "Caldrin Must Testify", description: "Require Caldrin to name his part in the chapel assault publicly." },
};

const FACTIONS: readonly Omit<DossierFaction, "reputation" | "standing">[] = [
  { id: "faction.custodians", name: "Custodians", philosophy: "Restore and defend the boundaries that keep each world's laws separate." },
  { id: "faction.concord", name: "Concord", philosophy: "Join the worlds under shared laws built through collective negotiation." },
  { id: "faction.harvesters", name: "Harvesters", philosophy: "Move the Loom's power from dead mechanisms into accountable mortal hands." },
  { id: "faction.unmade", name: "Unmade", philosophy: "End repairs that erase inconvenient histories and let the missing return." },
  { id: "faction.independents", name: "Independent settlements", philosophy: "Protect local lives, consent, and practical survival from every grand design." },
];

const COMPANION_IDS = ["character.caldrin", "character.iona-7", "character.nettle"] as const;
const ATTRIBUTE_IDS: readonly Attribute[] = ["force", "finesse", "insight", "spirit"];

function humanizeId(id: string): string {
  const value = id.includes(".") ? id.slice(id.indexOf(".") + 1) : id;
  return value
    .split(/[._-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function companionState(loyalty: number): CompanionState {
  if (loyalty < 0) return "strained";
  if (loyalty === 0) return "wary";
  if (loyalty >= 3) return "devoted";
  return "trusted";
}

function factionStanding(reputation: number): FactionStanding {
  if (reputation <= -2) return "hostile";
  if (reputation < 0) return "wary";
  if (reputation === 0) return "neutral";
  if (reputation >= 3) return "allied";
  return "respected";
}

function companionArcNote(id: typeof COMPANION_IDS[number], state: GameState): string {
  if (id === "character.caldrin") {
    if (state.flags["flag.caldrin-left-oath-open"]) return "Caldrin left his oath unfinished so the living can write its final line.";
    if (state.flags["flag.caldrin-absolved"]) return "Caldrin was absolved for warning the chapel and remains troubled by the assault he led.";
    if (state.flags["flag.caldrin-culpable"]) return "Caldrin was held culpable for leading Theron's assault and must answer for that choice.";
    return "Caldrin is still seeking an honest judgment of the oath and assault that shaped him.";
  }
  if (id === "character.iona-7") {
    if (state.flags["flag.iona-shared-erased-minute"]) return "Iona-7 recovered her erased minute and chose its meaning for herself.";
    if (state.flags["flag.iona-controls-memory"]) return "Iona-7 controls her chosen memories and claims continuity without surrendering her identity.";
    if (state.flags["flag.iona-named-person"]) return "Iona-7 was named as a person before both the station and the sea.";
    return "Iona-7 is still tracing the memories and classifications the Array imposed on her.";
  }
  if (state.flags["flag.nettle-shared-debtless-seed"]) return "Nettle planted a debtless seed and shared a kindness that asks for no promise.";
  if (state.flags["flag.region.glass-complete"]) return "Nettle reclaimed Nell as her history while keeping Nettle as her chosen name.";
  return "Nettle has not yet returned to the orchard that once claimed her name.";
}

function regionOutcome(id: DossierRegion["id"], completed: boolean, state: GameState): string {
  if (!completed) return "The region's truth has not yet been recovered.";
  if (id === "glass") {
    if (state.flags["flag.glass-orchard-compact"]) return "Larkglass renewed its orchard compact through the consent of every household.";
    if (state.flags["flag.glass-orchard-returned"]) return "Larkglass returned the gifted orchard and chose to rebuild freely.";
    return "The orchard debt was broken, and no child must inherit its hidden price.";
  }
  if (id === "drowned") {
    const personhood = state.flags["flag.synthetic-self-naming"]
      ? "Synthetic minds may name themselves beyond the station's categories."
      : state.flags["flag.synthetic-personhood-recognized"]
        ? "Synthetic personhood was recognized in the Array's record."
        : "The Array now retains the names of the people its audit erased.";
    const responsibility = state.flags["flag.array-shared-witness"]
      ? " Responsibility is shared by the station, its makers, and its surviving witnesses."
      : state.flags["flag.lattice-bound-to-witnesses"]
        ? " Lattice-Nine is bound to answer to every synthetic witness."
        : "";
    return personhood + responsibility;
  }
  if (state.flags["flag.region.crown-oath-ruler"]) return "Elowen rules through an oath that the people may freely renew or refuse.";
  if (state.flags["flag.region.crown-observed-ruler"]) return "Cassian rules under public observation and evidence that may overturn him.";
  return "The rival crowns were limited by a shared, answerable oath.";
}

function requirementText(condition: Condition): string {
  switch (condition.type) {
    case "knowledge": {
      const livingWeaveTruths: Record<string, string> = {
        "knowledge.glass-orchard-consent": "Recover the Glass Orchard truth: gifts require renewed consent.",
        "knowledge.drowned-array-memory": "Recover the Drowned Array truth: memory must preserve its revisions.",
        "knowledge.crown-shared-oath": "Recover the Crown truth: oaths must be shared by ruler and ruled.",
      };
      return livingWeaveTruths[condition.knowledgeId]
        ?? `Learn ${KNOWLEDGE_COPY[condition.knowledgeId]?.label ?? humanizeId(condition.knowledgeId)}.`;
    }
    case "promise":
      return `Keep the promise: ${PROMISE_COPY[condition.promiseId]?.label ?? humanizeId(condition.promiseId)}.`;
    case "loyalty-at-least": {
      const companionNames: Record<string, string> = {
        "character.caldrin": "Caldrin",
        "character.iona-7": "Iona-7",
        "character.nettle": "Nettle",
      };
      const name = companionNames[condition.characterId]
        ?? fullContent.characters.find((character) => character.id === condition.characterId)?.name
        ?? humanizeId(condition.characterId);
      return `Raise ${name}'s loyalty to at least ${condition.value}.`;
    }
    case "tag":
      return `Carry the ${humanizeId(condition.tagId)} trait.`;
    case "vitality-at-least":
      return `Keep Vitality at ${condition.value} or higher.`;
    case "vitality-at-most":
      return `Reach Vitality ${condition.value} or lower.`;
    case "encounter-outcome": {
      const encounter = fullContent.encounters.find((item) => item.id === condition.encounterId);
      const outcome = condition.outcome === "victory-guard"
        ? "a Guard victory"
        : condition.outcome === "victory-resolve"
          ? "a Resolve victory"
          : "defeat";
      return `Conclude ${encounter?.name ?? humanizeId(condition.encounterId)} through ${outcome}.`;
    }
    case "reputation-at-least": {
      const name = FACTIONS.find((faction) => faction.id === condition.factionId)?.name
        ?? humanizeId(condition.factionId);
      return `Raise ${name} reputation to at least ${condition.value}.`;
    }
    case "flag":
      return `${condition.value ? "Establish" : "Clear"} ${humanizeId(condition.flagId)}.`;
    case "strain-at-least":
      return `Reach at least ${condition.value} strain.`;
    case "strain-at-most":
      return `Keep strain at ${condition.value} or lower.`;
  }
}

function displayCopy(id: string, copy: Record<string, DisplayCopy>, fallbackPrefix: string): DisplayCopy {
  const known = copy[id];
  if (known) return known;
  const label = humanizeId(id);
  return { label, description: `${fallbackPrefix}: ${label}.` };
}

export function buildDossier(profile: PlayerProfile, state: GameState): Dossier {
  const origin = ORIGINS[profile.originId];
  const originName = fullContent.worlds.find((world) => world.id === origin.worldId)?.name
    ?? humanizeId(origin.worldId);
  const portraitId = fullContent.characters.find((character) => character.id === origin.avatarId)?.portraitId
    ?? `image.portrait.avatar-${profile.originId}`;
  const finale = fullContent.scenes.find((scene) => scene.id === "finale.last-pattern");

  return {
    identity: {
      name: profile.name,
      pronouns: profile.pronouns,
      originId: profile.originId,
      origin: originName,
      roleId: profile.roleId,
      role: ROLE_NAMES[profile.roleId],
      portraitId,
    },
    attributes: ATTRIBUTE_IDS.map((id) => ({ id, value: state.attributes[id], ...ATTRIBUTE_COPY[id] })),
    tags: state.tags.map((id) => ({ id, label: humanizeId(id) })),
    companions: COMPANION_IDS.map((id) => {
      const character = fullContent.characters.find((candidate) => candidate.id === id);
      const loyalty = state.loyalty[id] ?? 0;
      const interludeFlag = id === "character.caldrin"
        ? "flag.caldrin-left-oath-open"
        : id === "character.iona-7"
          ? "flag.iona-shared-erased-minute"
          : "flag.nettle-shared-debtless-seed";
      return {
        id,
        name: character?.name ?? humanizeId(id),
        portraitId: character?.portraitId ?? `image.portrait.${humanizeId(id).toLowerCase().replaceAll(" ", "-")}`,
        loyalty,
        state: companionState(loyalty),
        interludeCompleted: state.flags[interludeFlag] ?? false,
        arcNote: companionArcNote(id, state),
      };
    }),
    factions: FACTIONS.map((faction) => {
      const reputation = state.reputation[faction.id] ?? 0;
      return { ...faction, reputation, standing: factionStanding(reputation) };
    }),
    regions: [
      { id: "glass", name: "Glass Orchard", flagId: "flag.region.glass-complete" },
      { id: "drowned", name: "Drowned Array", flagId: "flag.region.drowned-complete" },
      { id: "crown", name: "Crown Without a King", flagId: "flag.region.crown-complete" },
    ].map(({ id, name, flagId }) => {
      const completed = state.flags[flagId] ?? false;
      return { id: id as DossierRegion["id"], name, completed, outcome: regionOutcome(id as DossierRegion["id"], completed, state) };
    }),
    promises: state.promises.map((id) => ({
      id,
      ...displayCopy(id, PROMISE_COPY, "Outstanding promise"),
      status: "outstanding" as const,
    })),
    knowledge: state.knowledge.map((id) => ({ id, ...displayCopy(id, KNOWLEDGE_COPY, "Recorded knowledge") })),
    encounterOutcomes: Object.entries(state.encounterOutcomes).map(([id, outcome]) => ({
      id,
      name: fullContent.encounters.find((encounter) => encounter.id === id)?.name ?? humanizeId(id),
      outcome,
      label: outcome === "victory-guard" ? "Guard Victory" : outcome === "victory-resolve" ? "Resolve Victory" : "Defeat",
    })),
    finaleEligibility: (finale?.choices ?? []).map((choice) => ({
      id: choice.to.replace(/^finale\./, ""),
      name: fullContent.scenes.find((scene) => scene.id === choice.to)?.title ?? humanizeId(choice.to),
      unlocked: choice.conditions.every((condition) => conditionMet(condition, state)),
      unmetRequirements: choice.conditions
        .filter((condition) => !conditionMet(condition, state))
        .map(requirementText),
    })),
  };
}
