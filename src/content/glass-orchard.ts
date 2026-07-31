import type { ContentFragment } from "./fragments";

const sceneImageIds = [
  "image.scene.glass.arrival",
  "image.scene.glass.welcome",
  "image.scene.glass.third-gift",
  "image.scene.glass.mirror-feast",
  "image.scene.glass.old-well",
  "image.scene.glass.hunter",
  "image.scene.glass.reckoning",
  "image.scene.glass.return",
];

const portraitIds = [
  "image.portrait.maud-brindle",
  "image.portrait.pip-wren",
  "image.portrait.glass-huntsman",
];

const audioAssets = [
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.arrival.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.welcome.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.third-gift.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.mirror-feast.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.old-well.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.hunter.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.reckoning.${String(index + 1).padStart(3, "0")}`),
  ...Array.from({ length: 6 }, (_, index) => `audio.region.glass.return.${String(index + 1).padStart(3, "0")}`),
];

export const glassOrchardFragment: ContentFragment = {
  encounters: [],
  imageAssets: [...sceneImageIds, ...portraitIds],
  audioAssets,
  worlds: [],
  characters: [
    {
      id: "character.maud-brindle",
      name: "Reeve Maud Brindle",
      kind: "regional",
      portraitId: "image.portrait.maud-brindle",
      voiceModel: "aura-2-janus-en",
    },
    {
      id: "character.pip-wren",
      name: "Pip Wren",
      kind: "regional",
      portraitId: "image.portrait.pip-wren",
      voiceModel: "aura-2-iris-en",
    },
    {
      id: "character.glass-huntsman",
      name: "The Glass Huntsman",
      kind: "regional",
      portraitId: "image.portrait.glass-huntsman",
      voiceModel: "aura-2-zeus-en",
    },
  ],
  scenes: [
    {
      id: "region.glass.arrival",
      chapterId: "region.glass",
      title: "The Road That Knows You",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.arrival",
      beats: [
        {
          id: "beat.region.glass.arrival.001",
          speakerId: "narrator",
          text: "Silver pears hang over the road to Larkglass. Each fruit reflects you arriving a few steps before you do.",
          audioId: "audio.region.glass.arrival.001",
        },
        {
          id: "beat.region.glass.arrival.002",
          speakerId: "character.nettle",
          text: "I know this road. I also know I have never walked it.",
          audioId: "audio.region.glass.arrival.002",
        },
        {
          id: "beat.region.glass.arrival.003",
          speakerId: "character.pip-wren",
          text: "Welcome, traveler. Please take the pear. We practiced asking kindly.",
          audioId: "audio.region.glass.arrival.003",
        },
        {
          id: "beat.region.glass.arrival.004",
          speakerId: "narrator",
          text: "The child holds out a perfect fruit. Beneath its skin, something taps three times.",
          audioId: "audio.region.glass.arrival.004",
        },
        {
          id: "beat.region.glass.arrival.005",
          speakerId: "character.nettle",
          text: "A gift is a hook with ribbon on it. Ask what it catches.",
          audioId: "audio.region.glass.arrival.005",
        },
        {
          id: "beat.region.glass.arrival.006",
          speakerId: "character.pip-wren",
          text: "Only your promise to attend our feast. Everyone attends in the end.",
          audioId: "audio.region.glass.arrival.006",
        },
      ],
      choices: [
        {
          id: "choice.glass.accept-pear",
          label: "Accept the pear and promise to attend the feast.",
          to: "region.glass.welcome",
          conditions: [],
          effects: [
            { type: "add-promise", promiseId: "promise.attend-larkglass-feast" },
            { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
          ],
        },
        {
          id: "choice.glass.name-the-price",
          label: "Ask Pip to name the full price before you touch it.",
          to: "region.glass.welcome",
          conditions: [],
          effects: [{ type: "adjust-loyalty", characterId: "character.nettle", amount: 1 }],
          check: {
            attribute: "insight",
            difficulty: 14,
            tag: "tag.briarwise",
            successEffects: [{ type: "add-knowledge", knowledgeId: "knowledge.gift-is-feast-invitation" }],
            failureEffects: [
              { type: "add-promise", promiseId: "promise.attend-larkglass-feast" },
              { type: "adjust-strain", amount: 1 },
            ],
          },
        },
      ],
    },
    {
      id: "region.glass.welcome",
      chapterId: "region.glass",
      title: "A Welcome, Twice Rehearsed",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.welcome",
      beats: [
        {
          id: "beat.region.glass.welcome.001",
          speakerId: "narrator",
          text: "At the gate, every villager smiles at once. Their first welcome is warm, and their second is word for word the same.",
          audioId: "audio.region.glass.welcome.001",
        },
        {
          id: "beat.region.glass.welcome.002",
          speakerId: "character.maud-brindle",
          text: "Forgive the repetition. Larkglass keeps good customs because good customs keep Larkglass.",
          audioId: "audio.region.glass.welcome.002",
        },
        {
          id: "beat.region.glass.welcome.003",
          speakerId: "character.nettle",
          text: "That woman knows me. She is trying not to blink.",
          audioId: "audio.region.glass.welcome.003",
        },
        {
          id: "beat.region.glass.welcome.004",
          speakerId: "character.maud-brindle",
          text: "Your companion resembles an old story. Old stories are safest when left without faces.",
          audioId: "audio.region.glass.welcome.004",
        },
        {
          id: "beat.region.glass.welcome.005",
          speakerId: "narrator",
          text: "Behind Maud, a painted board lists six feast years. The names change. The final line never does: Third child given.",
          audioId: "audio.region.glass.welcome.005",
        },
        {
          id: "beat.region.glass.welcome.006",
          speakerId: "character.pip-wren",
          text: "This year I am third. Reeve says that means lucky.",
          audioId: "audio.region.glass.welcome.006",
        },
      ],
      choices: [
        {
          id: "choice.glass.read-feast-board",
          label: "Read the feast board without speaking the repeated line.",
          to: "region.glass.third-gift",
          conditions: [],
          effects: [],
          check: {
            attribute: "spirit",
            difficulty: 14,
            tag: "tag.horror-steeled",
            successEffects: [{ type: "add-knowledge", knowledgeId: "knowledge.larkglass-repeats-sacrifice" }],
            failureEffects: [
              { type: "adjust-strain", amount: 1 },
              { type: "damage", amount: 1 },
            ],
          },
        },
        {
          id: "choice.glass.press-maud",
          label: "Tell Maud that Pip deserves the truth.",
          to: "region.glass.third-gift",
          conditions: [],
          effects: [
            { type: "adjust-reputation", factionId: "faction.independents", amount: -1 },
            { type: "adjust-loyalty", characterId: "character.nettle", amount: 1 },
            { type: "add-knowledge", knowledgeId: "knowledge.pip-is-third-child" },
          ],
        },
      ],
    },
    {
      id: "region.glass.third-gift",
      chapterId: "region.glass",
      title: "The Third Gift",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.third-gift",
      beats: [
        {
          id: "beat.region.glass.third-gift.001",
          speakerId: "narrator",
          text: "In the orchard square, Maud offers Nettle a green ribbon. Then a bone comb. The village holds its breath for the third gift.",
          audioId: "audio.region.glass.third-gift.001",
        },
        {
          id: "beat.region.glass.third-gift.002",
          speakerId: "character.maud-brindle",
          text: "The third is a name returned. Nell-of-the-Hedge, come home.",
          audioId: "audio.region.glass.third-gift.002",
        },
        {
          id: "beat.region.glass.third-gift.003",
          speakerId: "character.nettle",
          text: "Nell. That was mine before Nettle. Before I ran.",
          audioId: "audio.region.glass.third-gift.003",
        },
        {
          id: "beat.region.glass.third-gift.004",
          speakerId: "narrator",
          text: "On the third telling, the name becomes true. Every glass pear turns toward Nettle like an open eye.",
          audioId: "audio.region.glass.third-gift.004",
        },
        {
          id: "beat.region.glass.third-gift.005",
          speakerId: "character.maud-brindle",
          text: "You were our third child seven years ago. You fled, and the Huntsman took three homes instead.",
          audioId: "audio.region.glass.third-gift.005",
        },
        {
          id: "beat.region.glass.third-gift.006",
          speakerId: "character.nettle",
          text: "So you buried my name and grew another child into the same grave.",
          audioId: "audio.region.glass.third-gift.006",
        },
      ],
      choices: [
        {
          id: "choice.glass.accept-nells-name",
          label: "Stand with Nettle as she accepts that Nell was her first name.",
          to: "region.glass.mirror-feast",
          conditions: [],
          effects: [
            { type: "add-knowledge", knowledgeId: "knowledge.nettle-was-nell-third-child" },
            { type: "adjust-loyalty", characterId: "character.nettle", amount: 2 },
          ],
        },
        {
          id: "choice.glass-refuse-name-debt",
          label: "Say a returned name does not restore the village's claim on her.",
          to: "region.glass.mirror-feast",
          conditions: [],
          effects: [
            { type: "add-knowledge", knowledgeId: "knowledge.nettle-was-nell-third-child" },
            { type: "add-promise", promiseId: "promise.keep-nettle-free" },
            { type: "adjust-reputation", factionId: "faction.independents", amount: -1 },
          ],
          check: {
            attribute: "spirit",
            difficulty: 18,
            tag: "tag.oathwise",
            successEffects: [{ type: "adjust-loyalty", characterId: "character.nettle", amount: 2 }],
            failureEffects: [
              { type: "adjust-strain", amount: 1 },
              { type: "add-promise", promiseId: "promise.answer-larkglass-debt" },
            ],
          },
        },
      ],
    },
    {
      id: "region.glass.mirror-feast",
      chapterId: "region.glass",
      title: "The Feast in the Mirrors",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.mirror-feast",
      beats: [
        {
          id: "beat.region.glass.mirror-feast.001",
          speakerId: "narrator",
          text: "The feast table is laid beneath mirrored branches. No one looks up, but every reflection watches the dark between the trees.",
          audioId: "audio.region.glass.mirror-feast.001",
        },
        {
          id: "beat.region.glass.mirror-feast.002",
          speakerId: "character.pip-wren",
          text: "We praise the empty chair once. We praise it twice. We never reach three.",
          audioId: "audio.region.glass.mirror-feast.002",
        },
        {
          id: "beat.region.glass.mirror-feast.003",
          speakerId: "character.nettle",
          text: "Attention feeds it. They have spent years teaching children exactly where not to look.",
          audioId: "audio.region.glass.mirror-feast.003",
        },
        {
          id: "beat.region.glass.mirror-feast.004",
          speakerId: "character.maud-brindle",
          text: "We give one child, and the Huntsman leaves the rest unseen. That is the bargain.",
          audioId: "audio.region.glass.mirror-feast.004",
        },
        {
          id: "beat.region.glass.mirror-feast.005",
          speakerId: "character.glass-huntsman",
          text: "One chair. Two eyes. Say what sits here, and make me true.",
          audioId: "audio.region.glass.mirror-feast.005",
        },
        {
          id: "beat.region.glass.mirror-feast.006",
          speakerId: "narrator",
          text: "A tall shape gathers in the mirrors. Each person who notices it gives it another joint, another tooth.",
          audioId: "audio.region.glass.mirror-feast.006",
        },
      ],
      choices: [
        {
          id: "choice.glass-break-mirrors",
          label: "Break the mirrors without looking at what they hold.",
          to: "region.glass.old-well",
          conditions: [],
          effects: [],
          check: {
            attribute: "finesse",
            difficulty: 18,
            tag: "tag.quick-handed",
            successEffects: [{ type: "adjust-strain", amount: -1 }],
            failureEffects: [
              { type: "damage", amount: 1 },
              { type: "adjust-strain", amount: 1 },
            ],
          },
        },
        {
          id: "choice.glass-cover-empty-chair",
          label: "Cover the empty chair and lead Pip away from the feast.",
          to: "region.glass.old-well",
          conditions: [],
          effects: [
            { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
            { type: "add-promise", promiseId: "promise.protect-pip" },
          ],
        },
      ],
    },
    {
      id: "region.glass.old-well",
      chapterId: "region.glass",
      title: "What the Well Remembers",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.old-well",
      beats: [
        {
          id: "beat.region.glass.old-well.001",
          speakerId: "narrator",
          text: "Nettle leads you to a dry well. Hundreds of childish names are scratched inside, each crossed out after the seventh year.",
          audioId: "audio.region.glass.old-well.001",
        },
        {
          id: "beat.region.glass.old-well.002",
          speakerId: "character.nettle",
          text: "I remember now. They called every chosen child Nell. I was not the first Nettle. I was the first one who ran.",
          audioId: "audio.region.glass.old-well.002",
        },
        {
          id: "beat.region.glass.old-well.003",
          speakerId: "character.pip-wren",
          text: "Then Pip is mine because you escaped. I do not have to become Nell.",
          audioId: "audio.region.glass.old-well.003",
        },
        {
          id: "beat.region.glass.old-well.004",
          speakerId: "character.maud-brindle",
          text: "The first winter, we begged the orchard for food. It gave fruit. The second gift was shelter. The third was the Huntsman.",
          audioId: "audio.region.glass.old-well.004",
        },
        {
          id: "beat.region.glass.old-well.005",
          speakerId: "character.nettle",
          text: "You kept accepting fruit. You kept paying with children. The debt grew because you called it rescue.",
          audioId: "audio.region.glass.old-well.005",
        },
        {
          id: "beat.region.glass.old-well.006",
          speakerId: "narrator",
          text: "At the bottom lies the first pear, black and unrotted. The Spindle Key hums at its three glass seeds.",
          audioId: "audio.region.glass.old-well.006",
        },
      ],
      choices: [
        {
          id: "choice.glass-read-first-debt",
          label: "Use the Key to read the first gift and its unpaid debt.",
          to: "region.glass.hunter",
          conditions: [],
          effects: [{ type: "add-knowledge", knowledgeId: "knowledge.orchard-debt-needs-consent" }],
          check: {
            attribute: "insight",
            difficulty: 18,
            tag: "tag.shardbound",
            successEffects: [{ type: "adjust-strain", amount: -1 }],
            failureEffects: [
              { type: "adjust-strain", amount: 2 },
              { type: "damage", amount: 1 },
            ],
          },
        },
        {
          id: "choice.glass-let-nettle-remember",
          label: "Let Nettle hold the pear and reclaim the memory herself.",
          to: "region.glass.hunter",
          conditions: [],
          effects: [
            { type: "add-knowledge", knowledgeId: "knowledge.orchard-debt-needs-consent" },
            { type: "adjust-loyalty", characterId: "character.nettle", amount: 2 },
            { type: "adjust-strain", amount: 1 },
          ],
        },
      ],
    },
    {
      id: "region.glass.hunter",
      chapterId: "region.glass",
      title: "Do Not Look at the Huntsman",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.hunter",
      beats: [
        {
          id: "beat.region.glass.hunter.001",
          speakerId: "narrator",
          text: "The Huntsman climbs from every polished surface at once. The villagers turn to watch, and its antlers scrape the moon.",
          audioId: "audio.region.glass.hunter.001",
        },
        {
          id: "beat.region.glass.hunter.002",
          speakerId: "character.glass-huntsman",
          text: "You counted me. You warned of me. You gave me the shape of every fear.",
          audioId: "audio.region.glass.hunter.002",
        },
        {
          id: "beat.region.glass.hunter.003",
          speakerId: "character.nettle",
          text: "Eyes down. Speak to each other. Give it no audience.",
          audioId: "audio.region.glass.hunter.003",
        },
        {
          id: "beat.region.glass.hunter.004",
          speakerId: "character.maud-brindle",
          text: "If we stop watching, how will we know where it is?",
          audioId: "audio.region.glass.hunter.004",
        },
        {
          id: "beat.region.glass.hunter.005",
          speakerId: "character.pip-wren",
          text: "You will know where I am. Hold my hand instead.",
          audioId: "audio.region.glass.hunter.005",
        },
        {
          id: "beat.region.glass.hunter.006",
          speakerId: "narrator",
          text: "One by one, neighbors look away from the monster and toward each other. The Huntsman's ribs begin to vanish.",
          audioId: "audio.region.glass.hunter.006",
        },
      ],
      choices: [
        {
          id: "choice.glass-rally-village",
          label: "Rally the village by voice while denying the Huntsman your gaze.",
          to: "region.glass.reckoning",
          conditions: [],
          effects: [],
          check: {
            attribute: "spirit",
            difficulty: 18,
            tag: "tag.commanding",
            successEffects: [
              { type: "adjust-reputation", factionId: "faction.independents", amount: 2 },
              { type: "add-knowledge", knowledgeId: "knowledge.hunter-starves-without-attention" },
            ],
            failureEffects: [
              { type: "damage", amount: 2 },
              { type: "adjust-strain", amount: 1 },
            ],
          },
        },
        {
          id: "choice.glass-trust-pip",
          label: "Trust Pip to lead the old counting song backward.",
          to: "region.glass.reckoning",
          conditions: [],
          effects: [
            { type: "add-knowledge", knowledgeId: "knowledge.hunter-starves-without-attention" },
            { type: "adjust-loyalty", characterId: "character.nettle", amount: 1 },
            { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
          ],
        },
      ],
    },
    {
      id: "region.glass.reckoning",
      chapterId: "region.glass",
      title: "A Debt Chosen Together",
      worldIds: ["world.briarwild", "world.hollow-nocturne"],
      imageId: "image.scene.glass.reckoning",
      beats: [
        {
          id: "beat.region.glass.reckoning.001",
          speakerId: "narrator",
          text: "At dawn, the Huntsman is only a crack in the first pear. The orchard still bends under the weight of gifts accepted long ago.",
          audioId: "audio.region.glass.reckoning.001",
        },
        {
          id: "beat.region.glass.reckoning.002",
          speakerId: "character.maud-brindle",
          text: "If no child pays, the orchard may take every tree and roof it gave us.",
          audioId: "audio.region.glass.reckoning.002",
        },
        {
          id: "beat.region.glass.reckoning.003",
          speakerId: "character.nettle",
          text: "Then let grown hands return what grown hands kept accepting.",
          audioId: "audio.region.glass.reckoning.003",
        },
        {
          id: "beat.region.glass.reckoning.004",
          speakerId: "character.pip-wren",
          text: "We can leave the glass houses. A house is not a person.",
          audioId: "audio.region.glass.reckoning.004",
        },
        {
          id: "beat.region.glass.reckoning.005",
          speakerId: "character.maud-brindle",
          text: "No reeve asked them before. I was too busy making survival sound like consent.",
          audioId: "audio.region.glass.reckoning.005",
        },
        {
          id: "beat.region.glass.reckoning.006",
          speakerId: "narrator",
          text: "The Key offers two honest prices: surrender the gifted orchard, or bind every household to tend it without taking its fruit.",
          audioId: "audio.region.glass.reckoning.006",
        },
      ],
      choices: [
        {
          id: "choice.glass-return-orchard",
          label: "Return the orchard and its glass homes. Let Larkglass rebuild freely.",
          to: "region.glass.return",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.glass-orchard-returned", value: true },
            { type: "adjust-reputation", factionId: "faction.independents", amount: 2 },
            { type: "adjust-loyalty", characterId: "character.nettle", amount: 1 },
            { type: "remove-promise", promiseId: "promise.attend-larkglass-feast" },
          ],
        },
        {
          id: "choice.glass-renegotiate-debt",
          label: "Renegotiate the gift as a duty shared by every consenting household.",
          to: "region.glass.return",
          conditions: [],
          effects: [{ type: "add-promise", promiseId: "promise.witness-larkglass-compact" }],
          check: {
            attribute: "insight",
            difficulty: 22,
            tag: "tag.lawkeeper",
            successEffects: [
              { type: "set-flag", flagId: "flag.glass-orchard-compact", value: true },
              { type: "adjust-reputation", factionId: "faction.independents", amount: 2 },
              { type: "adjust-strain", amount: -1 },
            ],
            failureEffects: [
              { type: "set-flag", flagId: "flag.glass-orchard-returned", value: true },
              { type: "adjust-strain", amount: 2 },
              { type: "adjust-reputation", factionId: "faction.independents", amount: -1 },
            ],
          },
        },
      ],
    },
    {
      id: "region.glass.return",
      chapterId: "region.glass",
      title: "Nettle, By Her Own Name",
      worldIds: ["world.briarwild", "world.hollow-nocturne", "world.nexus"],
      imageId: "image.scene.glass.return",
      beats: [
        {
          id: "beat.region.glass.return.001",
          speakerId: "narrator",
          text: "The road back opens through an orchard gone ordinary. The pears show only the faces standing before them.",
          audioId: "audio.region.glass.return.001",
        },
        {
          id: "beat.region.glass.return.002",
          speakerId: "character.pip-wren",
          text: "I will keep Pip. It is short, and it belongs to me.",
          audioId: "audio.region.glass.return.002",
        },
        {
          id: "beat.region.glass.return.003",
          speakerId: "character.maud-brindle",
          text: "We will write every chosen child's own name on the board. None will be crossed out.",
          audioId: "audio.region.glass.return.003",
        },
        {
          id: "beat.region.glass.return.004",
          speakerId: "character.nettle",
          text: "Nell was the child they chose. Nettle is the person who escaped. Both are true, but only one is my name now.",
          audioId: "audio.region.glass.return.004",
        },
        {
          id: "beat.region.glass.return.005",
          speakerId: "narrator",
          text: "She gives the first pear to the Spindle Key. No hand accepts it, so no new debt is born.",
          audioId: "audio.region.glass.return.005",
        },
        {
          id: "beat.region.glass.return.006",
          speakerId: "character.nettle",
          text: "Come on, Anchor. I have spent long enough being someone else's ending.",
          audioId: "audio.region.glass.return.006",
        },
      ],
      choices: [
        {
          id: "choice.glass-return-stillpoint",
          label: "Return with Nettle to the Stillpoint.",
          to: "hub.stillpoint",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.region.glass-complete", value: true },
            { type: "add-knowledge", knowledgeId: "knowledge.glass-orchard-consent" },
            { type: "add-knowledge", knowledgeId: "knowledge.gifts-require-renewed-consent" },
          ],
        },
      ],
    },
  ],
};
