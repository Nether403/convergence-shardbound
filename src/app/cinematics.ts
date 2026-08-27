export interface CinematicDefinition {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly hybridVideo: string;
  readonly localVideo: string;
  readonly poster: string;
  readonly captions: string;
  readonly voiceStem: string;
  readonly effectsStem: string;
  readonly ambienceStem: string;
  readonly duration: number;
  readonly classification: string;
  readonly fallbackAlt: string;
  readonly actionLabel: string;
}

export const openingCinematic: CinematicDefinition = {
  id: "opening-signal",
  title: "The Falling Dragon",
  description: "Four realities disagree about how existence works. The collision begins over Emberwake.",
  hybridVideo: "/assets/video/shardbound-intro-pilot-hybrid.mp4",
  localVideo: "/assets/video/shardbound-intro-pilot-local.mp4",
  poster: "/assets/video/shardbound-intro-pilot-poster.webp",
  captions: "/assets/video/shardbound-intro-pilot.en.vtt",
  voiceStem: "/assets/video/shardbound-intro-pilot-voices.m4a",
  effectsStem: "/assets/video/shardbound-intro-pilot-effects.m4a",
  ambienceStem: "/assets/video/shardbound-intro-pilot-ambience.m4a",
  duration: 25,
  classification: "Recovered signal / opening record",
  fallbackAlt: "Caldrin and Iona witness the falling dragon over Emberwake",
  actionLabel: "Begin the journey",
};

function interlude(slug: string, title: string, description: string, duration: number, fallbackAlt: string): CinematicDefinition {
  const root = `/assets/video/interludes/${slug}`;
  return {
    id: slug,
    title,
    description,
    hybridVideo: `${root}-hybrid.mp4`,
    localVideo: `${root}-local.mp4`,
    poster: `${root}-poster.webp`,
    captions: `${root}.en.vtt`,
    voiceStem: `${root}-voices.m4a`,
    effectsStem: `${root}-effects.m4a`,
    ambienceStem: `${root}-ambience.m4a`,
    duration,
    classification: "Companion record / Nexus interlude",
    fallbackAlt,
    actionLabel: "Return to the record",
  };
}

export const sceneCinematics: Readonly<Record<string, CinematicDefinition>> = {
  "hub.interlude-nettle": interlude(
    "nettle-debtless-seed",
    "A Gift With No Teeth",
    "Nettle tends a beginning that owes nothing to inherited hunger.",
    26,
    "Nettle tends three seeds beside the fractured Nexus",
  ),
  "hub.interlude-iona-7": interlude(
    "iona-unarchived-minute",
    "The Unarchived Minute",
    "Iona-7 decides what a missing memory may ask of the person who survived it.",
    24,
    "Iona-7 kneels among crystal memory leaves in the Nexus",
  ),
  "hub.interlude-caldrin": interlude(
    "caldrin-open-oath",
    "The Oath Left Open",
    "Caldrin refuses to finish an oath before the displaced living can answer it.",
    27,
    "Caldrin kneels before an unfinished golden oath in the Nexus",
  ),
};
