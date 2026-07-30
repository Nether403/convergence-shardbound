import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type ImageKind = "world" | "portrait" | "scene" | "title";

interface RecoveredContent {
  imageAssets: string[];
  worlds: Array<{
    id: string;
    name: string;
    imageId: string;
    laws: string[];
  }>;
  characters: Array<{
    id: string;
    name: string;
    portraitId: string;
  }>;
  scenes: Array<{
    id: string;
    title: string;
    worldIds: string[];
    imageId: string;
  }>;
}

interface CatalogEntry {
  id: string;
  kind: ImageKind;
  sourceId: string;
  file: string;
  width: number;
  height: number;
  prompt: string;
  visualDescription?: string;
}

interface SceneDirection {
  composition: string;
  characterIds: readonly string[];
}

const LANDSCAPE_SIZE = { width: 1536, height: 1024 } as const;
const PORTRAIT_SIZE = { width: 1024, height: 1536 } as const;

const ARCHIVAL_STYLE = [
  "Archival collision-atlas illustration from a recovered folio of incompatible realities.",
  "Painterly ink washes over precise engraved contour lines, visible print texture, restrained mineral pigments, deep atmospheric perspective, and cinematic light.",
  "Sophisticated dark-fantasy science-fiction editorial art, tactile paper grain, dramatic but legible composition, no photorealism and no modern UI.",
  "The image itself must contain no words, letters, numerals, captions, labels, logos, signatures, borders, or watermarks.",
].join(" ");

