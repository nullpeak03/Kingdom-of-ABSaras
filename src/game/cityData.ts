import {
  CITY_GRID_SIZE,
  type BuildingDef,
  type BuildingSynergyResult,
  type CityBuildingType,
  type CityComputedStats,
  type CityState,
  type EmpireCityBonuses,
  type KingdomState,
  type OfficialDef,
  type OfficialId,
  type OfficialState,
  type PlacedBuilding,
  type PublicPetition,
  type ResourceCost,
  type TaxRate,
} from './cityTypes';
import { KINGDOMS, KINGDOM_ORDER } from './conquestData';
import type { ConquestState, KingdomId } from './conquestTypes';

export const BUILDING_ORDER: CityBuildingType[] = [
  'road',
  'cottage',
  'house',
  'villa',
  'caravanserai',
  'farm',
  'granary',
  'bazaar',
  'lumber_yard',
  'quarry',
  'smelter',
  'windcatcher',
  'fountain',
  'town_hall',
  'madrasa',
  'hammam',
  'clinic',
  'shrine',
  'wall',
  'watchtower',
  'barracks',
  'archery_range',
  'stables',
  'siege_workshop',
  'palace',
];

export const BUILDINGS: Record<CityBuildingType, BuildingDef> = {
  palace: {
    id: 'palace',
    name: 'Royal Palace Keep',
    shortName: 'Palace',
    category: 'royal',
    description: 'The sovereign heart of the city. Upgrade to expand tribute, housing, and imperial prestige.',
    cost: { gold: 0, iron: 0, timber: 0, stone: 0 },
    maxLevel: 5,
    uniquePerCity: true,
    cannotDemolish: true,
    housing: 20,
    goldProd: 35,
    order: 16,
    happiness: 10,
    defense: 40,
    supplyBonus: 4,
    summary: '+20 Pop · +35g · +40 Def',
  },
  town_hall: {
    id: 'town_hall',
    name: 'Diwan Town Hall',
    shortName: 'Diwan',
    category: 'royal',
    description: 'Seat of civic magistrates that lifts tax collection and public order across the district.',
    cost: { gold: 120, iron: 10, timber: 35, stone: 45 },
    maxLevel: 3,
    uniquePerCity: true,
    goldProd: 28,
    order: 18,
    happiness: 6,
    summary: '+28g · +18 Order · +6 Happy',
  },
  fountain: {
    id: 'fountain',
    name: 'Turquoise Fountain Plaza',
    shortName: 'Fountain',
    category: 'public',
    description: 'Shaded courtyard mosaic and cooling basin where citizens gather at dusk.',
    cost: { gold: 45, iron: 0, timber: 8, stone: 22 },
    maxLevel: 3,
    happiness: 14,
    order: 6,
    summary: '+14 Happy · +6 Order',
  },
  road: {
    id: 'road',
    name: 'Sandstone Royal Road',
    shortName: 'Road',
    category: 'royal',
    description: 'Paved avenue linking homes, markets, and barracks. Citizens prefer strolling along paved roads.',
    cost: { gold: 5, iron: 0, timber: 0, stone: 4 },
    maxLevel: 1,
    paintable: true,
    happiness: 1,
    order: 1,
    summary: 'Pathway · +1 Happy',
  },
  wall: {
    id: 'wall',
    name: 'Battlement Wall',
    shortName: 'Wall',
    category: 'military',
    description: 'Crenellated mud-brick fortification that shields the city and strengthens garrison defense.',
    cost: { gold: 20, iron: 2, timber: 4, stone: 18 },
    maxLevel: 3,
    paintable: true,
    defense: 14,
    order: 2,
    summary: '+14 Def · +2 Order',
  },
  watchtower: {
    id: 'watchtower',
    name: 'Banner Watchtower',
    shortName: 'Tower',
    category: 'military',
    description: 'Tall lookout crowned with a royal pennant that keeps patrols vigilant against raids.',
    cost: { gold: 65, iron: 8, timber: 18, stone: 28 },
    maxLevel: 3,
    defense: 28,
    order: 8,
    hpBonusPct: 1,
    summary: '+28 Def · +8 Order · +1% HP',
  },
  cottage: {
    id: 'cottage',
    name: 'Mud-Brick Cottage',
    shortName: 'Cottage',
    category: 'housing',
    description: 'Modest sun-baked family dwelling housing laborers and artisans.',
    cost: { gold: 30, iron: 0, timber: 12, stone: 10 },
    maxLevel: 3,
    housing: 14,
    goldProd: 8,
    summary: '+14 Pop · +8g',
  },
  house: {
    id: 'house',
    name: 'Courtyard House',
    shortName: 'House',
    category: 'housing',
    description: 'Two-story townhouse with shaded inner terrace for prosperous citizens.',
    cost: { gold: 70, iron: 4, timber: 24, stone: 26 },
    maxLevel: 3,
    housing: 28,
    goldProd: 18,
    happiness: 3,
    summary: '+28 Pop · +18g · +3 Happy',
  },
  villa: {
    id: 'villa',
    name: 'Noble Domed Villa',
    shortName: 'Villa',
    category: 'housing',
    description: 'Gilded merchant residence bringing substantial tax tribute and civic prestige.',
    cost: { gold: 150, iron: 10, timber: 32, stone: 48 },
    maxLevel: 3,
    housing: 42,
    goldProd: 42,
    happiness: 6,
    summary: '+42 Pop · +42g · +6 Happy',
  },
  caravanserai: {
    id: 'caravanserai',
    name: 'Grand Caravanserai',
    shortName: 'Inn',
    category: 'housing',
    description: 'Walled roadside inn welcoming travelers, merchants, and settlers from distant provinces.',
    cost: { gold: 110, iron: 5, timber: 30, stone: 36 },
    maxLevel: 3,
    housing: 32,
    goldProd: 30,
    foodProd: 6,
    summary: '+32 Pop · +30g · +6 Food',
  },
  farm: {
    id: 'farm',
    name: 'Date Palm & Wheat Farm',
    shortName: 'Farm',
    category: 'economy',
    description: 'Irrigated desert terraces producing steady grain and dates for your growing public.',
    cost: { gold: 35, iron: 0, timber: 14, stone: 6 },
    maxLevel: 3,
    foodProd: 28,
    summary: '+28 Food/day',
  },
  granary: {
    id: 'granary',
    name: 'Domed Granary',
    shortName: 'Granary',
    category: 'economy',
    description: 'Cool vaulted storehouse that preserves harvests and boosts overall food supply.',
    cost: { gold: 65, iron: 4, timber: 18, stone: 28 },
    maxLevel: 3,
    foodProd: 20,
    happiness: 5,
    order: 4,
    summary: '+20 Food · +5 Happy',
  },
  bazaar: {
    id: 'bazaar',
    name: 'Grand Bazaar',
    shortName: 'Bazaar',
    category: 'economy',
    description: 'Canopied market square bursting with spice, silk, and brass traders.',
    cost: { gold: 85, iron: 5, timber: 24, stone: 18 },
    maxLevel: 3,
    goldProd: 44,
    happiness: 7,
    summary: '+44g/day · +7 Happy',
  },
  lumber_yard: {
    id: 'lumber_yard',
    name: 'Cedar Lumber Yard',
    shortName: 'Lumber',
    category: 'economy',
    description: 'Sawmill and palm grove supplying sturdy timber for homes and siege engines.',
    cost: { gold: 45, iron: 4, timber: 8, stone: 12 },
    maxLevel: 3,
    timberProd: 22,
    summary: '+22 Timber/day',
  },
  quarry: {
    id: 'quarry',
    name: 'Sandstone Quarry',
    shortName: 'Quarry',
    category: 'economy',
    description: 'Masons cut dressed limestone and sandstone slabs for palaces and fortifications.',
    cost: { gold: 50, iron: 6, timber: 16, stone: 8 },
    maxLevel: 3,
    stoneProd: 22,
    summary: '+22 Stone/day',
  },
  smelter: {
    id: 'smelter',
    name: 'Royal Iron Smelter',
    shortName: 'Smelter',
    category: 'economy',
    description: 'Glowing blast furnace smelting ore into iron ingots for weapons and upgrades.',
    cost: { gold: 95, iron: 0, timber: 22, stone: 34 },
    maxLevel: 3,
    ironProd: 16,
    happiness: -3,
    summary: '+16 Iron/day',
  },
  windcatcher: {
    id: 'windcatcher',
    name: 'Badgir Windcatcher',
    shortName: 'Windtower',
    category: 'economy',
    description: 'Traditional Persian cooling tower that refreshes surrounding homes and keeps cellars chilled.',
    cost: { gold: 60, iron: 2, timber: 14, stone: 24 },
    maxLevel: 3,
    happiness: 11,
    foodProd: 10,
    summary: '+11 Happy · +10 Food',
  },
  madrasa: {
    id: 'madrasa',
    name: 'House of Wisdom Madrasa',
    shortName: 'Madrasa',
    category: 'public',
    description: 'Lapis-tiled academy where scholars research tactics and grant the Prince daily experience.',
    cost: { gold: 130, iron: 8, timber: 26, stone: 42 },
    maxLevel: 3,
    xpProd: 45,
    order: 10,
    happiness: 6,
    summary: '+45 Prince XP · +10 Order',
  },
  hammam: {
    id: 'hammam',
    name: 'Royal Hammam Bathhouse',
    shortName: 'Hammam',
    category: 'public',
    description: 'Steam-domed bathhouse prized by citizens for health, warmth, and leisure.',
    cost: { gold: 80, iron: 4, timber: 18, stone: 32 },
    maxLevel: 3,
    happiness: 18,
    summary: '+18 Happy',
  },
  clinic: {
    id: 'clinic',
    name: 'Bimaristan Clinic',
    shortName: 'Clinic',
    category: 'public',
    description: 'Physicians tend the populace and recover extra wounded soldiers after every siege battle.',
    cost: { gold: 105, iron: 6, timber: 22, stone: 30 },
    maxLevel: 3,
    happiness: 10,
    medicBonusPct: 10,
    hpBonusPct: 2,
    summary: '+10% Medic · +2% Army HP',
  },
  shrine: {
    id: 'shrine',
    name: 'Sunlit Shrine of Dawn',
    shortName: 'Shrine',
    category: 'public',
    description: 'Gilded pavilion of quiet lanterns that steadies spirits and strengthens realm unity.',
    cost: { gold: 95, iron: 6, timber: 16, stone: 32 },
    maxLevel: 3,
    happiness: 14,
    order: 14,
    summary: '+14 Happy · +14 Order',
  },
  barracks: {
    id: 'barracks',
    name: 'Infantry Barracks',
    shortName: 'Barracks',
    category: 'military',
    description: 'Quarters for swordsmen and shieldbearers. Expands army supply and deploys city patrols.',
    cost: { gold: 90, iron: 14, timber: 24, stone: 30 },
    maxLevel: 3,
    supplyBonus: 6,
    atkBonusPct: 3,
    defense: 22,
    order: 8,
    summary: '+6 Supply · +3% Atk · +22 Def',
  },
  archery_range: {
    id: 'archery_range',
    name: 'Archery Range',
    shortName: 'Archery',
    category: 'military',
    description: 'Practice butts and shaded pavilion sharpening composite bowmen.',
    cost: { gold: 80, iron: 10, timber: 30, stone: 14 },
    maxLevel: 3,
    supplyBonus: 4,
    atkBonusPct: 4,
    defense: 14,
    summary: '+4 Supply · +4% Atk · +14 Def',
  },
  stables: {
    id: 'stables',
    name: 'Savaran Cavalry Stables',
    shortName: 'Stables',
    category: 'military',
    description: 'Breeding pens for swift armored warhorses and mounted patrols.',
    cost: { gold: 135, iron: 18, timber: 36, stone: 20 },
    maxLevel: 3,
    supplyBonus: 6,
    atkBonusPct: 5,
    hpBonusPct: 3,
    summary: '+6 Supply · +5% Atk · +3% HP',
  },
  siege_workshop: {
    id: 'siege_workshop',
    name: 'Siege Foundry Workshop',
    shortName: 'Siege',
    category: 'military',
    description: 'Master engineers construct catapults, iron rams, and heavy fortress armor.',
    cost: { gold: 160, iron: 28, timber: 40, stone: 30 },
    maxLevel: 3,
    supplyBonus: 4,
    atkBonusPct: 6,
    hpBonusPct: 4,
    defense: 18,
    summary: '+4 Supply · +6% Atk · +4% HP',
  },
};

