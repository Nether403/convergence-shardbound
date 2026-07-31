export interface VoiceCasting {
  name: string;
  model: string;
  direction: string;
}

export const voiceCast: Record<string, VoiceCasting> = {
  narrator: {
    name: "Collision archive",
    model: "aura-2-draco-en",
    direction: "Warm British baritone; intimate, grave storytelling without melodrama.",
  },
  "character.caldrin": {
    name: "Caldrin Vey",
    model: "aura-2-jupiter-en",
    direction: "Knowledgeable baritone; disciplined authority carrying visible remorse.",
  },
  "character.iona-7": {
    name: "Iona-7",
    model: "aura-2-electra-en",
    direction: "Clear and exact; professional cadence opening into dry feeling.",
  },
  "character.nettle": {
    name: "Nettle",
    model: "aura-2-vesta-en",
    direction: "Natural, expressive, and patient; wary humor under quiet empathy.",
  },
  "character.sable-orr": {
    name: "Sable Orr",
    model: "aura-2-pandora-en",
    direction: "Calm British melody; ageless composure with breath at the edge.",
  },
  "character.arden-vale": {
    name: "Arden Vale",
    model: "aura-2-athena-en",
    direction: "Mature, smooth command; controlled and institutionally certain.",
  },
  "character.mira-quell": {
    name: "Mira Quell",
    model: "aura-2-selene-en",
    direction: "Engaging, energetic conviction; inviting even while uncompromising.",
  },
  "character.garran-rusk": {
    name: "Garran Rusk",
    model: "aura-2-saturn-en",
    direction: "Confident baritone; practical intelligence and transactional warmth.",
  },
  "character.echo-of-ash": {
    name: "Echo-of-Ash",
    model: "aura-2-pluto-en",
    direction: "Low, smooth empathy; mournful rather than monstrous.",
  },
  "character.maud-brindle": {
    name: "Reeve Maud Brindle",
    model: "aura-2-janus-en",
    direction: "Trustworthy rural smoothness; tired authority hiding old fear.",
  },
  "character.pip-wren": {
    name: "Pip Wren",
    model: "aura-2-iris-en",
    direction: "Young, quick, and positive; clever defiance without caricature.",
  },
  "character.glass-huntsman": {
    name: "The Glass Huntsman",
    model: "aura-2-zeus-en",
    direction: "Deep and unnervingly smooth; formal menace at an unhurried pace.",
  },
  "character.mara-venn": {
    name: "Dr. Mara Venn",
    model: "aura-2-harmonia-en",
    direction: "Calm, clear, and empathetic; scientific authority worn thin by guilt.",
  },
  "character.nerion-tidebound": {
    name: "Nerion Tidebound",
    model: "aura-2-hyperion-en",
    direction: "Warm Australian cadence; sea-knight sincerity and patient strength.",
  },
  "character.lattice-nine": {
    name: "Lattice-Nine",
    model: "aura-2-neptune-en",
    direction: "Polite, patient precision; synthetic formality with minimal inflection.",
  },
  "character.elowen-marr": {
    name: "Elowen Marr",
    model: "aura-2-cora-en",
    direction: "Melodic and caring; a young ruler forcing steadiness through grief.",
  },
  "character.cassian-vek": {
    name: "Cassian Vek",
    model: "aura-2-arcas-en",
    direction: "Clear, smooth analysis; humane uncertainty behind measured speech.",
  },
  "character.theron-voss": {
    name: "Theron Voss",
    model: "aura-2-odysseus-en",
    direction: "Calm military professionalism; exhausted rather than theatrical.",
  },
  "character.tessera-voss": {
    name: "Tessera Voss",
    model: "aura-2-hera-en",
    direction: "Warm professional clarity; compassionate severity from an archivist.",
  },
};