const CHARACTER_VISUALS: Record<string, string> = {
  "character.caldrin":
    "a tall, weathered man in his early forties with warm brown skin, a broken nose, amber-brown eyes, and black hair streaked silver and tied at the nape; charcoal brigandine, a worn cobalt oath-cloak, an open-ring sword pommel, and unfinished gold oath-lines glowing faintly along one gauntlet",
  "character.iona-7":
    "a slender feminine synthetic person with pearl-white face panels, a blunt black bob, luminous cyan irises, seven small cobalt nodes at her right temple, articulated graphite hands, a midnight-blue utility coat, and translucent crystal memory leaves at her collar",
  "character.nettle":
    "a wiry young woman with freckled olive skin, tangled copper hair held by blackthorn pins, sharp moss-green eyes, a patched russet and leaf-green travel coat, fingerless gloves, a black-seed necklace, and a hooked orchard knife",
  "character.sable-orr":
    "an androgynous older Black cartographer with a shaved head, calm dark eyes, fine white geometric scars crossing the brow, layered ivory and soot-black robes, brass route rings at the throat, and a folding astrolabe staff",
  "character.arden-vale":
    "a severe middle-aged woman with pale weathered skin, close-cropped steel-gray hair, ice-blue eyes, immaculate white-and-gold boundary armor, a high split mantle, and a straight staff capped by two separated silver arcs",
  "character.mira-quell":
    "a poised South Asian woman in her late thirties with deep brown skin, long black hair braided with copper wire, warm hazel eyes, an indigo diplomatic coat, a many-colored woven sash, and interlocking glass rings worn across both hands",
  "character.garran-rusk":
    "a broad, scarred man in his fifties with dark umber skin, a shaved head, a square salt-and-pepper beard, a heavy oxblood salvage coat, a brass mechanical left forearm, and a necklace of repurposed machine keys",
  "character.echo-of-ash":
    "a tall genderless figure whose charcoal translucent skin is split by dim ember light, with a smooth featureless face except for two ash-white eyes, drifting cinder robes, elongated hands, and fragments of erased silhouettes moving inside the body",
  "character.maud-brindle":
    "a sturdy village reeve in her late fifties with ruddy fair skin, a broad lined face, gray hair in one heavy braid, practical black wool and bottle-green linen, iron household keys at her belt, and a silver glass-pear brooch",
  "character.pip-wren":
    "a wary ten-year-old child with medium-brown skin, a cloud of dark curls, large gray-green eyes, a mustard knit cap, an oversized blue village coat, scuffed red boots, and a three-seed charm held tightly in one hand",
  "character.glass-huntsman":
    "a towering faceless predator of smoked glass and tarnished mirror shards, with branching black antlers, too many articulated joints, a hollow rib cage, long translucent fingers, and reflections of frightened eyes trapped beneath its surface",
  "character.mara-venn":
    "a compact scientist in her early sixties with tawny skin, short silver curls, tired dark eyes behind a brass multi-lens monocle, a teal pressure coat over a cream station uniform, waterproof data gloves, and coral-red instrument cables",
  "character.nerion-tidebound":
    "a powerful older knight with deep brown skin, a braided gray beard, sea-green eyes, a dented brass diving cuirass, a dark kelp cloak, barnacle-marked oath plates, and a luminous air hose trailing from his back",
  "character.lattice-nine":
    "a tall angular station intelligence embodied in a black titanium lattice, with nine asymmetrical camera lenses forming a crown-like face, thin cyan light channels, coral growth in the joints, and precise four-fingered hands",
  "character.elowen-marr":
    "a young royal woman with red-brown skin, long dark auburn hair in a warrior braid, steady green eyes, burgundy scale armor beneath an ivory mantle, a plain sword, and floating gold oath-threads gathering above her uncovered brow",
  "character.cassian-vek":
    "a lean East Asian man in his mid-thirties with short black hair, a narrow thoughtful face, slate-gray eyes, a fitted cobalt survey coat over graphite armor, silver neural filaments at both temples, and a compact rotating lens array",
  "character.theron-voss":
    "a rigid commander in his early sixties with olive skin, swept-back silver hair, a scar through the left eyebrow, hard gray eyes, a black eastern uniform cut with cobalt survey geometry, a long command coat, and a steel signal baton",
  "character.avatar-march":
    "an androgynous young Marchborn Anchor with copper-brown skin, cropped dark curls, amber eyes, practical iron-and-leather armor, a weathered saffron half-cloak, an oath-stone pendant, and a faint gold fracture of reality around one hand",
  "character.avatar-helix":
    "an androgynous young Helix Anchor with cool brown skin, a shaved head marked by three silver interface lines, violet-gray eyes, a white graphite flight suit under a translucent cobalt coat, and a hovering diagnostic prism",
  "character.avatar-briar":
    "an androgynous young Briarborn Anchor with fair freckled skin, long chestnut hair woven with living thorn, bright green eyes, layered moss and russet garments, a red ribbon at one wrist, and a wooden charm sprouting silver leaves",
  "character.avatar-nocturne":
    "an androgynous young Nocturne Anchor with deep umber skin, close black curls, watchful pale-gray eyes, a long charcoal raincoat, an old brass lantern, black gloves, and a shadow that falls in a direction separate from the light",
  "character.tessera-voss":
    "a tall dark-skinned woman in her forties with shaved temples and one long silver-black braid, observant violet eyes, a layered midnight cartographer coat, brass compass plates at the shoulders, translucent map ribbons, and a many-jointed route key",
};

const WORLD_VISUALS: Record<string, string> = {
  "image.world.crowned-march":
    "A mountain realm of terraced barley, black-stone keeps, oath monoliths, and long bridges beneath a storm-gold sky; spoken promises appear only as abstract luminous threads binding towers, armor, and roads, while distant blue survey light hints that another law is intruding.",
  "image.world.helix-reach":
    "An immense orbital civilization of white ceramic stations, rotating habitat rings, solar vanes, and cold blue observation grids suspended over a star field; interfaces and causal diagrams become physical architecture while one impossible green sea hangs above the void.",
  "image.world.briarwild":
    "A deep fairy-tale forest where thorn roads curl around glass cottages and silver pear orchards; gifts, ribbons, and repeated groups of three shape the landscape, beautiful at first glance but edged with predatory debt and watchful mirrored fruit.",
  "image.world.hollow-nocturne":
    "A rain-dark world of gaslit alleys, drowned chapels, black woodland, and empty windows; illumination creates unsafe pools of attention, shadows gather into half-seen hunters, and every refuge visibly requires a quiet sacrifice.",
  "image.world.nexus":
    "The impossible Stillpoint without horizon or gravity, with wounded doors from five realities orbiting a partly unseen Axis Engine; broken castle stone, station geometry, thorn roots, dark water, and erased silhouettes coexist in a vast controlled contradiction.",
};

