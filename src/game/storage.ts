import { BESTIARY_ORDER, commanderBestiaryId } from './bestiaryData';
import {
  BUILDINGS,
  OFFICIAL_ORDER,
  createDefaultKingdomState,
  createStarterCity,
} from './cityData';
import {
  CITY_GRID_SIZE,
  type CityBuildingType,
  type CityState,
  type KingdomState,
  type OfficialState,
  type PlacedBuilding,
  type TaxRate,
} from './cityTypes';
import {
  KINGDOM_ORDER,
  RIVAL_KINGDOMS,
  UNIT_ORDER,
  buildInitialKingdoms,
  cloneArmy,
  createInitialConquestState,
  generateCycleBounties,
  rollRegionWeather,
} from './conquestData';
import type {
  ConquestState,
  KingdomId,
  KingdomRuntimeState,
  UpgradeLevels,
  WeatherKind,
} from './conquestTypes';
import {
  ALL_DIALOGUE_IDS,
  ALL_ENDING_IDS,
  clampAlignment,
  createDefaultStoryState,
} from './dialogueData';
import { RELIC_BY_ID, RELIC_GOLD_VALUE } from './relics';
import {
  RELIC_XP_REWARD,
  createDefaultProgression,
  sanitizeProgression,
} from './skills';
import {
  STAGE_COUNT,
  type BestiaryId,
  type BestiaryRecord,
  type ChronicleEntry,
  type ChronicleKind,
  type CodexData,
  type DialogueId,
  type EndingId,
  type KingdomConquestRecord,
  type MedalTier,
  type RankGrade,
  type RelicDiscoveryRecord,
  type SaveData,
  type StageParTimes,
  type StageRecord,
  type StoryState,
} from './types';

const VALID_WEATHER = new Set<WeatherKind>([
  'clear',
  'sandstorm',
  'dusk_rain',
  'scorching',
  'wind_east',
  'wind_west',
]);
const VALID_CHRONICLE = new Set<ChronicleKind>([
  'relic',
  'campaign',
  'conquest',
  'battle',
  'diplomacy',
  'cycle',
  'story',
  'city',
]);
const VALID_BESTIARY = new Set<BestiaryId>(BESTIARY_ORDER);
const VALID_DIALOGUE_IDS = new Set<DialogueId>(ALL_DIALOGUE_IDS);
const VALID_ENDING_IDS = new Set<EndingId>(ALL_ENDING_IDS);
const VALID_BUILDING_TYPES = new Set<CityBuildingType>(Object.keys(BUILDINGS) as CityBuildingType[]);
const MAX_CHRONICLE_ENTRIES = 60;

const STORAGE_KEY_V4 = 'kingdom_of_absaras_save_v4';
const STORAGE_KEY_V3 = 'kingdom_of_absaras_save_v3';
const STORAGE_KEY_V2 = 'kingdom_of_absaras_save_v2';
const LEGACY_STORAGE_KEY_V1 = 'crown_of_isfahan_save_v1';

const MEDAL_ORDER: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

const RANK_ORDER: Record<RankGrade, number> = {
  C: 0,
  B: 1,
  A: 2,
  S: 3,
};

export function createDefaultCodex(): CodexData {
  return {
    relicRecords: {},
    conqueredKingdoms: {},
    bestiary: {},
    chronicle: [],
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 4,
    highestUnlockedStage: 0,
    clearedStages: [],
    bestFullRunMs: null,
    stageRecords: {},
    collectedRelics: [],
    ngPlusUnlocked: false,
    ngPlusClearedStages: [],
    ngPlusRecords: {},
    ngPlusBestFullRunMs: null,
    conquest: createInitialConquestState(true, 0),
    codex: createDefaultCodex(),
    progression: createDefaultProgression(),
    story: createDefaultStoryState(),
    kingdom: createDefaultKingdomState(),
    muted: false,
    touchControlsMode: 'auto',
    showMiniMap: true,
    campaignMode: 'open',
  };
}

export function computeMedalAndRank(
  stageMs: number,
  deaths: number,
  relicsFound: number,
  relicsTotal: number,
  par: StageParTimes,
): { medal: MedalTier; rank: RankGrade } {
  const medal: MedalTier =
    stageMs <= par.goldMs
      ? 'gold'
      : stageMs <= par.silverMs
        ? 'silver'
        : stageMs <= par.bronzeMs
          ? 'bronze'
          : 'none';

  const relicRatio = relicsTotal > 0 ? relicsFound / relicsTotal : 1;
  let rank: RankGrade = 'C';
  if (medal === 'gold' && deaths === 0 && relicRatio >= 0.66) {
    rank = 'S';
  } else if (
    (medal === 'gold' && deaths <= 2) ||
    (medal === 'silver' && deaths <= 1 && relicRatio >= 0.33)
  ) {
    rank = 'A';
  } else if (medal !== 'none' || deaths <= 2) {
    rank = 'B';
  }

  return { medal, rank };
}