export const OFFICIAL_ORDER: OfficialId[] = [
  'vizier',
  'marshal',
  'architect',
  'magistrate',
  'steward',
  'astronomer',
];

export const OFFICIALS: Record<OfficialId, OfficialDef> = {
  vizier: {
    id: 'vizier',
    office: 'Grand Vizier',
    holderName: 'Farrokh of Yazd',
    title: 'Keeper of the Treasury',
    robeColor: '#7A2034',
    accentColor: '#F5C45E',
    hireCostGold: 140,
    salaryPerDay: 18,
    effectLabel: '+15% City Gold / lv',
    description: 'Audits bazaars, caravans, and noble villas to multiply daily gold revenue.',
    maxLevel: 3,
  },
  marshal: {
    id: 'marshal',
    office: 'High Marshal',
    holderName: 'General Bahram',
    title: 'Commander of the Host',
    robeColor: '#2D4D73',
    accentColor: '#F2C16B',
    hireCostGold: 160,
    salaryPerDay: 22,
    effectLabel: '+8% Atk & +6 Supply / lv',
    description: 'Drills every stationed garrison and rallies your legions during live sieges.',
    maxLevel: 3,
  },
  architect: {
    id: 'architect',
    office: 'Master Architect',
    holderName: 'Ustad Parviz',
    title: 'Royal Mason',
    robeColor: '#8E6230',
    accentColor: '#62E2DA',
    hireCostGold: 120,
    salaryPerDay: 14,
    effectLabel: '-15% Build Cost / lv',
    description: 'Streamlines scaffolding and quarries, trimming gold, timber, stone, and iron costs.',
    maxLevel: 3,
  },
  magistrate: {
    id: 'magistrate',
    office: 'Chief Magistrate',
    holderName: 'Lady Anahita',
    title: 'Voice of Justice',
    robeColor: '#2B6E68',
    accentColor: '#F2C16B',
    hireCostGold: 110,
    salaryPerDay: 12,
    effectLabel: '+10 Happy & +14 Order / lv',
    description: 'Settles merchant disputes fairly, preventing unrest across newly conquered cities.',
    maxLevel: 3,
  },
  steward: {
    id: 'steward',
    office: 'Royal Steward',
    holderName: 'Khosrow the Elder',
    title: 'Warden of Granaries',
    robeColor: '#4A6E3A',
    accentColor: '#E9A045',
    hireCostGold: 115,
    salaryPerDay: 12,
    effectLabel: '+20% Food, Timber & Stone / lv',
    description: 'Oversees canals, date groves, and stone barges to keep every warehouse overflowing.',
    maxLevel: 3,
  },
  astronomer: {
    id: 'astronomer',
    office: 'Head Astronomer',
    holderName: 'Master Shirazi',
    title: 'Reader of the Spheres',
    robeColor: '#2A2F66',
    accentColor: '#9EC5F2',
    hireCostGold: 150,
    salaryPerDay: 16,
    effectLabel: '+50 Prince XP & +5% HP / lv',
    description: 'Charts favorable campaigns and trains the Prince in timeless palace wisdom.',
    maxLevel: 3,
  },
};