const SCENE_DIRECTIONS: Record<string, SceneDirection> = {
  "image.scene.falling-dragon": {
    composition:
      "At dusk above Emberwake, a colossal iron dragon-shaped star vessel falls without wingbeats, blue plasma cutting angular scars across a gold storm sky before it crashes into barley terraces; tiny oath stones ignite along the impact path.",
    characterIds: ["character.caldrin", "character.iona-7"],
  },
  "image.scene.burning-furrow": {
    composition:
      "Inside the smoking impact furrow, the split flank of the false dragon forms a blazing doorway while soil runes climb onto alien hull symbols and transform names into controls; the party stands between visible flame and an unseen price.",
    characterIds: ["character.caldrin", "character.iona-7", "character.nettle"],
  },
  "image.scene.other-anchor": {
    composition:
      "Within the dark cockpit, a dead alternate Anchor with a deliberately shadowed face grips a finger-long black spindle; broken lamps reveal a throat wound, an awakening recorder, and a hungry presence forming beyond the edge of attention.",
    characterIds: ["character.caldrin", "character.iona-7"],
  },
  "image.scene.spindle-key": {
    composition:
      "A black Spindle Key recognizes an outstretched hand and projects five incompatible skies into one cramped wreck: castle storm, orbital stars, mirrored thorns, predatory night, and the horizonless Nexus folding through each other.",
    characterIds: ["character.nettle", "character.iona-7"],
  },
  "image.scene.five-claims": {
    composition:
      "Five faction claimants surround the hovering Spindle Key in the wreck's open rib cage, each backed by a distinct visual law: clean divided walls, interlocking rings, salvaged machinery, drifting erasure, and a neutral route through the impossible center.",
    characterIds: [
      "character.arden-vale",
      "character.mira-quell",
      "character.garran-rusk",
      "character.echo-of-ash",
      "character.sable-orr",
    ],
  },
  "image.scene.cost-of-passage": {
    composition:
      "Before Emberwake and five burning skies, the Spindle Key turns in empty air to outline a door that can open only for an oath; Sable offers the route while Caldrin and Nettle weigh the visible and hidden costs.",
    characterIds: ["character.sable-orr", "character.caldrin", "character.nettle"],
  },
  "image.scene.stillpoint": {
    composition:
      "Arrival at the Stillpoint: no horizon, no gravity, five wounded doors orbiting a machine too immense to see whole, with the travelers standing on a shard of architecture as their sworn purpose reaches the Engine ahead of them.",
    characterIds: ["character.sable-orr", "character.iona-7"],
  },
  "image.scene.glass.arrival": {
    composition:
      "A winding road to Larkglass passes beneath silver pear branches, every fruit reflecting the travelers several steps ahead; Pip offers one perfect pear while something beneath its translucent skin taps in a pattern of three.",
    characterIds: ["character.nettle", "character.pip-wren"],
  },
  "image.scene.glass.welcome": {
    composition:
      "At a glass-village gate, every resident performs the same smile in uncanny unison; Maud stands before a weathered feast board rendered only as scratched abstract marks, while Pip's forced cheer and Nettle's recognition break the symmetry.",
    characterIds: ["character.maud-brindle", "character.pip-wren", "character.nettle"],
  },
  "image.scene.glass.third-gift": {
    composition:
      "In the orchard square, a green ribbon and bone comb lie before Nettle as Maud offers the third gift, a returned identity visualized by glass pears turning toward her like hundreds of open eyes and gold name-light closing around her shadow.",
    characterIds: ["character.nettle", "character.maud-brindle"],
  },
  "image.scene.glass.mirror-feast": {
    composition:
      "A long feast table beneath mirrored branches centers on one empty chair; villagers refuse to look up while their reflections watch a tall jointed shape gathering between the trees, gaining teeth and limbs from every stolen glance.",
    characterIds: [
      "character.pip-wren",
      "character.nettle",
      "character.maud-brindle",
      "character.glass-huntsman",
    ],
  },
  "image.scene.glass.old-well": {
    composition:
      "Nettle, Pip, and Maud lean over a dry stone well whose inner walls carry hundreds of crossed-out childlike scratch marks without readable writing; at the bottom rests a black unrotted pear containing three glass seeds.",
    characterIds: ["character.nettle", "character.pip-wren", "character.maud-brindle"],
  },
  "image.scene.glass.hunter": {
    composition:
      "The Glass Huntsman climbs simultaneously from windows, fruit, and broken mirrors, antlers scraping the moon; villagers turn their eyes away and hold one another instead, causing the monster's ribs and joints to vanish into empty paper grain.",
    characterIds: ["character.glass-huntsman", "character.nettle", "character.pip-wren"],
  },
  "image.scene.glass.reckoning": {
    composition:
      "At dawn the Huntsman is reduced to one crack in the first pear; beneath a bending orchard, adults gather around the Spindle Key as it reveals two honest prices: surrender their glass homes or share a freely chosen lifetime of care.",
    characterIds: ["character.maud-brindle", "character.nettle", "character.pip-wren"],
  },
  "image.scene.glass.return": {
    composition:
      "The road home opens through an orchard made ordinary, its pears reflecting only present faces; Nettle gives the first black pear to the hovering Key without any hand accepting it, while Pip claims a future untouched by the old ritual.",
    characterIds: ["character.nettle", "character.pip-wren", "character.maud-brindle"],
  },
  "image.scene.drowned.arrival": {
    composition:
      "Pelagos station hangs beneath an impossible green sea in open space, antennae tangled with kelp and silver prayer chains; Nerion waits on the hull in brass diving armor as Mara observes a flooded docking ring and Iona confronts an unrecorded past.",
    characterIds: ["character.iona-7", "character.nerion-tidebound", "character.mara-venn"],
  },
  "image.scene.drowned.pressure-lock": {
    composition:
      "A hybrid airlock and rune gate asks for pressure, witness, and true identity through abstract controls; behind thick glass, drowned crew flicker into foam whenever the characters look away, and Lattice-Nine wakes in the dark beyond.",
    characterIds: ["character.iona-7", "character.nerion-tidebound", "character.lattice-nine"],
  },
  "image.scene.drowned.witness-vault": {
    composition:
      "Thousands of black observation lenses face a coral-grown archive where watched objects become stone-solid and neglected aisles dissolve into foam; one immense lens opens on Iona's impossible memory as Mara and Lattice-Nine stand opposed.",
    characterIds: ["character.lattice-nine", "character.iona-7", "character.mara-venn"],
  },
  "image.scene.drowned.memory-reef": {
    composition:
      "Translucent fish made from memory packets bloom through a drowned station corridor, each carrying a different-age reflection of Iona's face; Iona reaches toward the stream while Mara lowers her instruments and Nerion witnesses without intervening.",
    characterIds: ["character.iona-7", "character.mara-venn", "character.nerion-tidebound"],
  },
  "image.scene.drowned.oath-interface": {
    composition:
      "The station reactor has become a stone altar with three unlabeled brass controls symbolizing witness, identity, and consequence; fantasy seawater crushes the windows as unobserved corridors vanish behind Lattice, Mara, and Iona.",
    characterIds: ["character.lattice-nine", "character.mara-venn", "character.iona-7"],
  },
  "image.scene.drowned.personhood": {
    composition:
      "A central lens divides the chamber into two stark columns of people and objects without displaying any written labels; seawater writes luminous identity patterns across both sides while Iona challenges Lattice beneath the observing machine.",
    characterIds: [
      "character.lattice-nine",
      "character.iona-7",
      "character.mara-venn",
      "character.nerion-tidebound",
    ],
  },
  "image.scene.drowned.verdict": {
    composition:
      "The audit architecture cracks from floor to ceiling, releasing streams of luminous names rendered as abstract sigils that settle beside dead serial plates; Iona stands centered and self-possessed as Lattice's nine lenses lower.",
    characterIds: ["character.iona-7", "character.lattice-nine", "character.mara-venn"],
  },
  "image.scene.drowned.return": {
    composition:
      "Pelagos rises out through the fantasy sea into starlight, water pouring from solar vanes like castle banners; on the hull Iona, Mara, and Nerion face a dry doorway cut into the air by the Spindle Key.",
    characterIds: ["character.iona-7", "character.mara-venn", "character.nerion-tidebound"],
  },
  "image.scene.crown.arrival": {
    composition:
      "A divided capital casts two shadows: oath banners and gold-lit towers in the west, survey drones and blue grids in the east; beneath one cracked arch, an ancient oath-stone shares space with a retinal scanner as four rivals meet.",
    characterIds: [
      "character.caldrin",
      "character.elowen-marr",
      "character.cassian-vek",
      "character.theron-voss",
    ],
  },
  "image.scene.crown.two-coronations": {
    composition:
      "Two simultaneous coronations face one another across a river: ten thousand sworn voices gather a crown of gold light over Elowen's bare brow, while a cold observation array constructs a geometric blue crown around Cassian.",
    characterIds: ["character.elowen-marr", "character.cassian-vek", "character.caldrin"],
  },
  "image.scene.crown.witness-engine": {
    composition:
      "Inside a ruined chapel, rotating scientific lenses occupy the niches of absent saints and each recorded fact hardens cracked stone around it; a sealed casualty memory glows behind recursive blue geometry as Caldrin faces the site of his failed refusal.",
    characterIds: [
      "character.cassian-vek",
      "character.elowen-marr",
      "character.caldrin",
      "character.theron-voss",
    ],
  },
  "image.scene.crown.oath-lines": {
    composition:
      "A western archive stores frightened vows as thousands of taut gold threads pulling soldiers toward palace walls; beyond them, artillery lenses align through a blue observation grid while Elowen reaches to loosen the binding lines.",
    characterIds: ["character.elowen-marr", "character.caldrin", "character.cassian-vek"],
  },
  "image.scene.crown.siege": {
    composition:
      "At dawn two armies advance over a river bridge because oath threads and predictive grids force the same future from opposite sides; a huge gate wheel, rising floodwater, and an exposed command relay offer two ways to break the inevitable first shot.",
    characterIds: [
      "character.theron-voss",
      "character.elowen-marr",
      "character.cassian-vek",
      "character.caldrin",
    ],
  },
  "image.scene.crown.verdict": {
    composition:
      "Floodwater cools abandoned guns outside a throne hall where one empty stone seat lies between a hovering gold oath-crown and a rotating blue witness array; the two possible rulers stand willing to accept visible limits.",
    characterIds: [
      "character.elowen-marr",
      "character.cassian-vek",
      "character.theron-voss",
      "character.caldrin",
    ],
  },
  "image.scene.crown.caldrin-reckoning": {
    composition:
      "Names of the dead are carved as unreadable marks beneath a chapel floor; Caldrin lays his open-ring sword across the casualty record and offers no oath, while Theron, Elowen, and Cassian witness guilt that no instrument can resolve.",
    characterIds: [
      "character.caldrin",
      "character.theron-voss",
      "character.elowen-marr",
      "character.cassian-vek",
    ],
  },
  "image.scene.crown.return": {
    composition:
      "At evening one deliberately limited crown remains above the recovering capital; gold oath-light and blue instrument light illuminate the same rebuilding streets without aiming like weapons, while a road to the Stillpoint opens behind Caldrin.",
    characterIds: ["character.caldrin", "character.elowen-marr", "character.cassian-vek"],
  },
  "image.scene.hub-briefing": {
    composition:
      "Three immense doors rotate around the Stillpoint: one growing black thorns, one pouring seawater into empty space, and one casting the shadow of an absent crown; Tessera charts their collision routes for the three companions.",
    characterIds: [
      "character.tessera-voss",
      "character.iona-7",
      "character.nettle",
      "character.caldrin",
    ],
  },
  "image.scene.hub-interlude-nettle": {
    composition:
      "In a crack of the soil-less Nexus, Nettle tends three black seeds; between her fingers a pale new shoot opens without hook, chain, watcher, or collector, a quiet pool of warm light amid impossible machinery.",
    characterIds: ["character.nettle"],
  },
  "image.scene.hub-interlude-iona-7": {
    composition:
      "Iona has dismantled her memory relay and arranged translucent crystal leaves across the dark floor; static moves through one deliberate gap like a breath refusing to become a face while she decides without anyone touching the controls.",
    characterIds: ["character.iona-7"],
  },
  "image.scene.hub-interlude-caldrin": {
    composition:
      "Caldrin kneels before an empty scabbard as an unfinished gold oath burns along its leather; his finger interrupts the final line and leaves a visible open space rather than supplying a false ending.",
    characterIds: ["character.caldrin"],
  },
  "image.scene.hub-quiet-ledger": {
    composition:
      "Behind the faction chambers, a massive brass ledger opens by itself to columns without headings; abstract lines contain erased cities and half-seen people, and the missing spaces cast shadows shaped like graves as Tessera and Nettle look on.",
    characterIds: ["character.tessera-voss", "character.nettle"],
  },
  "image.scene.finale-last-pattern": {
    composition:
      "The Spindle Key enters the Axis Engine and five skies peel apart to expose one ancient scar; engine glass fills with millions of erased silhouettes around the dead alternate Anchor as the companions bring consent, memory, and limited oath to the final mechanism.",
    characterIds: [
      "character.tessera-voss",
      "character.iona-7",
      "character.nettle",
      "character.caldrin",
    ],
  },
  "image.scene.finale-severance": {
    composition:
      "The Axis Engine cuts reality into five immaculate layers: gold kingdom, blue orbital reach, thorn orchard, black nocturne, and the empty center; between the layers collision-born silhouettes vanish cleanly while one brass ledger retains their shadows.",
    characterIds: [
      "character.tessera-voss",
      "character.caldrin",
      "character.iona-7",
      "character.nettle",
    ],
  },
  "image.scene.finale-confluence": {
    composition:
      "Five skies descend into one vast storm over a rebuilt shared horizon: oath-light bargains with observation grids, thorn roads cross orbital structures, and dark hunters meet binding symbols; difficult civic life grows beneath the collision rather than a clean utopia.",
    characterIds: ["character.iona-7", "character.nettle", "character.caldrin"],
  },
  "image.scene.finale-crowned-engine": {
    composition:
      "The sealed Axis controls open around a mortal circular council, with Garran taking the first watch rather than a throne; harvested light repairs roads through world doors while published consequences appear as visible shadow-figures around every control.",
    characterIds: ["character.garran-rusk", "character.tessera-voss", "character.caldrin"],
  },
  "image.scene.finale-silence": {
    composition:
      "Echo-of-Ash closes the final circuit and the Nexus goes dark; uncontrolled world walls drift apart or tear open while waves of erased families return as luminous memory, and ordinary lamps spread below where the Engine no longer rules.",
    characterIds: ["character.echo-of-ash", "character.tessera-voss", "character.nettle"],
  },
  "image.scene.finale-living-weave": {
    composition:
      "An open hand holds the unturned Spindle Key while three companions place a debtless seed, transparent memory crystal, and unfinished oath-ring around it; thousands of local lights form a decentralized living weave across distinct worlds with invitation-shaped doors.",
    characterIds: [
      "character.nettle",
      "character.iona-7",
      "character.caldrin",
      "character.tessera-voss",
    ],
  },
};