function sanitizeRecord(v: unknown): StageRecord | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Partial<StageRecord>;
  if (
    typeof r.bestMs !== 'number' ||
    !Number.isFinite(r.bestMs) ||
    r.bestMs <= 0 ||
    typeof r.fewestDeaths !== 'number' ||
    !Number.isFinite(r.fewestDeaths) ||
    r.fewestDeaths < 0
  ) {
    return null;
  }
  const bestMedal: MedalTier =
    r.bestMedal === 'gold' || r.bestMedal === 'silver' || r.bestMedal === 'bronze'
      ? r.bestMedal
      : 'none';
  const bestRank: RankGrade =
    r.bestRank === 'S' || r.bestRank === 'A' || r.bestRank === 'B' ? r.bestRank : 'C';
  return {
    bestMs: Math.round(r.bestMs),
    fewestDeaths: Math.round(r.fewestDeaths),
    bestMedal,
    bestRank,
  };
}

function sanitizeConquest(raw: unknown, fallbackUnlocked: boolean): ConquestState {
  const base = createInitialConquestState(fallbackUnlocked, 0);
  if (!raw || typeof raw !== 'object') return base;
  const c = raw as Partial<ConquestState>;
  const cycle =
    typeof c.cycle === 'number' && Number.isFinite(c.cycle) && c.cycle >= 1
      ? Math.floor(c.cycle)
      : 1;

  const clampLvl = (n: unknown) =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(1, Math.min(5, Math.floor(n))) : 1;

  const upgrades: UpgradeLevels = c.upgrades
    ? {
        barracks: clampLvl(c.upgrades.barracks),
        armory: clampLvl(c.upgrades.armory),
        shieldsmith: clampLvl(c.upgrades.shieldsmith),
        treasury: clampLvl(c.upgrades.treasury),
      }
    : base.upgrades;

  const army = c.army ? cloneArmy(c.army) : base.army;
  for (const k of UNIT_ORDER) {
    if (!Number.isFinite(army[k]) || army[k] < 0) army[k] = 0;
  }

  const turn =
    typeof c.turn === 'number' && Number.isFinite(c.turn) && c.turn >= 1 ? Math.floor(c.turn) : 1;
  const defaultKingdoms = buildInitialKingdoms(cycle, turn);
  const kingdoms = {} as Record<KingdomId, KingdomRuntimeState>;
  for (const id of KINGDOM_ORDER) {
    const rk = c.kingdoms?.[id];
    if (rk && typeof rk === 'object') {
      const owner = id === 'absaras' ? 'player' : rk.owner === 'player' ? 'player' : 'enemy';
      const weather =
        typeof rk.weather === 'string' && VALID_WEATHER.has(rk.weather as WeatherKind)
          ? (rk.weather as WeatherKind)
          : rollRegionWeather(id, turn, cycle);
      kingdoms[id] = {
        owner,
        garrison:
          owner === 'player'
            ? cloneArmy(defaultKingdoms.absaras.garrison)
            : cloneArmy(rk.garrison ?? defaultKingdoms[id].garrison),
        raidCountdown:
          owner === 'enemy' &&
          typeof rk.raidCountdown === 'number' &&
          Number.isFinite(rk.raidCountdown)
            ? Math.max(0, Math.min(5, Math.floor(rk.raidCountdown)))
            : 0,
        raidTarget:
          owner === 'enemy' && rk.raidTarget && KINGDOM_ORDER.includes(rk.raidTarget)
            ? rk.raidTarget
            : null,
        truceTurns:
          owner === 'enemy' && typeof rk.truceTurns === 'number' && Number.isFinite(rk.truceTurns)
            ? Math.max(0, Math.min(5, Math.floor(rk.truceTurns)))
            : 0,
        unrestTurns:
          owner === 'player' &&
          typeof rk.unrestTurns === 'number' &&
          Number.isFinite(rk.unrestTurns)
            ? Math.max(0, Math.min(3, Math.floor(rk.unrestTurns)))
            : 0,
        sabotaged: owner === 'enemy' && Boolean(rk.sabotaged),
        weather,
      };
    } else {
      kingdoms[id] = defaultKingdoms[id];
    }
  }

  return {
    unlocked: Boolean(c.unlocked || fallbackUnlocked),
    hasSeenIntro: Boolean(c.hasSeenIntro),
    cycle,
    turn,
    gold:
      typeof c.gold === 'number' && Number.isFinite(c.gold) && c.gold >= 0
        ? Math.floor(c.gold)
        : base.gold,
    iron:
      typeof c.iron === 'number' && Number.isFinite(c.iron) && c.iron >= 0
        ? Math.floor(c.iron)
        : base.iron,
    morale:
      typeof c.morale === 'number' && Number.isFinite(c.morale)
        ? Math.max(10, Math.min(100, Math.round(c.morale)))
        : base.morale,
    lastFeastTurn:
      typeof c.lastFeastTurn === 'number' && Number.isFinite(c.lastFeastTurn)
        ? Math.max(0, Math.floor(c.lastFeastTurn))
        : 0,
    army,
    upgrades,
    kingdoms,
    bounties: Array.isArray(c.bounties) && c.bounties.length > 0 ? c.bounties.slice(0, 12) : generateCycleBounties(cycle),
    activeDecree:
      c.activeDecree && ['monopoly', 'conscription', 'truce_edict', 'smithy'].includes(c.activeDecree as string)
        ? (c.activeDecree as any)
        : null,
    totalBattlesWon:
      typeof c.totalBattlesWon === 'number' && Number.isFinite(c.totalBattlesWon)
        ? Math.max(0, Math.floor(c.totalBattlesWon))
        : 0,
    totalBattlesLost:
      typeof c.totalBattlesLost === 'number' && Number.isFinite(c.totalBattlesLost)
        ? Math.max(0, Math.floor(c.totalBattlesLost))
        : 0,
    lastTurnEvent: typeof c.lastTurnEvent === 'string' ? c.lastTurnEvent : null,
  };
}

