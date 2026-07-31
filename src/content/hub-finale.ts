import type { Beat, Character, Scene } from "./schema";
import type { ContentFragment } from "./fragments";

type Line = readonly [speakerId: string, text: string, spokenText?: string];

function voicedBeats(sceneId: string, lines: readonly Line[]): Beat[] {
  return lines.map(([speakerId, text, spokenText], index) => {
    const sequence = String(index + 1).padStart(3, "0");
    return {
      id: `beat.${sceneId}.${sequence}`,
      speakerId,
      text,
      ...(spokenText ? { spokenText } : {}),
      audioId: `audio.${sceneId}.${sequence}`,
    };
  });
}

const characters: Character[] = [
  {
    id: "character.avatar-march",
    name: "Marchborn Anchor",
    kind: "player-avatar",
    portraitId: "image.portrait.avatar-march",
  },
  {
    id: "character.avatar-helix",
    name: "Helix Anchor",
    kind: "player-avatar",
    portraitId: "image.portrait.avatar-helix",
  },
  {
    id: "character.avatar-briar",
    name: "Briarborn Anchor",
    kind: "player-avatar",
    portraitId: "image.portrait.avatar-briar",
  },
  {
    id: "character.avatar-nocturne",
    name: "Nocturne Anchor",
    kind: "player-avatar",
    portraitId: "image.portrait.avatar-nocturne",
  },
  {
    id: "character.tessera-voss",
    name: "Tessera Voss",
    kind: "nexus",
    portraitId: "image.portrait.tessera-voss",
    voiceModel: "aura-2-hera-en",
  },
];

