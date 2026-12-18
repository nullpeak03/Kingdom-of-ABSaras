import type { KingdomId, TerrainKind, WeatherKind } from './conquestTypes';

export interface RelicCodexLore {
  origin: string;
  material: string;
  paragraphs: string[];
  inscription: string;
  scribeNote: string;
}

export interface KingdomCodexLore {
  id: KingdomId;
  motto: string;
  climate: string;
  signatureForce: string;
  scoutRumor: string;
  origins: string;
  culture: string;
  rulerDossier: string;
  scribeQuote: string;
}

export interface WeatherInfo {
  id: WeatherKind;
  label: string;
  shortLabel: string;
  effect: string;
  /** Horizontal acceleration applied to flying arrows (px/s^2). */
  windAccelX: number;
  /** Multiplier on archer acquisition range. */
  archerRangeMult: number;
  /** Multiplier on King stamina regeneration. */
  staminaRegenMult: number;
}

export const WEATHER_INFO: Record<WeatherKind, WeatherInfo> = {
  clear: {
    id: 'clear',
    label: 'Clear Skies',
    shortLabel: 'Clear',
    effect: 'Balanced visibility and steady wind.',
    windAccelX: 0,
    archerRangeMult: 1,
    staminaRegenMult: 1,
  },
  wind_east: {
    id: 'wind_east',
    label: 'Eastward Gale',
    shortLabel: 'Tailwind',
    effect: 'Carries ABSaras arrows farther; slows rival volleys.',
    windAccelX: 190,
    archerRangeMult: 1.05,
    staminaRegenMult: 1,
  },
  wind_west: {
    id: 'wind_west',
    label: 'Westward Headwind',
    shortLabel: 'Headwind',
    effect: 'Pushes against ABSaras arrows; boosts rival volleys.',
    windAccelX: -190,
    archerRangeMult: 1.0,
    staminaRegenMult: 0.96,
  },
  sandstorm: {
    id: 'sandstorm',
    label: 'Desert Sandstorm',
    shortLabel: 'Sandstorm',
    effect: 'Choking dust cuts archer range by 26% and drags arrows.',
    windAccelX: -140,
    archerRangeMult: 0.74,
    staminaRegenMult: 0.86,
  },
  dusk_rain: {
    id: 'dusk_rain',
    label: 'Twilight Squall',
    shortLabel: 'Rain',
    effect: 'Cool rain keeps stamina steady; slick footing softens range (-12%).',
    windAccelX: -65,
    archerRangeMult: 0.88,
    staminaRegenMult: 1.08,
  },
  scorching: {
    id: 'scorching',
    label: 'Scorching Sun',
    shortLabel: 'Scorching',
    effect: 'Blistering glare slows stamina recovery by 22%.',
    windAccelX: 0,
    archerRangeMult: 1,
    staminaRegenMult: 0.78,
  },
};

export const TERRAIN_LABELS: Record<TerrainKind, string> = {
  oasis: 'Palm Oasis & Dunes',
  coast: 'Turquoise Strait',
  mountain: 'Highland Crags',
  foundry: 'Ash & Copper Ridge',
  steppe: 'Northern Steppe Pass',
  imperial: 'Imperial Causeway',
  desert_ruin: 'Saffron Adobe Dunes',
  garden: 'Cypress & Rose Valley',
  snow: 'Frostpeak Pass',
};

