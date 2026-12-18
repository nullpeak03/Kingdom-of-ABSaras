import type {
  ArmyCounts,
  BattleConfig,
  BattleOutcome,
  ConquestBounty,
  ConquestState,
  DecreeDef,
  DecreeId,
  KingdomDef,
  KingdomId,
  KingdomRuntimeState,
  UnitClass,
  UnitDef,
  UpgradeDef,
  UpgradeKey,
  UpgradeLevels,
  WeatherKind,
} from './conquestTypes';

import type { StoryState } from './types';

export const FEAST_GOLD_COST = 60;
export const SABOTAGE_GOLD_COST = 55;
export const TRUCE_GOLD_COST = 80;
export const STABILIZE_GOLD_COST = 40;

export interface DiplomacyCosts {
  sabotageCost: number;
  truceCost: number;
  stabilizeCost: number;
  tributePowerRatio: number;
  captureUnrestTurns: number;
  lootGoldMult: number;
}

export function getDiplomacyCosts(
  story?: Pick<StoryState, 'alignment' | 'storyFlags'>,
  kingdomId?: KingdomId,
): DiplomacyCosts {
  const alignment = story?.alignment ?? 0;
  const flags = new Set(story?.storyFlags ?? []);
  const isMerciful = alignment >= 25;
  const isIron = alignment <= -25;
  const isAmnesty = flags.has('charter_amnesty');
  const isTribute = flags.has('charter_tribute');
  const isYazdParley = kingdomId === 'yazd' && flags.has('yazd_parley');

  let truceCost = TRUCE_GOLD_COST - (isMerciful ? 20 : 0);
  if (isYazdParley) truceCost = Math.round(truceCost * 0.5);
  const stabilizeCost = Math.max(
    10,
    Math.round((STABILIZE_GOLD_COST - (isMerciful ? 10 : 0)) * (isAmnesty ? 0.5 : 1)),
  );
  const sabotageCost = Math.max(25, SABOTAGE_GOLD_COST - (isIron ? 15 : 0));
  const tributePowerRatio = isYazdParley ? 1.32 : isIron ? 1.38 : 1.55;
  const captureUnrestTurns = isTribute ? 2 : isAmnesty || isMerciful ? 0 : 1;
  const lootGoldMult = isTribute ? 1.1 : 1;

  return {
    sabotageCost,
    truceCost: Math.max(20, truceCost),
    stabilizeCost,
    tributePowerRatio,
    captureUnrestTurns,
    lootGoldMult,
  };
}

export function applyStoryConquestModifiers(
  conquest: ConquestState,
  story: StoryState,
): { conquest: ConquestState; story: StoryState; notes: string[] } {
  if (!conquest.unlocked || story.conquestModifiersApplied) {
    return { conquest, story, notes: [] };
  }
  const flags = new Set(story.storyFlags);
  const army = cloneArmy(conquest.army);
  let morale = conquest.morale;
  const notes: string[] = [];

  if (flags.has('saved_captain')) {
    army.swordsman += 1;
    army.shieldbearer += 1;
    notes.push('Captain Bahram’s loyalists joined (+1 Swordsman, +1 Shieldbearer).');
  }
  if (flags.has('refused_oath')) {
    morale = Math.min(100, morale + 15);
    notes.push('Refusing the Ash Oath rallied your host (+15 morale).');
  } else if (flags.has('ash_oath')) {
    morale = Math.max(25, morale - 10);
    notes.push('The Ash Oath casts dread (-10 morale, +10% attack in your first siege).');
  }

  return {
    conquest: {
      ...conquest,
      army,
      morale,
      lastTurnEvent: notes.length > 0 ? notes.join(' ') : conquest.lastTurnEvent,
    },
    story: {
      ...story,
      conquestModifiersApplied: true,
    },
    notes,
  };
}

export const DECREES: DecreeDef[] = [
  {
    id: 'monopoly',
    name: 'Silk Road Charter',
    effectLabel: '+25% Gold Tribute',
    description: 'Royal customs houses tax merchant caravans along every controlled highway.',
    costGold: 90,
    costIron: 0,
  },
  {
    id: 'conscription',
    name: 'Levied Vanguard',
    effectLabel: '+12 Army Supply · -15% Upkeep',
    description: 'Provincial governors supply grain and reserve billets for standing regiments.',
    costGold: 80,
    costIron: 15,
  },
  {
    id: 'truce_edict',
    name: 'Edict of Peace',
    effectLabel: '+12 Morale · Clears Unrest',
    description: 'Proclaims seasonal amnesty across all conquered provinces and lifts morale.',
    costGold: 75,
    costIron: 0,
  },
  {
    id: 'smithy',
    name: 'Imperial Forge Mandate',
    effectLabel: '+30% Iron · +10% Army Atk',
    description: 'Dedicates every smelter to tempered blades and heavy siege bolts.',
    costGold: 100,
    costIron: 10,
  },
];

export function enactDecree(state: ConquestState, decreeId: DecreeId): ConquestState {
  const def = DECREES.find((d) => d.id === decreeId);
  if (!def || state.activeDecree === decreeId) return state;
  if (state.gold < def.costGold || state.iron < def.costIron) return state;
  const nextKingdoms = { ...state.kingdoms };
  let morale = state.morale;
  if (decreeId === 'truce_edict') {
    morale = Math.min(100, morale + 12);
    for (const id of KINGDOM_ORDER) {
      if (nextKingdoms[id].owner === 'player' && nextKingdoms[id].unrestTurns > 0) {
        nextKingdoms[id] = { ...nextKingdoms[id], unrestTurns: 0 };
      }
    }
  }
  return {
    ...state,
    gold: state.gold - def.costGold,
    iron: state.iron - def.costIron,
    morale,
    kingdoms: nextKingdoms,
    activeDecree: decreeId,
    lastTurnEvent: `Enacted Royal Decree: ${def.name} (${def.effectLabel}).`,
  };
}

const REGIONAL_WEATHER_POOLS: Record<KingdomId, WeatherKind[]> = {
  absaras: ['clear', 'wind_east', 'clear', 'dusk_rain'],
  shiraz: ['clear', 'dusk_rain', 'wind_east', 'clear'],
  yazd: ['clear', 'sandstorm', 'scorching', 'wind_east', 'clear'],
  hormuz: ['dusk_rain', 'clear', 'wind_east', 'wind_west', 'dusk_rain'],
  bam: ['sandstorm', 'scorching', 'clear', 'sandstorm', 'wind_west'],
  alamut: ['wind_west', 'dusk_rain', 'clear', 'wind_east', 'wind_west'],
  bukhara: ['wind_west', 'dusk_rain', 'wind_east', 'clear'],
  kerman: ['scorching', 'sandstorm', 'clear', 'scorching', 'wind_west'],
  merv: ['sandstorm', 'wind_east', 'clear', 'scorching'],
  samarkand: ['wind_east', 'clear', 'wind_west', 'sandstorm', 'clear'],
  persepolis: ['scorching', 'clear', 'wind_west', 'sandstorm'],
  ctesiphon: ['clear', 'scorching', 'wind_west', 'dusk_rain', 'sandstorm'],
};