const scenes: Scene[] = [
  {
    id: "hub.briefing",
    chapterId: "hub",
    title: "Three Roads Through the Wound",
    worldIds: ["world.nexus"],
    imageId: "image.scene.hub-briefing",
    beats: voicedBeats("hub.briefing", [
      ["narrator", "Three doors turn around the Stillpoint. One grows thorns, one sheds seawater, and one casts the shadow of an empty crown."],
      ["character.tessera-voss", "I am Tessera Voss. I keep the routes that Sable cannot leave unattended."],
      ["character.iona-7", "Each route is a collision region. Each contains a piece of the Loom's operating history."],
      ["character.nettle", "And people. Histories are never empty just because a map calls them evidence."],
      ["character.caldrin", "We may choose the order, Anchor. We may not choose which costs are waiting."],
      ["character.tessera-voss", "Return here after every crossing. The Stillpoint can hold your contradictions, until it cannot."],
    ]),
    choices: [
      {
        id: "choice.hub.record-routes",
        label: "Mark the three collision routes and return to the Stillpoint.",
        to: "hub.stillpoint",
        conditions: [],
        effects: [
          { type: "add-knowledge", knowledgeId: "knowledge.three-collision-routes" },
          { type: "set-flag", flagId: "flag.hub.briefed", value: true },
        ],
      },
    ],
  },
  {
    id: "hub.interlude-nettle",
    chapterId: "hub",
    title: "A Gift With No Teeth",
    worldIds: ["world.nexus"],
    imageId: "image.scene.hub-interlude-nettle",
    beats: voicedBeats("hub.interlude-nettle", [
      ["narrator", "Nettle has planted three black seeds in a crack where the Nexus has no soil."],
      ["character.nettle", "The first seed remembers the Briarwild. The second remembers what the Briarwild forgot."],
      ["character.nettle", "The third has no memory. I thought it deserved a beginning without a debt."],
      ["narrator", "A pale shoot opens between her fingers. For once, nothing reaches out to collect a price."],
      ["character.nettle", "If the Loom offers a clean answer, look for the life it swept behind the curtain."],
      ["character.nettle", "Sit with me a moment, Anchor. You do not have to turn every kindness into a promise."],
    ]),
    choices: [
      {
        id: "choice.hub.accept-nettle-trust",
        label: "Keep watch beside the debtless seed.",
        to: "hub.stillpoint",
        conditions: [],
        effects: [
          { type: "adjust-loyalty", characterId: "character.nettle", amount: 2 },
          { type: "set-flag", flagId: "flag.nettle-shared-debtless-seed", value: true },
        ],
      },
    ],
  },
  {
    id: "hub.interlude-iona-7",
    chapterId: "hub",
    title: "The Unarchived Minute",
    worldIds: ["world.nexus"],
    imageId: "image.scene.hub-interlude-iona-7",
    beats: voicedBeats("hub.interlude-iona-7", [
      ["narrator", "Iona-7 has dismantled her memory relay and arranged its crystal leaves across the floor."],
      ["character.iona-7", "One minute is missing from every copy of me. The gap predates my first activation."],
      ["character.iona-7", "I used to call that corruption. Here, the gap answers when the Unmade speak."],
      ["narrator", "Static passes through the crystals like a breath trying not to become a voice."],
      ["character.iona-7", "If I restore the minute, I may become someone who was deliberately erased."],
      ["character.iona-7", "Do not decide for me. Stay while I decide for myself."],
    ]),
    choices: [
      {
        id: "choice.hub-witness-iona-choice",
        label: "Witness Iona-7's recovery without directing it.",
        to: "hub.stillpoint",
        conditions: [],
        effects: [
          { type: "adjust-loyalty", characterId: "character.iona-7", amount: 2 },
          { type: "add-knowledge", knowledgeId: "knowledge.iona-carries-erased-minute" },
          { type: "set-flag", flagId: "flag.iona-shared-erased-minute", value: true },
        ],
      },
    ],
  },
  {
    id: "hub.interlude-caldrin",
    chapterId: "hub",
    title: "The Oath Left Open",
    worldIds: ["world.nexus"],
    imageId: "image.scene.hub-interlude-caldrin",
    beats: voicedBeats("hub.interlude-caldrin", [
      ["narrator", "Caldrin kneels before an empty scabbard. A March oath glows along its leather in unfinished gold."],
      ["character.caldrin", "I swore to return every displaced soul to the world that named them."],
      ["character.caldrin", "Now I know some souls were born displaced. My oath has no place to put them."],
      ["narrator", "He draws one finger through the final line. The gold waits for a word he refuses to fake."],
      ["character.caldrin", "Honor is easy when the dead cannot dispute its wording."],
      ["character.caldrin", "Help me leave this oath open, Anchor, until the living have answered."],
    ]),
    choices: [
      {
        id: "choice.hub-leave-caldrin-oath-open",
        label: "Leave the final line for the living to write.",
        to: "hub.stillpoint",
        conditions: [],
        effects: [
          { type: "adjust-loyalty", characterId: "character.caldrin", amount: 2 },
          { type: "set-flag", flagId: "flag.caldrin-left-oath-open", value: true },
        ],
      },
    ],
  },
  {
    id: "hub.quiet-ledger",
    chapterId: "hub",
    title: "The Quiet Ledger",
    worldIds: ["world.nexus"],
    imageId: "image.scene.hub-quiet-ledger",
    beats: voicedBeats("hub.quiet-ledger", [
      ["narrator", "Behind the faction chambers, a brass ledger records losses in columns with no headings."],
      ["character.tessera-voss", "These entries appear whenever the Loom repairs a boundary. No hand writes them."],
      ["narrator", "Some lines hold cities you know. Others hold names that make you grieve before you can read them."],
      ["character.tessera-voss", "The factions call those errors, casualties, or ghosts. The ledger calls them accounts unpaid."],
      ["character.nettle", "A book can be a grave if everyone agrees not to open it."],
      ["character.tessera-voss", "Remember the missing columns, Anchor. The Loom has always hidden part of its arithmetic."],
    ]),
    choices: [
      {
        id: "choice.hub-copy-quiet-ledger",
        label: "Copy the erased accounts before the brass closes.",
        to: "hub.stillpoint",
        conditions: [],
        effects: [
          { type: "add-knowledge", knowledgeId: "knowledge.loom-hidden-ledger" },
          { type: "set-flag", flagId: "flag.quiet-ledger-copied", value: true },
        ],
      },
    ],
  },
  {
    id: "finale.last-pattern",
    chapterId: "finale",
    title: "The Last Pattern",
    worldIds: ["world.nexus"],
    imageId: "image.scene.finale-last-pattern",
    beats: voicedBeats("finale.last-pattern", [
      ["narrator", "The Spindle Key enters the Axis Engine. Five skies peel away, revealing one scar beneath them all."],
      ["character.tessera-voss", "There were never five realities. There was one reality, wounded beyond its ability to agree with itself."],
      ["character.iona-7", "The Loom did not save it by healing. It forced the wound apart and named each fragment a world."],
      ["character.caldrin", "Every law became a wall. Every oath to preserve those walls renewed the first violence."],
      ["character.nettle", "And life grew in the crossings anyway. The machine erased it whenever the old pattern needed cleaner edges."],
      ["character.tessera-voss", "The Unmade are not invaders. They are erased histories, returning through every seam the Loom failed to seal."],
      ["narrator", "The dead Anchor appears in the engine glass, one face among millions removed from finished versions of the past."],
      ["character.tessera-voss", "Your promise brought you here. Your alliances decide which answers the Engine will obey."],
      ["narrator", "The last pattern waits for a hand, a refusal, or a living chorus strong enough to replace command."],
    ]),
    choices: [
      {
        id: "choice.finale.severance",
        label: "Honor the Custodian compact and restore the separate worlds.",
        to: "finale.severance",
        conditions: [
          { type: "promise", promiseId: "promise.preserve-separation" },
          { type: "reputation-at-least", factionId: "faction.custodians", value: 2 },
        ],
        effects: [],
      },
      {
        id: "choice.finale.confluence",
        label: "Join the Concord and bind every law into one reality.",
        to: "finale.confluence",
        conditions: [
          { type: "promise", promiseId: "promise.seek-confluence" },
          { type: "reputation-at-least", factionId: "faction.concord", value: 2 },
        ],
        effects: [],
      },
      {
        id: "choice.finale.crowned-engine",
        label: "Give the Engine to mortal hands under the Harvester crown.",
        to: "finale.crowned-engine",
        conditions: [
          { type: "promise", promiseId: "promise.break-divine-control" },
          { type: "reputation-at-least", factionId: "faction.harvesters", value: 2 },
        ],
        effects: [],
      },
      {
        id: "choice.finale.silence",
        label: "Keep faith with the Unmade and end the Engine's revisions.",
        to: "finale.silence",
        conditions: [
          { type: "promise", promiseId: "promise.refuse-erasure" },
          { type: "reputation-at-least", factionId: "faction.unmade", value: 2 },
        ],
        effects: [],
      },
      {
        id: "choice.finale.living-weave",
        label: "Replace command with a living weave of memory, consent, and shared care.",
        to: "finale.living-weave",
        conditions: [
          { type: "knowledge", knowledgeId: "knowledge.glass-orchard-consent" },
          { type: "knowledge", knowledgeId: "knowledge.drowned-array-memory" },
          { type: "knowledge", knowledgeId: "knowledge.crown-shared-oath" },
          { type: "loyalty-at-least", characterId: "character.nettle", value: 2 },
          { type: "loyalty-at-least", characterId: "character.iona-7", value: 2 },
          { type: "loyalty-at-least", characterId: "character.caldrin", value: 2 },
          { type: "reputation-at-least", factionId: "faction.independents", value: 2 },
        ],
        effects: [],
      },
    ],
  },
  {
    id: "finale.severance",
    chapterId: "finale",
    title: "Severance",
    worldIds: ["world.nexus"],
    imageId: "image.scene.finale-severance",
    beats: voicedBeats("finale.severance", [
      ["narrator", "You turn the Key toward separation. The Custodians speak the old boundaries, and the Loom remembers how to cut."],
      ["character.caldrin", "The March sky becomes one sky again. Its oaths settle into familiar weight."],
      ["narrator", "Helix instruments clear. Briar paths close. The lamps of Hollow Nocturne stop reflecting foreign stars."],
      ["character.tessera-voss", "The collision-born vanish without wounds or graves. Only the Quiet Ledger keeps their count."],
      ["narrator", "Nettle retains an empty seed. Iona-7 keeps a minute that now contains only static. Caldrin leaves one oath unfinished."],
      ["narrator", "Trade ends between the worlds, along with the wars that followed open doors. Each reality inherits a smaller peace."],
      ["narrator", "You answer the dead Anchor by preserving what can still be preserved, while accepting who preservation excludes."],
      ["narrator", "The Loom sleeps behind perfect walls. Sometimes, at dusk, those walls ring with names no living tongue remembers."],
    ]),
    choices: [],
    ending: "severance",
  },
  {
    id: "finale.confluence",
    chapterId: "finale",
    title: "Confluence",
    worldIds: ["world.nexus"],
    imageId: "image.scene.finale-confluence",
    beats: voicedBeats("finale.confluence", [
      ["narrator", "You turn the Key toward union. The Concord opens every boundary at once, and five skies descend into one storm."],
      ["character.iona-7", "Observation learns to bargain with oaths. Gifts acquire interfaces. Hungry shadows discover names that bind them."],
      ["narrator", "The first years are brutal. Coastlines move, old magic fails, and cities rebuild under laws no expert fully understands."],
      ["character.nettle", "Nothing vanished cleanly. That is not mercy, but it means the lost can still be mourned by name."],
      ["narrator", "The Unmade enter history as citizens rather than errors, though some return to find their homes occupied by later lives."],
      ["narrator", "Caldrin writes a common oath with an escape clause. Iona-7 publishes every revision. Nettle teaches gifts that may be refused."],
      ["narrator", "You keep your promise to seek one survivable reality. Survival becomes a daily negotiation, never a finished law."],
      ["narrator", "Above the shared horizon, the silent Loom holds the worlds together until their people can learn to do it themselves."],
    ]),
    choices: [],
    ending: "confluence",
  },
  {
    id: "finale.crowned-engine",
    chapterId: "finale",
    title: "The Crowned Engine",
    worldIds: ["world.nexus"],
    imageId: "image.scene.finale-crowned-engine",
    beats: voicedBeats("finale.crowned-engine", [
      ["narrator", "You break the Loom's sealed authority and place its controls in mortal hands. Garran Rusk accepts the first watch."],
      ["character.tessera-voss", "The Engine no longer answers a vanished maker. It answers a council that can be challenged, replaced, and killed."],
      ["narrator", "Harvested power repairs roads, calms collisions, and carries food through doors once reserved for armies."],
      ["character.caldrin", "A mortal throne is still a throne. At least this one must hear the crowd outside its chamber."],
      ["narrator", "The council publishes every correction, including the lives each correction may overwrite. Some decisions still choose a lesser grave."],
      [
        "narrator",
        "Iona-7 audits the controls. Nettle plants dissent in every ceremony. Caldrin binds each ruler to a short and answerable oath.",
        "The archivist, Eye-oh-na Seven, audits the controls. Nettle plants dissent in every ceremony. Cal-drin binds each ruler to a short and answerable oath.",
      ],
      ["narrator", "You fulfill your vow to take the Loom from gods and dead mechanisms, but power does not become innocent when it becomes human."],
      ["narrator", "The Engine wears no true crown. Even so, every generation must decide whether the hands upon it have begun to believe they do."],
    ]),
    choices: [],
    ending: "crowned-engine",
  },
  {
    id: "finale.silence",
    chapterId: "finale",
    title: "Silence",
    worldIds: ["world.nexus"],
    imageId: "image.scene.finale-silence",
    beats: voicedBeats("finale.silence", [
      ["narrator", "You refuse the Loom every command. Echo-of-Ash closes the final circuit, and the Axis Engine falls silent."],
      ["character.tessera-voss", "No history will be erased to make another history tidy. No machine will decide which contradiction deserves to live."],
      ["narrator", "The walls begin to drift. Some collisions soften into passages. Others tear open without warning or repair."],
      ["character.nettle", "Freedom is not safety. At least the danger belongs to everyone now, not to those hidden from the count."],
      ["narrator", "The Unmade return in waves of recovered memory. Families meet ancestors from lives that never officially happened."],
      ["narrator", "Iona-7 becomes an archive without a master. Caldrin guards local truces. Nettle carries seeds between unstable shores."],
      ["narrator", "You keep the promise that no erased life is acceptable loss. You cannot promise that every restored life will survive the freedom."],
      ["narrator", "The Nexus goes dark. Across the wounded reality, ordinary people light lamps and begin the repair without an Engine above them."],
    ]),
    choices: [],
    ending: "silence",
  },
  {
    id: "finale.living-weave",
    chapterId: "finale",
    title: "The Living Weave",
    worldIds: ["world.nexus"],
    imageId: "image.scene.finale-living-weave",
    beats: voicedBeats("finale.living-weave", [
      ["narrator", "You do not turn the Key. You open your hand, and three companions place their hard-won truths around it."],
      ["character.nettle", "The Orchard gives consent, freely offered and freely withdrawn. No gift becomes a chain by hiding its price."],
      ["character.iona-7", "The Array gives memory with visible revisions. Nothing deleted is mistaken for something that never lived."],
      ["character.caldrin", "The Crown gives an oath shared by ruler and ruled. No law binds a voice that had no part in naming it."],
      ["narrator", "Independent settlements answer from every region. The Loom releases control into thousands of local, revocable agreements."],
      ["character.tessera-voss", "The Unmade enter the weave as witnesses to missing history. The separated worlds remain distinct, but no wall is absolute."],
      ["narrator", "Some doors close. Others open only by invitation. Contradictions become work shared by neighbors instead of waste hidden by a machine."],
      ["narrator", "You answer every promise without fulfilling any in its pure form. Preservation, union, mortal freedom, and remembrance restrain one another."],
      ["narrator", "The wounded reality does not become whole. It becomes alive to its wound, and no single hand can ever force it apart again."],
    ]),
    choices: [],
    ending: "living-weave",
  },
];

export const hubFinaleFragment: ContentFragment = {
  imageAssets: [
    ...characters.map((character) => character.portraitId),
    ...scenes.map((scene) => scene.imageId),
  ],
  audioAssets: scenes.flatMap((scene) =>
    scene.beats.flatMap((beat) => (beat.audioId ? [beat.audioId] : [])),
  ),
  worlds: [],
  characters,
  scenes,
};