function sanitizeCodex(
  raw: unknown,
  collectedRelics: string[],
  conquest: ConquestState,
  clearedStages: number[] = [],
): CodexData {
  const out = createDefaultCodex();
  const c = raw && typeof raw === 'object' ? (raw as Partial<CodexData>) : null;
  const now = Date.now();

  if (c?.relicRecords && typeof c.relicRecords === 'object') {
    for (const [id, v] of Object.entries(c.relicRecords)) {
      if (RELIC_BY_ID.has(id) && v && typeof v === 'object') {
        const ts = (v as Partial<RelicDiscoveryRecord>).discoveredAt;
        if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
          out.relicRecords[id] = { discoveredAt: ts };
        }
      }
    }
  }
  for (const id of collectedRelics) {
    if (!out.relicRecords[id]) out.relicRecords[id] = { discoveredAt: now };
  }

  if (c?.conqueredKingdoms && typeof c.conqueredKingdoms === 'object') {
    for (const [id, v] of Object.entries(c.conqueredKingdoms)) {
      if (RIVAL_KINGDOMS.includes(id as KingdomId) && v && typeof v === 'object') {
        const rec = v as Partial<KingdomConquestRecord>;
        out.conqueredKingdoms[id as KingdomId] = {
          firstCycle:
            typeof rec.firstCycle === 'number' && rec.firstCycle >= 1
              ? Math.floor(rec.firstCycle)
              : 1,
          firstTurn:
            typeof rec.firstTurn === 'number' && rec.firstTurn >= 1
              ? Math.floor(rec.firstTurn)
              : 1,
          timesConquered:
            typeof rec.timesConquered === 'number' && rec.timesConquered >= 1
              ? Math.floor(rec.timesConquered)
              : 1,
          firstConqueredAt:
            typeof rec.firstConqueredAt === 'number' && rec.firstConqueredAt > 0
              ? rec.firstConqueredAt
              : now,
        };
      }
    }
  }
  // Backfill any currently conquered rival realms from existing saves
  for (const id of RIVAL_KINGDOMS) {
    if (conquest.kingdoms[id]?.owner === 'player' && !out.conqueredKingdoms[id]) {
      out.conqueredKingdoms[id] = {
        firstCycle: conquest.cycle,
        firstTurn: conquest.turn,
        timesConquered: 1,
        firstConqueredAt: now,
      };
    }
  }

  if (c?.bestiary && typeof c.bestiary === 'object') {
    for (const [id, v] of Object.entries(c.bestiary)) {
      if (!VALID_BESTIARY.has(id as BestiaryId) || !v || typeof v !== 'object') continue;
      const rec = v as Partial<BestiaryRecord>;
      const defeated =
        typeof rec.defeated === 'number' && Number.isFinite(rec.defeated) && rec.defeated >= 0
          ? Math.floor(rec.defeated)
          : 0;
      const fellTo =
        typeof rec.fellTo === 'number' && Number.isFinite(rec.fellTo) && rec.fellTo >= 0
          ? Math.floor(rec.fellTo)
          : 0;
      if (defeated === 0 && fellTo === 0) continue;
      const firstDefeatedAt =
        defeated > 0
          ? typeof rec.firstDefeatedAt === 'number' && rec.firstDefeatedAt > 0
            ? rec.firstDefeatedAt
            : now
          : null;
      const lastFoughtAt =
        typeof rec.lastFoughtAt === 'number' && rec.lastFoughtAt > 0
          ? rec.lastFoughtAt
          : firstDefeatedAt ?? now;
      out.bestiary[id as BestiaryId] = {
        defeated,
        fellTo,
        firstDefeatedAt,
        lastFoughtAt,
        firstLocation: typeof rec.firstLocation === 'string' ? rec.firstLocation : null,
      };
    }
  }
  // Backfill defeated palace bosses and rival commanders from existing saves
  if (clearedStages.includes(3) && !out.bestiary.warden?.defeated) {
    out.bestiary.warden = {
      defeated: 1,
      fellTo: out.bestiary.warden?.fellTo ?? 0,
      firstDefeatedAt: now,
      lastFoughtAt: out.bestiary.warden?.lastFoughtAt ?? now,
      firstLocation: 'Stage 4',
    };
  }
  if (clearedStages.includes(6) && !out.bestiary.arbiter?.defeated) {
    out.bestiary.arbiter = {
      defeated: 1,
      fellTo: out.bestiary.arbiter?.fellTo ?? 0,
      firstDefeatedAt: now,
      lastFoughtAt: out.bestiary.arbiter?.lastFoughtAt ?? now,
      firstLocation: 'Stage 7',
    };
  }
  if (clearedStages.includes(STAGE_COUNT - 1) && !out.bestiary.vizier?.defeated) {
    out.bestiary.vizier = {
      defeated: 1,
      fellTo: out.bestiary.vizier?.fellTo ?? 0,
      firstDefeatedAt: now,
      lastFoughtAt: out.bestiary.vizier?.lastFoughtAt ?? now,
      firstLocation: `Stage ${STAGE_COUNT}`,
    };
  }
  for (const id of RIVAL_KINGDOMS) {
    const kRec = out.conqueredKingdoms[id];
    const cmdId = commanderBestiaryId(id);
    if (kRec && cmdId && !out.bestiary[cmdId]?.defeated) {
      out.bestiary[cmdId] = {
        defeated: Math.max(1, kRec.timesConquered),
        fellTo: out.bestiary[cmdId]?.fellTo ?? 0,
        firstDefeatedAt: kRec.firstConqueredAt,
        lastFoughtAt: out.bestiary[cmdId]?.lastFoughtAt ?? kRec.firstConqueredAt,
        firstLocation: `Cycle ${kRec.firstCycle} · Turn ${kRec.firstTurn}`,
      };
    }
  }

  if (Array.isArray(c?.chronicle)) {
    for (const item of c.chronicle.slice(0, MAX_CHRONICLE_ENTRIES)) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Partial<ChronicleEntry>;
      if (
        typeof e.id === 'string' &&
        typeof e.title === 'string' &&
        typeof e.detail === 'string' &&
        typeof e.stamp === 'string' &&
        typeof e.kind === 'string' &&
        VALID_CHRONICLE.has(e.kind as ChronicleKind)
      ) {
        out.chronicle.push({
          id: e.id,
          kind: e.kind as ChronicleKind,
          stamp: e.stamp,
          title: e.title,
          detail: e.detail,
          createdAt: typeof e.createdAt === 'number' && e.createdAt > 0 ? e.createdAt : now,
        });
      }
    }
  }
  return out;
}