export function rollRegionWeather(id: KingdomId, turn: number, cycle: number): WeatherKind {
  const pool = REGIONAL_WEATHER_POOLS[id];
  const seed = id.charCodeAt(0) * 7 + id.charCodeAt(1) * 13 + turn * 5 + cycle * 11;
  return pool[Math.abs(seed) % pool.length];
}

export const UNIT_ORDER: UnitClass[] = [
  'swordsman',
  'archer',
  'shieldbearer',
  'cavalry',
  'catapult',
];

export const UNITS: Record<UnitClass, UnitDef> = {
  swordsman: {
    id: 'swordsman',
    name: 'Swordsman',
    shortName: 'Sword',
    hotkey: '1',
    role: 'Balanced melee infantry',
    goldCost: 35,
    ironCost: 0,
    supply: 1,
    hp: 95,
    attack: 16,
    range: 46,
    speed: 132,
    attackCooldown: 0.78,
    deployCooldown: 0.9,
    deployBatch: 2,
    powerWeight: 10,
    strongAgainst: 'Archers up close',
  },
  archer: {
    id: 'archer',
    name: 'Archer',
    shortName: 'Archer',
    hotkey: '2',
    role: 'Long-range volley support',
    goldCost: 45,
    ironCost: 5,
    supply: 1,
    hp: 64,
    attack: 14,
    range: 330,
    speed: 118,
    attackCooldown: 1.35,
    deployCooldown: 1.1,
    deployBatch: 2,
    powerWeight: 12,
    strongAgainst: 'Swordsmen at range',
  },
  shieldbearer: {
    id: 'shieldbearer',
    name: 'Shieldbearer',
    shortName: 'Shield',
    hotkey: '3',
    role: 'Heavy armored frontline wall',
    goldCost: 65,
    ironCost: 15,
    supply: 2,
    hp: 210,
    attack: 14,
    range: 44,
    speed: 88,
    attackCooldown: 1.05,
    deployCooldown: 1.45,
    deployBatch: 1,
    powerWeight: 18,
    strongAgainst: 'Absorbs arrow volleys',
  },
  cavalry: {
    id: 'cavalry',
    name: 'Savaran Cavalry',
    shortName: 'Cavalry',
    hotkey: '4',
    role: 'Swift shock lancers',
    goldCost: 115,
    ironCost: 25,
    supply: 3,
    hp: 165,
    attack: 28,
    range: 58,
    speed: 225,
    attackCooldown: 0.92,
    deployCooldown: 2.1,
    deployBatch: 1,
    powerWeight: 28,
    unlockedBy: 'samarkand',
    unlockedByBarracks: 3,
    strongAgainst: 'Archers & flanking',
  },
  catapult: {
    id: 'catapult',
    name: 'Siege Catapult',
    shortName: 'Catapult',
    hotkey: '5',
    role: 'Artillery siege engine',
    goldCost: 165,
    ironCost: 55,
    supply: 4,
    hp: 240,
    attack: 58,
    range: 470,
    speed: 52,
    attackCooldown: 3.1,
    deployCooldown: 3.8,
    deployBatch: 1,
    powerWeight: 42,
    unlockedBy: 'kerman',
    unlockedByBarracks: 4,
    strongAgainst: 'Gates & Shieldbearers',
  },
};

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'barracks',
    name: 'Royal Barracks',
    effectLabel: 'Raises army supply cap (+18 per tier)',
    maxLevel: 5,
    baseGold: 160,
    baseIron: 25,
    goldStep: 140,
    ironStep: 35,
  },
  {
    id: 'armory',
    name: 'Citadel Armory',
    effectLabel: '+15% damage for all soldiers',
    maxLevel: 5,
    baseGold: 140,
    baseIron: 35,
    goldStep: 130,
    ironStep: 40,
  },
  {
    id: 'shieldsmith',
    name: 'Masonry & Forges',
    effectLabel: '+15% soldier health & +250 gate HP',
    maxLevel: 5,
    baseGold: 140,
    baseIron: 40,
    goldStep: 125,
    ironStep: 45,
  },
  {
    id: 'treasury',
    name: 'Royal Treasury',
    effectLabel: '+30% tribute Gold & Iron each turn',
    maxLevel: 5,
    baseGold: 180,
    baseIron: 15,
    goldStep: 155,
    ironStep: 25,
  },
];

export const KINGDOM_ORDER: KingdomId[] = [
  'absaras',
  'shiraz',
  'alamut',
  'hormuz',
  'yazd',
  'bukhara',
  'bam',
  'kerman',
  'merv',
  'samarkand',
  'persepolis',
  'ctesiphon',
];

export const RIVAL_KINGDOMS: KingdomId[] = KINGDOM_ORDER.filter((id) => id !== 'absaras');