const PETITION_POOL: PublicPetition[] = [
  {
    id: 'pet_grain_drought',
    speaker: 'Baker Darius',
    role: 'Bazaar Guildmaster',
    title: 'Eastern Caravan Brings Surplus Grain',
    body: 'A weary merchant train arrived at dawn with wagons of golden wheat and cedar planks. They ask for a fair royal charter.',
    choices: [
      {
        id: 'buy_all',
        label: 'Purchase the Caravan Stock',
        effectText: '-70 Gold · +90 Food · +35 Timber · +8 Happy',
        goldDelta: -70,
        foodDelta: 90,
        timberDelta: 35,
        happinessDelta: 8,
      },
      {
        id: 'tax_gate',
        label: 'Levy Standard Gate Toll',
        effectText: '+55 Gold · +4 Order · -4 Happy',
        goldDelta: 55,
        orderDelta: 4,
        happinessDelta: -4,
      },
      {
        id: 'welcome_free',
        label: 'Grant Free Entry for Settlers',
        effectText: '+12 Population · +10 Happy',
        popDelta: 12,
        happinessDelta: 10,
      },
    ],
  },
  {
    id: 'pet_quarry_vein',
    speaker: 'Foreman Soraya',
    role: 'Master Stonemason',
    title: 'Rich Sandstone & Iron Seam Found',
    body: 'Our diggers struck an ancient vein beneath the lower ridge. Funding timber shoring will yield stone and ore safely.',
    choices: [
      {
        id: 'fund_shoring',
        label: 'Fund Safe Shoring',
        effectText: '-25 Timber · +75 Stone · +30 Iron · +6 Happy',
        timberDelta: -25,
        stoneDelta: 75,
        ironDelta: 30,
        happinessDelta: 6,
      },
      {
        id: 'rush_dig',
        label: 'Push Double Shifts',
        effectText: '+90 Stone · +35 Iron · -10 Happy · -4 Order',
        stoneDelta: 90,
        ironDelta: 35,
        happinessDelta: -10,
        orderDelta: -4,
      },
    ],
  },
  {
    id: 'pet_scholars',
    speaker: 'Scribe Leila',
    role: 'Archive Keeper',
    title: 'Wandering Scholars Request Patronage',
    body: 'Astronomers and physicians fleeing distant border raids offer to lecture in our squares if we shelter their scrolls.',
    choices: [
      {
        id: 'patronize',
        label: 'Sponsor the Academy Hall',
        effectText: '-80 Gold · +140 Prince XP · +10 Happy',
        goldDelta: -80,
        xpDelta: 140,
        happinessDelta: 10,
      },
      {
        id: 'decline',
        label: 'Offer Hospitality & Decline',
        effectText: '+40 Prince XP · +3 Happy',
        xpDelta: 40,
        happinessDelta: 3,
      },
    ],
  },
  {
    id: 'pet_festival',
    speaker: 'Elder Bijan',
    role: 'Quarter Representative',
    title: 'Lantern Night at the Fountain',
    body: 'Families ask permission to hang saffron lanterns across the bazaar and distribute sweet dates to the city watch.',
    choices: [
      {
        id: 'sponsor_feast',
        label: 'Sponsor the Lantern Night',
        effectText: '-50 Gold · -35 Food · +18 Happy · +10 Order',
        goldDelta: -50,
        foodDelta: -35,
        happinessDelta: 18,
        orderDelta: 10,
      },
      {
        id: 'modest',
        label: 'Permit Modest Lanterns',
        effectText: '+6 Happy',
        happinessDelta: 6,
      },
    ],
  },
  {
    id: 'pet_wall_repair',
    speaker: 'Sergeant Omid',
    role: 'Gate Watch',
    title: 'Outer Watch Requests Iron Bolts',
    body: 'Night patrols spotted wolf packs and desert scouts near the southern cistern. Reinforced timber gates would reassure residents.',
    choices: [
      {
        id: 'reinforce',
        label: 'Dispatch Timber & Stone',
        effectText: '-20 Timber · -20 Stone · +16 Order · +6 Happy',
        timberDelta: -20,
        stoneDelta: -20,
        orderDelta: 16,
        happinessDelta: 6,
      },
      {
        id: 'double_watch',
        label: 'Post Volunteer Watchmen',
        effectText: '+8 Order · -3 Happy',
        orderDelta: 8,
        happinessDelta: -3,
      },
    ],
  },
  {
    id: 'pet_caravan_guild',
    speaker: 'Master Bahram',
    role: 'Silk Caravan Guild',
    title: 'Escort Charter for Spice Wagons',
    body: 'Merchants from the oasis road ask for a royal seal and armed escort through the canyon pass. In return, they pledge saffron duties and timber from the northern valleys.',
    choices: [
      {
        id: 'grant_charter',
        label: 'Grant Royal Escort Charter',
        effectText: '-40g · +95g Tariff · +45 Timber · +6 Happy',
        goldDelta: 55,
        timberDelta: 45,
        happinessDelta: 6,
      },
      {
        id: 'tax_heavily',
        label: 'Levy Steep Gate Toll',
        effectText: '+110g · -7 Happy',
        goldDelta: 110,
        happinessDelta: -7,
      },
    ],
  },
  {
    id: 'pet_aqueduct_silt',
    speaker: 'Engineer Soraya',
    role: 'Qanat Keeper',
    title: 'Clear the Ancient Qanat Channels',
    body: 'Spring runoff has packed pale silt into the lower irrigation arches. Clearing the stone now will swell the grain harvest and cool every courtyard fountain.',
    choices: [
      {
        id: 'fund_dredge',
        label: 'Fund Masonry Crew',
        effectText: '-30 Stone · +110 Food · +10 Happy · +60 XP',
        stoneDelta: -30,
        foodDelta: 110,
        happinessDelta: 10,
        xpDelta: 60,
      },
      {
        id: 'civic_labor',
        label: 'Call Neighborhood Work Day',
        effectText: '+60 Food · +4 Order · -4 Happy',
        foodDelta: 60,
        orderDelta: 4,
        happinessDelta: -4,
      },
    ],
  },
  {
    id: 'pet_wandering_scholars',
    speaker: 'Hakim Rostam',
    role: 'Royal Observatory',
    title: 'Travelling Stargazers Seek Patronage',
    body: 'Three astronomer-poets arrived carrying brass astrolabes and tactical treatises on siege arcs. Hosting them will draw bright newcomers and sharpen the Prince’s arts.',
    choices: [
      {
        id: 'sponsor_scholars',
        label: 'Sponsor at the Palace',
        effectText: '-65g · +140 XP · +6 Pop · +8 Happy',
        goldDelta: -65,
        xpDelta: 140,
        popDelta: 6,
        happinessDelta: 8,
      },
      {
        id: 'commission_maps',
        label: 'Purchase Siege Charts Only',
        effectText: '-25g · +70 XP',
        goldDelta: -25,
        xpDelta: 70,
      },
    ],
  },
  {
    id: 'pet_garrison_feast',
    speaker: 'Captain Farhad',
    role: 'Citadel Garrison',
    title: 'Foundry Smiths Offer Bonus Blades',
    body: 'Off-duty armorers forged extra tempered spearheads overnight and ask whether to reward the barracks mess or sell the surplus ingots at the bazaar.',
    choices: [
      {
        id: 'keep_iron',
        label: 'Stockpile for the Army',
        effectText: '-35g · +55 Iron · +8 Order',
        goldDelta: -35,
        ironDelta: 55,
        orderDelta: 8,
      },
      {
        id: 'sell_surplus',
        label: 'Auction at the Bazaar',
        effectText: '+90g · +4 Happy',
        goldDelta: 90,
        happinessDelta: 4,
      },
    ],
  },
];

