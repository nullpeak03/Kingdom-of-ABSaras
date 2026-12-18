export type UnitClass = 'swordsman' | 'archer' | 'shieldbearer' | 'cavalry' | 'catapult';

export type BattleOrder = 'charge' | 'hold' | 'rally';

export type UpgradeKey = 'barracks' | 'armory' | 'shieldsmith' | 'treasury';

export type ArmyCounts = Record<UnitClass, number>;

export type UpgradeLevels = Record<UpgradeKey, number>;

export type KingdomId =
  | 'absaras'
  | 'alamut'
  | 'yazd'
  | 'hormuz'
  | 'kerman'
  | 'samarkand'
  | 'ctesiphon'
  | 'bam'
  | 'shiraz'
  | 'merv'
  | 'bukhara'
  | 'persepolis';

export type KingdomOwner = 'player' | 'enemy';

export interface UnitDef {
  id: UnitClass;
  name: string;
  shortName: string;
  hotkey: string;
  role: string;
  goldCost: number;
  ironCost: number;
  supply: number;
  hp: number;
  attack: number;
  range: number;
  speed: number;
  attackCooldown: number;
  deployCooldown: number;
  deployBatch: number;
  powerWeight: number;
  unlockedBy?: KingdomId;
  unlockedByBarracks?: number;
  strongAgainst: string;
}

export interface UpgradeDef {
  id: UpgradeKey;
  name: string;
  effectLabel: string;
  maxLevel: number;
  baseGold: number;
  baseIron: number;
  goldStep: number;
  ironStep: number;
}

export type WeatherKind =
  | 'clear'
  | 'sandstorm'
  | 'dusk_rain'
  | 'scorching'
  | 'wind_east'
  | 'wind_west';

export type TerrainKind =
  | 'oasis'
  | 'coast'
  | 'mountain'
  | 'foundry'
  | 'steppe'
  | 'imperial'
  | 'desert_ruin'
  | 'garden'
  | 'snow';

export interface KingdomDef {
  id: KingdomId;
  name: string;
  title: string;
  tier: 0 | 1 | 2 | 3 | 4;
  terrain: TerrainKind;
  /** Percentage coordinates on the 16:9 painted war map (0..100). */
  mapX: number;
  mapY: number;
  neighbors: KingdomId[];
  goldIncome: number;
  ironIncome: number;
  lootGold: number;
  lootIron: number;
  baseGateHp: number;
  baseGarrison: ArmyCounts;
  commanderName: string;
  commanderHp: number;
  bannerColor: string;
  accentColor: string;
  unlockNote?: string;
  description: string;
}

export interface KingdomRuntimeState {
  owner: KingdomOwner;
  garrison: ArmyCounts;
  /** When > 0, this hostile kingdom threatens an adjacent player city on End Turn. */
  raidCountdown: number;
  raidTarget: KingdomId | null;
  /** Turns remaining during which this hostile kingdom will not raid. */
  truceTurns: number;
  /** Turns remaining after conquest with 50% tribute until stabilized. */
  unrestTurns: number;
  /** Whether spies have sabotaged this kingdom's gate before the next assault. */
  sabotaged: boolean;
  /** Current turn's weather forecast over this kingdom's approaches. */
  weather: WeatherKind;
}

export interface ConquestBounty {
  id: string;
  title: string;
  description: string;
  kingdomId: KingdomId;
  targetUnit: UnitClass;
  targetCount: number;
  rewardGold: number;
  rewardIron: number;
  rewardRecruits: { unit: UnitClass; qty: number };
  completed: boolean;
}

export type DecreeId = 'monopoly' | 'conscription' | 'truce_edict' | 'smithy';

export interface DecreeDef {
  id: DecreeId;
  name: string;
  effectLabel: string;
  description: string;
  costGold: number;
  costIron: number;
}

export interface ConquestState {
  unlocked: boolean;
  hasSeenIntro: boolean;
  cycle: number; // 1 = first conquest, 2+ = endless cycles
  turn: number;
  gold: number;
  iron: number;
  /** Army morale 0..100; modifies battle power and starting siege morale. */
  morale: number;
  /** Last turn on which the player held a royal feast (once per turn). */
  lastFeastTurn: number;
  army: ArmyCounts;
  upgrades: UpgradeLevels;
  kingdoms: Record<KingdomId, KingdomRuntimeState>;
  bounties: ConquestBounty[];
  activeDecree: DecreeId | null;
  totalBattlesWon: number;
  totalBattlesLost: number;
  lastTurnEvent: string | null;
}

export interface BattleConfig {
  kingdomId: KingdomId;
  kingdomName: string;
  commanderName: string;
  commanderHp: number;
  bannerColor: string;
  accentColor: string;
  terrain: TerrainKind;
  weather: WeatherKind;
  isDefense: boolean;
  cycle: number;
  playerArmy: ArmyCounts;
  enemyGarrison: ArmyCounts;
  playerGateHp: number;
  enemyGateHp: number;
  attackMult: number; // armory + relic morale aura + campaign morale
  hpMult: number; // shieldsmith
  kingMaxHp: number;
  kingAttackMult?: number;
  relicBonusPct: number;
  playerStartMorale: number;
  enemyStartMorale: number;
  sabotaged: boolean;
  cityDefense?: number;
  cityWallCount?: number;
  cityTowerCount?: number;
  medicBonusPct?: number;
}

export interface BattleHudSnapshot {
  kingdomName: string;
  isDefense: boolean;
  weather: WeatherKind;
  kingHp: number;
  kingMaxHp: number;
  kingStamina: number;
  kingMaxStamina: number;
  kingDownTimer: number;
  playerGateHp: number;
  playerGateMaxHp: number;
  enemyGateHp: number;
  enemyGateMaxHp: number;
  playerMorale: number;
  enemyMorale: number;
  commanderActive: boolean;
  commanderName: string;
  commanderHp: number;
  commanderMaxHp: number;
  order: BattleOrder;
  reserves: ArmyCounts;
  cooldowns: Record<UnitClass, number>;
  alliesAlive: number;
  enemiesRemaining: number;
  rallyCooldown: number;
  volleyCooldown: number;
  volleyMaxCooldown: number;
  elapsedSec: number;
}

export interface BattleOutcome {
  kingdomId: KingdomId;
  kingdomName: string;
  isDefense: boolean;
  weather: WeatherKind;
  status: 'victory' | 'defeat' | 'retreat';
  autoResolved: boolean;
  deployed: ArmyCounts;
  survivingReserves: ArmyCounts;
  survivingField: ArmyCounts;
  recovered: ArmyCounts;
  lost: ArmyCounts;
  enemiesSlain: number;
  commanderDefeated: boolean;
  moraleDelta: number;
  lootGold: number;
  lootIron: number;
  unlockedNote: string | null;
  enemyRemainingGarrison: ArmyCounts;
}