export const KINGDOMS: Record<KingdomId, KingdomDef> = {
  absaras: {
    id: 'absaras',
    name: 'ABSaras',
    title: 'Royal Capital',
    tier: 0,
    terrain: 'oasis',
    mapX: 16,
    mapY: 48,
    neighbors: ['alamut', 'yazd', 'shiraz'],
    goldIncome: 115,
    ironIncome: 25,
    lootGold: 0,
    lootIron: 0,
    baseGateHp: 1100,
    baseGarrison: emptyArmy(),
    commanderName: 'King of ABSaras',
    commanderHp: 10,
    bannerColor: '#D98A2B',
    accentColor: '#B8292F',
    description: 'Your reclaimed sandstone citadel overlooking the western riverlands and desert roads.',
  },
  shiraz: {
    id: 'shiraz',
    name: 'Gardens of Shiraz',
    title: 'Cypress Valley',
    tier: 1,
    terrain: 'garden',
    mapX: 28,
    mapY: 66,
    neighbors: ['absaras', 'yazd', 'hormuz'],
    goldIncome: 105,
    ironIncome: 15,
    lootGold: 210,
    lootIron: 35,
    baseGateHp: 580,
    baseGarrison: { swordsman: 6, archer: 3, shieldbearer: 1, cavalry: 0, catapult: 0 },
    commanderName: 'Lady Parisa of Shiraz',
    commanderHp: 170,
    bannerColor: '#3A7D56',
    accentColor: '#F0D07A',
    unlockNote: 'Lush orchards & silk weavers (+105 Gold/turn)',
    description: 'A terraced rose-and-cypress valley guarding the sunlit highway to the southern strait.',
  },
  yazd: {
    id: 'yazd',
    name: 'Oasis of Yazd',
    title: 'Caravan Crossroads',
    tier: 1,
    terrain: 'oasis',
    mapX: 40,
    mapY: 46,
    neighbors: ['absaras', 'alamut', 'shiraz', 'hormuz', 'kerman', 'bukhara'],
    goldIncome: 95,
    ironIncome: 20,
    lootGold: 220,
    lootIron: 45,
    baseGateHp: 620,
    baseGarrison: { swordsman: 7, archer: 3, shieldbearer: 1, cavalry: 0, catapult: 0 },
    commanderName: 'Emir Darius of Yazd',
    commanderHp: 180,
    bannerColor: '#9A4E2E',
    accentColor: '#E5B26B',
    unlockNote: 'Controls central caravan roads (+95 Gold/turn)',
    description: 'A wind-tower oasis guarding the vital heartland road between every rival province.',
  },
  hormuz: {
    id: 'hormuz',
    name: 'Port of Hormuz',
    title: 'Turquoise Strait',
    tier: 1,
    terrain: 'coast',
    mapX: 44,
    mapY: 74,
    neighbors: ['shiraz', 'yazd', 'bam'],
    goldIncome: 130,
    ironIncome: 15,
    lootGold: 260,
    lootIron: 35,
    baseGateHp: 680,
    baseGarrison: { swordsman: 5, archer: 6, shieldbearer: 2, cavalry: 0, catapult: 0 },
    commanderName: 'Admiral Shirin',
    commanderHp: 195,
    bannerColor: '#256F72',
    accentColor: '#8BE2DC',
    unlockNote: 'Rich coastal tribute (+130 Gold/turn)',
    description: 'A bustling harbor defended by sharp-eyed corsair archers and sea-wall gates.',
  },
  bam: {
    id: 'bam',
    name: 'Citadel of Bam',
    title: 'Adobe Dunes',
    tier: 2,
    terrain: 'desert_ruin',
    mapX: 60,
    mapY: 70,
    neighbors: ['hormuz', 'kerman', 'persepolis'],
    goldIncome: 115,
    ironIncome: 35,
    lootGold: 300,
    lootIron: 65,
    baseGateHp: 800,
    baseGarrison: { swordsman: 8, archer: 5, shieldbearer: 3, cavalry: 1, catapult: 0 },
    commanderName: 'Sheikh Arash',
    commanderHp: 235,
    bannerColor: '#B56B2D',
    accentColor: '#F5D08A',
    unlockNote: 'Ancient mud-brick bastion (+115 Gold, +35 Iron/turn)',
    description: 'A sprawling sun-baked fortress rising from sweeping saffron dunes near the southern sea.',
  },
  alamut: {
    id: 'alamut',
    name: 'Fortress of Alamut',
    title: 'Northern Peaks',
    tier: 2,
    terrain: 'mountain',
    mapX: 28,
    mapY: 26,
    neighbors: ['absaras', 'yazd', 'bukhara'],
    goldIncome: 100,
    ironIncome: 45,
    lootGold: 310,
    lootIron: 85,
    baseGateHp: 820,
    baseGarrison: { swordsman: 9, archer: 6, shieldbearer: 3, cavalry: 0, catapult: 0 },
    commanderName: 'Master Rostam',
    commanderHp: 245,
    bannerColor: '#5B3548',
    accentColor: '#DF9BB7',
    unlockNote: 'Highland ironworks (+45 Iron/turn)',
    description: 'A high crag citadel flanking the northern ridge, manned by swift mountain skirmishers.',
  },
  bukhara: {
    id: 'bukhara',
    name: 'Peaks of Bukhara',
    title: 'Frost Pass',
    tier: 2,
    terrain: 'snow',
    mapX: 48,
    mapY: 18,
    neighbors: ['alamut', 'yazd', 'samarkand', 'merv'],
    goldIncome: 110,
    ironIncome: 55,
    lootGold: 330,
    lootIron: 95,
    baseGateHp: 880,
    baseGarrison: { swordsman: 8, archer: 5, shieldbearer: 4, cavalry: 1, catapult: 0 },
    commanderName: 'Atabeg Timur',
    commanderHp: 265,
    bannerColor: '#3E5E7A',
    accentColor: '#CFE6F7',
    unlockNote: 'Silver-ore high mines (+55 Iron/turn)',
    description: 'A snow-dusted citadel guarding the icy mountain road between Alamut and Samarkand.',
  },
  kerman: {
    id: 'kerman',
    name: 'Mines of Kerman',
    title: 'Copper Escarpment',
    tier: 2,
    terrain: 'foundry',
    mapX: 59,
    mapY: 48,
    neighbors: ['yazd', 'bam', 'merv', 'persepolis'],
    goldIncome: 95,
    ironIncome: 80,
    lootGold: 350,
    lootIron: 145,
    baseGateHp: 940,
    baseGarrison: { swordsman: 7, archer: 5, shieldbearer: 6, cavalry: 1, catapult: 0 },
    commanderName: 'Warden Kaveh',
    commanderHp: 280,
    bannerColor: '#7B4728',
    accentColor: '#F0A868',
    unlockNote: 'Unlocks Siege Catapult recruitment',
    description: 'Armored mountain foundries rich in iron ore and defended by dense shield walls.',
  },
  merv: {
    id: 'merv',
    name: 'Oasis of Merv',
    title: 'Queen of Cities',
    tier: 3,
    terrain: 'steppe',
    mapX: 72,
    mapY: 36,
    neighbors: ['bukhara', 'kerman', 'samarkand', 'ctesiphon', 'persepolis'],
    goldIncome: 155,
    ironIncome: 50,
    lootGold: 410,
    lootIron: 105,
    baseGateHp: 1020,
    baseGarrison: { swordsman: 9, archer: 7, shieldbearer: 5, cavalry: 3, catapult: 0 },
    commanderName: 'Vizier-General Nader',
    commanderHp: 320,
    bannerColor: '#4E6B3A',
    accentColor: '#E9C66B',
    unlockNote: 'Silk Road libraries (+155 Gold/turn)',
    description: 'A legendary walled crossroads of libraries and armored horse-guards on the eastern steppe.',
  },
  samarkand: {
    id: 'samarkand',
    name: 'Citadel of Samarkand',
    title: 'Steppe Gateway',
    tier: 3,
    terrain: 'steppe',
    mapX: 68,
    mapY: 16,
    neighbors: ['bukhara', 'merv', 'ctesiphon'],
    goldIncome: 150,
    ironIncome: 50,
    lootGold: 430,
    lootIron: 115,
    baseGateHp: 1080,
    baseGarrison: { swordsman: 9, archer: 7, shieldbearer: 4, cavalry: 4, catapult: 0 },
    commanderName: 'Khan Farhad',
    commanderHp: 335,
    bannerColor: '#36547A',
    accentColor: '#9EC5F2',
    unlockNote: 'Unlocks Savaran Cavalry recruitment',
    description: 'Domed jewel of the northern pass, renowned for thunderous armored lancers.',
  },
  persepolis: {
    id: 'persepolis',
    name: 'Ruins of Persepolis',
    title: 'Hall of Columns',
    tier: 3,
    terrain: 'imperial',
    mapX: 80,
    mapY: 60,
    neighbors: ['bam', 'kerman', 'merv', 'ctesiphon'],
    goldIncome: 175,
    ironIncome: 65,
    lootGold: 480,
    lootIron: 140,
    baseGateHp: 1180,
    baseGarrison: { swordsman: 10, archer: 8, shieldbearer: 6, cavalry: 3, catapult: 1 },
    commanderName: 'Satrap Cyrus',
    commanderHp: 375,
    bannerColor: '#8B3A2B',
    accentColor: '#F5C45E',
    unlockNote: 'Ancient royal treasury (+175 Gold, +65 Iron/turn)',
    description: 'Towering ceremonial terraces of fluted limestone guarded by disciplined Immortal veterans.',
  },
  ctesiphon: {
    id: 'ctesiphon',
    name: 'Imperium of Ctesiphon',
    title: 'Sovereign Seat',
    tier: 4,
    terrain: 'imperial',
    mapX: 88,
    mapY: 30,
    neighbors: ['samarkand', 'merv', 'persepolis'],
    goldIncome: 230,
    ironIncome: 100,
    lootGold: 680,
    lootIron: 210,
    baseGateHp: 1480,
    baseGarrison: { swordsman: 12, archer: 9, shieldbearer: 7, cavalry: 5, catapult: 2 },
    commanderName: 'Emperor Khosrow',
    commanderHp: 465,
    bannerColor: '#7A1F28',
    accentColor: '#F2C16B',
    unlockNote: 'Final rival realm — completes Empire Cycle',
    description: 'The towering eastern imperial fortress. Shatter its gates to unite all twelve realms.',
  },
};