function sanitizeStory(raw: unknown): StoryState {
  const base = createDefaultStoryState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<StoryState>;
  const alignment =
    typeof s.alignment === 'number' && Number.isFinite(s.alignment)
      ? clampAlignment(s.alignment)
      : 0;
  const dialogueChoices: Partial<Record<DialogueId, string>> = {};
  if (s.dialogueChoices && typeof s.dialogueChoices === 'object') {
    for (const [k, v] of Object.entries(s.dialogueChoices)) {
      if (VALID_DIALOGUE_IDS.has(k as DialogueId) && typeof v === 'string' && v.length > 0) {
        dialogueChoices[k as DialogueId] = v;
      }
    }
  }
  const storyFlags = Array.isArray(s.storyFlags)
    ? Array.from(
        new Set(s.storyFlags.filter((f): f is string => typeof f === 'string' && f.length > 0)),
      )
    : [];
  const unlockedEndings = Array.isArray(s.unlockedEndings)
    ? Array.from(
        new Set(
          s.unlockedEndings.filter(
            (e): e is EndingId => typeof e === 'string' && VALID_ENDING_IDS.has(e as EndingId),
          ),
        ),
      )
    : [];
  return {
    alignment,
    dialogueChoices,
    storyFlags,
    unlockedEndings,
    conquestModifiersApplied: Boolean(s.conquestModifiersApplied),
  };
}

