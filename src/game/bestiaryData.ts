import type { KingdomId } from './conquestTypes';
import type { BestiaryCategory, BestiaryId, EnemyTier } from './types';

export interface BestiaryEntry {
  id: BestiaryId;
  name: string;
  title: string;
  category: BestiaryCategory;
  faction: string;
  habitat: string;
  threat: 'Standard' | 'Veteran' | 'Elite' | 'Palace Boss' | 'Rival Commander';
  baseHp: string;
  weapon: string;
  archetype: string;
  enemyTier?: EnemyTier;
  kingdomId?: KingdomId;
  lockedHint: string;
  lore: string[];
  combatBehavior: string;
  weaknesses: string[];
  scribeNote: string;
}

export const BESTIARY_ORDER: BestiaryId[] = [
  'guard',
  'sentinel',
  'archer',
  'assassin',
  'shieldbearer',
  'captain',
  'juggernaut',
  'alchemist',
  'inquisitor',
  'immortal',
  'warden',
  'arbiter',
  'vizier',
  'cmd_yazd',
  'cmd_shiraz',
  'cmd_hormuz',
  'cmd_bam',
  'cmd_alamut',
  'cmd_bukhara',
  'cmd_kerman',
  'cmd_merv',
  'cmd_samarkand',
  'cmd_persepolis',
  'cmd_ctesiphon',
];

export function commanderBestiaryId(kingdomId: KingdomId): BestiaryId | null {
  switch (kingdomId) {
    case 'yazd':
      return 'cmd_yazd';
    case 'shiraz':
      return 'cmd_shiraz';
    case 'hormuz':
      return 'cmd_hormuz';
    case 'bam':
      return 'cmd_bam';
    case 'alamut':
      return 'cmd_alamut';
    case 'bukhara':
      return 'cmd_bukhara';
    case 'kerman':
      return 'cmd_kerman';
    case 'merv':
      return 'cmd_merv';
    case 'samarkand':
      return 'cmd_samarkand';
    case 'persepolis':
      return 'cmd_persepolis';
    case 'ctesiphon':
      return 'cmd_ctesiphon';
    default:
      return null;
  }
}