export function emptyArmy(): ArmyCounts {
  return { swordsman: 0, archer: 0, shieldbearer: 0, cavalry: 0, catapult: 0 };
}

export function cloneArmy(a: ArmyCounts): ArmyCounts {
  return {
    swordsman: Math.max(0, Math.floor(a.swordsman || 0)),
    archer: Math.max(0, Math.floor(a.archer || 0)),
    shieldbearer: Math.max(0, Math.floor(a.shieldbearer || 0)),
    cavalry: Math.max(0, Math.floor(a.cavalry || 0)),
    catapult: Math.max(0, Math.floor(a.catapult || 0)),
  };
}

export function totalUnits(a: ArmyCounts): number {
  return UNIT_ORDER.reduce((sum, k) => sum + (a[k] || 0), 0);
}

export function usedSupply(a: ArmyCounts): number {
  return UNIT_ORDER.reduce((sum, k) => sum + (a[k] || 0) * UNITS[k].supply, 0);
}

export function maxSupply(upgrades: UpgradeLevels, extraSupply = 0, activeDecree: DecreeId | null = null): number {
  return 24 + (upgrades.barracks - 1) * 18 + extraSupply + (activeDecree === 'conscription' ? 12 : 0);
}

export function upgradeCost(key: UpgradeKey, currentLevel: number): { gold: number; iron: number } {
  const def = UPGRADES.find((u) => u.id === key)!;
  return {
    gold: def.baseGold + (currentLevel - 1) * def.goldStep,
    iron: def.baseIron + (currentLevel - 1) * def.ironStep,
  };
}

export function isUnitUnlocked(unit: UnitClass, state: ConquestState): boolean {
  const def = UNITS[unit];
  if (!def.unlockedBy) return true;
  if (state.kingdoms[def.unlockedBy]?.owner === 'player') return true;
  if (def.unlockedByBarracks && state.upgrades.barracks >= def.unlockedByBarracks) return true;
  return false;
}

export function getArmyUpkeep(a: ArmyCounts): number {
  return Math.floor(usedSupply(a) * 0.5);
}

export function getMoraleMultiplier(morale: number): number {
  if (morale >= 75) return 1.1;
  if (morale < 40) return 0.85;
  return 1.0;
}

export function getMoraleStatus(morale: number): { label: 'High' | 'Steadfast' | 'Shaken'; pctLabel: string } {
  if (morale >= 75) return { label: 'High', pctLabel: '+10% Atk' };
  if (morale < 40) return { label: 'Shaken', pctLabel: '-15% Atk' };
  return { label: 'Steadfast', pctLabel: 'Normal' };
}

export function estimateGarrisonTier(garrison: ArmyCounts): string {
  const p = getArmyPower(garrison, 1, 1);
  if (p < 140) return 'Light (~' + Math.max(5, Math.round(totalUnits(garrison) / 2) * 2) + ')';
  if (p < 260) return 'Moderate (~' + Math.round(totalUnits(garrison) / 3) * 3 + ')';
  if (p < 420) return 'Heavy (~' + Math.round(totalUnits(garrison) / 4) * 4 + ')';
  return 'Formidable (~' + Math.round(totalUnits(garrison) / 5) * 5 + ')';
}

export function getTurnIncome(state: ConquestState): {
  grossGold: number;
  upkeepGold: number;
  gold: number;
  iron: number;
} {
  let gold = 0;
  let iron = 0;
  for (const id of KINGDOM_ORDER) {
    const rt = state.kingdoms[id];
    if (rt.owner === 'player') {
      const unrestFactor = rt.unrestTurns > 0 ? 0.5 : 1;
      gold += KINGDOMS[id].goldIncome * unrestFactor;
      iron += KINGDOMS[id].ironIncome * unrestFactor;
    }
  }
  const mult = 1 + (state.upgrades.treasury - 1) * 0.3;
  const goldDecree = state.activeDecree === 'monopoly' ? 1.25 : 1;
  const ironDecree = state.activeDecree === 'smithy' ? 1.3 : 1;
  const upkeepDecree = state.activeDecree === 'conscription' ? 0.85 : 1;
  const grossGold = Math.round(gold * mult * goldDecree);
  const upkeepGold = Math.round(getArmyUpkeep(state.army) * upkeepDecree);
  return {
    grossGold,
    upkeepGold,
    gold: grossGold - upkeepGold,
    iron: Math.round(iron * mult * ironDecree),
  };
}

export function getAttackMultiplier(
  upgrades: UpgradeLevels,
  relicCount: number,
  morale = 60,
  cityAtkBonusPct = 0,
  activeDecree: DecreeId | null = null,
): number {
  const decreeMult = activeDecree === 'smithy' ? 1.1 : 1;
  return (
    (1 + (upgrades.armory - 1) * 0.15 + cityAtkBonusPct / 100) *
    (1 + relicCount * 0.02) *
    getMoraleMultiplier(morale) *
    decreeMult
  );
}

export function getHpMultiplier(upgrades: UpgradeLevels, cityHpBonusPct = 0): number {
  return 1 + (upgrades.shieldsmith - 1) * 0.15 + cityHpBonusPct / 100;
}

