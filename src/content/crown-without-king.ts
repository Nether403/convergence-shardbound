import type { ContentFragment } from "./fragments";

const sceneIds = [
  "arrival",
  "two-coronations",
  "witness-engine",
  "oath-lines",
  "siege",
  "verdict",
  "caldrin-reckoning",
  "return",
] as const;

const imageAssets = [
  "image.portrait.elowen-marr",
  "image.portrait.cassian-vek",
  "image.portrait.theron-voss",
  ...sceneIds.map((sceneId) => `image.scene.crown.${sceneId}`),
];

const beatCounts = [7, 7, 7, 7, 7, 7, 7, 7] as const;
const audioAssets = [
  ...beatCounts.flatMap((count, sceneIndex) =>
    Array.from(
      { length: count },
      (_, beatIndex) =>
        `audio.region.crown.${sceneIds[sceneIndex]}.${String(beatIndex + 1).padStart(3, "0")}`,
    ),
  ),
  "audio.region.crown.return.005.culpable-testimony",
  "audio.region.crown.return.005.absolved",
  "audio.region.crown.return.005.oath-ruler",
  "audio.region.crown.return.005.observed-ruler",
  "audio.region.crown.return.005.trusted",
];

export const crownWithoutKingFragment: ContentFragment = {
  encounters: [],
  imageAssets,
  audioAssets,
  worlds: [],
  characters: [
    {
      id: "character.elowen-marr",
      name: "Elowen Marr",
      kind: "regional",
      portraitId: "image.portrait.elowen-marr",
      voiceModel: "aura-2-cora-en",
    },
    {
      id: "character.cassian-vek",
      name: "Cassian Vek",
      kind: "regional",
      portraitId: "image.portrait.cassian-vek",
      voiceModel: "aura-2-arcas-en",
    },
    {
      id: "character.theron-voss",
      name: "Theron Voss",
      kind: "regional",
      portraitId: "image.portrait.theron-voss",
      voiceModel: "aura-2-odysseus-en",
    },
  ],
  scenes: [
    {
      id: "region.crown.arrival",
      chapterId: "region.crown",
      title: "A Crown Divided",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.arrival",
      beats: [
        {
          id: "beat.region.crown.arrival.001",
          speakerId: "narrator",
          text: "The capital has two shadows. Banners cover the western towers, while survey drones hold the eastern roofs in blue grids.",
          audioId: "audio.region.crown.arrival.001",
        },
        {
          id: "beat.region.crown.arrival.002",
          speakerId: "character.caldrin",
          text: "I learned my first oath at this gate. I also broke it here.",
          audioId: "audio.region.crown.arrival.002",
        },
        {
          id: "beat.region.crown.arrival.003",
          speakerId: "character.elowen-marr",
          text: "Anchor, enter under my protection. The old crown still knows my blood and my name.",
          audioId: "audio.region.crown.arrival.003",
        },
        {
          id: "beat.region.crown.arrival.004",
          speakerId: "character.cassian-vek",
          text: "Her protection ends where observation begins. Our instruments have already identified the lawful ruler.",
          audioId: "audio.region.crown.arrival.004",
        },
        {
          id: "beat.region.crown.arrival.005",
          speakerId: "character.theron-voss",
          text: "Both camps call the other a fiction. Their dead remain inconveniently real.",
          audioId: "audio.region.crown.arrival.005",
        },
        {
          id: "beat.region.crown.arrival.006",
          speakerId: "narrator",
          text: "At the gate, an oath-stone and a retinal scanner share the same cracked arch.",
          audioId: "audio.region.crown.arrival.006",
        },
        {
          id: "beat.region.crown.arrival.007",
          speakerId: "character.caldrin",
          text: "Whichever law you answer first will claim that you arrived for it.",
          audioId: "audio.region.crown.arrival.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.enter-by-oath",
          label: "Swear peace at Elowen's oath-stone.",
          to: "region.crown.two-coronations",
          conditions: [],
          effects: [
            { type: "add-promise", promiseId: "promise.crown-protect-civilians" },
            { type: "adjust-reputation", factionId: "faction.custodians", amount: 1 },
            { type: "adjust-loyalty", characterId: "character.caldrin", amount: 1 },
          ],
        },
        {
          id: "choice.region.crown.enter-by-scan",
          label: "Submit to Cassian's survey and record both claims.",
          to: "region.crown.two-coronations",
          conditions: [],
          effects: [
            { type: "add-knowledge", knowledgeId: "knowledge.crown-two-sovereigns" },
            { type: "adjust-reputation", factionId: "faction.concord", amount: 1 },
            { type: "adjust-strain", amount: 1 },
          ],
        },
      ],
    },
    {
      id: "region.crown.two-coronations",
      chapterId: "region.crown",
      title: "Two Coronations",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.two-coronations",
      beats: [
        {
          id: "beat.region.crown.two-coronations.001",
          speakerId: "narrator",
          text: "In the western square, ten thousand voices swear Elowen sovereign. Gold light gathers above her empty brow.",
          audioId: "audio.region.crown.two-coronations.001",
        },
        {
          id: "beat.region.crown.two-coronations.002",
          speakerId: "character.elowen-marr",
          text: "They do not pretend I am ready. They promise that I must become ready.",
          audioId: "audio.region.crown.two-coronations.002",
        },
        {
          id: "beat.region.crown.two-coronations.003",
          speakerId: "narrator",
          text: "Across the river, Cassian's array observes every surviving royal marker. Its result names him Regent by measurable continuity.",
          audioId: "audio.region.crown.two-coronations.003",
        },
        {
          id: "beat.region.crown.two-coronations.004",
          speakerId: "character.cassian-vek",
          text: "I did not seek a throne. The result persists under every controlled observation.",
          audioId: "audio.region.crown.two-coronations.004",
        },
        {
          id: "beat.region.crown.two-coronations.005",
          speakerId: "character.theron-voss",
          text: "Now the oath makes Elowen ruler, and the instruments make Cassian ruler. Each truth destroys the other.",
          audioId: "audio.region.crown.two-coronations.005",
        },
        {
          id: "beat.region.crown.two-coronations.006",
          speakerId: "character.caldrin",
          text: "Theron sent me to silence the array before the first battle. I refused too late.",
          audioId: "audio.region.crown.two-coronations.006",
        },
        {
          id: "beat.region.crown.two-coronations.007",
          speakerId: "narrator",
          text: "The two crowns brighten. Between them, windows burst inward along the line where realities disagree.",
          audioId: "audio.region.crown.two-coronations.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.question-oath",
          label: "Ask what the western oath demanded in return.",
          to: "region.crown.witness-engine",
          conditions: [],
          effects: [
            { type: "add-knowledge", knowledgeId: "knowledge.elowen-oath-fed-by-fear" },
            { type: "adjust-loyalty", characterId: "character.elowen-marr", amount: 1 },
          ],
        },
        {
          id: "choice.region.crown.question-observation",
          label: "Audit the observation that crowned Cassian.",
          to: "region.crown.witness-engine",
          conditions: [],
          effects: [{ type: "adjust-loyalty", characterId: "character.cassian-vek", amount: 1 }],
          check: {
            attribute: "insight",
            difficulty: 14,
            tag: "tag.helix-trained",
            successEffects: [
              { type: "add-knowledge", knowledgeId: "knowledge.array-selects-observer" },
            ],
            failureEffects: [
              { type: "adjust-strain", amount: 1 },
              { type: "add-knowledge", knowledgeId: "knowledge.array-hides-inputs" },
            ],
          },
        },
      ],
    },
    {
      id: "region.crown.witness-engine",
      chapterId: "region.crown",
      title: "The Witness Engine",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.witness-engine",
      beats: [
        {
          id: "beat.region.crown.witness-engine.001",
          speakerId: "narrator",
          text: "The array fills a ruined chapel. Lenses turn where saints once watched, and each recorded fact hardens the stone around it.",
          audioId: "audio.region.crown.witness-engine.001",
        },
        {
          id: "beat.region.crown.witness-engine.002",
          speakerId: "character.cassian-vek",
          text: "The engine found royal continuity in my neural imprint. I was the calibration subject.",
          audioId: "audio.region.crown.witness-engine.002",
        },
        {
          id: "beat.region.crown.witness-engine.003",
          speakerId: "character.elowen-marr",
          text: "A measure designed around one man is only an oath ashamed of its words.",
          audioId: "audio.region.crown.witness-engine.003",
        },
        {
          id: "beat.region.crown.witness-engine.004",
          speakerId: "character.theron-voss",
          text: "Caldrin carried my order here. The array survived. Three companies did not.",
          audioId: "audio.region.crown.witness-engine.004",
        },
        {
          id: "beat.region.crown.witness-engine.005",
          speakerId: "character.caldrin",
          text: "I warned the chapel before the assault. Then I stayed with my company and led them through the door.",
          audioId: "audio.region.crown.witness-engine.005",
        },
        {
          id: "beat.region.crown.witness-engine.006",
          speakerId: "narrator",
          text: "A sealed casualty record flickers behind a loop of self-confirming measurements.",
          audioId: "audio.region.crown.witness-engine.006",
        },
        {
          id: "beat.region.crown.witness-engine.007",
          speakerId: "character.cassian-vek",
          text: "Open it, and the engine may revise the ruler it has already made.",
          audioId: "audio.region.crown.witness-engine.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.open-casualty-record",
          label: "Trace the hidden inputs through the casualty record.",
          to: "region.crown.oath-lines",
          conditions: [],
          effects: [],
          check: {
            attribute: "insight",
            difficulty: 18,
            tag: "tag.archive-reader",
            successEffects: [
              { type: "add-knowledge", knowledgeId: "knowledge.theron-forced-assault" },
              { type: "adjust-loyalty", characterId: "character.caldrin", amount: 1 },
            ],
            failureEffects: [
              { type: "adjust-strain", amount: 2 },
              { type: "adjust-reputation", factionId: "faction.harvesters", amount: -1 },
            ],
          },
        },
        {
          id: "choice.region.crown.make-cassian-testify",
          label: "Bind Cassian to describe every choice behind the result.",
          to: "region.crown.oath-lines",
          conditions: [],
          effects: [{ type: "add-promise", promiseId: "promise.cassian-open-array" }],
          check: {
            attribute: "spirit",
            difficulty: 14,
            tag: "tag.oathwise",
            successEffects: [
              { type: "add-knowledge", knowledgeId: "knowledge.array-selects-observer" },
            ],
            failureEffects: [
              { type: "damage", amount: 1 },
              { type: "adjust-loyalty", characterId: "character.cassian-vek", amount: -1 },
            ],
          },
        },
      ],
    },
    {
      id: "region.crown.oath-lines",
      chapterId: "region.crown",
      title: "Lines That Bind",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.oath-lines",
      beats: [
        {
          id: "beat.region.crown.oath-lines.001",
          speakerId: "narrator",
          text: "The western archive stores vows as gold threads. Every frightened promise to Elowen now pulls soldiers toward her walls.",
          audioId: "audio.region.crown.oath-lines.001",
        },
        {
          id: "beat.region.crown.oath-lines.002",
          speakerId: "character.elowen-marr",
          text: "They begged for a ruler who could not abandon them. The crown answered before I did.",
          audioId: "audio.region.crown.oath-lines.002",
        },
        {
          id: "beat.region.crown.oath-lines.003",
          speakerId: "character.caldrin",
          text: "An oath made under terror still binds here. That does not make it just.",
          audioId: "audio.region.crown.oath-lines.003",
        },
        {
          id: "beat.region.crown.oath-lines.004",
          speakerId: "character.theron-voss",
          text: "Justice did not hold the eastern guns. Command did.",
          audioId: "audio.region.crown.oath-lines.004",
        },
        {
          id: "beat.region.crown.oath-lines.005",
          speakerId: "narrator",
          text: "Beyond the archive, artillery lenses align with the palace. The next observation will make their target inevitable.",
          audioId: "audio.region.crown.oath-lines.005",
        },
        {
          id: "beat.region.crown.oath-lines.006",
          speakerId: "character.cassian-vek",
          text: "If those lenses complete their reading, the city will become evidence for its own destruction.",
          audioId: "audio.region.crown.oath-lines.006",
        },
        {
          id: "beat.region.crown.oath-lines.007",
          speakerId: "character.elowen-marr",
          text: "Then loosen my people's vows, or blind the guns. We have minutes for one clean attempt.",
          audioId: "audio.region.crown.oath-lines.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.loosen-oaths",
          label: "Rewrite protection as a freely renewed oath.",
          to: "region.crown.siege",
          conditions: [],
          effects: [{ type: "adjust-reputation", factionId: "faction.independents", amount: 1 }],
          check: {
            attribute: "spirit",
            difficulty: 18,
            tag: "tag.oathwise",
            successEffects: [
              { type: "add-knowledge", knowledgeId: "knowledge.oaths-can-require-consent" },
              { type: "adjust-loyalty", characterId: "character.elowen-marr", amount: 1 },
            ],
            failureEffects: [
              { type: "adjust-strain", amount: 2 },
              { type: "adjust-reputation", factionId: "faction.custodians", amount: -1 },
            ],
          },
        },
        {
          id: "choice.region.crown.blind-guns",
          label: "Cross the observation grid and blind the artillery.",
          to: "region.crown.siege",
          conditions: [],
          effects: [],
          check: {
            attribute: "finesse",
            difficulty: 18,
            tag: "tag.infiltrator",
            successEffects: [
              { type: "adjust-reputation", factionId: "faction.concord", amount: 1 },
              { type: "adjust-loyalty", characterId: "character.cassian-vek", amount: 1 },
            ],
            failureEffects: [
              { type: "damage", amount: 1 },
              { type: "adjust-strain", amount: 1 },
            ],
          },
        },
      ],
    },
    {
      id: "region.crown.siege",
      chapterId: "region.crown",
      title: "The Self-Fulfilling Siege",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.siege",
      beats: [
        {
          id: "beat.region.crown.siege.001",
          speakerId: "narrator",
          text: "At dawn, both armies advance because every oath and forecast says the other one will.",
          audioId: "audio.region.crown.siege.001",
        },
        {
          id: "beat.region.crown.siege.002",
          speakerId: "character.theron-voss",
          text: "The east follows my command. Give me a ruler they can survive obeying.",
          audioId: "audio.region.crown.siege.002",
        },
        {
          id: "beat.region.crown.siege.003",
          speakerId: "character.elowen-marr",
          text: "My guard will hold the bridge, but their vows will kill them before they retreat.",
          audioId: "audio.region.crown.siege.003",
        },
        {
          id: "beat.region.crown.siege.004",
          speakerId: "character.cassian-vek",
          text: "The array predicts ninety seconds before the first shot. It is already treating that shot as fact.",
          audioId: "audio.region.crown.siege.004",
        },
        {
          id: "beat.region.crown.siege.005",
          speakerId: "character.caldrin",
          text: "I can open the river gate. Theron taught me the signal, before he taught me to obey without asking.",
          audioId: "audio.region.crown.siege.005",
        },
        {
          id: "beat.region.crown.siege.006",
          speakerId: "narrator",
          text: "Opening the gate would divide the armies with floodwater. Reaching the command relay could expose who aimed the first gun.",
          audioId: "audio.region.crown.siege.006",
        },
        {
          id: "beat.region.crown.siege.007",
          speakerId: "character.theron-voss",
          text: "Choose quickly, Anchor. History is taking attendance.",
          audioId: "audio.region.crown.siege.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.open-river-gate",
          label: "Hold the river gate while Caldrin breaks the charge.",
          to: "region.crown.verdict",
          conditions: [],
          effects: [{ type: "adjust-loyalty", characterId: "character.caldrin", amount: 1 }],
          check: {
            attribute: "force",
            difficulty: 18,
            tag: "tag.vanguard",
            successEffects: [
              { type: "adjust-reputation", factionId: "faction.independents", amount: 2 },
            ],
            failureEffects: [
              { type: "damage", amount: 2 },
              { type: "adjust-strain", amount: 1 },
            ],
          },
        },
        {
          id: "choice.region.crown.expose-first-gun",
          label: "Reach the relay and expose the order for the first shot.",
          to: "region.crown.verdict",
          conditions: [],
          effects: [],
          check: {
            attribute: "insight",
            difficulty: 22,
            tag: "tag.signal-reader",
            successEffects: [
              { type: "add-knowledge", knowledgeId: "knowledge.theron-ordered-first-shot" },
              { type: "adjust-loyalty", characterId: "character.theron-voss", amount: -2 },
            ],
            failureEffects: [
              { type: "adjust-reputation", factionId: "faction.independents", amount: -1 },
              { type: "adjust-strain", amount: 2 },
            ],
          },
        },
      ],
    },
    {
      id: "region.crown.verdict",
      chapterId: "region.crown",
      title: "One Seat, Two Truths",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.verdict",
      beats: [
        {
          id: "beat.region.crown.verdict.001",
          speakerId: "narrator",
          text: "Floodwater cools the guns. In the throne hall, the oath-crown and the witness array wait on opposite sides of one empty seat.",
          audioId: "audio.region.crown.verdict.001",
        },
        {
          id: "beat.region.crown.verdict.002",
          speakerId: "character.elowen-marr",
          text: "The vows can be renewed by consent. I will accept a crown that people may refuse.",
          audioId: "audio.region.crown.verdict.002",
        },
        {
          id: "beat.region.crown.verdict.003",
          speakerId: "character.cassian-vek",
          text: "The array can publish every input. I will accept authority that evidence may overturn.",
          audioId: "audio.region.crown.verdict.003",
        },
        {
          id: "beat.region.crown.verdict.004",
          speakerId: "character.theron-voss",
          text: "A reversible ruler is no ruler at all.",
          audioId: "audio.region.crown.verdict.004",
        },
        {
          id: "beat.region.crown.verdict.005",
          speakerId: "character.caldrin",
          text: "That belief filled the graves outside. Let uncertainty govern before certainty kills again.",
          audioId: "audio.region.crown.verdict.005",
        },
        {
          id: "beat.region.crown.verdict.006",
          speakerId: "narrator",
          text: "The laws will not share the seat. Naming either ruler dissolves the other's crown and ends the battle.",
          audioId: "audio.region.crown.verdict.006",
        },
        {
          id: "beat.region.crown.verdict.007",
          speakerId: "character.caldrin",
          text: "Choose the limit you can defend, Anchor. No crown should be trusted without one.",
          audioId: "audio.region.crown.verdict.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.name-elowen",
          label: "Name Elowen ruler under a freely renewed oath.",
          to: "region.crown.caldrin-reckoning",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.region.crown-oath-ruler", value: true },
            { type: "set-flag", flagId: "flag.region.crown-observed-ruler", value: false },
            { type: "add-promise", promiseId: "promise.crown-defend-consent" },
            { type: "adjust-reputation", factionId: "faction.custodians", amount: 2 },
            { type: "adjust-reputation", factionId: "faction.concord", amount: -1 },
          ],
        },
        {
          id: "choice.region.crown.name-cassian",
          label: "Recognize Cassian as ruler under public observation.",
          to: "region.crown.caldrin-reckoning",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.region.crown-oath-ruler", value: false },
            { type: "set-flag", flagId: "flag.region.crown-observed-ruler", value: true },
            { type: "add-promise", promiseId: "promise.crown-keep-evidence-public" },
            { type: "adjust-reputation", factionId: "faction.concord", amount: 2 },
            { type: "adjust-reputation", factionId: "faction.custodians", amount: -1 },
            { type: "adjust-strain", amount: 1 },
          ],
        },
      ],
    },
    {
      id: "region.crown.caldrin-reckoning",
      chapterId: "region.crown",
      title: "The Broken Order",
      worldIds: ["world.crowned-march", "world.helix-reach"],
      imageId: "image.scene.crown.caldrin-reckoning",
      beats: [
        {
          id: "beat.region.crown.caldrin-reckoning.001",
          speakerId: "narrator",
          text: "The new crown stops the battle. It cannot settle the names carved beneath the chapel floor.",
          audioId: "audio.region.crown.caldrin-reckoning.001",
        },
        {
          id: "beat.region.crown.caldrin-reckoning.002",
          speakerId: "character.theron-voss",
          text: "I gave the assault order. Caldrin warned the enemy, then led soldiers into the breach anyway.",
          audioId: "audio.region.crown.caldrin-reckoning.002",
        },
        {
          id: "beat.region.crown.caldrin-reckoning.003",
          speakerId: "character.caldrin",
          text: "I thought loyalty meant staying beside them after I failed to stop the order.",
          audioId: "audio.region.crown.caldrin-reckoning.003",
        },
        {
          id: "beat.region.crown.caldrin-reckoning.004",
          speakerId: "character.elowen-marr",
          text: "Warning the chapel saved civilians. Leading the charge killed conscripts. Both facts bear his name.",
          audioId: "audio.region.crown.caldrin-reckoning.004",
        },
        {
          id: "beat.region.crown.caldrin-reckoning.005",
          speakerId: "character.cassian-vek",
          text: "The record assigns causes. It cannot decide what remorse is worth.",
          audioId: "audio.region.crown.caldrin-reckoning.005",
        },
        {
          id: "beat.region.crown.caldrin-reckoning.006",
          speakerId: "narrator",
          text: "Caldrin lays his sword across the record. For once, he offers no oath to hide inside.",
          audioId: "audio.region.crown.caldrin-reckoning.006",
        },
        {
          id: "beat.region.crown.caldrin-reckoning.007",
          speakerId: "character.caldrin",
          text: "Judge the choice I made, Anchor. Then tell me whether you still want me at your side.",
          audioId: "audio.region.crown.caldrin-reckoning.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.absolve-caldrin",
          label: "Judge the warning decisive, and absolve Caldrin.",
          to: "region.crown.return",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.caldrin-culpable", value: false },
            { type: "set-flag", flagId: "flag.caldrin-absolved", value: true },
            { type: "adjust-loyalty", characterId: "character.caldrin", amount: 2 },
            { type: "adjust-reputation", factionId: "faction.custodians", amount: 1 },
          ],
        },
        {
          id: "choice.region.crown.condemn-caldrin",
          label: "Hold Caldrin culpable for leading the assault.",
          to: "region.crown.return",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.caldrin-culpable", value: true },
            { type: "set-flag", flagId: "flag.caldrin-absolved", value: false },
            { type: "adjust-loyalty", characterId: "character.caldrin", amount: -2 },
            { type: "adjust-reputation", factionId: "faction.independents", amount: 1 },
          ],
        },
        {
          id: "choice.region.crown.require-testimony",
          label: "Name his share of the guilt, and require his public testimony.",
          to: "region.crown.return",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.caldrin-culpable", value: true },
            { type: "set-flag", flagId: "flag.caldrin-absolved", value: false },
            { type: "add-promise", promiseId: "promise.caldrin-testify" },
            { type: "adjust-loyalty", characterId: "character.caldrin", amount: 1 },
            { type: "adjust-strain", amount: -1 },
          ],
        },
      ],
    },
    {
      id: "region.crown.return",
      chapterId: "region.crown",
      title: "The Crown Returns No Answer",
      worldIds: ["world.crowned-march", "world.helix-reach", "world.nexus"],
      imageId: "image.scene.crown.return",
      beats: [
        {
          id: "beat.region.crown.return.001",
          speakerId: "narrator",
          text: "By evening, one crown remains. Its first decree limits the law that created it.",
          audioId: "audio.region.crown.return.001",
        },
        {
          id: "beat.region.crown.return.002",
          speakerId: "character.elowen-marr",
          text: "A realm is not healed because its soldiers stop moving. We begin with the names of the dead.",
          audioId: "audio.region.crown.return.002",
        },
        {
          id: "beat.region.crown.return.003",
          speakerId: "character.cassian-vek",
          text: "And with records that remain open, even when they weaken the victor.",
          audioId: "audio.region.crown.return.003",
        },
        {
          id: "beat.region.crown.return.004",
          speakerId: "character.theron-voss",
          text: "You ended the war. Do not mistake that for proving either side innocent.",
          audioId: "audio.region.crown.return.004",
        },
        {
          id: "beat.region.crown.return.005",
          speakerId: "character.caldrin",
          text: "I came home wanting my old loyalty back. I leave knowing loyalty must answer for what it permits.",
          audioId: "audio.region.crown.return.005",
          variants: [
            {
              id: "variant.region.crown.return.005.culpable-testimony",
              speakerId: "character.caldrin",
              text: "I will testify to what I did and what my loyalty excused. Accountability must be public, or it is only another private oath.",
              audioId: "audio.region.crown.return.005.culpable-testimony",
              conditions: [
                { type: "flag", flagId: "flag.caldrin-culpable", value: true },
                { type: "promise", promiseId: "promise.caldrin-testify" },
              ],
            },
            {
              id: "variant.region.crown.return.005.absolved",
              speakerId: "character.caldrin",
              text: "You gave me mercy without pretending I was blameless. I will make that mercy worthy of the trust behind it.",
              audioId: "audio.region.crown.return.005.absolved",
              conditions: [{ type: "flag", flagId: "flag.caldrin-absolved", value: true }],
            },
            {
              id: "variant.region.crown.return.005.trusted",
              speakerId: "character.caldrin",
              text: "You trusted me before I knew how to deserve it. I will answer that trust by never letting loyalty silence my judgment again.",
              audioId: "audio.region.crown.return.005.trusted",
              conditions: [
                { type: "loyalty-at-least", characterId: "character.caldrin", value: 2 },
              ],
            },
            {
              id: "variant.region.crown.return.005.oath-ruler",
              speakerId: "character.caldrin",
              text: "Elowen is ruler by oath, but an oath earns trust only while she answers to the people who swore it.",
              audioId: "audio.region.crown.return.005.oath-ruler",
              conditions: [
                { type: "flag", flagId: "flag.region.crown-oath-ruler", value: true },
              ],
            },
            {
              id: "variant.region.crown.return.005.observed-ruler",
              speakerId: "character.caldrin",
              text: "Cassian is ruler by observation. Let every record test him, because trust that cannot question power is surrender.",
              audioId: "audio.region.crown.return.005.observed-ruler",
              conditions: [
                { type: "flag", flagId: "flag.region.crown-observed-ruler", value: true },
              ],
            },
          ],
        },
        {
          id: "beat.region.crown.return.006",
          speakerId: "narrator",
          text: "The Spindle Key opens a road to the Stillpoint. Behind you, oath-light and instrument light no longer aim like weapons.",
          audioId: "audio.region.crown.return.006",
        },
        {
          id: "beat.region.crown.return.007",
          speakerId: "character.caldrin",
          text: "The crown has its limit. I have my answer. Let us carry both back to the Loom.",
          audioId: "audio.region.crown.return.007",
        },
      ],
      choices: [
        {
          id: "choice.region.crown.return-stillpoint",
          label: "Return to the Stillpoint with the settled crown.",
          to: "hub.stillpoint",
          conditions: [],
          effects: [
            { type: "set-flag", flagId: "flag.region.crown-complete", value: true },
            { type: "add-knowledge", knowledgeId: "knowledge.crown-shared-oath" },
            { type: "remove-promise", promiseId: "promise.crown-protect-civilians" },
          ],
        },
      ],
    },
  ],
};