export const BESTIARY_ENTRIES: Record<BestiaryId, BestiaryEntry> = {
  guard: {
    id: 'guard',
    name: 'Dungeon Guard',
    title: 'Cistern Watchman',
    category: 'palace',
    faction: 'ABSaras Palace Guard',
    habitat: 'Stage 1 · The Sunken Cistern',
    threat: 'Standard',
    baseHp: '3 HP',
    weapon: 'Curved Iron Scimitar',
    archetype: 'Light Swordsman',
    enemyTier: 'guard',
    lockedHint: 'Lantern-lit patrols pace the lower floodgates beneath ABSaras.',
    lore: [
      'Drawn from debtor levies and disgraced gatekeepers, the Dungeon Guards spend month-long rotations patrolling the damp sandstone vaults below ABSaras. They are armed with heavy, nicked scimitars suited to cramped corridors and rusted iron bucklers rarely polished twice.',
      'After the Grand Vizier seized the throne, their wages were doubled in stamped copper on the single condition that no prisoner ever climb past the Ascent Gate.',
    ],
    combatBehavior:
      'Advances at a measured pace and telegraphs wide horizontal slashes with a slow windup (0.56s). Blocks roughly a quarter of direct frontal strikes and briefly exposes himself after every swing.',
    weaknesses: [
      'Press Parry (K) as the blade flashes to stagger him for a heavy counter-slash.',
      'Close the gap with a Dodge Roll (L) through his slow overhead windup.',
      'A mid-air Plunging Strike (S + J) breaks his posture in a single blow.',
    ],
    scribeNote: 'Most drop their steel willingly the moment a real duelist parries them.',
  },
  sentinel: {
    id: 'sentinel',
    name: 'Palace Sentinel',
    title: 'Turquoise Hall Warden',
    category: 'palace',
    faction: 'ABSaras Palace Guard',
    habitat: 'Stage 2 · The Turquoise Colonnade',
    threat: 'Veteran',
    baseHp: '4 HP',
    weapon: 'Gilded Shamshir',
    archetype: 'Balanced Duelist',
    enemyTier: 'sentinel',
    lockedHint: 'Disciplined sentries patrol the blade-lined colonnades above the cistern.',
    lore: [
      'Once proud keepers of the royal mosaic galleries, the Palace Sentinels drilled in paired fencing circles under the shade of turquoise arches. Their bronze-trimmed tunics were meant to greet foreign envoys, not cut down the lawful heir.',
      'Sworn to the regent’s seal rather than the royal bloodline, they fight with cool, practiced discipline and seldom waste a lunge.',
    ],
    combatBehavior:
      'Brisker than cistern guards with a faster 0.48s slash and a sharp 52% chance to parry reckless frontal attacks. Punishes impatient button-mashing with crisp ripostes.',
    weaknesses: [
      'Bait his swing, then Parry (K) — he staggers reliably and leaves an easy 2-damage counter.',
      'Avoid hammering straight into his guard; wait for his recovery pause before striking.',
      'Dodge-roll behind his stance to strike his unguarded flank.',
    ],
    scribeNote: 'Respect the rhythm of their shamshir; two measured parries end any duel.',
  },
  archer: {
    id: 'archer',
    name: 'Palace Archer',
    title: 'Terrace Marksman',
    category: 'palace',
    faction: 'ABSaras Palace Guard',
    habitat: 'Stage 3 · The Hanging Gardens',
    threat: 'Standard',
    baseHp: '3 HP',
    weapon: 'Composite Horn Bow',
    archetype: 'Ranged Skirmisher',
    enemyTier: 'archer',
    lockedHint: 'Sharpshooters watch the long twilight aqueducts and high garden ledges.',
    lore: [
      'Trained on the windy parapets of the Hanging Gardens, ABSaras’s terrace archers loose horn-backed composite arrows across open courtyards with eerie poise. They account for drifting cypress gusts by watching the silk tassels tied to every balustrade.',
      'In close quarters they carry only a light belt knife and rely on keeping chasms or shieldbearers between themselves and their quarry.',
    ],
    combatBehavior:
      'Holds long sightlines (up to 430 px) and draws a slow, readable shot (0.68s) before firing a straight arrow. Rarely blocks (12%) when cornered.',
    weaknesses: [
      'Parry (K) right as an arrow arrives to deflect it straight back for 2 heavy damage.',
      'Duck or Dodge Roll (L) beneath incoming shafts while closing the distance.',
      'Once within sword reach, his weak guard crumbles under steady slashes.',
    ],
    scribeNote: 'A deflected shaft finds its own archer faster than any sprint across the terrace.',
  },
  assassin: {
    id: 'assassin',
    name: 'Garden Assassin',
    title: 'Veiled Blade of Cypress',
    category: 'palace',
    faction: 'Vizier’s Shadow Retinue',
    habitat: 'Stage 3 · The Hanging Gardens',
    threat: 'Elite',
    baseHp: '3 HP',
    weapon: 'Twin Crescent Daggers',
    archetype: 'Swift Striker',
    enemyTier: 'assassin',
    lockedHint: 'Silent figures in dark turquoise silk stalk the misty pavilions at dusk.',
    lore: [
      'Whispered to be exiled initiates of the northern mountain cliques, the Garden Assassins answered no captain’s horn—only the Vizier’s waxed crimson summons. They slip along mossy aqueducts without disturbing a single cypress leaf.',
      'Their twin crescent daggers are honed light enough to strike twice before an ordinary sentinel can clear his scabbard.',
    ],
    combatBehavior:
      'The fastest non-boss foe in the palace, dashing in with a razor-short 0.36s strike windup and rapid cooldowns. Low vitality (3 HP) forces them to overwhelm hesitation.',
    weaknesses: [
      'Stay alert and tap Parry (K) early—their fast lunge still rewards a sharp riposte.',
      'Use a Plunging Strike (S + J) from elevated garden ledges to eliminate them in a single blow.',
      'Roll away if caught near a spike pit or ledge; their aggression can carry them into your counter.',
    ],
    scribeNote: 'Fast steel hides fragile ribs. One clean counter turns the ambush around.',
  },
  shieldbearer: {
    id: 'shieldbearer',
    name: 'Iron Shieldbearer',
    title: 'Foundry Bulwark',
    category: 'palace',
    faction: 'Obsidian Foundry Watch',
    habitat: 'Stage 4 · The Obsidian Foundry',
    threat: 'Elite',
    baseHp: '5 HP',
    weapon: 'Riveted Tower Shield & Mace',
    archetype: 'Heavy Defender',
    enemyTier: 'shieldbearer',
    lockedHint: 'Armored walls of riveted iron block the narrow smelter bridges.',
    lore: [
      'Forged and outfitted inside the scorching Obsidian Foundry, the Iron Shieldbearers march behind blackened kite shields thick enough to turn a crossbow bolt. Only soldiers strong enough to lift a foundry anvil qualify for the line.',
      'They guard counterweight halls and narrow magma spans where a single unyielding shield can stall an entire squad.',
    ],
    combatBehavior:
      'Marches deliberately forward while blocking 98% of ordinary frontal slashes. Swings a heavy counter-blow (0.58s windup) once within reach.',
    weaknesses: [
      'Plunging Strike (S + J) from mid-air shatters his guard completely and deals massive damage.',
      'Dodge Roll (L) straight behind him — strikes to his exposed back deal double damage (2 HP).',
      'Parrying his telegraphed swing also cracks his stance open for a follow-up.',
    ],
    scribeNote: 'Never hammer a tower shield head-on; go over it or go through it from behind.',
  },
  captain: {
    id: 'captain',
    name: 'Royal Guard Captain',
    title: 'Commander of the Inner Stair',
    category: 'palace',
    faction: 'ABSaras Palace Guard',
    habitat: 'Stage 8 · The High Sanctum',
    threat: 'Elite',
    baseHp: '5 HP',
    weapon: 'Damascus Sabre',
    archetype: 'Master Fencer',
    enemyTier: 'captain',
    lockedHint: 'Plumed veteran officers hold the velvet gauntlet leading to the throne.',
    lore: [
      'Every Royal Guard Captain rose through twenty years of border campaigns and palace tournaments to earn his folded Damascus blade. They form the final disciplined wall sealing the High Sanctum from rebellion.',
      'Even those who privately doubted the Vizier’s claim refused to abandon their post without testing the prince’s steel in honorable combat.',
    ],
    combatBehavior:
      'Aggressive and poised: blocks two-thirds of direct slashes, strikes quickly (0.44s windup), and recovers rapidly between exchanges with extended 92 px reach.',
    weaknesses: [
      'Commit to a parry-and-riposte duel; his 66% block rate punishes reckless swinging.',
      'Roll behind his long lunge to break the tempo and land clean flank hits.',
      'Open with a Plunging Strike (S + J) when dropping onto his bridge to strip half his health.',
    ],
    scribeNote: 'In the Captains’ eyes, only a ruler who can beat them deserves the crown.',
  },
  juggernaut: {
    id: 'juggernaut',
    name: 'Qanat Juggernaut',
    title: 'Siege-Breaker of the Deep Vaults',
    category: 'palace',
    faction: 'Obsidian Vault Guard',
    habitat: 'Stages 5 & 7 · Observatory & Obsidian Vault',
    threat: 'Elite',
    baseHp: '7 HP (9 NG+)',
    weapon: 'Flanged Bronze Siege Maul',
    archetype: 'Armored Heavy Brute',
    enemyTier: 'juggernaut',
    lockedHint: 'Colossal hammer-bearers patrol the wide galleries of the deeper palace.',
    lore: [
      'Recruited from the subterranean masonry guilds that carved the qanat water-tunnels beneath ABSaras, these veterans were sealed inside riveted bronze-and-iron harnesses forged in the Obsidian Foundry.',
      'Each swing of their flanged maul was meant to shatter tunnel timbers and siege doors; against a lone swordsman, the shockwave alone can sweep feet from stone.',
    ],
    combatBehavior:
      'Ignores light flinch from normal slashes. Alternates between a crimson-telegraphed Seismic Maul slam sending twin low shockwaves outward, and an unstoppable Armored Charge that crashes into masonry for a long 1.8s self-stagger.',
    weaknesses: [
      'Leap straight over the low twin shockwaves after his overhead Seismic Maul slam.',
      'Bait his Armored Charge near a stone wall or dodge-roll through it to leave him stunned for free strikes.',
      'Break his heavy poise using Ironbreaker Stance slashes, Plunging Strikes, or Solar Crescent.',
    ],
    scribeNote: 'Stone breaks stone—turn his own momentum against the walls.',
  },
  alchemist: {
    id: 'alchemist',
    name: 'Sunfire Alchemist',
    title: 'Censer-Bearer of the Crucible',
    category: 'palace',
    faction: 'Vizier’s Alembic Order',
    habitat: 'Stages 5 & 6 · Observatory & Aqueduct',
    threat: 'Elite',
    baseHp: '6 HP (8 NG+)',
    weapon: 'Naphtha Flasks & Brass Censer',
    archetype: 'Area-Denial Specialist',
    enemyTier: 'alchemist',
    lockedHint: 'Hooded fire-mixers guard the elevated terraces of the observatory and aqueduct.',
    lore: [
      'Once distillers of lamp-oil and medicinal salves for the royal court, the Alembic Order turned its stills to Greek-style desert naphtha after the Grand Vizier promised them unrestricted vaults beneath the dome.',
      'Wrapped in alum-soaked wool and belted with sealed clay phials, they treat every stone bridge as a furnace grate.',
    ],
    combatBehavior:
      'Controls space by lobbing parabolic naphtha flasks that ignite burning floor patches for three seconds. When crowded, swings a wide parryable brass censer sweep and performs an ember backstep to reset distance.',
    weaknesses: [
      'Dodge-roll cleanly through burning floor patches without taking fire damage.',
      'Close the gap and interrupt his flask cadence with Gale of ABSaras or Chrono Veil.',
      'Parry his close-range censer sweep to punish him before he can backstep away.',
    ],
    scribeNote: 'Deny him room to breathe and his volatile alchemy works against him.',
  },
  inquisitor: {
    id: 'inquisitor',
    name: 'Chain-Halberd Inquisitor',
    title: 'Warden of the High Tribunal',
    category: 'palace',
    faction: 'Vizier’s Tribunal',
    habitat: 'Stages 6 & 7 · Aqueduct & Obsidian Vault',
    threat: 'Elite',
    baseHp: '6 HP (8 NG+)',
    weapon: 'Chained Crescent Halberd',
    archetype: 'Long-Reach Polearm Duelist',
    enemyTier: 'inquisitor',
    lockedHint: 'Tall gilded polearm duelists stalk the wind-scoured viaducts and vault corridors.',
    lore: [
      'Charged with dragging dissidents back across the canyon bridges in chains, Tribunal Inquisitors carry weighted crescent halberds linked to coiled iron tethers strapped along their bracers.',
      'Their tall pointed helms cut narrow silhouettes against dusk storm-clouds, warning couriers that no bridge offers an easy escape.',
    ],
    combatBehavior:
      'Combines a quick Delayed Twin Sweep (with a 0.35s reverse cut), a 220px Hook-Tether Thrust that drags struck foes inward, and an unblockable leaping Vaulting Cleave.',
    weaknesses: [
      'Parry (K) the glittering Hook-Tether Thrust to yank and heavily stagger the Inquisitor — Lotus Counter turns it into a healing 3-damage riposte.',
      'Wait through the delayed second cut of his twin sweep before retaliating.',
      'Dodge-roll underneath his unblockable Vaulting Cleave to strike his exposed back.',
    ],
    scribeNote: 'A chain pulls in both directions for a swordsman who keeps his footing.',
  },
  immortal: {
    id: 'immortal',
    name: 'Twin-Scimitar Immortal',
    title: 'Sworn Vanguard of the Inner Vault',
    category: 'palace',
    faction: 'Obsidian Immortals',
    habitat: 'Stage 7 · The Obsidian Vault',
    threat: 'Elite',
    baseHp: '7 HP (9 NG+)',
    weapon: 'Matched Obsidian-Hilt Scimitars',
    archetype: 'Counter-Dueling Vanguard',
    enemyTier: 'immortal',
    lockedHint: 'Masked dual-blade champions defend the inner corridors beneath the High Sanctum.',
    lore: [
      'Named after the ancient ten-thousand-strong imperial guard whose ranks were never allowed to fall short, these elite duelists swore loyalty directly to the keeper of the Obsidian Signet.',
      'Clad in dark lacquered lamellar edged with beaten gold, they read an opponent’s wrist tension and answer hasty strikes before the blade finishes moving.',
    ],
    combatBehavior:
      'Enters a gleaming amber Cross-Guard stance that punishes reckless light slashes with an instant counter-cut. Also unleashes an advancing 3-tick Whirlwind spin and a swift Shadow Feint roll behind the prince.',
    weaknesses: [
      'Never mash light slashes into his glowing amber Cross-Guard — shatter it with Ironbreaker, a Plunging Strike, or Solar Crescent.',
      'Jump over or dodge-roll behind his advancing Whirlwind spin instead of trading blows.',
      'Match his swift recovery with Zephyr Stance and pivot immediately when he triggers a Shadow Feint.',
    ],
    scribeNote: 'Discipline defeats speed; strike only the stance that cannot answer back.',
  },
  warden: {
    id: 'warden',
    name: 'The Brass Warden',
    title: 'Colossus of the Smelter',
    category: 'boss',
    faction: 'Obsidian Foundry',
    habitat: 'Stage 4 · The Forge of the Warden',
    threat: 'Palace Boss',
    baseHp: '8 HP · 2 Phases',
    weapon: 'Superheated Forge Hammer',
    archetype: 'Siege Juggernaut',
    enemyTier: 'warden',
    lockedHint: 'Thunderous hammer blows shake the deepest sealed chamber of the Obsidian Foundry.',
    lore: [
      'Towering above any mortal guard in interlocking plates of riveted brass, the Warden was the chief smith and jailer of the Obsidian Foundry—so thoroughly encased in furnace-forged armor that palace clerks debate whether he ever removes his helm.',
      'The Grand Vizier promised him endless dominion over the imperial ironworks in return for sealing the vertical lift to the High Sanctum behind his molten anvil.',
    ],
    combatBehavior:
      'Alternates sweeping hammer blows (108 px reach) with earth-shaking ground slams that send blazing ember waves rolling across the floor. At half health he enters Phase 2, superheating the forge to unleash twin shockwaves in both directions simultaneously and recovering faster.',
    weaknesses: [
      'Jump cleanly over his rolling ground ember waves; in Phase 2, stay ready to leap immediately after every slam.',
      'His wide melee swings have a readable 0.58s windup — Parry (K) for heavy stagger damage.',
      'Keep space when he raises the hammer high, then rush in during his 0.52s recovery.',
      'Save a Sand charge (Q) for Phase 2 in case twin waves catch you landing.',
    ],
    scribeNote: 'When the brass finally cooled, the forge lift groaned open toward the throne.',
  },
  vizier: {
    id: 'vizier',
    name: 'Grand Vizier',
    title: 'Usurper of the Throne',
    category: 'boss',
    faction: 'Usurper’s Court',
    habitat: 'Stage 8 · The Throne of ABSaras',
    threat: 'Palace Boss',
    baseHp: '7 HP · 2 Phases',
    weapon: 'Ember-Forged Sabre',
    archetype: 'Sorcerous Duelist',
    enemyTier: 'vizier',
    lockedHint: 'The usurper waits beneath the vaulted dome of the Throne of ABSaras.',
    lore: [
      'Once chief counselor to the old court, the Grand Vizier spent a decade buying captains, hoarding ancient hourglass dust, and sowing mistrust along the empire’s outer roads. When the old king passed, he barred the sanctuary doors and cast the prince into the sunken cisterns to die forgotten.',
      'With a stolen relic-forged sabre and stolen fire from the Obsidian Foundry, he believed neither sword nor history could unseat him.',
    ],
    combatBehavior:
      'Pairs swift, disciplined fencing (0.44s windup, 72% block chance) with blazing ember-wave casts hurled swiftly across the throne room. In Phase 2 he ignites his blade, slashing faster and chaining pressure with minimal pause.',
    weaknesses: [
      'Parry (K) is essential — his 72% block chance stops brute force, but every deflected swing cracks him open.',
      'Leap straight over his fast crimson ember waves (360 px/s) instead of trying to outrun them.',
      'Use Dodge Roll (L) sparingly to slip behind him when cornered against the sealed dais.',
      'A mid-air Plunging Strike (S + J) after jumping an ember wave punishes his casting recovery.',
    ],
    scribeNote: 'His ambition built cages inside a single palace; his fall opened an entire continent.',
  },
  arbiter: {
    id: 'arbiter',
    name: 'The Obsidian Arbiter',
    title: 'Keeper of the Sealed Threshold',
    category: 'boss',
    faction: 'Obsidian Vault',
    habitat: 'Stage 7 · The Arbiter’s Chamber',
    threat: 'Palace Boss',
    baseHp: '10 HP (13 NG+) · 2 Phases',
    weapon: 'Chained Eclipse Greatsword',
    archetype: 'Sovereign Gate Guardian',
    enemyTier: 'arbiter',
    lockedHint: 'A towering obsidian sentinel guards the final vault gate beneath the High Sanctum.',
    lore: [
      'Long before the Grand Vizier seized the throne, the First Sovereign appointed an unnamed champion to seal the Obsidian Vault and test any heir who dared ascend the inner stair.',
      'Bound in articulated volcanic-glass plate and crowned with a horned eclipse crest, the Arbiter speaks only through the sweep of his chained greatsword—unmoved by lineage, yielding only to mastery.',
    ],
    combatBehavior:
      'Phase 1 weaves parryable greatsword cleaves, unblockable vaulting overhead slams, and sweeping eclipse waves. At half health he enters Eclipse Awakened (Phase 2), cracking the ceiling braces to drop telegraphed keystones while accelerating twin eclipse surges.',
    weaknesses: [
      'Parry his turquoise-glinting standard greatsword cleaves to open reliable riposte windows.',
      'Dodge-roll cleanly beneath his crimson-telegraphed vaulting slam and leap over eclipse waves.',
      'In Phase 2, keep moving away from falling-dust keystone markers before committing to Ironbreaker finishers.',
      'Chrono Veil dramatically slows both his eclipse waves and descending keystones.',
    ],
    scribeNote: 'He bowed one knee as the seal unlatched — the oldest trial of ABSaras satisfied at last.',
  },
  cmd_yazd: {
    id: 'cmd_yazd',
    name: 'Emir Darius of Yazd',
    title: 'Lord of the Wind-Towers',
    category: 'commander',
    faction: 'Oasis of Yazd',
    habitat: 'Caravan Crossroads · Tier I',
    threat: 'Rival Commander',
    baseHp: '180 HP (Cycle 1)',
    weapon: 'Sun-Etched Kilij',
    archetype: 'Frontline Warlord',
    kingdomId: 'yazd',
    lockedHint: 'Commands the central caravan garrison guarding the Oasis of Yazd.',
    lore: [
      'Emir Darius grew wealthy taxing every silk bale, spice cask, and desert courier passing through Yazd’s wind-cooled cisterns. When ABSaras fell into civil turmoil, he raised the caravan gates and crowned himself custodian of the heartland roads.',
      'Though fond of merchant ledger-books, Darius insists on riding through his own archway whenever an enemy banner threatens the oasis.',
    ],
    combatBehavior:
      'Marches out once Yazd’s gate weakens or his garrison thins, swinging heavy cleaves behind a balanced screen of swordsmen and a few archers. Unleashes an armored war slam every few swings.',
    weaknesses: [
      'Hold Shieldbearers in front to soak his cleaves while Archers and your Volley (V) wear him down.',
      'Step in as King to Parry (K) his telegraphed swing — parries refund stamina and protect your line.',
      'Sabotaging Yazd’s gate beforehand drops his starting morale and lets you break his garrison early.',
    ],
    scribeNote: 'Once his trade roads joined ABSaras, Darius conceded with surprising grace.',
  },
  cmd_hormuz: {
    id: 'cmd_hormuz',
    name: 'Admiral Shirin',
    title: 'Mistress of the Turquoise Strait',
    category: 'commander',
    faction: 'Port of Hormuz',
    habitat: 'Turquoise Strait · Tier I',
    threat: 'Rival Commander',
    baseHp: '195 HP (Cycle 1)',
    weapon: 'Corsair Boarding Cutlass',
    archetype: 'Ranged-Screen Commander',
    kingdomId: 'hormuz',
    lockedHint: 'Commands the corsair archers defending the rich harbor of Hormuz.',
    lore: [
      'Rising from navigator aboard a pearl-fleet dhow to supreme admiral of Hormuz, Shirin built a coastal league feared from the spice islands to the western reefs. She turned her sea-wall batteries inland the day ABSaras’s fleet disbanded.',
      'Her corsair archers drill on pitching decks, making steady harbor stonework feel effortless by comparison.',
    ],
    combatBehavior:
      'Relies on a heavy garrison of six corsair archers backed by two shieldbearers before striding out herself with brisk boarding-cutlass swings and periodic war slams.',
    weaknesses: [
      'Deploy Shieldbearers early to absorb Hormuz’s dense arrow storms without losing swordsmen.',
      'Watch the regional wind forecast — attacking during an Eastward Gale or Sandstorm blunts her archers.',
      'Launch a Flaming Arrow Volley (V) straight into her clustered backline archers before engaging Shirin.',
    ],
    scribeNote: 'Deny her archers a clear sky and the jewel of the strait yields swiftly.',
  },
  cmd_alamut: {
    id: 'cmd_alamut',
    name: 'Master Rostam',
    title: 'Keeper of the Eagle Crag',
    category: 'commander',
    faction: 'Fortress of Alamut',
    habitat: 'Northern Peaks · Tier II',
    threat: 'Rival Commander',
    baseHp: '245 HP (Cycle 1)',
    weapon: 'Highland Steel Greatsabre',
    archetype: 'Highland Duelist',
    kingdomId: 'alamut',
    lockedHint: 'Leads the swift mountain skirmishers perched atop the Fortress of Alamut.',
    lore: [
      'Master Rostam governs Alamut’s windswept switchbacks like a monastic barracks, drilling his highlanders in thin mountain air until they can scale cliff-paths in full mail. Rumor claims his exiled students served as the Vizier’s own garden assassins.',
      'He fights silently, relying on disciplined iron infantry and relentless pressure down the narrow causeway.',
    ],
    combatBehavior:
      'Commands a thick, balanced garrison (9 swordsmen, 6 archers, 3 shieldbearers) and enters the fray with 245 HP, stiff cleave damage, and punishing war slams capable of rattling shaken troops.',
    weaknesses: [
      'Keep your army morale high with a Royal War-Feast before marching — shaken troops can rout against his slams.',
      'Toggle Hold or Rally (F) briefly to consolidate your vanguard before colliding with his main wave.',
      'Time Savaran Cavalry lance charges (if unlocked) or plunging King strikes to shatter his backline.',
    ],
    scribeNote: 'Rostam nodded once as his banner lowered, honoring a blade sharper than his own.',
  },
  cmd_kerman: {
    id: 'cmd_kerman',
    name: 'Warden Kaveh',
    title: 'Ironmaster of the Escarpment',
    category: 'commander',
    faction: 'Mines of Kerman',
    habitat: 'Copper Escarpment · Tier II',
    threat: 'Rival Commander',
    baseHp: '280 HP (Cycle 1)',
    weapon: 'Copper-Bound War Maul',
    archetype: 'Armored Siege Commander',
    kingdomId: 'kerman',
    lockedHint: 'Commands the dense shield walls and heavy gates of the Mines of Kerman.',
    lore: [
      'Clad in dark slag-tempered plate mined directly beneath his citadel, Warden Kaveh forged the siege engines and kite shields sold to half the rival courts. He is a cousin-in-craft to ABSaras’s Brass Warden and shares his contempt for soft lowland steel.',
      'Capturing Kerman puts both the richest iron seams in the realm and the secrets of the Siege Catapult under your crown.',
    ],
    combatBehavior:
      'Defends behind a formidable 940 HP gate and six heavy shieldbearers, backed by archers and a lone lancer. Kaveh himself carries 280 HP and delivers crushing war slams in melee.',
    weaknesses: [
      'Bring Sabotage before the siege — shaving 18% off Kerman’s massive 940 HP gate saves dozens of soldiers.',
      'Use Swordsmen and Flaming Arrow Volleys (V) to bypass or soften his six-shieldbearer wall.',
      'Avoid fighting prolonged slugfests under a Scorching Sun; stamina drains fast against his armored line.',
    ],
    scribeNote: 'When Kerman’s foundries lit up for ABSaras, the sound of building catapults echoed for leagues.',
  },
  cmd_samarkand: {
    id: 'cmd_samarkand',
    name: 'Khan Farhad',
    title: 'Thunder of the Steppe Pass',
    category: 'commander',
    faction: 'Citadel of Samarkand',
    habitat: 'Steppe Gateway · Tier III',
    threat: 'Rival Commander',
    baseHp: '330 HP (Cycle 1)',
    weapon: 'Gilded Steppe Lance & Sabre',
    archetype: 'Cavalry Warlord',
    kingdomId: 'samarkand',
    lockedHint: 'Leads the armored Savaran lancers guarding the Citadel of Samarkand.',
    lore: [
      'Under turquoise-tiled domes overlooking the northern grasslands, Khan Farhad united twelve nomadic horse-clans into the finest heavy cavalry force between the seas. His Savaran lancers strike like a desert squall, breaking unprepared infantry on the first impact.',
      'Only a ruler who can withstand his thunderous charge earns the right to recruit Savaran Cavalry in ABSaras.',
    ],
    combatBehavior:
      'Fielded alongside four deadly lancers, nine swordsmen, and seven archers behind a 1,050 HP gate. His cavalry build charge momentum across open ground to deal 1.85× lance damage and knockback.',
    weaknesses: [
      'Deploy braced Shieldbearers and Swordsmen using Hold (F) so enemy cavalry crash into steel instead of archers.',
      'Parry (K) or jump as King to break Farhad’s own heavy war slam without losing your front line.',
      'Bring Siege Catapults from Kerman to crack Samarkand’s 1,050 HP gate from safe range.',
    ],
    scribeNote: 'Defeated lancers swore the steppe oath to ABSaras, doubling the reach of your campaigns.',
  },
  cmd_ctesiphon: {
    id: 'cmd_ctesiphon',
    name: 'Emperor Khosrow',
    title: 'Sovereign of the Grand Arch',
    category: 'commander',
    faction: 'Imperium of Ctesiphon',
    habitat: 'Sovereign Seat · Tier IV',
    threat: 'Rival Commander',
    baseHp: '460 HP (Cycle 1)',
    weapon: 'Imperial Sun-Blade',
    archetype: 'Supreme Monarch',
    kingdomId: 'ctesiphon',
    lockedHint: 'Rules the towering eastern Imperium of Ctesiphon behind siege engines and elite legions.',
    lore: [
      'Seated beneath the colossal vaulted arch of Ctesiphon, Emperor Khosrow styled himself the sole heir of ancient eastern kings. He watched the rival kingdoms squabble and waited to march west once ABSaras exhausted itself.',
      'When your banners appeared on the imperial causeway, Khosrow marshaled every branch of his army—shield walls, lancers, archers, and twin siege catapults—and stepped forth in crimson and gold to decide the age.',
    ],
    combatBehavior:
      'Commands the largest garrison in the campaign (35 troops including 5 cavalry and 2 catapults) behind a 1,450 HP gate. Khosrow boasts 460 HP, devastating war slams, and relentless morale pressure.',
    weaknesses: [
      'Max out Armory, Shieldsmith, and Barracks upgrades, and collect palace relics for permanent attack bonuses.',
      'Always Sabotage Ctesiphon’s 1,450 HP gate (-18% HP, -8 garrison morale) and hold a War-Feast first.',
      'Pair Shieldbearers, Savaran Cavalry, and Siege Catapults; use Flaming Volleys (V) to thin his archers and shield wall.',
      'Focus Khosrow down personally once he appears — felling him strips 180 HP from the gate and shatters enemy morale (-28).',
    ],
    scribeNote: 'With Ctesiphon’s arch bowed to ABSaras, the realm finally knew one banner from sea to steppe.',
  },
  cmd_shiraz: {
    id: 'cmd_shiraz',
    name: 'Lady Parisa of Shiraz',
    title: 'Warden of the Cypress Valley',
    category: 'commander',
    faction: 'Gardens of Shiraz',
    habitat: 'Cypress Valley · Tier I',
    threat: 'Rival Commander',
    baseHp: '170 HP (Cycle 1)',
    weapon: 'Gilded Shamshir',
    archetype: 'Duelist Commander',
    kingdomId: 'shiraz',
    lockedHint: 'Guards the terraced rose gardens south of ABSaras.',
    lore: ['Lady Parisa leads the valley watch with poised precision, preferring swift parries to brute force.'],
    combatBehavior: 'Backed by light swordsmen and archers behind a 580 HP gate.',
    weaknesses: ['Advance with swordsmen and archers; rally once her gate cracks.'],
    scribeNote: 'Her weavers swiftly stitched fresh emerald-and-gold banners for the capital.',
  },
  cmd_bam: {
    id: 'cmd_bam',
    name: 'Sheikh Arash',
    title: 'Keeper of the Adobe Citadel',
    category: 'commander',
    faction: 'Citadel of Bam',
    habitat: 'Adobe Dunes · Tier II',
    threat: 'Rival Commander',
    baseHp: '235 HP (Cycle 1)',
    weapon: 'Dune Saber',
    archetype: 'Desert Warlord',
    kingdomId: 'bam',
    lockedHint: 'Commands the towering mud-brick bastion of Bam.',
    lore: ['Veteran of countless sandstorms, Arash holds the southern dune road beside loyal shieldbearers.'],
    combatBehavior: 'Fields infantry, archers, shields, and a single outrider behind an 800 HP gate.',
    weaknesses: ['Sandstorms shrink archer range — lean on swordsmen and cavalry.'],
    scribeNote: 'His adobe masons shared their wind-proof brick mortar with ABSaras.',
  },
  cmd_bukhara: {
    id: 'cmd_bukhara',
    name: 'Atabeg Timur',
    title: 'Lord of the Frost Pass',
    category: 'commander',
    faction: 'Peaks of Bukhara',
    habitat: 'Frostpeak Pass · Tier II',
    threat: 'Rival Commander',
    baseHp: '265 HP (Cycle 1)',
    weapon: 'Frost-Tempered Mace',
    archetype: 'Heavy Warden',
    kingdomId: 'bukhara',
    lockedHint: 'Holds the icy northern ridge leading toward Samarkand.',
    lore: ['Raised amid mountain blizzards, Timur marches in heavy lamellar alongside stalwart shield walls.'],
    combatBehavior: 'Heavy shieldbearer line guarding an 880 HP mountain gate.',
    weaknesses: ['Use catapult boulders or flanking King plunges to shatter his shields.'],
    scribeNote: 'Secured the silver-ore trade across the northern peaks.',
  },
  cmd_merv: {
    id: 'cmd_merv',
    name: 'Vizier-General Nader',
    title: 'Strategist of the Steppe',
    category: 'commander',
    faction: 'Oasis of Merv',
    habitat: 'Queen of Cities · Tier III',
    threat: 'Rival Commander',
    baseHp: '320 HP (Cycle 1)',
    weapon: 'Crescent Halberd',
    archetype: 'Tactician Commander',
    kingdomId: 'merv',
    lockedHint: 'Defends the eastern crossroads metropolis of Merv.',
    lore: ['A scholar-soldier who memorized every ancient siege chronicle stored inside Merv’s libraries.'],
    combatBehavior: 'Combined-arms force with three lancers and five shieldbearers behind a 1,020 HP gate.',
    weaknesses: ['Brace shields against his cavalry and sabotage the gate beforehand.'],
    scribeNote: 'Merv’s royal archive was added directly to the Codex of ABSaras.',
  },
  cmd_persepolis: {
    id: 'cmd_persepolis',
    name: 'Satrap Cyrus',
    title: 'Guardian of the Hundred Columns',
    category: 'commander',
    faction: 'Ruins of Persepolis',
    habitat: 'Hall of Columns · Tier III',
    threat: 'Rival Commander',
    baseHp: '375 HP (Cycle 1)',
    weapon: 'Imperial Lance-Blade',
    archetype: 'Bulwark Commander',
    kingdomId: 'persepolis',
    lockedHint: 'Stands watch over the ceremonial limestone terraces of Persepolis.',
    lore: ['Sworn to protect the ancient royal treasury, Satrap Cyrus marches beneath golden column-standards.'],
    combatBehavior: 'Formidable Tier III garrison including a catapult behind a 1,180 HP gate.',
    weaknesses: ['Neutralize his catapult quickly with cavalry charges and flaming volleys.'],
    scribeNote: 'His ancient vaults funded the grandest domes in ABSaras.',
  },
};