export function getArmyPower(a: ArmyCounts, atkMult = 1, hpMult = 1): number {
  const base = UNIT_ORDER.reduce((sum, k) => sum + (a[k] || 0) * UNITS[k].powerWeight, 0);
  return Math.round(base * Math.sqrt(atkMult * hpMult));
}

export function scaleGarrison(base: ArmyCounts, cycle: number): ArmyCounts {
  const mult = 1 + (cycle - 1) * 0.38;
  return {
    swordsman: Math.round(base.swordsman * mult),
    archer: Math.round(base.archer * mult),
    shieldbearer: Math.round(base.shieldbearer * mult),
    cavalry: Math.round(base.cavalry * mult),
    catapult: Math.round(base.catapult * mult),
  };
}

export function isKingdomAttackable(id: KingdomId, state: ConquestState): boolean {
  if (state.kingdoms[id].owner === 'player') return false;
  return KINGDOMS[id].neighbors.some((n) => state.kingdoms[n].owner === 'player');
}

export function buildInitialKingdoms(cycle: number, turn = 1): Record<KingdomId, KingdomRuntimeState> {
  const result = {} as Record<KingdomId, KingdomRuntimeState>;
  for (const id of KINGDOM_ORDER) {
    result[id] = {
      owner: id === 'absaras' ? 'player' : 'enemy',
      garrison: id === 'absaras' ? emptyArmy() : scaleGarrison(KINGDOMS[id].baseGarrison, cycle),
      raidCountdown: 0,
      raidTarget: null,
      truceTurns: 0,
      unrestTurns: 0,
      sabotaged: false,
      weather: rollRegionWeather(id, turn, cycle),
    };
  }
  return result;
}

export function generateCycleBounties(cycle: number): ConquestBounty[] {
  const templates: Array<{
    title: string;
    desc: string;
    kingdomId: KingdomId;
    unit: UnitClass;
    count: number;
    gold: number;
    iron: number;
    recruits: { unit: UnitClass; qty: number };
  }> = [
    {
      title: 'Scout Caravan Ambush',
      desc: 'Yazd outriders are escorting stolen grain carts along the canyon pass.',
      kingdomId: 'yazd',
      unit: 'cavalry',
      count: 2,
      gold: 140,
      iron: 20,
      recruits: { unit: 'swordsman', qty: 2 },
    },
    {
      title: 'Smuggler Skirmish at Hormuz',
      desc: 'Corsairs are landing contraband arms near the rocky tidal caves.',
      kingdomId: 'hormuz',
      unit: 'swordsman',
      count: 3,
      gold: 120,
      iron: 15,
      recruits: { unit: 'archer', qty: 2 },
    },
    {
      title: 'Mountain Pass Patrol',
      desc: 'Alamut mountaineers are holding the narrow switchback trails.',
      kingdomId: 'alamut',
      unit: 'archer',
      count: 3,
      gold: 160,
      iron: 25,
      recruits: { unit: 'shieldbearer', qty: 1 },
    },
    {
      title: 'Escarpment Foundry Saboteurs',
      desc: 'Kerman sappers are attempting to mine the copper ridge tunnels.',
      kingdomId: 'kerman',
      unit: 'shieldbearer',
      count: 2,
      gold: 180,
      iron: 35,
      recruits: { unit: 'swordsman', qty: 3 },
    },
  ];

  return templates.slice(0, 3).map((t, idx) => ({
    id: `bounty_${cycle}_${idx + 1}`,
    title: t.title,
    description: t.desc,
    kingdomId: t.kingdomId,
    targetUnit: t.unit,
    targetCount: t.count,
    rewardGold: Math.round(t.gold * (1 + (cycle - 1) * 0.2)),
    rewardIron: Math.round(t.iron * (1 + (cycle - 1) * 0.2)),
    rewardRecruits: t.recruits,
    completed: false,
  }));
}

export function completeBounty(
  state: ConquestState,
  bountyId: string,
): { next: ConquestState; success: boolean; gold: number; iron: number; recruits: { unit: UnitClass; qty: number } } {
  const bounties = state.bounties ?? [];
  const idx = bounties.findIndex((b) => b.id === bountyId);
  if (idx < 0 || bounties[idx].completed) {
    return { next: state, success: false, gold: 0, iron: 0, recruits: { unit: 'swordsman', qty: 0 } };
  }
  const b = bounties[idx];
  const nextBounties = [...bounties];
  nextBounties[idx] = { ...b, completed: true };

  const army = cloneArmy(state.army);
  army[b.rewardRecruits.unit] += b.rewardRecruits.qty;

  const nextState: ConquestState = {
    ...state,
    gold: state.gold + b.rewardGold,
    iron: state.iron + b.rewardIron,
    army,
    bounties: nextBounties,
    lastTurnEvent: `Completed bounty "${b.title}": Claimed +${b.rewardGold} Gold, +${b.rewardIron} Iron, and +${b.rewardRecruits.qty} ${UNITS[b.rewardRecruits.unit].name}.`,
  };

  return {
    next: nextState,
    success: true,
    gold: b.rewardGold,
    iron: b.rewardIron,
    recruits: b.rewardRecruits,
  };
}

export function createInitialConquestState(unlocked = true, relicBonusGold = 0): ConquestState {
  return {
    unlocked,
    hasSeenIntro: false,
    cycle: 1,
    turn: 1,
    gold: 460 + relicBonusGold,
    iron: 85,
    morale: 78,
    lastFeastTurn: 0,
    army: {
      swordsman: 8,
      archer: 4,
      shieldbearer: 2,
      cavalry: 0,
      catapult: 0,
    },
    upgrades: {
      barracks: 1,
      armory: 1,
      shieldsmith: 1,
      treasury: 1,
    },
    kingdoms: buildInitialKingdoms(1, 1),
    bounties: generateCycleBounties(1),
    activeDecree: null,
    totalBattlesWon: 0,
    totalBattlesLost: 0,
    lastTurnEvent: null,
  };
}

export function countConqueredRivals(state: ConquestState): number {
  return RIVAL_KINGDOMS.filter((id) => state.kingdoms[id].owner === 'player').length;
}

export function getDamageCounterMultiplier(attacker: UnitClass, target: UnitClass | 'gate' | 'commander'): number {
  if (target === 'gate') {
    if (attacker === 'catapult') return 2.4;
    if (attacker === 'shieldbearer') return 1.1;
    if (attacker === 'archer') return 0.35;
    return 0.75;
  }
  if (target === 'commander') {
    return attacker === 'catapult' ? 1.15 : 0.85;
  }
  if (attacker === 'cavalry' && target === 'archer') return 1.55;
  if (attacker === 'archer' && target === 'swordsman') return 1.25;
  if (attacker === 'archer' && target === 'shieldbearer') return 0.52;
  if (attacker === 'catapult' && target === 'shieldbearer') return 1.65;
  if (attacker === 'swordsman' && target === 'archer') return 1.3;
  if (attacker === 'shieldbearer' && target === 'cavalry') return 1.3;
  return 1;
}