let uidSeq = 1;
function makeBld(
  type: CityBuildingType,
  gx: number,
  gz: number,
  level = 1,
  rotation: 0 | 1 | 2 | 3 = 0,
  builtDay = 1,
): PlacedBuilding {
  uidSeq += 1;
  return { id: `${type}_${gx}_${gz}_${uidSeq}`, type, gx, gz, level, rotation, builtDay };
}

export function createStarterCity(kingdomId: KingdomId): CityState {
  const isCapital = kingdomId === 'absaras';
  const buildings: PlacedBuilding[] = [
    makeBld('palace', 7, 6, isCapital ? 2 : 1, 0, 1),
    // Royal boulevard
    makeBld('road', 7, 7),
    makeBld('road', 7, 8),
    makeBld('road', 7, 9),
    makeBld('road', 7, 10),
    makeBld('road', 6, 8),
    makeBld('road', 5, 8),
    makeBld('road', 8, 8),
    makeBld('road', 9, 8),
    // Scenic plaza & core civic life
    makeBld('fountain', 6, 7),
    makeBld('cottage', 5, 7),
    makeBld('cottage', 5, 9),
    makeBld('bazaar', 8, 7),
    makeBld('farm', 9, 7),
    makeBld('barracks', 8, 9),
  ];

  if (isCapital) {
    buildings.push(
      makeBld('house', 6, 9),
      makeBld('farm', 10, 7),
      makeBld('lumber_yard', 10, 8),
      makeBld('quarry', 4, 7),
      makeBld('windcatcher', 6, 6),
      makeBld('watchtower', 6, 10),
      makeBld('watchtower', 8, 10),
      makeBld('wall', 5, 10),
      makeBld('wall', 9, 10),
    );
  }

  return {
    kingdomId,
    population: isCapital ? 62 : 34,
    happiness: isCapital ? 78 : 66,
    order: isCapital ? 80 : 64,
    taxRate: 'normal',
    buildings,
    lastFestivalDay: 0,
  };
}

export function createDefaultKingdomState(): KingdomState {
  return {
    day: 1,
    timber: 160,
    stone: 160,
    food: 180,
    cities: {
      absaras: createStarterCity('absaras'),
    },
    officials: OFFICIAL_ORDER.map((id) => ({ id, hired: false, level: 1 })),
    activePetition: PETITION_POOL[0],
    lastEvent: 'Welcome to ABSaras. Expand your 3D pixel city, place synergistic districts, and press V to walk as the Prince.',
    buildingsConstructed: 0,
    walkedInCity: false,
    raidsRepelledInCity: 0,
    claimedQuests: [],
  };
}

export function ensureCity(kingdom: KingdomState, kingdomId: KingdomId): CityState {
  const existing = kingdom.cities[kingdomId];
  if (existing) return existing;
  return createStarterCity(kingdomId);
}

export function getOfficialLevel(officials: OfficialState[], id: OfficialId): number {
  const found = officials.find((o) => o.id === id);
  return found && found.hired ? Math.max(1, Math.min(3, found.level)) : 0;
}

export function getBuildCostMult(officials: OfficialState[]): number {
  const archLv = getOfficialLevel(officials, 'architect');
  return Math.max(0.5, 1 - archLv * 0.15);
}

export function getEffectiveCost(base: ResourceCost, mult: number): ResourceCost {
  return {
    gold: Math.round(base.gold * mult),
    iron: Math.round(base.iron * mult),
    timber: Math.round(base.timber * mult),
    stone: Math.round(base.stone * mult),
  };
}