function sanitizeKingdom(raw: unknown): KingdomState {
  const base = createDefaultKingdomState();
  if (!raw || typeof raw !== 'object') return base;
  const k = raw as Partial<KingdomState>;

  const day = typeof k.day === 'number' && Number.isFinite(k.day) && k.day >= 1 ? Math.floor(k.day) : 1;
  const timber =
    typeof k.timber === 'number' && Number.isFinite(k.timber) && k.timber >= 0
      ? Math.floor(k.timber)
      : base.timber;
  const stone =
    typeof k.stone === 'number' && Number.isFinite(k.stone) && k.stone >= 0
      ? Math.floor(k.stone)
      : base.stone;
  const food =
    typeof k.food === 'number' && Number.isFinite(k.food) && k.food >= 0
      ? Math.floor(k.food)
      : base.food;

  const cities: Partial<Record<KingdomId, CityState>> = {};
  if (k.cities && typeof k.cities === 'object') {
    for (const id of KINGDOM_ORDER) {
      const rc = k.cities[id];
      if (!rc || typeof rc !== 'object') continue;
      const seenCoords = new Set<string>();
      const buildings: PlacedBuilding[] = [];
      if (Array.isArray(rc.buildings)) {
        for (const b of rc.buildings) {
          if (!b || typeof b !== 'object') continue;
          const type = b.type as CityBuildingType;
          if (!VALID_BUILDING_TYPES.has(type)) continue;
          const gx = typeof b.gx === 'number' ? Math.floor(b.gx) : -1;
          const gz = typeof b.gz === 'number' ? Math.floor(b.gz) : -1;
          if (gx < 0 || gx >= CITY_GRID_SIZE || gz < 0 || gz >= CITY_GRID_SIZE) continue;
          const coordKey = `${gx},${gz}`;
          if (seenCoords.has(coordKey)) continue;
          seenCoords.add(coordKey);
          const maxLvl = BUILDINGS[type].maxLevel;
          const level =
            typeof b.level === 'number' && Number.isFinite(b.level)
              ? Math.max(1, Math.min(maxLvl, Math.floor(b.level)))
              : 1;
          const rotRaw = typeof b.rotation === 'number' ? Math.floor(b.rotation) & 3 : 0;
          const rotation = (rotRaw === 1 || rotRaw === 2 || rotRaw === 3 ? rotRaw : 0) as 0 | 1 | 2 | 3;
          buildings.push({
            id: typeof b.id === 'string' && b.id.length > 0 ? b.id : `b_${id}_${gx}_${gz}`,
            type,
            gx,
            gz,
            level,
            rotation,
            builtDay:
              typeof b.builtDay === 'number' && Number.isFinite(b.builtDay) && b.builtDay >= 1
                ? Math.floor(b.builtDay)
                : 1,
          });
        }
      }
      const starter = createStarterCity(id);
      const hasSeat = buildings.some((b) => b.type === 'palace' || b.type === 'town_hall');
      const finalBuildings = buildings.length > 0 && hasSeat ? buildings : starter.buildings;
      const taxRate: TaxRate =
        rc.taxRate === 'low' || rc.taxRate === 'high' ? rc.taxRate : 'normal';
      cities[id] = {
        kingdomId: id,
        population:
          typeof rc.population === 'number' && Number.isFinite(rc.population)
            ? Math.max(1, Math.min(2000, Math.floor(rc.population)))
            : starter.population,
        happiness:
          typeof rc.happiness === 'number' && Number.isFinite(rc.happiness)
            ? Math.max(0, Math.min(100, Math.round(rc.happiness)))
            : starter.happiness,
        order:
          typeof rc.order === 'number' && Number.isFinite(rc.order)
            ? Math.max(0, Math.min(100, Math.round(rc.order)))
            : starter.order,
        taxRate,
        buildings: finalBuildings,
        lastFestivalDay:
          typeof rc.lastFestivalDay === 'number' && Number.isFinite(rc.lastFestivalDay)
            ? Math.max(0, Math.floor(rc.lastFestivalDay))
            : 0,
      };
    }
  }
  if (!cities.absaras) {
    cities.absaras = createStarterCity('absaras');
  }

  const rawOffMap = new Map<string, Partial<OfficialState>>();
  if (Array.isArray(k.officials)) {
    for (const o of k.officials) {
      if (o && typeof o === 'object' && typeof o.id === 'string') {
        rawOffMap.set(o.id, o);
      }
    }
  }
  const officials: OfficialState[] = OFFICIAL_ORDER.map((id) => {
    const ro = rawOffMap.get(id);
    return {
      id,
      hired: Boolean(ro?.hired),
      level:
        typeof ro?.level === 'number' && Number.isFinite(ro.level)
          ? Math.max(1, Math.min(3, Math.floor(ro.level)))
          : 1,
    };
  });

  const activePetition =
    k.activePetition &&
    typeof k.activePetition === 'object' &&
    typeof k.activePetition.id === 'string' &&
    typeof k.activePetition.title === 'string' &&
    Array.isArray(k.activePetition.choices) &&
    k.activePetition.choices.length > 0
      ? k.activePetition
      : null;

  return {
    day,
    timber,
    stone,
    food,
    cities,
    officials,
    activePetition,
    lastEvent: typeof k.lastEvent === 'string' ? k.lastEvent : null,
    buildingsConstructed:
      typeof k.buildingsConstructed === 'number' && Number.isFinite(k.buildingsConstructed)
        ? Math.max(0, Math.floor(k.buildingsConstructed))
        : 0,
    walkedInCity: Boolean(k.walkedInCity),
    raidsRepelledInCity:
      typeof k.raidsRepelledInCity === 'number' && Number.isFinite(k.raidsRepelledInCity)
        ? Math.max(0, Math.floor(k.raidsRepelledInCity))
        : 0,
    claimedQuests: Array.isArray(k.claimedQuests)
      ? Array.from(new Set(k.claimedQuests.filter((q): q is string => typeof q === 'string').slice(0, 40)))
      : [],
  };
}