export function buildBattleConfig(
  state: ConquestState,
  kingdomId: KingdomId,
  relicCount: number,
  isDefense: boolean,
  kingSkillBonus?: {
    bonusHp?: number;
    attackMult?: number;
    ashOathFirstBattle?: boolean;
    cityAtkBonusPct?: number;
    cityHpBonusPct?: number;
    cityDefense?: number;
    cityWallCount?: number;
    cityTowerCount?: number;
    medicBonusPct?: number;
  },
): BattleConfig {
  const def = KINGDOMS[kingdomId];
  const runtime = state.kingdoms[kingdomId];
  const cycleMult = 1 + (state.cycle - 1) * 0.25;
  const enemyGarrison = isDefense
    ? {
        swordsman: Math.max(3, Math.round(runtime.garrison.swordsman * 0.65)),
        archer: Math.round(runtime.garrison.archer * 0.65),
        shieldbearer: Math.round(runtime.garrison.shieldbearer * 0.65),
        cavalry: Math.round(runtime.garrison.cavalry * 0.65),
        catapult: Math.round(runtime.garrison.catapult * 0.5),
      }
    : cloneArmy(runtime.garrison);

  const sabotageMult = !isDefense && runtime.sabotaged ? 0.82 : 1;
  const enemyStartMorale = Math.min(96, 78 + def.tier * 4 - (!isDefense && runtime.sabotaged ? 8 : 0));
  const ashOathMult =
    kingSkillBonus?.ashOathFirstBattle && state.totalBattlesWon + state.totalBattlesLost === 0
      ? 1.1
      : 1;
  const cityDefense = Math.max(0, kingSkillBonus?.cityDefense ?? 0);
  const cityWallCount = Math.max(0, kingSkillBonus?.cityWallCount ?? 0);
  const cityTowerCount = Math.max(0, kingSkillBonus?.cityTowerCount ?? 0);
  const medicBonusPct = Math.max(0, Math.min(50, kingSkillBonus?.medicBonusPct ?? 0));
  const gateFortifyBonus = Math.round(cityDefense * (isDefense ? 4.2 : 1.5));

  return {
    kingdomId,
    kingdomName: def.name,
    commanderName: def.commanderName,
    commanderHp: Math.round(def.commanderHp * cycleMult),
    bannerColor: def.bannerColor,
    accentColor: def.accentColor,
    terrain: def.terrain,
    weather: runtime.weather,
    isDefense,
    cycle: state.cycle,
    playerArmy: cloneArmy(state.army),
    enemyGarrison,
    playerGateHp: 1100 + (state.upgrades.shieldsmith - 1) * 250 + gateFortifyBonus,
    enemyGateHp: Math.round(def.baseGateHp * (isDefense ? 0.75 : 1) * cycleMult * sabotageMult),
    attackMult:
      getAttackMultiplier(
        state.upgrades,
        relicCount,
        state.morale,
        kingSkillBonus?.cityAtkBonusPct ?? 0,
        state.activeDecree,
      ) * ashOathMult,
    hpMult: getHpMultiplier(state.upgrades, kingSkillBonus?.cityHpBonusPct ?? 0),
    kingMaxHp: 220 + (state.upgrades.shieldsmith - 1) * 35 + (kingSkillBonus?.bonusHp ?? 0),
    kingAttackMult: (kingSkillBonus?.attackMult ?? 1) * ashOathMult,
    relicBonusPct: relicCount * 2,
    playerStartMorale: Math.max(25, Math.min(100, state.morale)),
    enemyStartMorale,
    sabotaged: !isDefense && runtime.sabotaged,
    cityDefense,
    cityWallCount,
    cityTowerCount,
    medicBonusPct,
  };
}

export function autoResolveBattle(config: BattleConfig): BattleOutcome {
  const def = KINGDOMS[config.kingdomId];
  const fortBonus = (config.cityDefense ?? 0) * (config.isDefense ? 0.42 : 0.1) + (config.cityTowerCount ?? 0) * 14;
  const playerPower = getArmyPower(config.playerArmy, config.attackMult, config.hpMult) + 45 + fortBonus; // King's presence + city fortifications
  const enemyPower =
    getArmyPower(config.enemyGarrison, 1 + (config.cycle - 1) * 0.12, 1 + (config.cycle - 1) * 0.12) +
    Math.round(config.enemyGateHp * 0.045);

  const ratio = playerPower / Math.max(1, enemyPower);
  const victory = ratio >= 0.96;

  const deployed = cloneArmy(config.playerArmy);
  const survivingField = emptyArmy();
  const lost = emptyArmy();
  const recovered = emptyArmy();

  const rawLossFrac = victory
    ? Math.max(0.06, Math.min(0.62, 0.52 / Math.max(0.7, ratio * ratio)))
    : Math.max(0.55, Math.min(0.88, 0.85 - ratio * 0.25));
  const recoveryRate = Math.min(0.78, 0.35 + (config.medicBonusPct ?? 0) / 100);

  for (const k of UNIT_ORDER) {
    const count = deployed[k];
    const fallen = Math.min(count, Math.round(count * rawLossFrac));
    const rec = Math.round(fallen * recoveryRate);
    survivingField[k] = count - fallen;
    recovered[k] = rec;
    lost[k] = fallen - rec;
  }

  const enemyRemainingGarrison = emptyArmy();
  const enemyStartTotal = totalUnits(config.enemyGarrison);
  if (!victory) {
    const enemyKeep = Math.max(0.25, Math.min(0.82, 1 - ratio * 0.65));
    for (const k of UNIT_ORDER) {
      enemyRemainingGarrison[k] = Math.round(config.enemyGarrison[k] * enemyKeep);
    }
  }
  const enemiesSlain = Math.max(0, enemyStartTotal - totalUnits(enemyRemainingGarrison));
  const moraleDelta = victory ? (config.isDefense ? 5 : 6) : -14;

  const cycleLoot = 1 + (config.cycle - 1) * 0.35;
  const lootGold = victory ? Math.round(def.lootGold * cycleLoot * (config.isDefense ? 0.55 : 1)) : 0;
  const lootIron = victory ? Math.round(def.lootIron * cycleLoot * (config.isDefense ? 0.55 : 1)) : 0;

  return {
    kingdomId: config.kingdomId,
    kingdomName: config.kingdomName,
    isDefense: config.isDefense,
    weather: config.weather,
    status: victory ? 'victory' : 'defeat',
    autoResolved: true,
    deployed,
    survivingReserves: emptyArmy(),
    survivingField,
    recovered,
    lost,
    enemiesSlain,
    commanderDefeated: victory && !config.isDefense,
    moraleDelta,
    lootGold,
    lootIron,
    unlockedNote: victory && !config.isDefense && def.unlockNote ? def.unlockNote : null,
    enemyRemainingGarrison,
  };
}

