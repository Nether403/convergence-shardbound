import { crownWithoutKingFragment } from "./crown-without-king";
import { drownedArrayFragment } from "./drowned-array";
import { attachEncounters } from "./encounters";
import { mergeContent } from "./fragments";
import { glassOrchardFragment } from "./glass-orchard";
import { hubFinaleFragment } from "./hub-finale";
import { prologueContent } from "./prologue";
import type { Choice, GameContent } from "./schema";

const hubChoices: Choice[] = [
  { id: "choice.hub.open-briefing", label: "Ask Tessera Voss to chart the collision routes.", to: "hub.briefing", conditions: [{ type: "flag", flagId: "flag.hub.briefed", value: false }], effects: [] },
  { id: "choice.hub.enter-glass", label: "Take the thorn door to the Glass Orchard.", to: "region.glass.arrival", conditions: [{ type: "flag", flagId: "flag.hub.briefed", value: true }, { type: "flag", flagId: "flag.region.glass-complete", value: false }], effects: [] },
  { id: "choice.hub.enter-drowned", label: "Take the flooded door to the Drowned Array.", to: "region.drowned.arrival", conditions: [{ type: "flag", flagId: "flag.hub.briefed", value: true }, { type: "flag", flagId: "flag.region.drowned-complete", value: false }], effects: [] },
  { id: "choice.hub.enter-crown", label: "Take the oath-lit door to the Crown Without a King.", to: "region.crown.arrival", conditions: [{ type: "flag", flagId: "flag.hub.briefed", value: true }, { type: "flag", flagId: "flag.region.crown-complete", value: false }], effects: [] },
  { id: "choice.hub.interlude-nettle", label: "Join Nettle beside the debtless seed.", to: "hub.interlude-nettle", conditions: [{ type: "flag", flagId: "flag.region.glass-complete", value: true }, { type: "flag", flagId: "flag.nettle-shared-debtless-seed", value: false }], effects: [] },
  { id: "choice.hub.interlude-iona", label: "Witness Iona-7's unarchived minute.", to: "hub.interlude-iona-7", conditions: [{ type: "flag", flagId: "flag.region.drowned-complete", value: true }, { type: "flag", flagId: "flag.iona-shared-erased-minute", value: false }], effects: [] },
  { id: "choice.hub.interlude-caldrin", label: "Help Caldrin leave an oath unfinished.", to: "hub.interlude-caldrin", conditions: [{ type: "flag", flagId: "flag.region.crown-complete", value: true }, { type: "flag", flagId: "flag.caldrin-left-oath-open", value: false }], effects: [] },
  { id: "choice.hub.read-ledger", label: "Open the Quiet Ledger before approaching the Engine.", to: "hub.quiet-ledger", conditions: [{ type: "flag", flagId: "flag.region.glass-complete", value: true }, { type: "flag", flagId: "flag.region.drowned-complete", value: true }, { type: "flag", flagId: "flag.region.crown-complete", value: true }, { type: "flag", flagId: "flag.quiet-ledger-copied", value: false }], effects: [] },
  { id: "choice.hub.enter-finale", label: "Carry the three regional truths to the Axis Engine.", to: "finale.last-pattern", conditions: [{ type: "flag", flagId: "flag.region.glass-complete", value: true }, { type: "flag", flagId: "flag.region.drowned-complete", value: true }, { type: "flag", flagId: "flag.region.crown-complete", value: true }, { type: "flag", flagId: "flag.quiet-ledger-copied", value: true }], effects: [] },
];

const campaignBase: GameContent = {
  ...prologueContent,
  scenes: prologueContent.scenes.map((scene) => scene.id === "hub.stillpoint" ? { ...scene, choices: hubChoices } : scene),
};

export const campaignWithoutEncounters = mergeContent(
  campaignBase,
  glassOrchardFragment,
  drownedArrayFragment,
  crownWithoutKingFragment,
  hubFinaleFragment,
);

export const fullContent = attachEncounters(campaignWithoutEncounters);