export const RELIC_CODEX_LORE: Record<string, RelicCodexLore> = {
  r_s1_1: {
    origin: 'Lower Floodgate Vaults, Stage 1',
    material: 'Hammered brass & smoked mica',
    paragraphs: [
      'Before the Grand Vizier flooded the deep cells, an hereditary guild of lock-keepers patrolled the cistern channels beneath ABSaras day and night. Their hooded lamps were engineered to resist sudden drafts from the mountain aqueducts without betraying an open flame.',
      'Scorch rings along the inner chimney show this lamp burned for decades through drought and monsoon alike. Its handle bears the notched tally of forty-two consecutive spring floods safely diverted beneath the citadel walls.',
    ],
    inscription: '“Tend the unseen stone, and the high dome shall never tremble.”',
    scribeNote: 'Recovered intact by the returning heir; its wick still carries the scent of sesame oil.',
  },
  r_s1_2: {
    origin: 'Crumbling Span Alcove, Stage 1',
    material: 'Badakhshan lapis lazuli in gold bezel',
    paragraphs: [
      'Carved for the First Dynasty chamberlains, the Lapis Signet authenticated every courier descending from the throne room into the treasury sub-levels. A single wax impression opened three iron portcullises without a spoken word.',
      'During the night of the coup, a loyal steward tossed the ring onto a high cornice rather than surrender it to the Vizier’s turnkeys. Its blue face remains free of cracks, though faint soot clings to the lion-and-sun intaglio.',
    ],
    inscription: '“By seal and oath, no usurper walks the inner vault.”',
    scribeNote: 'Soldiers of the palace guard still kiss the ring’s impression before marching on campaign.',
  },
  r_s1_3: {
    origin: 'Cistern Watch Fracture, Stage 1',
    material: 'Engraved bronze & silver wire',
    paragraphs: [
      'Master masons of the Second Dynasty used twin-arc compasses to span sixty-foot underground reservoirs without a single wooden centering beam. Every graduation along its limb reflects a ratio copied from older star-tables.',
      'The hairline mortar seam hiding this alcove was sealed from the inside when the guild completed the final keystone, preserving the instrument in dry darkness for nearly three hundred years.',
    ],
    inscription: '“Measure twice by lantern light; earth forgives no haste.”',
    scribeNote: 'Studied closely by the royal siege engineers now drafting our catapult torsion frames.',
  },
  r_s2_1: {
    origin: 'Mosaic Vault Perch, Stage 2',
    material: 'Tin-glazed earthenware & cobalt-turquoise frit',
    paragraphs: [
      'Poured during the annual Feast of Banners, the Turquoise Chalice passed from the Sultan’s hand to envoys from Yazd, Hormuz, and Kerman as a public pledge that desert trade roads would remain unmolested through winter.',
      'Its rim was deliberately left unguilded so the drinker tasted cool clay rather than bullion—a reminder that every caravan crosses the same dust regardless of rank or tribute.',
    ],
    inscription: '“Salt shared beneath the colonnade outlives sharpened bronze.”',
    scribeNote: 'Returned to the war council table to remind our generals why the realm must be unified, not ruined.',
  },
  r_s2_2: {
    origin: 'Twin Locks Secret Chamber, Stage 2',
    material: 'Banded agate cylinder',
    paragraphs: [
      'Rolled firmly across wet river clay, this cylinder seal printed the complete roster order of the colonnade sentinels, complete with crescent moon marks indicating which officer held the counterweight keys on each watch.',
      'Historians once assumed the seal had been smashed during the Second Dynasty succession crisis. Instead, an unknown captain bricked it into the gallery wall with a clay list of loyalists’ names.',
    ],
    inscription: '“Wakeful eyes keep the steel gate light upon its hinges.”',
    scribeNote: 'Several family crests carved into the agate match volunteers serving in today’s shieldbearer levy.',
  },
  r_s2_3: {
    origin: 'Guarded Shaft Ledge, Stage 2',
    material: 'Treated gazelle vellum & iron-gall ink',
    paragraphs: [
      'Stitched inside a slender brass tube, this star map charts seventy-four seasonal wells, salt-flat crossings, and sheltered wadis stretching from the western riverlands of ABSaras clear to the eastern escarpment of Kerman.',
      'Ordinary merchant maps mark only oasis tolls. This royal copy notes hidden winter cisterns big enough to water four hundred horses unseen by highland scouts—information worth a full regiment during a dry-season march.',
    ],
    inscription: '“He who knows the buried spring arrives before the trumpet sounds.”',
    scribeNote: 'Mounted beneath waxed linen in our quartermaster’s tent; supply marches now shave two days off desert crossings.',
  },
  r_s3_1: {
    origin: 'Aqueduct Terrace, Stage 3',
    material: 'Repoussé electrum & carved nephrite',
    paragraphs: [
      'Inspired by the mythic winged Simurgh of the high peaks, this plume brooch fastened the cloaks of royal dispatch riders who carried sealed orders down the terraced gardens at full sprint.',
      'Each overlapping feather was chased separately with a bone stylus and pinned with a hair-thin gold rivet so the brooch fluttered softly whenever its wearer ran past the hanging cedar screens.',
    ],
    inscription: '“Swift as mountain wind, quiet as cypress shadow.”',
    scribeNote: 'The brooch is now pinned above the standard-bearer’s pennant whenever Savaran cavalry take the field.',
  },
  r_s3_2: {
    origin: 'Cypress Chimney Crown, Stage 3',
    material: 'Speculum bronze & ivory handle',
    paragraphs: [
      'To spare the palace’s shaded waterwalks from oily torch smoke, Third Dynasty gardeners mounted polished bronze mirrors at the tops of narrow vertical chimneys, bouncing dawn and lantern light straight down onto the fern beds.',
      'Balanced on a twin-ball pivot, this hand-sized mirror survived centuries of damp mist without losing its silvered reflection—so clear you can count the mortar courses fifty feet below.',
    ],
    inscription: '“Borrow one ray from heaven and the deepest well shall bloom.”',
    scribeNote: 'Outriders use its twin in daylight to flash coded semaphore mirrors between desert ridgelines.',
  },
  r_s3_3: {
    origin: 'Pavilion of Mist, Stage 3',
    material: 'Champlevé emerald enamel & filigree gold',
    paragraphs: [
      'Worn by the princess on the evening before the Grand Vizier’s betrayal, the Emerald Lotus Clasp held eight interlocking petals symbolizing the eight founding cisterns of ABSaras.',
      'Torn free during her hasty escort toward the upper sanctum, the clasp slipped behind a loose sandstone block near the pavilion basin—a silent trail left for anyone daring enough to climb after her.',
    ],
    inscription: '“Though walled from the sun, the root remembers the garden.”',
    scribeNote: 'Restored to the royal vault at the princess’s request as an emblem of endurance.',
  },
  r_s4_1: {
    origin: 'Crucible Bridge, Stage 4',
    material: 'Fossilized cedar resin & copper wire',
    paragraphs: [
      'Unearthed when miners first cut into the volcanic basalt beneath ABSaras, this fist-sized nodule of ancient amber traps flecks of metallic pyrite that catch furnace light like glowing coals.',
      'Foundry apprentices whispered that the stone warned of cracked crucibles by warming in the palm before molten bronze spilled. Even now, held near a hearth, it retains warmth far longer than ordinary stone.',
    ],
    inscription: '“In fire all dross separates from the true vein.”',
    scribeNote: 'Displayed beside the master smelter’s anvil inside the Citadel Armory.',
  },
  r_s4_2: {
    origin: 'Anvil Vault, Stage 4',
    material: 'Crucible-watered wootz steel & walnut',
    paragraphs: [
      'Quenched nine times in chilled cedar oil and etched with pomegranate vinegar, the Damascene Khanjar reveals flowing bands of pale silver and dark charcoal across its double-curved blade.',
      'Only master smiths admitted to the Fourth Dynasty anvil guild were permitted to forge this pattern. The Brass Warden kept it locked above his counterweight lift as proof that no rival foundry could rival ABSaras steel.',
    ],
    inscription: '“Bend without breaking; strike without hesitation.”',
    scribeNote: 'Its metallurgical balance inspired the reinforced edge-tempering used on our newly forged cavalry lances.',
  },
  r_s4_3: {
    origin: 'Chain Shaft Alcove, Stage 4',
    material: 'Spun bell-bronze & leather binding',
    paragraphs: [
      'When the eastern beacon towers fell shrouded in dust, a single blast from the Foundry Warhorn carried three leagues across the rocky valley, rattling shutters and calling every reserve company to the parapet.',
      'Its coiled bell is tuned to a low, resonant fifth that cuts cleanly through wind, clashing iron, and the thunder of tumbling siege stones without straining the hornblower’s lungs.',
    ],
    inscription: '“One breath calls the scattered host to a single banner.”',
    scribeNote: 'Carried at the King’s own saddle; its voice now signals every battle-field rally.',
  },
  r_s5_obs_1: {
    origin: 'Prism Chimney, Stage 5',
    material: 'Burnished brass & crushed Badakhshan lapis',
    paragraphs: [
      'Lowered by counterweighted chains into the domed pit beneath the upper citadel, this nested astrolabe allowed the royal mathematicians to track twilight alignments even when desert dust blotted out the horizon.',
      'Its delicate pointers still swing smoothly on oiled agate bearings. When the Vizier imprisoned the chief astronomer, he pried the disc from its stand so no eclipse prediction could stir unrest among the city wards.',
    ],
    inscription: '“Hidden beneath stone, the heavens still keep their quiet covenant.”',
    scribeNote: 'Returned to the Royal Observatory desk; our navigators swear its meridian rings are exact to the degree.',
  },
  r_s5_obs_2: {
    origin: 'Eclipse Gallery, Stage 5',
    material: 'Hand-ground quartz crystal & gilded bronze bezel',
    paragraphs: [
      'Mounted along the upper arc of the observatory, a score of these quartz lenses caught stray rays from the roof oculus and braided them into focused beams that warmed the brass orrery springs.',
      'A careless guard cracked its flanking masonry while chasing a captive scribe, unknowingly hiding the lens behind loose limestone until a clean blade opened the alcove again.',
    ],
    inscription: '“Gather scattered light and no lock remains unbroken.”',
    scribeNote: 'Signal engineers study its curvature to extend daylight heliograph relays across the eastern dunes.',
  },
  r_s6_aq_1: {
    origin: 'Tailwind Span, Stage 6',
    material: 'Pierced gilt brass & hawk-quill vane',
    paragraphs: [
      'High above the dry river gorge, wind gusts whip across the stone arches of ABSaras’s outer aqueduct strong enough to unseat a careless rider. Aqueduct wardens mounted compasses like this at every pier to gauge safe crossings.',
      'A tiny bell suspended beneath the dial chimes thrice whenever a westward gale swells, warning caravan messengers to grip the parapet chains before the sandwall strikes.',
    ],
    inscription: '“Lean with the gale and cross; fight the gale and fall.”',
    scribeNote: 'Carried by our archer captains during stormy sieges to measure crosswind drift.',
  },
  r_s6_aq_2: {
    origin: 'Bastion of Gusts, Stage 6',
    material: 'Lacquered cedar case & stamped beeswax',
    paragraphs: [
      'Royal dispatches bound for Yazd and Hormuz traveled inside watertight cedar cylinders strapped across the chests of the fastest runners. Even after months exposed to grit and rain, the inner parchment remains crisp.',
      'Inside lies an unsent truce proposal drafted by the late Sultan—proof that ABSaras once preferred shared caravan customs over endless border tribute.',
    ],
    inscription: '“Ink dries swiftly; an honest covenant endures a century.”',
    scribeNote: 'Read aloud to visiting envoys whenever peace terms are weighed on the war map.',
  },
  r_s7_ov_1: {
    origin: 'Twin Counterweights, Stage 7',
    material: 'Carved volcanic obsidian & hammered gold',
    paragraphs: [
      'Beneath the foundry’s deepest furnace sits the Obsidian Vault, where the Founding Era kings locked away forbidden ledgers and the crown’s emergency bullion. Only the Arbiter was permitted to wear this heavy signet.',
      'Warm to the touch even in cold air, its dark face reflects torchlight in sharp concentric rings like an eclipsed sun.',
    ],
    inscription: '“What enters the dark stone answers only to the rightful seal.”',
    scribeNote: 'Kept locked inside the royal strongbox; veterans refuse to touch it without leather gloves.',
  },
  r_s7_ov_2: {
    origin: 'Ember Grate Corridor, Stage 7',
    material: 'Blackened meteoric iron & uncut garnet',
    paragraphs: [
      'Forged before the first sandstone tower rose above ABSaras, this compact seal regulated the pressure baffles feeding the deep thermal grates. Every notch around its rim records a century the vault vents held steady.',
      'Recovered beside a scorched basalt wall, the garnet core still pulses with faint amber light whenever embers drift near.',
    ],
    inscription: '“Master the furnace below, or be ash upon the stair.”',
    scribeNote: 'Mounted above the Citadel Armory doors as a warning against pride.',
  },
  r_s5_1: {
    origin: 'Velvet Approach, Stage 8',
    material: 'Gilded brass with five engraved tympans',
    paragraphs: [
      'Calibrated for the exact latitude of the ABSaras observatory dome, the Royal Astrolabe predicted solstices, caravan departure windows, and the brief cool weeks when northern mountain passes opened free of snow.',
      'Interchangeable latitude plates engraved for Samarkand, Yazd, and Ctesiphon prove that the Golden Age Sultans regarded ABSaras not as an isolated fortress, but as the mathematical hub of the known world.',
    ],
    inscription: '“Read the turning spheres before you set the armies marching.”',
    scribeNote: 'Our campaign chroniclers now consult its plates to forecast dust storms and seasonal winds.',
  },
  r_s5_2: {
    origin: 'Shattered Antechamber, Stage 8',
    material: 'Pierced gold plate & carnelian core',
    paragraphs: [
      'Pinned to the silk standard of the unified host during the Golden Age, the Eight-Point Sun Star stood above every diplomatic pavilion from the turquoise strait to the great eastern river.',
      'When the Vizier claimed the throne, he ordered the emblem hidden behind masonry because its sight reminded veteran captains of the oath they had sworn to the rightful Sultan’s house.',
    ],
    inscription: '“Eight rays from one hearth; one kingdom from many roads.”',
    scribeNote: 'Raised anew above the royal keep the morning the princess walked free.',
  },
  r_s8_1: {
    origin: 'Hall of Pale Pillars, Stage 8',
    material: 'Carved translucent rock salt & brass',
    paragraphs: ['Cut from a single column of crystalline halite, this lantern diffused warm olive-oil light without casting blinding glare across wet catacomb stones.'],
    inscription: '“Walk light where salt remembers the sea.”',
    scribeNote: 'Recovered beside the lower brine sluice.',
  },
  r_s8_2: {
    origin: 'Crystal Ossuary, Stage 8',
    material: 'Tarnished silver & turquoise',
    paragraphs: ['Every caravan hauling salt out of ABSaras bore the impression of this seal on its ledger barrels.'],
    inscription: '“Measure fair, preserve the realm.”',
    scribeNote: 'Still shows grains of white mineral within its filigree.',
  },
  r_s9_1: {
    origin: 'The Silk Span, Stage 9',
    material: 'Engraved brass',
    paragraphs: ['Market wardens kept this folding scale strapped to their belt to weigh saffron, cardamom, and stamped silver coin on the spot.'],
    inscription: '“A true weight builds a lasting road.”',
    scribeNote: 'Returned to the Grand Bazaar guild hall.',
  },
  r_s9_2: {
    origin: 'The Spice Domes, Stage 9',
    material: 'Polished Baltic amber & copper',
    paragraphs: ['Pinned to the cloaks of rooftop watchmen who patrolled the awnings above the evening market.'],
    inscription: '“Guard the lantern line till dawn.”',
    scribeNote: 'Glows warmly beside brazier embers.',
  },
  r_s10_1: {
    origin: 'Glacier Parapet, Stage 10',
    material: 'Pale electrum & lapis',
    paragraphs: ['Designed to withstand freezing northern gusts, its engraved plates remained legible even when crusted with rime.'],
    inscription: '“Even beneath frost, the spheres keep faith.”',
    scribeNote: 'Prized by the Head Astronomer.',
  },
  r_s10_2: {
    origin: 'Belfry of Frost, Stage 10',
    material: 'Coiled bronze',
    paragraphs: ['A single breath into this horn signaled snow-pass caravans to shelter before whiteout squalls descended.'],
    inscription: '“Sound once for mist, twice for the storm.”',
    scribeNote: 'Hung beside the northern watchtower bell.',
  },
  r_s11_1: {
    origin: 'Cinder Gauntlet, Stage 11',
    material: 'Basalt-quenched steel & garnet',
    paragraphs: ['Carried by ziggurat guardians sworn to keep the ancient furnace stairways sealed against usurpers.'],
    inscription: '“Tempered by the fire beneath the throne.”',
    scribeNote: 'Its edge shows no notch despite centuries of heat.',
  },
  r_s11_2: {
    origin: 'The Ash Chasm, Stage 11',
    material: 'Speculum bronze & gold rim',
    paragraphs: ['Positioned along the obsidian bridge to catch and amplify the orange glow of the lower vents.'],
    inscription: '“Face the ember without turning.”',
    scribeNote: 'The last relic before the High Sanctum.',
  },
  r_s5_3: {
    origin: 'Dawn Sanctuary, Stage 12',
    material: 'Burnished gold & unheated rose garnet',
    paragraphs: [
      'Far lighter than the ceremonial turban-crown worn at state banquets, the Diadem of Dawn was shaped for a sovereign expected to fight beside the vanguard rather than linger behind silken curtains.',
      'Its twin rising arcs frame a single uncut garnet said to ignite like first light whenever the wearer turns east toward the desert horizon.',
    ],
    inscription: '“Not worn above the people, but carried ahead of them.”',
    scribeNote: 'The final treasure of the palace vaults—its recovery completes the chronicle of the Twelve Halls.',
  },
};