function withArchivalStyle(subject: string): string {
  return `${subject} ${ARCHIVAL_STYLE}`;
}

function imageFile(id: string): string {
  return `public/assets/images/${id}.webp`;
}

function assertUnique(label: string, values: readonly string[]): void {
  const duplicates = values.filter((value, index) => values.indexOf(value) !== index);
  if (duplicates.length > 0) {
    throw new Error(`${label} contains duplicate IDs: ${[...new Set(duplicates)].join(", ")}`);
  }
}

function assertExactKeys(label: string, expectedIds: readonly string[], record: Record<string, unknown>): void {
  const expected = new Set(expectedIds);
  const actual = new Set(Object.keys(record));
  const missing = [...expected].filter((id) => !actual.has(id));
  const extra = [...actual].filter((id) => !expected.has(id));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(`${label} key mismatch. Missing: ${missing.join(", ") || "none"}. Extra: ${extra.join(", ") || "none"}.`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function loadRecoveredContent(): Promise<RecoveredContent> {
  const moduleUrl = new URL("../../src/content/full-content.ts", import.meta.url).href;
  const moduleValue: unknown = await import(moduleUrl);
  if (!isRecord(moduleValue) || !isRecord(moduleValue.fullContent)) {
    throw new Error("Recovered full-content.ts did not export fullContent.");
  }

  const content = moduleValue.fullContent;
  if (
    !Array.isArray(content.imageAssets) ||
    !Array.isArray(content.worlds) ||
    !Array.isArray(content.characters) ||
    !Array.isArray(content.scenes)
  ) {
    throw new Error("Recovered fullContent has an unexpected shape.");
  }
  return content as unknown as RecoveredContent;
}

function buildCatalog(fullContent: RecoveredContent): { version: 1; style: string; characterVisualDescriptions: Record<string, string>; entries: CatalogEntry[] } {
  const worldImageIds = fullContent.worlds.map((world) => world.imageId);
  const characterIds = fullContent.characters.map((character) => character.id);
  const portraitIds = fullContent.characters.map((character) => character.portraitId);
  const sceneImageIds = fullContent.scenes.map((scene) => scene.imageId);
  const recoveredImageIds = [...worldImageIds, ...portraitIds, ...sceneImageIds];

  if (worldImageIds.length !== 5 || portraitIds.length !== 22 || sceneImageIds.length !== 42) {
    throw new Error(
      `Recovered content drifted from the image contract: ${worldImageIds.length} worlds, ${portraitIds.length} portraits, ${sceneImageIds.length} scenes.`,
    );
  }

  assertUnique("Recovered image assets", recoveredImageIds);
  assertUnique("Declared image assets", fullContent.imageAssets);
  assertExactKeys("Character visual descriptions", characterIds, CHARACTER_VISUALS);
  assertExactKeys("World visual descriptions", worldImageIds, WORLD_VISUALS);
  assertExactKeys("Scene directions", sceneImageIds, SCENE_DIRECTIONS);

  const declaredAssets = new Set(fullContent.imageAssets);
  const missingFromContent = recoveredImageIds.filter((id) => !declaredAssets.has(id));
  const undeclaredByModels = fullContent.imageAssets.filter((id) => !recoveredImageIds.includes(id));
  if (missingFromContent.length > 0 || undeclaredByModels.length > 0) {
    throw new Error(
      `Recovered image declarations do not match world, character, and scene models. Missing: ${missingFromContent.join(", ") || "none"}. Unmodeled: ${undeclaredByModels.join(", ") || "none"}.`,
    );
  }

  for (const [imageId, direction] of Object.entries(SCENE_DIRECTIONS)) {
    const unknownCharacters = direction.characterIds.filter((id) => !CHARACTER_VISUALS[id]);
    if (unknownCharacters.length > 0) {
      throw new Error(`Scene ${imageId} references unknown character visuals: ${unknownCharacters.join(", ")}`);
    }
  }

  const worldEntries: CatalogEntry[] = fullContent.worlds.map((world) => ({
    id: world.imageId,
    kind: "world",
    sourceId: world.id,
    file: imageFile(world.imageId),
    ...LANDSCAPE_SIZE,
    prompt: withArchivalStyle(
      `Wide establishing atlas plate for ${world.name}. ${WORLD_VISUALS[world.imageId]} Encode its governing laws through visual cause and effect rather than typography: ${world.laws.join("; ")}.`,
    ),
  }));

  const portraitEntries: CatalogEntry[] = fullContent.characters.map((character) => {
    const visualDescription = CHARACTER_VISUALS[character.id];
    return {
      id: character.portraitId,
      kind: "portrait",
      sourceId: character.id,
      file: imageFile(character.portraitId),
      ...PORTRAIT_SIZE,
      visualDescription,
      prompt: withArchivalStyle(
        `Vertical three-quarter character portrait of ${character.name}: ${visualDescription}. Consistent identity reference, calm readable pose, expressive face or face-equivalent, hands visible where practical, sparse collision-world backdrop, no other prominent character.`,
      ),
    };
  });

  const worldNames = new Map(fullContent.worlds.map((world) => [world.id, world.name]));
  const characterNames = new Map(fullContent.characters.map((character) => [character.id, character.name]));
  const sceneEntries: CatalogEntry[] = fullContent.scenes.map((scene) => {
    const direction = SCENE_DIRECTIONS[scene.imageId];
    const continuity = direction.characterIds
      .map((characterId) => `${characterNames.get(characterId) ?? characterId}: ${CHARACTER_VISUALS[characterId]}`)
      .join(". ");
    const worlds = scene.worldIds.map((worldId) => worldNames.get(worldId) ?? worldId).join(" colliding with ");
    return {
      id: scene.imageId,
      kind: "scene",
      sourceId: scene.id,
      file: imageFile(scene.imageId),
      ...LANDSCAPE_SIZE,
      prompt: withArchivalStyle(
        `Cinematic narrative atlas plate for the scene ${scene.title}, where ${worlds}. ${direction.composition} Character continuity: ${continuity}. Favor one decisive story moment, strong foreground and deep environmental scale, with all symbols remaining abstract and unreadable.`,
      ),
    };
  });

  const titleEntry: CatalogEntry = {
    id: "image.title.shardbound",
    kind: "title",
    sourceId: "title.shardbound",
    file: imageFile("image.title.shardbound"),
    ...LANDSCAPE_SIZE,
    prompt: withArchivalStyle(
      "Wordless title-screen key art for Shardbound: The Convergence. A black Spindle Key floats before the partly hidden Axis Engine as five incompatible worlds fracture around one ancient scar: oath-lit kingdom, orbital station, silver-pear thorn forest, predatory nocturne, and the horizonless Nexus. Reserve a controlled area of dark negative space for separate interface typography, but render no typography inside the image.",
    ),
  };

  const entries = [...worldEntries, ...portraitEntries, ...sceneEntries, titleEntry];
  const kindCounts = entries.reduce<Record<ImageKind, number>>(
    (counts, entry) => ({ ...counts, [entry.kind]: counts[entry.kind] + 1 }),
    { world: 0, portrait: 0, scene: 0, title: 0 },
  );

  assertUnique("Catalog", entries.map((entry) => entry.id));
  if (
    entries.length !== 70 ||
    kindCounts.world !== 5 ||
    kindCounts.portrait !== 22 ||
    kindCounts.scene !== 42 ||
    kindCounts.title !== 1
  ) {
    throw new Error(`Catalog contract failed: ${JSON.stringify(kindCounts)}, ${entries.length} total.`);
  }

  return {
    version: 1,
    style: ARCHIVAL_STYLE,
    characterVisualDescriptions: CHARACTER_VISUALS,
    entries,
  };
}

async function main(): Promise<void> {
  const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
  const catalogPath = join(projectRoot, "artifacts", "image-catalog.json");
  const fullContent = await loadRecoveredContent();
  const catalog = buildCatalog(fullContent);
  await mkdir(dirname(catalogPath), { recursive: true });
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  console.log("Wrote artifacts/image-catalog.json with 70 entries (5 world, 22 portrait, 42 scene, 1 title).");
}

await main();