export function applyBattleOutcome(
  state: ConquestState,
  outcome: BattleOutcome,
  story?: Pick<StoryState, 'alignment' | 'storyFlags'>,
): ConquestState {
  const mods = getDiplomacyCosts(story, outcome.kingdomId);
  const nextArmy = emptyArmy();
  for (const k of UNIT_ORDER) {
    nextArmy[k] =
      outcome.survivingReserves[k] + outcome.survivingField[k] + outcome.recovered[k];
  }

  const nextKingdoms: Record<KingdomId, KingdomRuntimeState> = { ...state.kingdoms };
  const prevK = state.kingdoms[outcome.kingdomId];
  // Attacking breaks any existing truce with that realm
  const brokeTruce = !outcome.isDefense && prevK.truceTurns > 0;

  if (outcome.status === 'victory') {
    if (outcome.isDefense) {
      nextKingdoms[outcome.kingdomId] = {
        ...prevK,
        raidCountdown: 0,
        raidTarget: null,
        garrison: {
          swordsman: Math.max(2, Math.round(prevK.garrison.swordsman * 0.72)),
          archer: Math.round(prevK.garrison.archer * 0.72),
          shieldbearer: Math.round(prevK.garrison.shieldbearer * 0.72),
          cavalry: Math.round(prevK.garrison.cavalry * 0.72),
          catapult: Math.round(prevK.garrison.catapult * 0.75),
        },
      };
    } else {
      nextKingdoms[outcome.kingdomId] = {
        owner: 'player',
        garrison: emptyArmy(),
        raidCountdown: 0,
        raidTarget: null,
        truceTurns: 0,
        unrestTurns: mods.captureUnrestTurns,
        sabotaged: false,
        weather: prevK.weather,
      };
    }
  } else if (!outcome.isDefense) {
    nextKingdoms[outcome.kingdomId] = {
      ...prevK,
      truceTurns: 0,
      sabotaged: false,
      garrison: cloneArmy(outcome.enemyRemainingGarrison),
    };
  } else {
    nextKingdoms[outcome.kingdomId] = {
      ...prevK,
      raidCountdown: 0,
      raidTarget: null,
    };
  }

  const raidPenaltyGold = outcome.isDefense && outcome.status !== 'victory' ? Math.min(state.gold, 90) : 0;
  const adjustedLootGold = Math.round(outcome.lootGold * (outcome.isDefense ? 1 : mods.lootGoldMult));
  const truceMoralePenalty = brokeTruce ? -10 : 0;
  const nextMorale = Math.max(10, Math.min(100, state.morale + outcome.moraleDelta + truceMoralePenalty));

  return {
    ...state,
    gold: Math.max(0, state.gold + adjustedLootGold - raidPenaltyGold),
    iron: state.iron + outcome.lootIron,
    morale: nextMorale,
    army: nextArmy,
    kingdoms: nextKingdoms,
    totalBattlesWon: state.totalBattlesWon + (outcome.status === 'victory' ? 1 : 0),
    totalBattlesLost: state.totalBattlesLost + (outcome.status === 'victory' ? 0 : 1),
    lastTurnEvent:
      outcome.status === 'victory'
        ? outcome.isDefense
          ? `Repelled raiders from ${outcome.kingdomName} (+${adjustedLootGold}g, +${outcome.moraleDelta} morale).`
          : mods.captureUnrestTurns === 0
            ? `${outcome.kingdomName} pledged its banner to ABSaras in peace — full tribute begins immediately.`
            : `${outcome.kingdomName} pledged its banner to ABSaras! Order settles in ${mods.captureUnrestTurns} turn${mods.captureUnrestTurns === 1 ? '' : 's'}.`
        : outcome.status === 'retreat'
          ? `Retreated from ${outcome.kingdomName}. Surviving troops rallied at ABSaras.`
          : outcome.isDefense
            ? `Raiders from ${outcome.kingdomName} plundered ${raidPenaltyGold} Gold before withdrawing.`
            : `Your assault on ${outcome.kingdomName} was pushed back, weakening their garrison.`,
  };
}

export function holdFeast(state: ConquestState): ConquestState {
  if (state.lastFeastTurn === state.turn || state.gold < FEAST_GOLD_COST || state.morale >= 100) {
    return state;
  }
  const nextMorale = Math.min(100, state.morale + 15);
  return {
    ...state,
    gold: state.gold - FEAST_GOLD_COST,
    morale: nextMorale,
    lastFeastTurn: state.turn,
    lastTurnEvent: `Hosted a royal war-feast and bonus pay (Morale ${nextMorale}/100).`,
  };
}

export function sabotageKingdom(
  state: ConquestState,
  kingdomId: KingdomId,
  costOverride?: number,
): ConquestState {
  const cost = costOverride ?? SABOTAGE_GOLD_COST;
  const k = state.kingdoms[kingdomId];
  if (!k || k.owner !== 'enemy' || k.sabotaged || state.gold < cost) return state;
  const delayedRaid = k.raidCountdown > 0;
  return {
    ...state,
    gold: state.gold - cost,
    kingdoms: {
      ...state.kingdoms,
      [kingdomId]: {
        ...k,
        sabotaged: true,
        raidCountdown: delayedRaid ? k.raidCountdown + 1 : 0,
      },
    },
    lastTurnEvent: `Spies sabotaged ${KINGDOMS[kingdomId].name}'s gate (-18% HP, -8 garrison morale${delayedRaid ? ', raid delayed 1 turn' : ''}).`,
  };
}

export function signTruce(
  state: ConquestState,
  kingdomId: KingdomId,
  costOverride?: number,
): ConquestState {
  const cost = costOverride ?? TRUCE_GOLD_COST;
  const k = state.kingdoms[kingdomId];
  if (!k || k.owner !== 'enemy' || k.truceTurns > 0 || state.gold < cost) return state;
  return {
    ...state,
    gold: state.gold - cost,
    kingdoms: {
      ...state.kingdoms,
      [kingdomId]: {
        ...k,
        truceTurns: 2,
        raidCountdown: 0,
        raidTarget: null,
      },
    },
    lastTurnEvent: `Signed a 2-turn truce with ${KINGDOMS[kingdomId].name}. Their border raids are halted.`,
  };
}

export function canDemandTribute(
  state: ConquestState,
  kingdomId: KingdomId,
  relicCount: number,
  ratioOverride?: number,
): boolean {
  const k = state.kingdoms[kingdomId];
  if (!k || k.owner !== 'enemy' || k.truceTurns > 0 || !isKingdomAttackable(kingdomId, state)) {
    return false;
  }
  const atk = getAttackMultiplier(state.upgrades, relicCount, state.morale);
  const hp = getHpMultiplier(state.upgrades);
  const pPow = getArmyPower(state.army, atk, hp) + 45;
  const ePow =
    getArmyPower(k.garrison, 1 + (state.cycle - 1) * 0.12, 1 + (state.cycle - 1) * 0.12) +
    Math.round(KINGDOMS[kingdomId].baseGateHp * 0.045);
  return pPow >= ePow * (ratioOverride ?? 1.55);
}