export const KINGDOM_CODEX_LORE: Record<KingdomId, KingdomCodexLore> = {
  absaras: {
    id: 'absaras',
    motto: 'From Buried Stone to Sovereign Dawn',
    climate: 'Temperate riverland & warm sandstone plateau',
    signatureForce: 'Disciplined Royal Infantry & Savaran Vanguard',
    scoutRumor: 'The ancestral seat of your crown, reclaimed from the Grand Vizier.',
    origins:
      'Founded where twin underground rivers emerge beneath a towering shelf of golden sandstone, ABSaras grew from a fortified cistern-keep into the jewel of the western marches. Five distinct dynasties stacked palace upon palace—from drowned floodgate vaults to the sunlit Dawn Sanctuary—leaving behind a fortress almost impossible to starve or breach.',
    culture:
      'Scholars, astronomers, and hydraulic architects rank beside master swordsmen inside the court of ABSaras. Turquoise-glazed colonnades echo with the pluck of the tar at dusk, while subterranean qanats feed hanging cedar gardens far above the parched flats below.',
    rulerDossier:
      'After ascending the five trapped halls alone and unsealing the throne from the Grand Vizier’s coup, the young sovereign of ABSaras stands at a crossroads. The citadel is free, yet six neighboring realms seized the chaos to claim the outer trade roads. Only strength of arms and steady governance can weld the frontier together once more.',
    scribeQuote: '“Cast down into the cistern, a prince rose as a king.” — Chronicler Bahram of the Inner Archive',
  },
  yazd: {
    id: 'yazd',
    motto: 'Every Wind Finds Its Tower',
    climate: 'Arid salt-desert & shifting dunes',
    signatureForce: 'Balanced Caravan Guard & Skirmish Archers',
    scoutRumor:
      'Caravan spies report Emir Darius collects double tolls at the central wells. His garrison is disciplined but thinly armored, making Yazd the natural gateway to the eastern provinces.',
    origins:
      'Built at the exact intersection of the north-south and east-west silk tracks, the Oasis of Yazd rose around ancient mud-brick windcatchers that pull cool desert night air deep into subterranean granaries. Whoever controls Yazd controls the price of grain, silk, and horses across the entire heartland.',
    culture:
      'Life in Yazd revolves around water-clocks and merchant ledgers. Towering ochre badgirs puncture the skyline like carved spears, casting sharp geometric shadows across domed bazaars where tongues from four empires are spoken before noon.',
    rulerDossier:
      'Emir Darius inherited the oasis from a line of shrewd caravan wardens. Preferring gold-weighed peace to reckless war, he only closed the road to ABSaras when the Grand Vizier promised him sole charter over the western salt trade. He fights bravely at his own gate, armed with a broad curved shamshir, though his oath melts quickly once his banner falls.',
    scribeQuote: '“Hold Yazd and you hold the reins of five realms.” — Imperial Road Register, Folio IV',
  },
  hormuz: {
    id: 'hormuz',
    motto: 'Salt, Sail, and Silver',
    climate: 'Humid coastal strait & evening squalls',
    signatureForce: 'Long-Range Corsair Archers & Sea-Wall Guard',
    scoutRumor:
      'Sailors whisper that Admiral Shirin’s bowmen rain arrows from the harbor causeway like monsoon hail. Bring heavy shieldbearers to soak their volleys before the gate.',
    origins:
      'Perched along a crescent of sun-bleached coral overlooking the turquoise strait, the Port of Hormuz commands every spice dhow, pearl skiff, and cedar galley sailing toward the southern seas. Its wealth once financed half the gilded domes of the interior.',
    culture:
      'Fragrant with cardamom, pitch, and sea spray, Hormuz stays awake long past midnight beneath swinging brass ship lanterns. Even its landward barracks follow naval discipline, counting watches by glass sand-timers and signaling orders with shrill boatswain pipes.',
    rulerDossier:
      'Admiral Shirin rose from navigator’s apprentice to supreme commander of the strait fleet without once losing a flagship to storm or pirate. Sharp-eyed and unsentimental, she distrusts inland kings until they prove they can weather her arrow storm and respect the sea-guild’s charters.',
    scribeQuote: '“At Hormuz, even the wind carries the scent of silver and cedar.” — Log of the Envoy Tariq',
  },
  alamut: {
    id: 'alamut',
    motto: 'Built Where the Eagle Nests',
    climate: 'Crisp mountain crags & sudden crosswinds',
    signatureForce: 'Swift Highland Skirmishers & Iron-Plated Foot',
    scoutRumor:
      'Mountaineers claim Master Rostam’s men can fight all afternoon without losing breath. Their ironworks feed the north, making Alamut a harsh climb but a vital prize.',
    origins:
      'Carved straight into a knife-edged ridge guarding the northern pass, the Fortress of Alamut began as a watch-post against steppe raiders. Over two centuries its wardens widened narrow goat-tracks into tiered curtain walls overlooking sheer limestone gorges.',
    culture:
      'Austere and fiercely self-reliant, the clans of Alamut prize forged iron, clear poetry, and silent discipline over velvet or gold. Every terrace holds a snow-melt cistern and a forge fueled by dwarf-oak charcoal, enabling the citadel to outlast winter sieges effortlessly.',
    rulerDossier:
      'Master Rostam is a scarred veteran of thirty border skirmishes who still drills alongside raw recruits at dawn. He despises court intrigue—having quietly severed ties with the Grand Vizier—and tests every claimant to the crown by steel alone before bending the knee.',
    scribeQuote: '“To knock upon Alamut’s door, first learn to stand upon the wind.” — Northern Watch Annals',
  },
  kerman: {
    id: 'kerman',
    motto: 'Hammered in Copper, Bound in Iron',
    climate: 'Soot-hazed ridge & scorching midday heat',
    signatureForce: 'Dense Shieldbearer Walls & Heavy Siege Craft',
    scoutRumor:
      'Fugitive smiths warn of endless copper mines and towering iron shield-walls. Capturing Kerman breaks their ore monopoly and yields the blueprints for Siege Catapults.',
    origins:
      'Long before kings raised sandstone arches, miners hammered copper veins out of Kerman’s rust-red escarpment. Deeper shafts later struck rich seams of specular iron ore, turning the smoky valley into the premier arsenal of the eastern world.',
    culture:
      'The rhythmic clang of trip-hammers serves as Kerman’s heartbeat from sunrise to dusk. Guildmasters wear leather aprons stitched with bronze rank-rings, and their torsion engineers are guarded like state secrets for their mastery of counterweighted siege engines.',
    rulerDossier:
      'Warden Kaveh was once a master blacksmith who forged his own tower shield during a peasant uprising and never put it down. Stubborn as cold-rolled iron, he leads from the very center of his shield wall—yet respects any conqueror who honors the miners’ wages and rebuilds the breached smelters.',
    scribeQuote: '“An army without Kerman iron marches with wooden teeth.” — Quartermaster’s Treatise',
  },
  samarkand: {
    id: 'samarkand',
    motto: 'Thunder Across the Lapis Plain',
    climate: 'High steppe breeze & wide golden skies',
    signatureForce: 'Armored Savaran Cavalry & Mounted Outriders',
    scoutRumor:
      'Border patrols barely escaped the hoofbeats of Khan Farhad’s lancers. Hold firm with shieldbearers to blunt their charge; claim Samarkand to recruit Savaran Cavalry of your own.',
    origins:
      'Crowned by shimmering azure tilework at the mouth of the northern steppe pass, the Citadel of Samarkand bridges nomadic horse-lords and settled master artisans. Its wide parade avenues were laid out so six regiments of armored cavalry can ride abreast from the gate.',
    culture:
      'Samarkand dazzles every traveler with cobalt madrassas, fragrant melon markets, and vast royal stables where prized Nisean chargers are trained to turn on a coin at full gallop. Even its battle banners are woven from heavy dyed silk embroidered with silver crescents.',
    rulerDossier:
      'Khan Farhad rides at the tip of the Savaran wedge, his gilded lance pennant visible a mile across the dust. Proud of his lineage and enamored of chivalric spectacle, he treats every siege as an immortal ballad—and demands to face a worthy adversary blade to blade before swearing fealty.',
    scribeQuote: '“First you hear the ground tremble; only then do you see the banners of Samarkand.” — Chronicle of the Steppe',
  },
  shiraz: {
    id: 'shiraz',
    motto: 'Bloom Beneath the Cypress',
    climate: 'Mild rose valleys & gentle breezes',
    signatureForce: 'Agile Swordsmen & Valley Archers',
    scoutRumor: 'Lady Parisa governs lightly; her orchards yield rich silk and tribute once united under ABSaras.',
    origins: 'Sheltered between twin limestone hills south of ABSaras, Shiraz grew around mirrored garden pavilions and clear spring canals.',
    culture: 'Poets, weavers, and perfumers fill its tiled courtyards, turning twilight into an endless festival of lantern light.',
    rulerDossier: 'Lady Parisa defends her valley with grace and crisp discipline, hoping for a sovereign who values peace and craft.',
    scribeQuote: '“Even iron swords soften in the gardens of Shiraz.”',
  },
  bam: {
    id: 'bam',
    motto: 'Enduring as Sun-Baked Clay',
    climate: 'Searing saffron dunes & sandstorms',
    signatureForce: 'Sturdy Adobe Garrison & Desert Outriders',
    scoutRumor: 'Thick layered mud-brick walls slow direct assaults; bring heavy shields or catapults.',
    origins: 'Raised atop a sweeping ridge of ochre clay, the Citadel of Bam guarded the southern spice tracks for three centuries.',
    culture: 'Master adobe masons maintain intricate honeycomb walls cooled by hundreds of wind-scoops.',
    rulerDossier: 'Sheikh Arash knows every dune and hidden well between Hormuz and Kerman.',
    scribeQuote: '“Wind strips paint, never the walls of Bam.”',
  },
  bukhara: {
    id: 'bukhara',
    motto: 'Cold Steel, Clear Sky',
    climate: 'Snow-dusted peaks & crisp winds',
    signatureForce: 'Armored Highland Shieldbearers',
    scoutRumor: 'High-altitude silver and iron shafts make Bukhara a prime foundry province.',
    origins: 'Built where caravans cross the frozen northern saddle, Bukhara protects the approach to the great eastern steppe.',
    culture: 'Wool-cloaked merchants trade turquoise, furs, and ingots beneath towering brick minarets.',
    rulerDossier: 'Atabeg Timur holds the northern gate with stern stoicism and unyielding formations.',
    scribeQuote: '“Frost tests both mortar and monarch.”',
  },
  merv: {
    id: 'merv',
    motto: 'Where Ten Thousand Roads Meet',
    climate: 'Warm steppe oasis & sweeping winds',
    signatureForce: 'Balanced Infantry & Steppe Lancers',
    scoutRumor: 'Merv sits at the heart of the eastern highway; holding it splits Samarkand from Persepolis.',
    origins: 'Once hailed as the Queen of Cities, Merv swelled into a gleaming metropolis of libraries and canal-fed bazaars.',
    culture: 'Astronomers, scribes, and silk traders from every corner of the continent share its shaded plazas.',
    rulerDossier: 'Vizier-General Nader combines scholarly strategy with relentless cavalry pressure.',
    scribeQuote: '“No empire endures without the blessing of Merv.”',
  },
  persepolis: {
    id: 'persepolis',
    motto: 'Carved in Eternal Stone',
    climate: 'Dry imperial terraces & sunlit cliffs',
    signatureForce: 'Elite Shield Walls & Siege Artillery',
    scoutRumor: 'Satrap Cyrus guards immense ancient vaults and fields a catapult behind his gate.',
    origins: 'Crowned by colossal double-headed bull capitals and ceremonial staircases, Persepolis stands as the timeless monument of ancient kings.',
    culture: 'Strict protocol, gilded reliefs, and vast stone granaries keep its garrison supplied for long campaigns.',
    rulerDossier: 'Satrap Cyrus serves as Ctesiphon’s southern bulwark, defending every column with imperial pride.',
    scribeQuote: '“Stand upon the terrace of Persepolis and behold the ages.”',
  },
  ctesiphon: {
    id: 'ctesiphon',
    motto: 'One Arch Beneath the Heavens',
    climate: 'Imperial river plains & blazing crimson dusk',
    signatureForce: 'Combined-Arms Imperial Host & Siege Artillery',
    scoutRumor:
      'The sovereign seat of Emperor Khosrow commands towering double gates, Savaran lancers, and flaming catapults. Muster a full upgraded army and high morale before marching east.',
    origins:
      'Dominated by the single greatest unreinforced brick archway ever raised by mortal hands, the Imperium of Ctesiphon has styled itself the lawful heir to every throne between the sea and the steppe for four hundred years. When ABSaras fell to the Vizier, Khosrow prepared to annex the western road permanently.',
    culture:
      'Ceremony and overwhelming scale define Ctesiphon. Broad processional causeways lined with carved alabaster guardians lead to terraced throne halls cooled by rose-water fountains, while immense imperial arsenals house bronze-bound catapults kept perpetually strung for war.',
    rulerDossier:
      'Emperor Khosrow speaks softly in council and strikes like an avalanche in the field. Clad in crimson-lacquered lamellar and towering a head above his guards, he commands swordsmen, archers, shield walls, cavalry, and artillery in disciplined harmony. To shatter Ctesiphon’s gate is to redraw the map of the entire age.',
    scribeQuote: '“When the great arch of Ctesiphon lowers its standard, a new empire is born.” — Royal Seal of ABSaras',
  },
};
