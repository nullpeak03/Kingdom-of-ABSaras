import type { KingdomId } from './conquestTypes';

export const CITY_GRID_SIZE = 16;

export type BuildingCategory = 'royal' | 'housing' | 'economy' | 'public' | 'military';

export type CityBuildingType =
  | 'palace'
  | 'town_hall'
  | 'fountain'
  | 'road'
  | 'wall'
  | 'watchtower'
  | 'cottage'
  | 'house'
  | 'villa'
  | 'caravanserai'
  | 'farm'
  | 'granary'
  | 'bazaar'
  | 'lumber_yard'
  | 'quarry'
  | 'smelter'
  | 'windcatcher'
  | 'madrasa'
  | 'hammam'
  | 'clinic'
  | 'shrine'
  | 'barracks'
  | 'archery_range'
  | 'stables'
  | 'siege_workshop';

export interface ResourceCost {
  gold: number;
  iron: number;
  timber: number;
  stone: number;
}

export interface BuildingDef {
  id: CityBuildingType;
  name: string;
  shortName: string;
  category: BuildingCategory;
  description: string;
  cost: ResourceCost;
  maxLevel: number;
  uniquePerCity?: boolean;
  cannotDemolish?: boolean;
  paintable?: boolean;
  housing?: number;
  foodProd?: number;
  foodCap?: number;
  goldProd?: number;
  ironProd?: number;
  timberProd?: number;
  stoneProd?: number;
  xpProd?: number;
  happiness?: number;
  order?: number;
  defense?: number;
  supplyBonus?: number;
  atkBonusPct?: number;
  hpBonusPct?: number;
  medicBonusPct?: number;
  summary: string;
}

export interface PlacedBuilding {
  id: string;
  type: CityBuildingType;
  gx: number;
  gz: number;
  level: number;
  rotation: 0 | 1 | 2 | 3; // 90-deg steps
  builtDay: number;
}

export type TaxRate = 'low' | 'normal' | 'high';

export type TimeOfDay = 'day' | 'dusk' | 'night';

export interface CityState {
  kingdomId: KingdomId;
  population: number;
  happiness: number; // 0..100
  order: number; // 0..100
  taxRate: TaxRate;
  buildings: PlacedBuilding[];
  lastFestivalDay: number;
}

export type OfficialId =
  | 'vizier'
  | 'marshal'
  | 'architect'
  | 'magistrate'
  | 'steward'
  | 'astronomer';

export interface OfficialDef {
  id: OfficialId;
  office: string;
  holderName: string;
  title: string;
  robeColor: string;
  accentColor: string;
  hireCostGold: number;
  salaryPerDay: number;
  effectLabel: string;
  description: string;
  maxLevel: number;
}

export interface OfficialState {
  id: OfficialId;
  hired: boolean;
  level: number; // 1..3
}

export interface PetitionChoice {
  id: string;
  label: string;
  effectText: string;
  goldDelta?: number;
  ironDelta?: number;
  timberDelta?: number;
  stoneDelta?: number;
  foodDelta?: number;
  happinessDelta?: number;
  orderDelta?: number;
  popDelta?: number;
  xpDelta?: number;
}

export interface PublicPetition {
  id: string;
  speaker: string;
  role: string;
  title: string;
  body: string;
  choices: PetitionChoice[];
}

export interface BuildingSynergyResult {
  goldBonus: number;
  foodBonus: number;
  ironBonus: number;
  timberBonus: number;
  stoneBonus: number;
  xpBonus: number;
  happinessBonus: number;
  defenseBonus: number;
  supplyBonus: number;
  atkBonusPct: number;
  medicBonusPct: number;
  labels: string[];
  linkedCoords: Array<{ gx: number; gz: number }>;
}

export interface CivicNeeds {
  foodPct: number;
  housingPct: number;
  comfortPct: number; // fountains, hammam, windcatcher
  orderPct: number;
  healthFaithPct: number; // clinic, shrine, madrasa
}

export interface KingdomState {
  day: number;
  timber: number;
  stone: number;
  food: number;
  cities: Partial<Record<KingdomId, CityState>>;
  officials: OfficialState[];
  activePetition: PublicPetition | null;
  lastEvent: string | null;
  buildingsConstructed?: number;
  walkedInCity?: boolean;
  raidsRepelledInCity?: number;
  claimedQuests?: string[];
}

export interface CityComputedStats {
  population: number;
  housingCap: number;
  happinessTarget: number;
  orderTarget: number;
  happiness: number;
  order: number;
  foodProd: number;
  foodUse: number;
  foodNet: number;
  goldProd: number;
  ironProd: number;
  timberProd: number;
  stoneProd: number;
  xpProd: number;
  defense: number;
  supplyBonus: number;
  atkBonusPct: number;
  hpBonusPct: number;
  medicBonusPct: number;
  buildingCount: number;
  wallCount: number;
  towerCount: number;
  synergyCount: number;
  synergyGoldBonus: number;
  synergyFoodBonus: number;
  synergyDefenseBonus: number;
  jobsTotal: number;
  jobsFilled: number;
  employmentPct: number;
  needs: CivicNeeds;
  hasBarracks: boolean;
  hasArchery: boolean;
  hasStables: boolean;
  hasSiegeWorkshop: boolean;
}

export interface EmpireCityBonuses {
  goldPerTurn: number;
  ironPerTurn: number;
  timberPerTurn: number;
  stonePerTurn: number;
  foodNet: number;
  xpPerTurn: number;
  supplyBonus: number;
  atkBonusPct: number;
  hpBonusPct: number;
  medicBonusPct: number;
  buildCostMult: number;
  totalPopulation: number;
  avgHappiness: number;
  totalDefense: number;
  maxCityDefense: number;
  cityCount: number;
  officialUpkeep: number;
  hasStables: boolean;
  hasSiegeWorkshop: boolean;
  tradeRouteCount: number;
  tradeGoldPerTurn: number;
  totalSynergies: number;
}