function migrateLegacyV1(raw: string): SaveData {
  const base = createDefaultSave();
  try {
    const parsed = JSON.parse(raw) as {
      highestUnlockedStage?: number;
      clearedStages?: number[];
      bestFullRunMs?: number | null;
      stageRecords?: Record<number, { bestMs: number; fewestDeaths: number }>;
      muted?: boolean;
      touchControlsMode?: 'auto' | 'on' | 'off';
    };
    if (!parsed || typeof parsed !== 'object') return base;

    // Remap legacy stage 2 (High Sanctum) -> STAGE_COUNT - 1; keep 0 and 1
    const remap = (idx: number) => (idx === 2 ? STAGE_COUNT - 1 : idx);
    const clearedStages = Array.isArray(parsed.clearedStages)
      ? Array.from(
          new Set(
            parsed.clearedStages
              .filter((n) => Number.isInteger(n) && n >= 0 && n <= 2)
              .map(remap),
          ),
        ).sort((a, b) => a - b)
      : [];

    const stageRecords: Record<number, StageRecord> = {};
    if (parsed.stageRecords && typeof parsed.stageRecords === 'object') {
      for (const [k, v] of Object.entries(parsed.stageRecords)) {
        const idx = Number(k);
        if (Number.isInteger(idx) && idx >= 0 && idx <= 2) {
          const rec = sanitizeRecord(v);
          if (rec) stageRecords[remap(idx)] = rec;
        }
      }
    }

    const hadBeatSanctum = clearedStages.includes(STAGE_COUNT - 1);
    const rawUnlock =
      typeof parsed.highestUnlockedStage === 'number' && Number.isFinite(parsed.highestUnlockedStage)
        ? Math.max(0, Math.min(2, Math.floor(parsed.highestUnlockedStage)))
        : 0;
    const highestUnlockedStage = hadBeatSanctum ? STAGE_COUNT - 1 : rawUnlock;

    const migratedConquest = createInitialConquestState(true, 0);
    const migrated: SaveData = {
      ...base,
      highestUnlockedStage,
      clearedStages,
      stageRecords,
      ngPlusUnlocked: hadBeatSanctum,
      conquest: migratedConquest,
      codex: sanitizeCodex(null, [], migratedConquest, clearedStages),
      progression: sanitizeProgression(
        null,
        clearedStages.reduce((sum, idx) => sum + 160 + idx * 35, 0),
      ),
      story: createDefaultStoryState(),
      muted: Boolean(parsed.muted),
      touchControlsMode:
        parsed.touchControlsMode === 'on' || parsed.touchControlsMode === 'off'
          ? parsed.touchControlsMode
          : 'auto',
    };
    persistSaveData(migrated);
    return migrated;
  } catch {
    return base;
  }
}

export function sanitizeSaveData(rawParsed: unknown, sourceVersion: 2 | 3 | 4 = 4): SaveData {
  const parsed = rawParsed as Partial<Omit<SaveData, 'version'>> & { version?: number };
  if (!parsed || typeof parsed !== 'object') return createDefaultSave();

  const remapIdx = (idx: number) => {
    if (sourceVersion === 2 && idx === 4) return STAGE_COUNT - 1;
    if (sourceVersion === 3 && idx === 7) return STAGE_COUNT - 1;
    return idx;
  };

  const readRecords = (src: unknown): Record<number, StageRecord> => {
    const out: Record<number, StageRecord> = {};
    if (!src || typeof src !== 'object') return out;
    for (const [k, v] of Object.entries(src as Record<string, unknown>)) {
      const rawIdx = Number(k);
      if (Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < STAGE_COUNT) {
        const rec = sanitizeRecord(v);
        if (rec) out[remapIdx(rawIdx)] = rec;
      }
    }
    return out;
  };

  const readCleared = (src: unknown): number[] =>
    Array.isArray(src)
      ? Array.from(
          new Set(
            src
              .filter((n): n is number => Number.isInteger(n) && n >= 0 && n < STAGE_COUNT)
              .map(remapIdx),
          ),
        ).sort((a, b) => a - b)
      : [];

  const clearedStages = readCleared(parsed.clearedStages);
  const beatFinal = clearedStages.includes(STAGE_COUNT - 1);

  const collectedRelics = Array.isArray(parsed.collectedRelics)
    ? Array.from(
        new Set(
          parsed.collectedRelics.filter(
            (id): id is string => typeof id === 'string' && RELIC_BY_ID.has(id),
          ),
        ),
      )
    : [];

  const readMs = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : null;

  const rawUnlock =
    typeof parsed.highestUnlockedStage === 'number' && Number.isFinite(parsed.highestUnlockedStage)
      ? Math.max(0, Math.min(STAGE_COUNT - 1, Math.floor(parsed.highestUnlockedStage)))
      : 0;
  const highestUnlockedStage =
    sourceVersion < 4 && beatFinal ? STAGE_COUNT - 1 : Math.max(rawUnlock, beatFinal ? STAGE_COUNT - 1 : 0);

  const campaignMode: 'open' | 'classic' = parsed.campaignMode === 'classic' ? 'classic' : 'open';
  const conquest = sanitizeConquest(parsed.conquest, campaignMode === 'open' || beatFinal);
  const codex = sanitizeCodex(parsed.codex, collectedRelics, conquest, clearedStages);
  const backfillXp =
    clearedStages.reduce((sum, idx) => sum + 160 + idx * 35, 0) +
    collectedRelics.length * RELIC_XP_REWARD +
    (conquest.totalBattlesWon ?? 0) * 100;

  return {
    version: 4,
    highestUnlockedStage,
    clearedStages,
    bestFullRunMs: readMs(parsed.bestFullRunMs),
    stageRecords: readRecords(parsed.stageRecords),
    collectedRelics,
    ngPlusUnlocked: Boolean(parsed.ngPlusUnlocked || beatFinal),
    ngPlusClearedStages: readCleared(parsed.ngPlusClearedStages),
    ngPlusRecords: readRecords(parsed.ngPlusRecords),
    ngPlusBestFullRunMs: readMs(parsed.ngPlusBestFullRunMs),
    conquest,
    codex,
    progression: sanitizeProgression(parsed.progression, backfillXp),
    story: sanitizeStory(parsed.story),
    kingdom: sanitizeKingdom(parsed.kingdom),
    muted: Boolean(parsed.muted),
    touchControlsMode:
      parsed.touchControlsMode === 'on' || parsed.touchControlsMode === 'off'
        ? parsed.touchControlsMode
        : 'auto',
    showMiniMap: parsed.showMiniMap !== false,
    campaignMode,
  };
}

