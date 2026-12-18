export type RelicIconKey =
  | 'astrolabe'
  | 'signet'
  | 'lamp'
  | 'feather'
  | 'chalice'
  | 'compass'
  | 'scroll'
  | 'brooch'
  | 'dagger'
  | 'crown'
  | 'amber'
  | 'seal'
  | 'mirror'
  | 'horn'
  | 'star';

export interface RelicCatalogEntry {
  id: string;
  stageIndex: number;
  name: string;
  era: string;
  hint: string;
  lore: string;
  icon: RelicIconKey;
  goldValue: number;
}

export const RELIC_GOLD_VALUE = 150;
export const RELIC_MORALE_BONUS_PCT = 2;

export const RELIC_CATALOG: RelicCatalogEntry[] = [
  // Stage 1 — The Sunken Cistern
  {
    id: 'r_s1_1',
    stageIndex: 0,
    name: 'Warden Brass Lamp',
    era: 'First Dynasty',
    hint: 'Hidden above the opening cell wall.',
    lore: 'Once carried by the keepers who inspected the floodgates beneath the ABSaras citadel.',
    icon: 'lamp',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s1_2',
    stageIndex: 0,
    name: 'Lapis Signet of ABSaras',
    era: 'First Dynasty',
    hint: 'Tucked high above the crumbling span.',
    lore: 'An unblemished seal pressed into wax decrees granting safe passage across the inner vaults.',
    icon: 'signet',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s1_3',
    stageIndex: 0,
    name: 'Cistern Builder Compass',
    era: 'Second Dynasty',
    hint: 'Beyond a fractured wall near the cistern watch.',
    lore: 'Inscribed with twin arcs used to align the subterranean arches to the summer solstice.',
    icon: 'compass',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 2 — The Turquoise Colonnade
  {
    id: 'r_s2_1',
    stageIndex: 1,
    name: 'Turquoise Chalice',
    era: 'Second Dynasty',
    hint: 'Resting on a high perch in the Mosaic Vault.',
    lore: 'Poured for envoys arriving from the southern coast during the Feast of Banners.',
    icon: 'chalice',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s2_2',
    stageIndex: 1,
    name: 'Sentinel Cylinder Seal',
    era: 'Second Dynasty',
    hint: 'Behind a cracked alcove above the Twin Locks.',
    lore: 'Rolled across clay tablets to record the changing of the palace colonnade watch.',
    icon: 'seal',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s2_3',
    stageIndex: 1,
    name: 'Caravan Star Map',
    era: 'Third Dynasty',
    hint: 'Left side of the Guarded Shaft entrance.',
    lore: 'Charts the unmarked desert wells linking ABSaras to Yazd, Hormuz, and Kerman.',
    icon: 'scroll',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 3 — The Hanging Gardens
  {
    id: 'r_s3_1',
    stageIndex: 2,
    name: 'Simurgh Plume Brooch',
    era: 'Third Dynasty',
    hint: 'Above the swaying blades of the Aqueduct Terrace.',
    lore: 'Chased in beaten gold and jade, said to bring swift footing to couriers of the royal court.',
    icon: 'feather',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s3_2',
    stageIndex: 2,
    name: 'Dewdrop Mirror',
    era: 'Third Dynasty',
    hint: 'At the crown of the Cypress Chimney.',
    lore: 'Polished silver bronze angled to catch twilight lanterns and brighten the shaded waterwalks.',
    icon: 'mirror',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s3_3',
    stageIndex: 2,
    name: 'Emerald Lotus Clasp',
    era: 'Third Dynasty',
    hint: 'Guarded behind cracked stone in the Pavilion of Mist.',
    lore: 'A ceremonial brooch worn by the princess before the Grand Vizier barred the upper terraces.',
    icon: 'brooch',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 4 — The Obsidian Foundry
  {
    id: 'r_s4_1',
    stageIndex: 3,
    name: 'Ember-Heart Amber',
    era: 'Age of Bronze',
    hint: 'High perch across the Crucible Bridge.',
    lore: 'A fist-sized stone of resin that glows faintly beside the furnace vents of the deep forge.',
    icon: 'amber',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s4_2',
    stageIndex: 3,
    name: 'Damascene Khanjar',
    era: 'Fourth Dynasty',
    hint: 'Above the counterweight lift in the Anvil Vault.',
    lore: 'A ceremonial curved dagger quenched in cedar oil by the master smiths of ABSaras.',
    icon: 'dagger',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s4_3',
    stageIndex: 3,
    name: 'Warhorn of the Foundry',
    era: 'Fourth Dynasty',
    hint: 'Secret alcove inside the Chain Shaft.',
    lore: 'Its deep brass voice once summoned every garrison along the eastern escarpment.',
    icon: 'horn',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 5 — The Sunken Observatory
  {
    id: 'r_s5_obs_1',
    stageIndex: 4,
    name: 'Celestial Brass Astrolabe',
    era: 'Golden Age',
    hint: 'Suspended on a high stone perch above the Prism Chimney.',
    lore: 'An armillary disc of inlaid lapis used by royal astronomers to chart eclipses beneath the vault.',
    icon: 'astrolabe',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s5_obs_2',
    stageIndex: 4,
    name: 'Orrery Sun-Lens',
    era: 'Golden Age',
    hint: 'Sealed behind a fractured prism wall near the Eclipse Gallery.',
    lore: 'Ground rock crystal capable of focusing lantern rays into a blade of blinding dawn-gold.',
    icon: 'mirror',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 6 — The Gale-Swept Aqueduct
  {
    id: 'r_s6_aq_1',
    stageIndex: 5,
    name: 'Simurgh Wind-Compass',
    era: 'Third Dynasty',
    hint: 'Tucked high above the Tailwind Span between swinging blades.',
    lore: 'A gilded brass vane tuned to read shifting desert squalls across the high canal arches.',
    icon: 'compass',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s6_aq_2',
    stageIndex: 5,
    name: 'Courier Wax Cylinder',
    era: 'Fourth Dynasty',
    hint: 'Behind a storm-cracked parapet in the Bastion of Gusts.',
    lore: 'Carries the unbroken diplomatic seal of the royal dispatchers who rode the outer viaducts.',
    icon: 'scroll',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 7 — The Obsidian Vault
  {
    id: 'r_s7_ov_1',
    stageIndex: 6,
    name: 'Arbiter Obsidian Signet',
    era: 'Founding Era',
    hint: 'Nestled on an upper vault balcony above the Twin Counterweights.',
    lore: 'Cut from volcanic glass to bind the warden-judges sworn to keep the deep treasury sealed.',
    icon: 'signet',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s7_ov_2',
    stageIndex: 6,
    name: 'Cinder-Core Seal',
    era: 'Age of Bronze',
    hint: 'Hidden beyond cracked basalt inside the Ember Grate Corridor.',
    lore: 'A heavy garnet-and-iron tablet still warm from the subterranean vents below ABSaras.',
    icon: 'amber',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 8 — The Salt Catacombs
  {
    id: 'r_s8_1',
    stageIndex: 7,
    name: 'Halite Prism Lantern',
    era: 'First Dynasty',
    hint: 'Balanced high above the swinging blades of Pale Pillars.',
    lore: 'Carved from translucent rock salt so subterranean wardens could read canal levels without soot.',
    icon: 'lamp',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s8_2',
    stageIndex: 7,
    name: 'Brine-Keeper Signet',
    era: 'Second Dynasty',
    hint: 'Behind cracked masonry inside the Crystal Ossuary.',
    lore: 'A silver seal stamped upon barrels of royal salt shipped west from the sunken mines.',
    icon: 'signet',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 9 — The Amber Bazaar Roofs
  {
    id: 'r_s9_1',
    stageIndex: 8,
    name: 'Saffron Guild Balance',
    era: 'Third Dynasty',
    hint: 'Perched above the gusting lifts of the Silk Span.',
    lore: 'A pocket brass counterweight carried by chief market inspectors to verify spice weights.',
    icon: 'seal',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s9_2',
    stageIndex: 8,
    name: 'Caravan Amber Brooch',
    era: 'Third Dynasty',
    hint: 'Atop the upper terrace above the Spice Domes.',
    lore: 'Worn by roof-runners who guarded the midnight lantern lines against thieves.',
    icon: 'amber',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 10 — The Frostpeak Minaret
  {
    id: 'r_s10_1',
    stageIndex: 9,
    name: 'Hoarfrost Astrolabe',
    era: 'Golden Age',
    hint: 'High perch across the windy Glacier Parapet.',
    lore: 'Etched in pale electrum to track winter stars when low clouds hid the desert floor.',
    icon: 'astrolabe',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s10_2',
    stageIndex: 9,
    name: 'Summit Signal Horn',
    era: 'Fourth Dynasty',
    hint: 'Upper ledge overlooking the Belfry of Frost.',
    lore: 'Its note carried ten leagues across the northern ridges to warn garrisons of approaching storms.',
    icon: 'horn',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 11 — The Crimson Ziggurat
  {
    id: 'r_s11_1',
    stageIndex: 10,
    name: 'Garnet Basalt Dagger',
    era: 'Age of Bronze',
    hint: 'High balcony inside the Cinder Gauntlet.',
    lore: 'A ritual blade tempered beside the ziggurat vents during the coronation of the old kings.',
    icon: 'dagger',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s11_2',
    stageIndex: 10,
    name: 'Ziggurat Sun Mirror',
    era: 'Founding Era',
    hint: 'Elevated perch above the Ash Chasm.',
    lore: 'Reflects the blazing embers below into a steady halo marking the final stair to the Sanctum.',
    icon: 'mirror',
    goldValue: RELIC_GOLD_VALUE,
  },

  // Stage 12 — The High Sanctum
  {
    id: 'r_s5_1',
    stageIndex: 11,
    name: 'Royal Astrolabe',
    era: 'Golden Age',
    hint: 'High alcove in the Velvet Approach.',
    lore: 'Forged for the Sultan astronomers who timed the spring campaigns by the rising of Suhail.',
    icon: 'astrolabe',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s5_2',
    stageIndex: 11,
    name: 'Eight-Point Sun Star',
    era: 'Golden Age',
    hint: 'Behind cracked masonry above the Shattered Antechamber.',
    lore: 'The sovereign emblem pinned to the standard of the unified banners of ABSaras.',
    icon: 'star',
    goldValue: RELIC_GOLD_VALUE,
  },
  {
    id: 'r_s5_3',
    stageIndex: 11,
    name: 'Diadem of Dawn',
    era: 'Founding Era',
    hint: 'Tucked high inside the Dawn Sanctuary.',
    lore: 'Preserved since the founding of ABSaras to crown the defender who unites the desert realms.',
    icon: 'crown',
    goldValue: RELIC_GOLD_VALUE,
  },
];

export const RELIC_BY_ID = new Map<string, RelicCatalogEntry>(
  RELIC_CATALOG.map((r) => [r.id, r]),
);

export function getStageRelics(stageIndex: number): RelicCatalogEntry[] {
  return RELIC_CATALOG.filter((r) => r.stageIndex === stageIndex);
}