export function getUpgradeCost(type: CityBuildingType, currentLevel: number, officials: OfficialState[]): ResourceCost {
  const def = BUILDINGS[type];
  const base =
    type === 'palace'
      ? { gold: 180, iron: 25, timber: 65, stone: 80 }
      : def.cost;
  const scale = currentLevel === 1 ? 1.25 : 1 + currentLevel * 0.55;
  return getEffectiveCost(
    {
      gold: Math.round(base.gold * scale),
      iron: Math.round(base.iron * scale),
      timber: Math.round(base.timber * scale),
      stone: Math.round(base.stone * scale),
    },
    getBuildCostMult(officials),
  );
}

export function canAffordCost(
  gold: number,
  iron: number,
  kingdom: Pick<KingdomState, 'timber' | 'stone'>,
  cost: ResourceCost,
): boolean {
  return gold >= cost.gold && iron >= cost.iron && kingdom.timber >= cost.timber && kingdom.stone >= cost.stone;
}

export const TRADE_ROUTE_GOLD = 22;

export function getActiveTradeRoutes(
  conquest?: Pick<ConquestState, 'kingdoms'>,
): Array<{ from: KingdomId; to: KingdomId; kind: 'empire' | 'truce' }> {
  if (!conquest) return [];
  const routes: Array<{ from: KingdomId; to: KingdomId; kind: 'empire' | 'truce' }> = [];
  const seen = new Set<string>();
  for (const id of KINGDOM_ORDER) {
    const rtA = conquest.kingdoms[id];
    if (!rtA) continue;
    for (const nb of KINGDOMS[id].neighbors) {
      const key = id < nb ? `${id}|${nb}` : `${nb}|${id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const rtB = conquest.kingdoms[nb];
      if (!rtB) continue;
      if (rtA.owner === 'player' && rtB.owner === 'player') {
        routes.push({ from: id, to: nb, kind: 'empire' });
      } else if (
        (rtA.owner === 'player' && rtB.truceTurns > 0) ||
        (rtB.owner === 'player' && rtA.truceTurns > 0)
      ) {
        routes.push({ from: id, to: nb, kind: 'truce' });
      }
    }
  }
  return routes;
}

export function getBuildingJobs(type: CityBuildingType, level: number): number {
  const lv = Math.max(1, level);
  switch (type) {
    case 'palace':
    case 'town_hall':
      return 6 * lv;
    case 'farm':
    case 'lumber_yard':
    case 'quarry':
    case 'smelter':
    case 'bazaar':
      return 5 + (lv - 1) * 3;
    case 'granary':
    case 'caravanserai':
    case 'madrasa':
    case 'hammam':
    case 'clinic':
    case 'shrine':
      return 3 + (lv - 1) * 2;
    case 'barracks':
    case 'archery_range':
    case 'stables':
    case 'siege_workshop':
      return 4 + (lv - 1) * 2;
    case 'watchtower':
      return 2 * lv;
    default:
      return 0;
  }
}

export function getBuildingSynergy(
  city: CityState,
  type: CityBuildingType,
  gx: number,
  gz: number,
  level = 1,
  ignoreBuildingId?: string,
): BuildingSynergyResult {
  const res: BuildingSynergyResult = {
    goldBonus: 0,
    foodBonus: 0,
    ironBonus: 0,
    timberBonus: 0,
    stoneBonus: 0,
    xpBonus: 0,
    happinessBonus: 0,
    defenseBonus: 0,
    supplyBonus: 0,
    atkBonusPct: 0,
    medicBonusPct: 0,
    labels: [],
    linkedCoords: [],
  };

  const def = BUILDINGS[type];
  if (!def) return res;
  const lvMult = 1 + (Math.max(1, level) - 1) * 0.45;
  const neighbors = city.buildings.filter(
    (b) =>
      b.id !== ignoreBuildingId &&
      Math.abs(b.gx - gx) + Math.abs(b.gz - gz) === 1,
  );
  if (neighbors.length === 0) return res;

  const link = (b: PlacedBuilding) => {
    if (!res.linkedCoords.some((c) => c.gx === b.gx && c.gz === b.gz)) {
      res.linkedCoords.push({ gx: b.gx, gz: b.gz });
    }
  };
  const isHousing = (t: CityBuildingType) =>
    t === 'cottage' || t === 'house' || t === 'villa' || t === 'caravanserai';
  const isScenic = (t: CityBuildingType) =>
    t === 'fountain' || t === 'shrine' || t === 'hammam' || t === 'windcatcher';
  const isMilitary = (t: CityBuildingType) =>
    t === 'barracks' || t === 'archery_range' || t === 'stables' || t === 'siege_workshop';

  const roadNb = neighbors.find((n) => n.type === 'road');
  const scenicNb = neighbors.find((n) => isScenic(n.type));
  const housingNbs = neighbors.filter((n) => isHousing(n.type));

  if (isHousing(type)) {
    if (roadNb) {
      res.goldBonus += Math.round(6 * lvMult);
      res.labels.push(`Road Access +${Math.round(6 * lvMult)}g`);
      link(roadNb);
    }
    if (scenicNb) {
      res.happinessBonus += 4;
      res.labels.push('Scenic View +4 Happy');
      link(scenicNb);
    }
    const baz = neighbors.find((n) => n.type === 'bazaar');
    if (baz) {
      res.goldBonus += Math.round(8 * lvMult);
      res.labels.push(`Market Quarter +${Math.round(8 * lvMult)}g`);
      link(baz);
    }
  } else if (type === 'farm') {
    const irr = neighbors.find(
      (n) => n.type === 'granary' || n.type === 'fountain' || n.type === 'windcatcher',
    );
    if (irr) {
      const bonus = Math.max(4, Math.round((def.foodProd ?? 10) * 0.35 * lvMult));
      res.foodBonus += bonus;
      res.labels.push(`Irrigated +${bonus} Food`);
      link(irr);
    }
  } else if (type === 'bazaar') {
    const tradeCount = Math.min(3, neighbors.filter((n) => n.type === 'road' || isHousing(n.type)).length);
    if (tradeCount > 0) {
      const bonus = tradeCount * Math.round(10 * lvMult);
      res.goldBonus += bonus;
      res.labels.push(`Bustling Trade +${bonus}g`);
      neighbors.filter((n) => n.type === 'road' || isHousing(n.type)).forEach(link);
    }
  } else if (type === 'smelter') {
    const qr = neighbors.find((n) => n.type === 'quarry');
    if (qr) {
      const bonus = Math.max(2, Math.round((def.ironProd ?? 4) * 0.4 * lvMult));
      res.ironBonus += bonus;
      res.labels.push(`Foundry Pair +${bonus} Iron`);
      link(qr);
    }
  } else if (type === 'lumber_yard' && roadNb) {
    const bonus = Math.max(2, Math.round((def.timberProd ?? 6) * 0.25 * lvMult));
    res.timberBonus += bonus;
    res.labels.push(`Timber Cartage +${bonus}t`);
    link(roadNb);
  } else if (type === 'quarry' && roadNb) {
    const bonus = Math.max(2, Math.round((def.stoneProd ?? 6) * 0.25 * lvMult));
    res.stoneBonus += bonus;
    res.labels.push(`Stone Cartage +${bonus}s`);
    link(roadNb);
  } else if (type === 'madrasa') {
    const sch = neighbors.find(
      (n) => n.type === 'shrine' || n.type === 'palace' || n.type === 'fountain',
    );
    if (sch) {
      const bonus = Math.max(8, Math.round((def.xpProd ?? 20) * 0.4 * lvMult));
      res.xpBonus += bonus;
      res.labels.push(`Scholarly Court +${bonus} XP`);
      link(sch);
    }
  } else if (type === 'clinic' && housingNbs.length > 0) {
    res.medicBonusPct += 3;
    res.happinessBonus += 3;
    res.labels.push('Ward Care +3% Medic · +3 Happy');
    housingNbs.forEach(link);
  } else if (type === 'wall') {
    const fort = neighbors.filter((n) => n.type === 'wall' || n.type === 'watchtower');
    if (fort.length > 0) {
      const bonus = Math.min(20, fort.length * 8);
      res.defenseBonus += bonus;
      res.labels.push(`Linked Rampart +${bonus} Def`);
      fort.forEach(link);
    }
  } else if (type === 'watchtower') {
    const fort = neighbors.filter((n) => n.type === 'wall' || n.type === 'barracks');
    if (fort.length > 0) {
      const bonus = Math.min(24, fort.length * 12);
      res.defenseBonus += bonus;
      res.labels.push(`Fortified Bastion +${bonus} Def`);
      fort.forEach(link);
    }
  } else if (isMilitary(type)) {
    const sup = neighbors.find((n) => n.type === 'road' || n.type === 'smelter');
    if (sup) {
      res.supplyBonus += 2;
      if (sup.type === 'smelter') {
        res.atkBonusPct += 2;
        res.labels.push('Forged Arms +2% Atk · +2 Sup');
      } else {
        res.labels.push('Supply Line +2 Sup');
      }
      link(sup);
    }
  } else if (type === 'palace' || type === 'town_hall') {
    if (roadNb) {
      res.goldBonus += 12;
      res.labels.push('Royal Boulevard +12g');
      link(roadNb);
    }
    if (scenicNb) {
      res.happinessBonus += 5;
      res.labels.push('Palace Gardens +5 Happy');
      link(scenicNb);
    }
  }

  return res;
}

export function getCityFortification(
  city: CityState,
  officials: OfficialState[],
): { defense: number; wallCount: number; towerCount: number } {
  const st = getCityStats(city, officials);
  return { defense: st.defense, wallCount: st.wallCount, towerCount: st.towerCount };
}

export function getCityStats(city: CityState, officials: OfficialState[]): CityComputedStats {
  let housingCap = 10;
  let foodProd = 0;
  let goldProd = 0;
  let ironProd = 0;
  let timberProd = 0;
  let stoneProd = 0;
  let xpProd = 0;
  let happyBonus = 50;
  let orderBonus = 52;
  let defense = 10;
  let supplyBonus = 0;
  let atkBonusPct = 0;
  let hpBonusPct = 0;
  let medicBonusPct = 0;
  let wallCount = 0;
  let towerCount = 0;
  let synergyCount = 0;
  let synergyGoldBonus = 0;
  let synergyFoodBonus = 0;
  let synergyDefenseBonus = 0;
  let jobsTotal = 0;
  let comfortScore = 0;
  let healthFaithScore = 0;
  let hasBarracks = false;
  let hasArchery = false;
  let hasStables = false;
  let hasSiegeWorkshop = false;

  for (const b of city.buildings) {
    const def = BUILDINGS[b.type];
    if (!def) continue;
    const lvMult = 1 + (Math.max(1, b.level) - 1) * 0.55;
    if (def.housing) housingCap += Math.round(def.housing * lvMult);
    if (def.foodProd) foodProd += Math.round(def.foodProd * lvMult);
    if (def.goldProd) goldProd += Math.round(def.goldProd * lvMult);
    if (def.ironProd) ironProd += Math.round(def.ironProd * lvMult);
    if (def.timberProd) timberProd += Math.round(def.timberProd * lvMult);
    if (def.stoneProd) stoneProd += Math.round(def.stoneProd * lvMult);
    if (def.xpProd) xpProd += Math.round(def.xpProd * lvMult);
    if (def.happiness) happyBonus += Math.round(def.happiness * (1 + (b.level - 1) * 0.35));
    if (def.order) orderBonus += Math.round(def.order * (1 + (b.level - 1) * 0.35));
    if (def.defense) defense += Math.round(def.defense * lvMult);
    if (def.supplyBonus) supplyBonus += Math.round(def.supplyBonus * (1 + (b.level - 1) * 0.5));
    if (def.atkBonusPct) atkBonusPct += def.atkBonusPct * b.level;
    if (def.hpBonusPct) hpBonusPct += def.hpBonusPct * b.level;
    if (def.medicBonusPct) medicBonusPct += def.medicBonusPct * b.level;
    if (b.type === 'wall') wallCount += 1;
    if (b.type === 'watchtower') towerCount += 1;
    if (b.type === 'fountain' || b.type === 'hammam' || b.type === 'windcatcher') comfortScore += 28 * b.level;
    if (b.type === 'clinic' || b.type === 'shrine' || b.type === 'madrasa') healthFaithScore += 32 * b.level;
    if (b.type === 'barracks') hasBarracks = true;
    if (b.type === 'archery_range') hasArchery = true;
    if (b.type === 'stables') hasStables = true;
    if (b.type === 'siege_workshop') hasSiegeWorkshop = true;
    jobsTotal += getBuildingJobs(b.type, b.level);

    const syn = getBuildingSynergy(city, b.type, b.gx, b.gz, b.level, b.id);
    if (syn.labels.length > 0) {
      synergyCount += syn.labels.length;
      goldProd += syn.goldBonus;
      foodProd += syn.foodBonus;
      ironProd += syn.ironBonus;
      timberProd += syn.timberBonus;
      stoneProd += syn.stoneBonus;
      xpProd += syn.xpBonus;
      happyBonus += syn.happinessBonus;
      defense += syn.defenseBonus;
      supplyBonus += syn.supplyBonus;
      atkBonusPct += syn.atkBonusPct;
      medicBonusPct += syn.medicBonusPct;
      synergyGoldBonus += syn.goldBonus;
      synergyFoodBonus += syn.foodBonus;
      synergyDefenseBonus += syn.defenseBonus;
    }
  }

  // Workforce employment & productivity
  const workablePop = Math.max(8, Math.round(city.population * 0.72));
  const jobsFilled = Math.min(jobsTotal, workablePop);
  const employmentPct = jobsTotal > 0 ? Math.round((jobsFilled / jobsTotal) * 100) : 100;

  // Population tax & tax-rate modifiers
  const taxGoldMult = city.taxRate === 'low' ? 0.8 : city.taxRate === 'high' ? 1.35 : 1.0;
  const taxHappyDelta = city.taxRate === 'low' ? 12 : city.taxRate === 'high' ? -18 : 0;
  const taxOrderDelta = city.taxRate === 'low' ? 4 : city.taxRate === 'high' ? -10 : 0;

  const vizierLv = getOfficialLevel(officials, 'vizier');
  const stewardLv = getOfficialLevel(officials, 'steward');
  const magistrateLv = getOfficialLevel(officials, 'magistrate');

  const popTax = Math.round(city.population * 0.45);
  goldProd = Math.round((goldProd + popTax) * taxGoldMult * (1 + vizierLv * 0.15));
  foodProd = Math.round(foodProd * (1 + stewardLv * 0.2));
  timberProd = Math.round(timberProd * (1 + stewardLv * 0.2));
  stoneProd = Math.round(stoneProd * (1 + stewardLv * 0.2));

  const foodUse = Math.max(4, Math.ceil(city.population * 0.42));
  const foodNet = foodProd - foodUse;

  const crowdPenalty = city.population > housingCap ? Math.min(25, (city.population - housingCap) * 2) : 0;
  const hungerPenalty = foodNet < 0 ? 14 : 0;
  const happinessTarget = Math.max(
    10,
    Math.min(100, happyBonus + taxHappyDelta + magistrateLv * 10 - crowdPenalty - hungerPenalty),
  );
  const orderTarget = Math.max(
    10,
    Math.min(100, orderBonus + taxOrderDelta + magistrateLv * 14 - Math.floor(city.population / 35) * 4),
  );

  const popNeedScale = Math.max(35, city.population);
  const needs = {
    foodPct: Math.max(0, Math.min(100, Math.round((foodProd / Math.max(1, foodUse)) * 100))),
    housingPct: Math.max(0, Math.min(100, Math.round((housingCap / Math.max(1, city.population)) * 100))),
    comfortPct: Math.max(0, Math.min(100, Math.round((comfortScore / popNeedScale) * 100))),
    orderPct: Math.max(0, Math.min(100, Math.round(city.order))),
    healthFaithPct: Math.max(0, Math.min(100, Math.round((healthFaithScore / popNeedScale) * 100))),
  };

  return {
    population: city.population,
    housingCap,
    happinessTarget,
    orderTarget,
    happiness: Math.max(0, Math.min(100, Math.round(city.happiness))),
    order: Math.max(0, Math.min(100, Math.round(city.order))),
    foodProd,
    foodUse,
    foodNet,
    goldProd,
    ironProd,
    timberProd,
    stoneProd,
    xpProd,
    defense,
    supplyBonus,
    atkBonusPct,
    hpBonusPct,
    medicBonusPct,
    buildingCount: city.buildings.length,
    wallCount,
    towerCount,
    synergyCount,
    synergyGoldBonus,
    synergyFoodBonus,
    synergyDefenseBonus,
    jobsTotal,
    jobsFilled,
    employmentPct,
    needs,
    hasBarracks,
    hasArchery,
    hasStables,
    hasSiegeWorkshop,
  };
}

export function getEmpireCityBonuses(
  kingdom: KingdomState,
  conquest?: Pick<ConquestState, 'kingdoms'>,
): EmpireCityBonuses {
  let goldPerTurn = 0;
  let ironPerTurn = 0;
  let timberPerTurn = 0;
  let stonePerTurn = 0;
  let foodNet = 0;
  let xpPerTurn = 0;
  let supplyBonus = 0;
  let atkBonusPct = 0;
  let hpBonusPct = 0;
  let medicBonusPct = 0;
  let totalPopulation = 0;
  let happySum = 0;
  let totalDefense = 0;
  let maxCityDefense = 0;
  let cityCount = 0;
  let hasStables = false;
  let hasSiegeWorkshop = false;
  let totalSynergies = 0;

  const ownedIds: KingdomId[] = conquest
    ? (Object.keys(conquest.kingdoms) as KingdomId[]).filter((id) => conquest.kingdoms[id]?.owner === 'player')
    : ['absaras'];

  for (const id of ownedIds) {
    const city = kingdom.cities[id] ?? (id === 'absaras' ? createStarterCity('absaras') : null);
    if (!city) continue;
    const st = getCityStats(city, kingdom.officials);
    goldPerTurn += st.goldProd;
    ironPerTurn += st.ironProd;
    timberPerTurn += st.timberProd;
    stonePerTurn += st.stoneProd;
    foodNet += st.foodNet;
    xpPerTurn += st.xpProd;
    supplyBonus += st.supplyBonus;
    atkBonusPct += st.atkBonusPct;
    hpBonusPct += st.hpBonusPct;
    medicBonusPct += st.medicBonusPct;
    totalPopulation += st.population;
    happySum += st.happiness;
    totalDefense += st.defense;
    if (st.defense > maxCityDefense) maxCityDefense = st.defense;
    if (st.hasStables) hasStables = true;
    if (st.hasSiegeWorkshop) hasSiegeWorkshop = true;
    totalSynergies += st.synergyCount;
    cityCount += 1;
  }

  const routes = getActiveTradeRoutes(conquest);
  const tradeRouteCount = routes.length;
  const tradeGoldPerTurn = routes.reduce(
    (sum, r) => sum + (r.kind === 'empire' ? TRADE_ROUTE_GOLD : Math.round(TRADE_ROUTE_GOLD * 0.65)),
    0,
  );
  goldPerTurn += tradeGoldPerTurn;

  const marshalLv = getOfficialLevel(kingdom.officials, 'marshal');
  const astroLv = getOfficialLevel(kingdom.officials, 'astronomer');
  supplyBonus += marshalLv * 6;
  atkBonusPct += marshalLv * 8;
  hpBonusPct += astroLv * 5;
  xpPerTurn += astroLv * 50;

  const officialUpkeep = kingdom.officials.reduce((sum, o) => {
    if (!o.hired) return sum;
    return sum + OFFICIALS[o.id].salaryPerDay * o.level;
  }, 0);

  return {
    goldPerTurn: Math.max(0, goldPerTurn - officialUpkeep),
    ironPerTurn,
    timberPerTurn,
    stonePerTurn,
    foodNet,
    xpPerTurn,
    supplyBonus,
    atkBonusPct: Math.min(80, atkBonusPct),
    hpBonusPct: Math.min(80, hpBonusPct),
    medicBonusPct: Math.min(50, medicBonusPct),
    buildCostMult: getBuildCostMult(kingdom.officials),
    totalPopulation,
    avgHappiness: cityCount > 0 ? Math.round(happySum / cityCount) : 70,
    totalDefense,
    maxCityDefense,
    cityCount,
    officialUpkeep,
    hasStables,
    hasSiegeWorkshop,
    tradeRouteCount,
    tradeGoldPerTurn,
    totalSynergies,
  };
}

export function canPlaceBuildingAt(
  city: CityState,
  type: CityBuildingType,
  gx: number,
  gz: number,
): { ok: boolean; reason?: string } {
  if (gx < 0 || gz < 0 || gx >= CITY_GRID_SIZE || gz >= CITY_GRID_SIZE) {
    return { ok: false, reason: 'Outside city plateau.' };
  }
  const def = BUILDINGS[type];
  if (def.uniquePerCity && city.buildings.some((b) => b.type === type)) {
    return { ok: false, reason: `Only one ${def.name} per city.` };
  }
  if (city.buildings.some((b) => b.gx === gx && b.gz === gz)) {
    return { ok: false, reason: 'Tile already occupied.' };
  }
  return { ok: true };
}

export function canMoveBuildingAt(
  city: CityState,
  buildingId: string,
  gx: number,
  gz: number,
): { ok: boolean; reason?: string } {
  if (gx < 0 || gz < 0 || gx >= CITY_GRID_SIZE || gz >= CITY_GRID_SIZE) {
    return { ok: false, reason: 'Outside city plateau.' };
  }
  if (city.buildings.some((b) => b.id !== buildingId && b.gx === gx && b.gz === gz)) {
    return { ok: false, reason: 'Tile already occupied.' };
  }
  return { ok: true };
}

export function advanceKingdomDay(
  kingdom: KingdomState,
  conquest: ConquestState,
): {
  nextKingdom: KingdomState;
  goldDelta: number;
  ironDelta: number;
  timberDelta: number;
  stoneDelta: number;
  foodDelta: number;
  xpDelta: number;
  tradeGold: number;
  summary: string;
} {
  const nextDay = kingdom.day + 1;
  const nextCities: Partial<Record<KingdomId, CityState>> = { ...kingdom.cities };
  let goldGain = 0;
  let ironGain = 0;
  let timberGain = 0;
  let stoneGain = 0;
  let foodDelta = 0;
  let xpGain = 0;
  let popGrowthTotal = 0;

  const ownedIds = (Object.keys(conquest.kingdoms) as KingdomId[]).filter(
    (id) => conquest.kingdoms[id]?.owner === 'player',
  );

  for (const id of ownedIds) {
    const city = ensureCity(kingdom, id);
    const st = getCityStats(city, kingdom.officials);
    const nextHappy = Math.round(city.happiness + (st.happinessTarget - city.happiness) * 0.45);
    const nextOrder = Math.round(city.order + (st.orderTarget - city.order) * 0.45);

    let popDelta = 0;
    if (st.foodNet >= 0 && nextHappy >= 55 && city.population < st.housingCap) {
      popDelta = Math.min(st.housingCap - city.population, Math.max(2, Math.round((nextHappy - 40) / 10)));
    } else if (st.foodNet < -10 && kingdom.food + foodDelta <= 0 && city.population > 12) {
      popDelta = -3;
    }
    popGrowthTotal += popDelta;

    nextCities[id] = {
      ...city,
      population: Math.max(10, city.population + popDelta),
      happiness: Math.max(5, Math.min(100, nextHappy)),
      order: Math.max(5, Math.min(100, nextOrder)),
    };

    goldGain += st.goldProd;
    ironGain += st.ironProd;
    timberGain += st.timberProd;
    stoneGain += st.stoneProd;
    foodDelta += st.foodNet;
    xpGain += st.xpProd;
  }

  const routes = getActiveTradeRoutes(conquest);
  const tradeGold = routes.reduce(
    (sum, r) => sum + (r.kind === 'empire' ? TRADE_ROUTE_GOLD : Math.round(TRADE_ROUTE_GOLD * 0.65)),
    0,
  );
  goldGain += tradeGold;

  const astroLv = getOfficialLevel(kingdom.officials, 'astronomer');
  xpGain += astroLv * 50;

  const upkeep = kingdom.officials.reduce(
    (sum, o) => sum + (o.hired ? OFFICIALS[o.id].salaryPerDay * o.level : 0),
    0,
  );
  const netGold = goldGain - upkeep;

  let activePetition = kingdom.activePetition;
  if (!activePetition && nextDay % 2 === 0) {
    activePetition = PETITION_POOL[nextDay % PETITION_POOL.length];
  }

  const tradeNote = tradeGold > 0 ? `, +${tradeGold}g caravans` : '';
  const summary = `Day ${nextDay}: ${netGold >= 0 ? '+' : ''}${netGold}g${tradeNote}, +${ironGain} Iron, +${timberGain} Timber, +${stoneGain} Stone, ${foodDelta >= 0 ? '+' : ''}${foodDelta} Food${popGrowthTotal !== 0 ? `, ${popGrowthTotal > 0 ? '+' : ''}${popGrowthTotal} Pop` : ''}.`;

  return {
    nextKingdom: {
      ...kingdom,
      day: nextDay,
      timber: Math.max(0, kingdom.timber + timberGain),
      stone: Math.max(0, kingdom.stone + stoneGain),
      food: Math.max(0, kingdom.food + foodDelta),
      cities: nextCities,
      activePetition,
      lastEvent: summary,
    },
    goldDelta: netGold,
    ironDelta: ironGain,
    timberDelta: timberGain,
    stoneDelta: stoneGain,
    foodDelta,
    xpDelta: xpGain,
    tradeGold,
    summary,
  };
}

export function getOfficialUpgradeCost(id: OfficialId, currentLevel: number): number {
  return Math.round(OFFICIALS[id].hireCostGold * (0.9 + currentLevel * 0.65));
}

export const FESTIVAL_COST = { gold: 75, food: 45 };
export const TAX_LABELS: Record<TaxRate, { label: string; hint: string }> = {
  low: { label: 'Low', hint: '-20% tax · +12 Happy' },
  normal: { label: 'Normal', hint: 'Balanced' },
  high: { label: 'High', hint: '+35% tax · -18 Happy' },
};