function parseVersionedSave(raw: string, sourceVersion: 2 | 3 | 4): SaveData {
  return sanitizeSaveData(JSON.parse(raw), sourceVersion);
}

export function loadSaveData(): SaveData {
  try {
    const rawV4 = window.localStorage.getItem(STORAGE_KEY_V4);
    if (rawV4) {
      return parseVersionedSave(rawV4, 4);
    }
    const rawV3 = window.localStorage.getItem(STORAGE_KEY_V3);
    if (rawV3) {
      const migrated = parseVersionedSave(rawV3, 3);
      persistSaveData(migrated);
      return migrated;
    }
    const rawV2 = window.localStorage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const migrated = parseVersionedSave(rawV2, 2);
      persistSaveData(migrated);
      return migrated;
    }
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY_V1);
    return legacy ? migrateLegacyV1(legacy) : createDefaultSave();
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_V4, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function withChronicleEntry(
  codex: CodexData,
  kind: ChronicleKind,
  stamp: string,
  title: string,
  detail: string,
): CodexData {
  const entry: ChronicleEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    stamp,
    title,
    detail,
    createdAt: Date.now(),
  };
  return {
    ...codex,
    chronicle: [entry, ...codex.chronicle].slice(0, MAX_CHRONICLE_ENTRIES),
  };
}

export function withKingdomConquered(
  codex: CodexData,
  kingdomId: KingdomId,
  cycle: number,
  turn: number,
): { codex: CodexData; isFirstTime: boolean } {
  if (!RIVAL_KINGDOMS.includes(kingdomId)) return { codex, isFirstTime: false };
  const prev = codex.conqueredKingdoms[kingdomId];
  const nextRec: KingdomConquestRecord = prev
    ? { ...prev, timesConquered: prev.timesConquered + 1 }
    : { firstCycle: cycle, firstTurn: turn, timesConquered: 1, firstConqueredAt: Date.now() };
  return {
    isFirstTime: !prev,
    codex: {
      ...codex,
      conqueredKingdoms: {
        ...codex.conqueredKingdoms,
        [kingdomId]: nextRec,
      },
    },
  };
}

export function withBestiaryDefeat(
  codex: CodexData,
  id: BestiaryId,
  location: string,
): { codex: CodexData; isFirstTime: boolean } {
  if (!VALID_BESTIARY.has(id)) return { codex, isFirstTime: false };
  const now = Date.now();
  const prev = codex.bestiary[id];
  const isFirstTime = !prev || prev.defeated === 0;
  const nextRec: BestiaryRecord = {
    defeated: (prev?.defeated ?? 0) + 1,
    fellTo: prev?.fellTo ?? 0,
    firstDefeatedAt: prev?.firstDefeatedAt ?? now,
    lastFoughtAt: now,
    firstLocation: prev?.firstLocation ?? location,
  };
  return {
    isFirstTime,
    codex: {
      ...codex,
      bestiary: {
        ...codex.bestiary,
        [id]: nextRec,
      },
    },
  };
}

export function withBestiaryFall(codex: CodexData, id: BestiaryId): CodexData {
  if (!VALID_BESTIARY.has(id)) return codex;
  const now = Date.now();
  const prev = codex.bestiary[id];
  return {
    ...codex,
    bestiary: {
      ...codex.bestiary,
      [id]: {
        defeated: prev?.defeated ?? 0,
        fellTo: (prev?.fellTo ?? 0) + 1,
        firstDefeatedAt: prev?.firstDefeatedAt ?? null,
        lastFoughtAt: now,
        firstLocation: prev?.firstLocation ?? null,
      },
    },
  };
}