export function demandTribute(
  state: ConquestState,
  kingdomId: KingdomId,
  relicCount: number,
  ratioOverride?: number,
): { next: ConquestState; gold: number; iron: number } {
  if (!canDemandTribute(state, kingdomId, relicCount, ratioOverride)) {
    return { next: state, gold: 0, iron: 0 };
  }
  const def = KINGDOMS[kingdomId];
  const k = state.kingdoms[kingdomId];
  const cycleLoot = 1 + (state.cycle - 1) * 0.35;
  const gold = Math.round(def.lootGold * cycleLoot * 0.42);
  const iron = Math.round(def.lootIron * cycleLoot * 0.32);
  return {
    gold,
    iron,
    next: {
      ...state,
      gold: state.gold + gold,
      iron: state.iron + iron,
      morale: Math.min(100, state.morale + 4),
      kingdoms: {
        ...state.kingdoms,
        [kingdomId]: {
          ...k,
          truceTurns: 2,
          raidCountdown: 0,
          raidTarget: null,
        },
      },
      lastTurnEvent: `${def.name} bowed to your might and paid +${gold} Gold, +${iron} Iron tribute (2-turn truce).`,
    },
  };
}

export function stabilizeProvince(
  state: ConquestState,
  kingdomId: KingdomId,
  costOverride?: number,
): ConquestState {
  const cost = costOverride ?? STABILIZE_GOLD_COST;
  const k = state.kingdoms[kingdomId];
  if (!k || k.owner !== 'player' || k.unrestTurns <= 0 || state.gold < cost) {
    return state;
  }
  return {
    ...state,
    gold: state.gold - cost,
    kingdoms: {
      ...state.kingdoms,
      [kingdomId]: {
        ...k,
        unrestTurns: 0,
      },
    },
    lastTurnEvent: `Restored order in ${KINGDOMS[kingdomId].name}; full tribute resumes immediately.`,
  };
}

export function advanceConquestTurn(state: ConquestState): ConquestState {
  const income = getTurnIncome(state);
  const nextTurn = state.turn + 1;
  const nextKingdoms: Record<KingdomId, KingdomRuntimeState> = {} as Record<
    KingdomId,
    KingdomRuntimeState
  >;
  for (const id of KINGDOM_ORDER) {
    const prev = state.kingdoms[id];
    nextKingdoms[id] = {
      ...prev,
      garrison: cloneArmy(prev.garrison),
      truceTurns: Math.max(0, prev.truceTurns - 1),
      unrestTurns: Math.max(0, prev.unrestTurns - 1),
      weather: rollRegionWeather(id, nextTurn, state.cycle),
    };
  }

  let gold = state.gold + income.gold;
  const iron = state.iron + income.iron;
  let morale = state.morale;
  const events: string[] = [
    income.upkeepGold > 0
      ? `Tribute +${income.grossGold}g (-${income.upkeepGold}g upkeep = ${income.gold >= 0 ? '+' : ''}${income.gold}g), +${income.iron}i.`
      : `Collected +${income.gold}g and +${income.iron}i.`,
  ];

  if (gold < 0) {
    gold = 0;
    morale = Math.max(10, morale - 12);
    events.push('Treasury ran dry — unpaid wages lowered army morale (-12).');
  } else if (morale < 65) {
    morale = Math.min(65, morale + 2);
  }

  // Process existing raid countdowns
  for (const id of RIVAL_KINGDOMS) {
    const k = nextKingdoms[id];
    if (k.owner !== 'enemy' || k.truceTurns > 0) continue;
    if (k.raidCountdown > 0) {
      k.raidCountdown -= 1;
      if (k.raidCountdown === 0) {
        const stolen = Math.min(gold, 65 + KINGDOMS[id].tier * 20);
        gold -= stolen;
        morale = Math.max(10, morale - 6);
        const targetName = k.raidTarget ? KINGDOMS[k.raidTarget].name : 'your border';
        events.push(`${KINGDOMS[id].name} raided ${targetName} (-${stolen}g, -6 morale).`);
        k.raidTarget = null;
      }
    }
  }

  // Slowly reinforce depleted garrisons (never above scaled base)
  for (const id of RIVAL_KINGDOMS) {
    const k = nextKingdoms[id];
    if (k.owner !== 'enemy') continue;
    const cap = scaleGarrison(KINGDOMS[id].baseGarrison, state.cycle);
    if (k.garrison.swordsman < cap.swordsman) k.garrison.swordsman += 1;
    else if (k.garrison.archer < cap.archer && state.turn % 2 === 0) k.garrison.archer += 1;
  }

  // Occasionally telegraph a new border raid (at most 1 active, respects truces)
  const hasActiveRaid = RIVAL_KINGDOMS.some(
    (id) => nextKingdoms[id].owner === 'enemy' && nextKingdoms[id].raidCountdown > 0,
  );
  if (!hasActiveRaid && state.turn >= 2 && state.turn % 3 === 0) {
    const candidates = RIVAL_KINGDOMS.filter(
      (id) =>
        nextKingdoms[id].owner === 'enemy' &&
        nextKingdoms[id].truceTurns === 0 &&
        KINGDOMS[id].neighbors.some((n) => nextKingdoms[n].owner === 'player'),
    );
    if (candidates.length > 0) {
      const raider = candidates[state.turn % candidates.length];
      const targets = KINGDOMS[raider].neighbors.filter((n) => nextKingdoms[n].owner === 'player');
      nextKingdoms[raider].raidCountdown = 2;
      nextKingdoms[raider].raidTarget = targets[0] ?? 'absaras';
      events.push(
        `Scouts report ${KINGDOMS[raider].name} preparing a raid in 2 turns — intercept, sabotage, or sign a truce.`,
      );
    }
  }

  const allBountiesDone = (state.bounties ?? []).every((b) => b.completed);
  const nextBounties =
    allBountiesDone || nextTurn % 3 === 0
      ? generateCycleBounties(state.cycle)
      : (state.bounties ?? generateCycleBounties(state.cycle));

  return {
    ...state,
    turn: nextTurn,
    gold,
    iron,
    morale,
    kingdoms: nextKingdoms,
    bounties: nextBounties,
    lastTurnEvent: events.join(' '),
  };
}

export function startNextEmpireCycle(state: ConquestState): ConquestState {
  const nextCycle = state.cycle + 1;
  return {
    ...state,
    cycle: nextCycle,
    turn: 1,
    gold: state.gold + 350,
    iron: state.iron + 100,
    morale: Math.min(100, Math.max(82, state.morale + 10)),
    lastFeastTurn: 0,
    kingdoms: buildInitialKingdoms(nextCycle, 1),
    bounties: generateCycleBounties(nextCycle),
    lastTurnEvent: `Empire Cycle ${nextCycle} begins! A stronger rival coalition has risen across the realm (+350 Gold, +100 Iron).`,
  };
}