export function recordRelicFound(prev: SaveData, relicId: string): { next: SaveData; isNew: boolean } {
  const relic = RELIC_BY_ID.get(relicId);
  if (!relic || prev.collectedRelics.includes(relicId)) {
    return { next: prev, isNew: false };
  }
  const now = Date.now();
  const nextCodex = withChronicleEntry(
    {
      ...prev.codex,
      relicRecords: {
        ...prev.codex.relicRecords,
        [relicId]: { discoveredAt: now },
      },
    },
    'relic',
    `Act I · Stage ${relic.stageIndex + 1}`,
    `Recovered ${relic.name}`,
    `${relic.era} artifact catalogued in the Royal Codex (+${RELIC_GOLD_VALUE} Gold, +2% army attack morale).`,
  );
  const next: SaveData = {
    ...prev,
    collectedRelics: [...prev.collectedRelics, relicId],
    conquest: {
      ...prev.conquest,
      gold: prev.conquest.gold + RELIC_GOLD_VALUE,
    },
    codex: nextCodex,
  };
  persistSaveData(next);
  return { next, isNew: true };
}

export function recordStageClear(
  prev: SaveData,
  stageIndex: number,
  stageMs: number,
  stageDeaths: number,
  medal: MedalTier,
  rank: RankGrade,
  ngPlus: boolean,
): {
  next: SaveData;
  isNewBest: boolean;
  bestMs: number;
  goldEarned: number;
  justUnlockedConquest: boolean;
} {
  const roundedMs = Math.max(100, Math.round(stageMs));
  const recordsMap = ngPlus ? prev.ngPlusRecords : prev.stageRecords;
  const existing = recordsMap[stageIndex];
  const isNewBest = !existing || roundedMs < existing.bestMs;
  const bestMs = isNewBest ? roundedMs : existing.bestMs;
  const fewestDeaths = existing ? Math.min(existing.fewestDeaths, stageDeaths) : stageDeaths;
  const bestMedal =
    existing && MEDAL_ORDER[existing.bestMedal] > MEDAL_ORDER[medal] ? existing.bestMedal : medal;
  const bestRank =
    existing && RANK_ORDER[existing.bestRank] > RANK_ORDER[rank] ? existing.bestRank : rank;

  const baseGold =
    medal === 'gold' ? 120 : medal === 'silver' ? 85 : medal === 'bronze' ? 60 : 40;
  const goldEarned = Math.round(baseGold * (ngPlus ? 1.5 : 1));

  const isFinal = stageIndex === STAGE_COUNT - 1;
  const justUnlockedConquest = isFinal && !prev.conquest.unlocked;

  const nextCleared = ngPlus
    ? prev.clearedStages
    : Array.from(new Set([...prev.clearedStages, stageIndex])).sort((a, b) => a - b);
  const nextNgCleared = ngPlus
    ? Array.from(new Set([...prev.ngPlusClearedStages, stageIndex])).sort((a, b) => a - b)
    : prev.ngPlusClearedStages;

  const next: SaveData = {
    ...prev,
    highestUnlockedStage: Math.min(
      STAGE_COUNT - 1,
      Math.max(prev.highestUnlockedStage, stageIndex + 1),
    ),
    clearedStages: nextCleared,
    stageRecords: ngPlus
      ? prev.stageRecords
      : {
          ...prev.stageRecords,
          [stageIndex]: { bestMs, fewestDeaths, bestMedal, bestRank },
        },
    ngPlusUnlocked: prev.ngPlusUnlocked || isFinal,
    ngPlusClearedStages: nextNgCleared,
    ngPlusRecords: ngPlus
      ? {
          ...prev.ngPlusRecords,
          [stageIndex]: { bestMs, fewestDeaths, bestMedal, bestRank },
        }
      : prev.ngPlusRecords,
    conquest: {
      ...prev.conquest,
      unlocked: prev.conquest.unlocked || isFinal,
      gold: prev.conquest.gold + goldEarned,
    },
  };
  persistSaveData(next);
  return { next, isNewBest, bestMs, goldEarned, justUnlockedConquest };
}

export function recordFullRun(
  prev: SaveData,
  totalMs: number,
  ngPlus: boolean,
): { next: SaveData; isNewBest: boolean; bestFullRunMs: number } {
  const roundedMs = Math.max(100, Math.round(totalMs));
  const prevBest = ngPlus ? prev.ngPlusBestFullRunMs : prev.bestFullRunMs;
  const isNewBest = prevBest === null || roundedMs < prevBest;
  const bestFullRunMs = isNewBest ? roundedMs : prevBest!;
  const next: SaveData = {
    ...prev,
    bestFullRunMs: ngPlus ? prev.bestFullRunMs : bestFullRunMs,
    ngPlusBestFullRunMs: ngPlus ? bestFullRunMs : prev.ngPlusBestFullRunMs,
  };
  persistSaveData(next);
  return { next, isNewBest, bestFullRunMs };
}

export function formatTime(ms: number, showTenths = false): string {
  const safe = Math.max(0, Math.floor(ms));
  const totalSeconds = Math.floor(safe / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return showTenths ? `${mm}:${ss}.${tenths}` : `${mm}:${ss}`;
}
