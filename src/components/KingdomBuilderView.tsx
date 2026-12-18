import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  FastForward,
  Footprints,
  Hammer,
  Heart,
  Map as MapIcon,
  Moon,
  MousePointerClick,
  Move,
  Pause,
  Play,
  RotateCw,
  ScrollText,
  Shield,
  Sparkles,
  Sun,
  Sunrise,
  Swords,
  Trash2,
  Trees,
  Undo2,
  Users,
  Wheat,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUILDINGS,
  BUILDING_ORDER,
  FESTIVAL_COST,
  OFFICIALS,
  OFFICIAL_ORDER,
  TAX_LABELS,
  canAffordCost,
  canMoveBuildingAt,
  canPlaceBuildingAt,
  ensureCity,
  getBuildCostMult,
  getBuildingSynergy,
  getCityStats,
  getEffectiveCost,
  getEmpireCityBonuses,
  getOfficialUpgradeCost,
  getUpgradeCost,
} from '../game/cityData';
import type {
  BuildingCategory,
  CityBuildingType,
  KingdomState,
  OfficialId,
  TaxRate,
  TimeOfDay,
} from '../game/cityTypes';
import { KINGDOMS, KINGDOM_ORDER, UNITS, UNIT_ORDER, isUnitUnlocked, maxSupply, usedSupply } from '../game/conquestData';
import type { ConquestState, KingdomId, UnitClass } from '../game/conquestTypes';
import type { QuestTargetMode, RoyalQuestStatus } from '../game/quests';
import {
  CityBuilder3D,
  type CityBuilderTool,
  type CityCameraPreset,
  type CityHoverInfo,
} from '../game/voxel/cityBuilder3d';
import { RoyalQuestTracker, pctToWidthClass } from './RoyalQuestTracker';

export interface IncomingCityRaid {
  fromId: KingdomId;
  fromName: string;
  bannerColor: string;
  accentColor: string;
  countdown: number;
}

interface KingdomBuilderViewProps {
  kingdom: KingdomState;
  conquest: ConquestState;
  activeCityId: KingdomId;
  armorTier: number;
  quests: RoyalQuestStatus[];
  canUndo: boolean;
  conquestLocked?: boolean;
  incomingRaid?: IncomingCityRaid | null;
  onChangeCity: (id: KingdomId) => void;
  onPlaceBuilding: (cityId: KingdomId, type: CityBuildingType, gx: number, gz: number, rotation: 0 | 1 | 2 | 3) => void;
  onMoveBuilding: (cityId: KingdomId, buildingId: string, gx: number, gz: number) => void;
  onUpgradeBuilding: (cityId: KingdomId, buildingId: string) => void;
  onDemolishBuilding: (cityId: KingdomId, buildingId: string) => void;
  onUndo: () => void;
  onSetTaxRate: (cityId: KingdomId, rate: TaxRate) => void;
  onHireOfficial: (id: OfficialId) => void;
  onPromoteOfficial: (id: OfficialId) => void;
  onDismissOfficial: (id: OfficialId) => void;
  onHostFestival: (cityId: KingdomId) => void;
  onResolvePetition: (cityId: KingdomId, choiceId: string) => void;
  onAdvanceDay: () => void;
  onRecruitUnit: (unit: UnitClass, qty: number) => void;
  onWalkEntered: () => void;
  onWalkGreetAudio?: () => void;
  onRaidResolved: (cityId: KingdomId, fromId: KingdomId | null, victory: boolean, isDrill: boolean) => void;
  onDefendRaidSiege: (fromId: KingdomId) => void;
  onClaimQuest: (questId: string) => void;
  onJumpQuest: (mode: QuestTargetMode) => void;
  onOpenWarMap: () => void;
  onMainMenu: () => void;
}

type DockTab = 'build' | 'officials' | 'public' | 'army';
type ClockSpeed = 0 | 1 | 2;

const CATEGORIES: Array<{ id: 'all' | BuildingCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'royal', label: 'Royal & Roads' },
  { id: 'housing', label: 'Housing' },
  { id: 'economy', label: 'Economy' },
  { id: 'public', label: 'Public' },
  { id: 'military', label: 'Military' },
];

function needBarColor(pct: number): string {
  if (pct >= 75) return 'bg-[#38B2AC]';
  if (pct >= 45) return 'bg-[#D98A2B]';
  return 'bg-[#C93B3B]';
}

export function KingdomBuilderView({
  kingdom,
  conquest,
  activeCityId,
  armorTier,
  quests,
  canUndo,
  conquestLocked = false,
  incomingRaid = null,
  onChangeCity,
  onPlaceBuilding,
  onMoveBuilding,
  onUpgradeBuilding,
  onDemolishBuilding,
  onUndo,
  onSetTaxRate,
  onHireOfficial,
  onPromoteOfficial,
  onDismissOfficial,
  onHostFestival,
  onResolvePetition,
  onAdvanceDay,
  onRecruitUnit,
  onWalkEntered,
  onWalkGreetAudio,
  onRaidResolved,
  onDefendRaidSiege,
  onClaimQuest,
  onJumpQuest,
  onOpenWarMap,
  onMainMenu,
}: KingdomBuilderViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const builderRef = useRef<CityBuilder3D | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  const [dockTab, setDockTab] = useState<DockTab>('build');
  const [dockOpen, setDockOpen] = useState(true);
  const [category, setCategory] = useState<'all' | BuildingCategory>('all');
  const [activeTool, setActiveTool] = useState<CityBuilderTool>('select');
  const [rotation, setRotation] = useState<0 | 1 | 2 | 3>(0);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(null);
  const [movingBuildingId, setMovingBuildingId] = useState<string | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('dusk');
  const [camPreset, setCamPreset] = useState<CityCameraPreset>('isometric');
  const [walkMode, setWalkMode] = useState(false);
  const [showPetition, setShowPetition] = useState(false);
  const [clockSpeed, setClockSpeed] = useState<ClockSpeed>(0);
  const [dayProgress, setDayProgress] = useState(0);
  const [hoverInfo, setHoverInfo] = useState<CityHoverInfo | null>(null);
  const [walkToast, setWalkToast] = useState<string | null>(null);
  const [raidHud, setRaidHud] = useState<{ active: boolean; hp: number; maxHp: number; remaining: number }>({
    active: false,
    hp: 100,
    maxHp: 100,
    remaining: 0,
  });
  const activeRaidFromRef = useRef<KingdomId | null>(null);
  const walkToastTimerRef = useRef<number | null>(null);

  const ownedCities = useMemo(
    () => KINGDOM_ORDER.filter((id) => conquest.kingdoms[id]?.owner === 'player'),
    [conquest.kingdoms],
  );
  const safeCityId: KingdomId = ownedCities.includes(activeCityId) ? activeCityId : 'absaras';
  const city = useMemo(() => ensureCity(kingdom, safeCityId), [kingdom, safeCityId]);
  const kingdomDef = KINGDOMS[safeCityId];
  const stats = useMemo(() => getCityStats(city, kingdom.officials), [city, kingdom.officials]);
  const empire = useMemo(() => getEmpireCityBonuses(kingdom, conquest), [kingdom, conquest]);
  const costMult = useMemo(() => getBuildCostMult(kingdom.officials), [kingdom.officials]);
  const supplyUsed = useMemo(() => usedSupply(conquest.army), [conquest.army]);
  const supplyMax = useMemo(
    () => maxSupply(conquest.upgrades, empire.supplyBonus, conquest.activeDecree),
    [conquest.upgrades, empire.supplyBonus, conquest.activeDecree],
  );

  const selectedBuilding = useMemo(
    () => city.buildings.find((b) => b.id === selectedBuildingId) ?? null,
    [city.buildings, selectedBuildingId],
  );
  const selectedSynergy = useMemo(() => {
    if (!selectedBuilding) return null;
    return getBuildingSynergy(
      city,
      selectedBuilding.type,
      selectedBuilding.gx,
      selectedBuilding.gz,
      selectedBuilding.level,
      selectedBuilding.id,
    );
  }, [city, selectedBuilding]);

  const showToast = useCallback((msg: string) => {
    setWalkToast(msg);
    if (walkToastTimerRef.current !== null) window.clearTimeout(walkToastTimerRef.current);
    walkToastTimerRef.current = window.setTimeout(() => setWalkToast(null), 3600);
  }, []);

  const triggerAdvanceDay = useCallback(() => {
    const palace = city.buildings.find((b) => b.type === 'palace');
    if (palace && builderRef.current) {
      const gText = `${empire.goldPerTurn >= 0 ? '+' : ''}${empire.goldPerTurn}g`;
      builderRef.current.spawnFloatingText(palace.gx, palace.gz, gText, '#F2C16B', 3.4);
      const mats: string[] = [];
      if (empire.timberPerTurn > 0) mats.push(`+${empire.timberPerTurn}t`);
      if (empire.stonePerTurn > 0) mats.push(`+${empire.stonePerTurn}s`);
      if (empire.ironPerTurn > 0) mats.push(`+${empire.ironPerTurn}i`);
      if (mats.length > 0) {
        builderRef.current.spawnFloatingText(palace.gx, palace.gz, mats.join(' '), '#62E2DA', 2.6);
      }
      if (empire.tradeGoldPerTurn > 0) {
        builderRef.current.spawnFloatingText(
          palace.gx,
          palace.gz,
          `+${empire.tradeGoldPerTurn}g Caravans`,
          '#F5C45E',
          4.2,
        );
      }
    }
    setDayProgress(0);
    onAdvanceDay();
  }, [city.buildings, empire, onAdvanceDay]);

  const triggerAdvanceDayRef = useRef(triggerAdvanceDay);
  triggerAdvanceDayRef.current = triggerAdvanceDay;

  const tileActionRef = useRef<(gx: number, gz: number) => void>(() => {});
  tileActionRef.current = (gx: number, gz: number) => {
    const existing = city.buildings.find((b) => b.gx === gx && b.gz === gz);
    if (activeTool === 'select') {
      setSelectedBuildingId(existing ? existing.id : null);
      return;
    }
    if (activeTool === 'move') {
      if (!movingBuildingId) {
        if (existing) {
          setMovingBuildingId(existing.id);
          setSelectedBuildingId(existing.id);
          setRotation(existing.rotation);
        }
        return;
      }
      const moving = city.buildings.find((b) => b.id === movingBuildingId);
      if (moving && canMoveBuildingAt(city, moving.id, gx, gz).ok) {
        const syn = getBuildingSynergy(city, moving.type, gx, gz, moving.level, moving.id);
        onMoveBuilding(safeCityId, moving.id, gx, gz);
        builderRef.current?.spawnBurst(gx, gz, '#62E2DA', 10);
        builderRef.current?.spawnFloatingText(gx, gz, 'Moved!', '#62E2DA', 2.4);
        if (syn.labels.length > 0) {
          builderRef.current?.spawnFloatingText(
            gx,
            gz,
            `+${syn.labels.length} Synergy!`,
            '#F5C45E',
            3.2,
          );
        }
        setMovingBuildingId(null);
      }
      return;
    }
    if (activeTool === 'demolish') {
      if (existing && !BUILDINGS[existing.type].cannotDemolish) {
        onDemolishBuilding(safeCityId, existing.id);
        builderRef.current?.spawnBurst(gx, gz, '#D98A6C', 14);
        builderRef.current?.spawnFloatingText(gx, gz, 'Salvaged 50%', '#F28B8B', 2.2);
        if (selectedBuildingId === existing.id) setSelectedBuildingId(null);
      }
      return;
    }
    const check = canPlaceBuildingAt(city, activeTool, gx, gz);
    if (!check.ok) return;
    const cost = getEffectiveCost(BUILDINGS[activeTool].cost, costMult);
    if (!canAffordCost(conquest.gold, conquest.iron, kingdom, cost)) {
      builderRef.current?.spawnFloatingText(gx, gz, 'Need resources', '#FF7B7B', 2.0);
      return;
    }
    const syn = getBuildingSynergy(city, activeTool, gx, gz, 1);
    onPlaceBuilding(safeCityId, activeTool, gx, gz, rotation);
    builderRef.current?.spawnBurst(gx, gz, '#E8C58E', 14);
    builderRef.current?.spawnFloatingText(gx, gz, `-${cost.gold}g`, '#F2C16B', 2.4);
    if (syn.labels.length > 0) {
      builderRef.current?.spawnFloatingText(
        gx,
        gz,
        `+${syn.labels.length} Synergy!`,
        '#62E2DA',
        3.2,
      );
    }
  };

  const raidResolvedRef = useRef(onRaidResolved);
  raidResolvedRef.current = onRaidResolved;
  const safeCityIdRef = useRef(safeCityId);
  safeCityIdRef.current = safeCityId;
  const greetAudioRef = useRef(onWalkGreetAudio);
  greetAudioRef.current = onWalkGreetAudio;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const engine = new CityBuilder3D(
      el,
      city,
      kingdomDef.terrain,
      {
        onTileAction: (gx, gz) => tileActionRef.current(gx, gz),
        onHoverChange: (info) => setHoverInfo(info),
        onRaidHpChange: (active, hp, maxHp, remaining) => {
          setRaidHud({ active, hp, maxHp, remaining });
        },
        onRaidComplete: ({ victory, isDrill }) => {
          const fromId = activeRaidFromRef.current;
          activeRaidFromRef.current = null;
          raidResolvedRef.current(safeCityIdRef.current, fromId, victory, isDrill);
        },
        onWalkGreet: (msg) => {
          greetAudioRef.current?.();
          showToast(msg);
        },
      },
      labelCanvasRef.current,
    );
    builderRef.current = engine;
    setWebglReady(engine.isReady());
    return () => {
      if (walkToastTimerRef.current !== null) window.clearTimeout(walkToastTimerRef.current);
      engine.dispose();
      builderRef.current = null;
    };
    // Mount once for stable WebGL context
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    builderRef.current?.sync({
      city,
      biome: kingdomDef.terrain,
      officials: kingdom.officials,
      army: conquest.army,
      armorTier,
      cityDefense: stats.defense,
      activeTool,
      rotation,
      selectedBuildingId,
      movingBuildingId,
      timeOfDay,
      weather: conquest.kingdoms[safeCityId]?.weather ?? 'clear',
    });
  }, [
    city,
    kingdomDef.terrain,
    kingdom.officials,
    conquest.army,
    armorTier,
    stats.defense,
    activeTool,
    rotation,
    selectedBuildingId,
    movingBuildingId,
    timeOfDay,
    conquest.kingdoms,
    safeCityId,
  ]);

  // Live ticking city clock (auto-pauses on petition modal or active raid)
  useEffect(() => {
    if (clockSpeed === 0 || showPetition || raidHud.active) return;
    const durationMs = clockSpeed === 2 ? 9000 : 18000;
    const stepMs = 200;
    const id = window.setInterval(() => {
      setDayProgress((prev) => {
        const next = prev + (stepMs / durationMs) * 100;
        if (next >= 100) {
          triggerAdvanceDayRef.current();
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [clockSpeed, showPetition, raidHud.active]);

  const toggleWalkMode = useCallback(
    (force?: boolean) => {
      setWalkMode((prev) => {
        const next = force ?? !prev;
        if (next !== prev) {
          builderRef.current?.setWalkMode(next);
          if (next) {
            setActiveTool('select');
            setMovingBuildingId(null);
            setSelectedBuildingId(null);
            setCamPreset('walk');
            onWalkEntered();
          } else {
            setCamPreset('isometric');
          }
        }
        return next;
      });
    },
    [onWalkEntered],
  );

  const cycleCamera = useCallback(() => {
    if (walkMode) {
      toggleWalkMode(false);
      return;
    }
    const order: CityCameraPreset[] = ['isometric', 'overview', 'street'];
    const idx = order.indexOf(camPreset);
    const next = order[(idx + 1) % order.length];
    setCamPreset(next);
    builderRef.current?.setCameraPreset(next);
  }, [camPreset, toggleWalkMode, walkMode]);

  const cycleTimeOfDay = useCallback(() => {
    const order: TimeOfDay[] = ['day', 'dusk', 'night'];
    setTimeOfDay((t) => order[(order.indexOf(t) + 1) % order.length]);
  }, []);

  const cycleClockSpeed = useCallback(() => {
    setClockSpeed((s) => (s === 0 ? 1 : s === 1 ? 2 : 0));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        if (canUndo) {
          setMovingBuildingId(null);
          onUndo();
        }
        return;
      }

      if (e.code === 'Escape') {
        if (walkMode) toggleWalkMode(false);
        setActiveTool('select');
        setMovingBuildingId(null);
        setSelectedBuildingId(null);
        setShowPetition(false);
        return;
      }

      if (e.code === 'KeyV') {
        toggleWalkMode();
        return;
      }

      if (walkMode) return;

      if (e.code === 'Digit1') { setDockTab('build'); setDockOpen(true); }
      else if (e.code === 'Digit2') { setDockTab('officials'); setDockOpen(true); }
      else if (e.code === 'Digit3') { setDockTab('public'); setDockOpen(true); }
      else if (e.code === 'Digit4') { setDockTab('army'); setDockOpen(true); }
      else if (e.code === 'KeyR') setRotation((r) => ((r + 1) % 4) as 0 | 1 | 2 | 3);
      else if (e.code === 'KeyM') { setActiveTool('move'); setMovingBuildingId(null); }
      else if (e.code === 'KeyX') { setActiveTool('demolish'); setMovingBuildingId(null); }
      else if (e.code === 'KeyQ') { setActiveTool('select'); setMovingBuildingId(null); }
      else if (e.code === 'KeyH') setDockOpen((o) => !o);
      else if (e.code === 'KeyC') cycleCamera();
      else if (e.code === 'KeyT') cycleTimeOfDay();
      else if (e.code === 'KeyZ' && canUndo) {
        setMovingBuildingId(null);
        onUndo();
      } else if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault();
        setClockSpeed((s) => (s === 0 ? 1 : 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canUndo, cycleCamera, cycleTimeOfDay, onUndo, toggleWalkMode, walkMode]);

  const visibleBuildings = useMemo(() => {
    return BUILDING_ORDER.filter((id) => {
      if (id === 'palace') return false;
      if (category === 'all') return true;
      return BUILDINGS[id].category === category;
    });
  }, [category]);

  const festivalUsed = city.lastFestivalDay >= kingdom.day;

  const startLiveRaid = (fromId: KingdomId | null, count: number, banner: string, accent: string, isDrill: boolean) => {
    if (raidHud.active) return;
    activeRaidFromRef.current = fromId;
    builderRef.current?.startRaidWave(count, banner, accent, isDrill);
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#140F0C] text-[#F5ECE0] select-none">
      {/* Full-viewport Pixel 3D City Canvas + Projected Popup Overlay */}
      <div ref={hostRef} className="absolute inset-0 h-full w-full" />
      <canvas
        ref={labelCanvasRef}
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        aria-hidden="true"
      />

      {!webglReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1A130F] p-6 text-center">
          <p className="max-w-md text-sm text-[#B9A58E]">
            WebGL is unavailable in this browser window. Enable hardware or software WebGL to view
            the 3D Pixel Kingdom Builder.
          </p>
        </div>
      )}

      {/* Compact Top Resource & Navigation Bar (no backdrop-blur over WebGL) */}
      <header className="pointer-events-auto relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#47362A] bg-[#221914]/96 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onMainMenu}
            className="inline-flex h-8 items-center gap-1.5 rounded border border-[#47362A] bg-[#2E221B] px-2.5 text-xs font-medium text-[#E5D8C7] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <div className="flex items-center gap-1.5">
            <Crown className="h-4 w-4 text-[#E9A045] shrink-0" />
            <select
              aria-label="Select City"
              value={safeCityId}
              onChange={(e) => {
                onChangeCity(e.target.value as KingdomId);
                setSelectedBuildingId(null);
                setMovingBuildingId(null);
              }}
              className="h-8 rounded border border-[#47362A] bg-[#140F0C] px-2 font-display text-xs font-semibold text-[#F5ECE0] focus:border-[#D98A2B] focus:outline-none"
            >
              {ownedCities.map((id) => (
                <option key={id} value={id}>
                  {KINGDOMS[id].name}
                </option>
              ))}
            </select>
            <div className="hidden flex-col md:flex">
              <span className="font-mono text-[11px] leading-none text-[#B9A58E] tabular-nums whitespace-nowrap">
                Day {kingdom.day}
              </span>
              <div className="mt-1 h-1 w-14 overflow-hidden rounded-sm bg-[#140F0C]">
                <div className={`h-full bg-[#D98A2B] ${pctToWidthClass(dayProgress)}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Treasury & Civic Counters */}
        <div className="flex items-center gap-3 overflow-x-auto text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#F2C16B] whitespace-nowrap shrink-0" title={`${empire.goldPerTurn >= 0 ? '+' : ''}${empire.goldPerTurn}/day net`}>
            <Coins className="h-3.5 w-3.5" />
            {conquest.gold}
            <span className="text-[10px] text-[#B9A58E]">
              ({empire.goldPerTurn >= 0 ? '+' : ''}{empire.goldPerTurn})
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#CBD5E1] whitespace-nowrap shrink-0" title={`+${empire.ironPerTurn}/day`}>
            <Shield className="h-3.5 w-3.5 text-[#94A3B8]" />
            {conquest.iron}
          </span>
          <span className="inline-flex items-center gap-1 text-[#D9A76A] whitespace-nowrap shrink-0" title={`+${empire.timberPerTurn}/day`}>
            <Trees className="h-3.5 w-3.5" />
            {kingdom.timber}
          </span>
          <span className="inline-flex items-center gap-1 text-[#C4B8AB] whitespace-nowrap shrink-0" title={`+${empire.stonePerTurn}/day`}>
            <Hammer className="h-3.5 w-3.5" />
            {kingdom.stone}
          </span>
          <span className="inline-flex items-center gap-1 text-[#A3D977] whitespace-nowrap shrink-0" title={`${stats.foodNet >= 0 ? '+' : ''}${stats.foodNet}/day in ${kingdomDef.name}`}>
            <Wheat className="h-3.5 w-3.5" />
            {kingdom.food}
          </span>
          <span className="inline-flex items-center gap-1 text-[#62E2DA] whitespace-nowrap shrink-0" title="City Population / Housing">
            <Users className="h-3.5 w-3.5" />
            {stats.population}/{stats.housingCap}
          </span>
          <span className="hidden items-center gap-1 text-[#F59E9E] whitespace-nowrap shrink-0 sm:inline-flex" title="Public Happiness">
            <Heart className="h-3.5 w-3.5" />
            {stats.happiness}%
          </span>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {kingdom.activePetition && (
            <button
              type="button"
              onClick={() => setShowPetition(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#D98A2B] bg-[#3B2616] px-2.5 text-xs font-semibold text-[#F2C16B] hover:bg-[#4D321C] whitespace-nowrap shrink-0"
            >
              <ScrollText className="h-3.5 w-3.5" />
              <span>Petition</span>
            </button>
          )}
          <button
            type="button"
            onClick={cycleClockSpeed}
            title="Live city clock: Pause / 1x / 2x (Space)"
            className={`inline-flex h-8 items-center gap-1 rounded border px-2 font-mono text-[11px] whitespace-nowrap shrink-0 ${
              clockSpeed > 0
                ? 'border-[#38B2AC] bg-[#163030] text-[#62E2DA]'
                : 'border-[#47362A] bg-[#2E221B] text-[#E5D8C7] hover:border-[#D98A2B]'
            }`}
          >
            {clockSpeed === 0 ? (
              <Play className="h-3 w-3" />
            ) : clockSpeed === 1 ? (
              <Pause className="h-3 w-3" />
            ) : (
              <FastForward className="h-3 w-3" />
            )}
            <span>{clockSpeed === 0 ? 'Paused' : `${clockSpeed}x`}</span>
          </button>
          <button
            type="button"
            onClick={cycleTimeOfDay}
            title="Cycle Day / Dusk / Night (T)"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#47362A] bg-[#2E221B] text-[#E5D8C7] hover:border-[#D98A2B] shrink-0"
          >
            {timeOfDay === 'day' ? (
              <Sun className="h-3.5 w-3.5 text-[#F2C16B]" />
            ) : timeOfDay === 'dusk' ? (
              <Sunrise className="h-3.5 w-3.5 text-[#E9A045]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#9EC5F2]" />
            )}
          </button>
          <button
            type="button"
            onClick={cycleCamera}
            title={`Camera: ${camPreset} (C)`}
            className="inline-flex h-8 items-center gap-1 rounded border border-[#47362A] bg-[#2E221B] px-2 text-xs text-[#E5D8C7] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden lg:inline capitalize">{walkMode ? 'Walk' : camPreset}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleWalkMode()}
            title="Walk as the Prince (V)"
            className={`inline-flex h-8 items-center gap-1 rounded border px-2 text-xs font-medium whitespace-nowrap shrink-0 ${
              walkMode
                ? 'border-[#F2C16B] bg-[#3B2616] text-[#F2C16B]'
                : 'border-[#47362A] bg-[#2E221B] text-[#E5D8C7] hover:border-[#D98A2B]'
            }`}
          >
            <Footprints className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{walkMode ? 'Exit Walk' : 'Walk'}</span>
          </button>
          {!conquestLocked && (
            <button
              type="button"
              onClick={onOpenWarMap}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[#47362A] bg-[#2E221B] px-2.5 text-xs font-medium text-[#F5ECE0] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
            >
              <MapIcon className="h-3.5 w-3.5 text-[#62E2DA]" />
              <span className="hidden sm:inline">War Map</span>
            </button>
          )}
          <button
            type="button"
            onClick={triggerAdvanceDay}
            className="inline-flex h-8 items-center gap-1.5 rounded bg-[#D98A2B] px-3 text-xs font-semibold text-[#140F0C] hover:bg-[#E9A045] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Next Day</span>
          </button>
        </div>
      </header>

      {/* Collapsible Royal Quests Advisor (top-left) */}
      <div className="pointer-events-auto absolute left-3 top-14 z-20">
        <RoyalQuestTracker
          quests={quests}
          currentMode="city"
          onClaim={onClaimQuest}
          onJump={onJumpQuest}
          conquestLocked={conquestLocked}
        />
      </div>

      {/* Top-center Active Raid / Incoming Raid / Walk Mode Status Banner */}
      <div className="pointer-events-none absolute inset-x-0 top-14 z-20 flex flex-col items-center gap-2 px-3">
        {raidHud.active && (
          <div className="pointer-events-auto flex w-80 max-w-full flex-col gap-1 rounded border border-[#C93B3B] bg-[#2A1210]/96 px-3 py-2 shadow-lg">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#FF8B8B]">
                <Swords className="h-3.5 w-3.5" />
                <span>Defending {kingdomDef.name}</span>
              </span>
              <span className="font-mono text-[11px] text-[#F2C16B] tabular-nums">
                {raidHud.remaining} raiders · {raidHud.hp}% HP
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-sm bg-[#140F0C]">
              <div
                className={`h-full bg-[#C93B3B] transition-all ${pctToWidthClass(
                  (raidHud.hp / Math.max(1, raidHud.maxHp)) * 100,
                )}`}
              />
            </div>
          </div>
        )}

        {!raidHud.active && incomingRaid && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded border border-[#C93B3B] bg-[#2A1210]/96 px-3 py-2 text-xs shadow-lg">
            <AlertTriangle className="h-4 w-4 text-[#FF6B6B] shrink-0" />
            <span className="text-[#F5ECE0]">
              <strong>{incomingRaid.fromName}</strong> raids in{' '}
              <span className="font-mono text-[#F2C16B] tabular-nums">{incomingRaid.countdown}</span>{' '}
              turn{incomingRaid.countdown === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() =>
                startLiveRaid(
                  incomingRaid.fromId,
                  Math.max(4, Math.min(8, 3 + KINGDOMS[incomingRaid.fromId].tier)),
                  incomingRaid.bannerColor,
                  incomingRaid.accentColor,
                  false,
                )
              }
              className="rounded bg-[#C93B3B] px-2.5 py-1 text-[11px] font-semibold text-[#FFF4DF] hover:bg-[#DC4A4A] whitespace-nowrap"
            >
              Repel at Walls
            </button>
            <button
              type="button"
              onClick={() => onDefendRaidSiege(incomingRaid.fromId)}
              className="rounded border border-[#D98A2B] bg-[#221914] px-2.5 py-1 text-[11px] font-medium text-[#F2C16B] hover:bg-[#3A2718] whitespace-nowrap"
            >
              Full 3D Siege
            </button>
          </div>
        )}

        {walkMode && !raidHud.active && (
          <div className="pointer-events-auto flex items-center gap-3 rounded border border-[#D98A2B] bg-[#221914]/95 px-3 py-1.5 text-xs text-[#F5ECE0]">
            <span>
              <strong className="font-mono text-[#F2C16B]">WASD</strong> Walk ·{' '}
              <strong className="font-mono text-[#F2C16B]">Shift</strong> Sprint ·{' '}
              <strong className="font-mono text-[#F2C16B]">Space</strong> Hop / Slash ·{' '}
              <strong className="font-mono text-[#F2C16B]">E</strong> Greet
            </span>
            <button
              type="button"
              onClick={() => toggleWalkMode(false)}
              className="rounded border border-[#5A4537] bg-[#2E221B] px-2 py-0.5 text-[11px] font-medium hover:border-[#D98A2B] whitespace-nowrap"
            >
              Exit (V)
            </button>
          </div>
        )}
      </div>

      {/* Selected Building Inspector Chip (top-right, compact) */}
      {selectedBuilding && !walkMode && (
        <aside className="absolute right-3 top-14 z-20 w-68 rounded-md border border-[#47362A] bg-[#221914]/96 p-3 shadow-lg">
          {(() => {
            const def = BUILDINGS[selectedBuilding.type];
            const canUp = selectedBuilding.level < def.maxLevel;
            const upCost = canUp ? getUpgradeCost(selectedBuilding.type, selectedBuilding.level, kingdom.officials) : null;
            const affordable = upCost ? canAffordCost(conquest.gold, conquest.iron, kingdom, upCost) : false;
            return (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#F5ECE0]">{def.name}</h2>
                    <p className="font-mono text-[11px] text-[#E9A045] tabular-nums">
                      Level {selectedBuilding.level} / {def.maxLevel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBuildingId(null)}
                    className="text-xs text-[#B9A58E] hover:text-[#F5ECE0]"
                  >
                    Close
                  </button>
                </div>
                <p className="mt-1.5 text-xs leading-snug text-[#D6C6B2]">{def.summary}</p>
                {selectedSynergy && selectedSynergy.labels.length > 0 && (
                  <div className="mt-2 rounded border border-[#2E8B8B]/60 bg-[#152829] px-2 py-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#62E2DA]">
                      Active Synergies
                    </p>
                    <ul className="mt-0.5 space-y-0.5 text-[11px] text-[#D8F3F0]">
                      {selectedSynergy.labels.map((lbl, i) => (
                        <li key={i}>• {lbl}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="mt-3 flex items-center gap-1.5">
                  {canUp && upCost && (
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => {
                        onUpgradeBuilding(safeCityId, selectedBuilding.id);
                        builderRef.current?.spawnBurst(selectedBuilding.gx, selectedBuilding.gz, '#F5C45E', 14);
                        builderRef.current?.spawnFloatingText(
                          selectedBuilding.gx,
                          selectedBuilding.gz,
                          `Level ${selectedBuilding.level + 1}!`,
                          '#F5C45E',
                          3.0,
                        );
                      }}
                      className="flex-1 rounded bg-[#D98A2B] px-2 py-1.5 text-xs font-semibold text-[#140F0C] hover:bg-[#E9A045] disabled:cursor-not-allowed disabled:bg-[#47362A] disabled:text-[#8F7B67]"
                    >
                      Upgrade ({upCost.gold}g {upCost.timber}t {upCost.stone}s{upCost.iron > 0 ? ` ${upCost.iron}i` : ''})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTool('move');
                      setMovingBuildingId(selectedBuilding.id);
                      setRotation(selectedBuilding.rotation);
                    }}
                    title="Move building (free)"
                    className="inline-flex items-center justify-center rounded border border-[#5A4537] bg-[#2E221B] px-2.5 py-1.5 text-xs text-[#E5D8C7] hover:border-[#62E2DA]"
                  >
                    <Move className="h-3.5 w-3.5" />
                  </button>
                  {!def.cannotDemolish && (
                    <button
                      type="button"
                      onClick={() => {
                        onDemolishBuilding(safeCityId, selectedBuilding.id);
                        builderRef.current?.spawnBurst(selectedBuilding.gx, selectedBuilding.gz, '#D98A6C', 14);
                        builderRef.current?.spawnFloatingText(
                          selectedBuilding.gx,
                          selectedBuilding.gz,
                          'Salvaged 50%',
                          '#F28B8B',
                          2.2,
                        );
                        setSelectedBuildingId(null);
                      }}
                      title="Demolish (50% refund)"
                      className="inline-flex items-center justify-center rounded border border-[#7A2B2B] bg-[#361616] px-2.5 py-1.5 text-xs text-[#F28B8B] hover:bg-[#4C1E1E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </>
            );
          })()}
        </aside>
      )}

      {/* Citizen Petition Modal */}
      {showPetition && kingdom.activePetition && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#140F0C]/75 p-4">
          <div className="w-full max-w-lg rounded-md border border-[#D98A2B] bg-[#221914] p-5 shadow-xl">
            <p className="text-xs font-medium text-[#E9A045]">
              Public Petition · {kingdom.activePetition.speaker} ({kingdom.activePetition.role})
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-[#F5ECE0]">
              {kingdom.activePetition.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#DFD1BF]">
              {kingdom.activePetition.body}
            </p>
            <div className="mt-4 space-y-2">
              {kingdom.activePetition.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    onResolvePetition(safeCityId, ch.id);
                    setShowPetition(false);
                  }}
                  className="flex w-full flex-col items-start rounded border border-[#47362A] bg-[#2E221B] px-3.5 py-2.5 text-left hover:border-[#D98A2B] hover:bg-[#3A2B22]"
                >
                  <span className="text-sm font-semibold text-[#F5ECE0]">{ch.label}</span>
                  <span className="mt-0.5 font-mono text-[11px] text-[#62E2DA]">{ch.effectText}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPetition(false)}
                className="text-xs text-[#B9A58E] hover:text-[#F5ECE0]"
              >
                Decide Later
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Hover Synergy Preview or Walk Greet Toast (centered above dock) */}
      <div
        className={`pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3 ${
          dockOpen ? 'bottom-40' : 'bottom-12'
        }`}
      >
        {walkToast && (
          <div className="max-w-lg rounded border border-[#62E2DA] bg-[#140F0C]/95 px-3.5 py-2 text-center text-xs font-medium text-[#F5ECE0] shadow-lg">
            {walkToast}
          </div>
        )}
        {!walkMode && activeTool === 'move' && (
          <div className="rounded border border-[#62E2DA] bg-[#152829]/95 px-3 py-1 text-xs font-medium text-[#D8F3F0]">
            {movingBuildingId
              ? 'Click any open tile to relocate this building (free). Esc to cancel.'
              : 'Click a building to pick it up and move it.'}
          </div>
        )}
        {!walkMode && hoverInfo && hoverInfo.synergyLabels.length > 0 && (
          <div className="rounded border border-[#F2C16B] bg-[#241911]/95 px-3 py-1 text-xs text-[#F5ECE0] shadow-md">
            <span className="font-semibold text-[#F2C16B]">Synergy: </span>
            <span className="text-[#62E2DA]">{hoverInfo.synergyLabels.join(' · ')}</span>
          </div>
        )}
        {!walkMode &&
          hoverInfo &&
          !hoverInfo.valid &&
          hoverInfo.reason &&
          activeTool !== 'select' &&
          activeTool !== 'demolish' && (
            <div className="rounded border border-[#C93B3B] bg-[#2A1210]/95 px-3 py-1 text-xs text-[#FF9E9E]">
              {hoverInfo.reason}
            </div>
          )}
      </div>

      {/* Compact Collapsible Bottom Dock */}
      <section className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 border-t border-[#47362A] bg-[#221914]/96">
        <div className="flex items-center justify-between gap-2 border-b border-[#47362A]/80 px-3 py-1.5">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'build', label: 'Build', key: '1', icon: Building2 },
                { id: 'officials', label: 'Officials', key: '2', icon: Crown },
                { id: 'public', label: 'Public & Tax', key: '3', icon: Users },
                { id: 'army', label: 'Army & Levy', key: '4', icon: Swords },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = dockTab === t.id && dockOpen;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setDockTab(t.id);
                    setDockOpen(true);
                  }}
                  title={`${t.label} (${t.key})`}
                  className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#D98A2B] text-[#140F0C] font-semibold'
                      : 'text-[#D6C6B2] hover:bg-[#2E221B]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
            {kingdom.lastEvent && (
              <span className="ml-3 hidden max-w-sm truncate text-[11px] text-[#B9A58E] xl:inline">
                {kingdom.lastEvent}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {dockTab === 'build' && dockOpen && (
              <>
                <button
                  type="button"
                  onClick={() => { setActiveTool('select'); setMovingBuildingId(null); }}
                  title="Inspect (Q)"
                  className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] whitespace-nowrap shrink-0 ${
                    activeTool === 'select'
                      ? 'border-[#D98A2B] bg-[#3B2818] text-[#F2C16B]'
                      : 'border-[#47362A] bg-[#2E221B] text-[#B9A58E]'
                  }`}
                >
                  <MousePointerClick className="h-3 w-3" />
                  <span>Inspect</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTool('move'); setMovingBuildingId(null); }}
                  title="Move building free (M)"
                  className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] whitespace-nowrap shrink-0 ${
                    activeTool === 'move'
                      ? 'border-[#38B2AC] bg-[#163030] text-[#62E2DA]'
                      : 'border-[#47362A] bg-[#2E221B] text-[#B9A58E]'
                  }`}
                >
                  <Move className="h-3 w-3" />
                  <span>Move</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => ((r + 1) % 4) as 0 | 1 | 2 | 3)}
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#47362A] bg-[#2E221B] px-2 text-[11px] text-[#E5D8C7] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
                  title="Rotate building (R)"
                >
                  <RotateCw className="h-3 w-3" />
                  <span>Rotate</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTool('demolish'); setMovingBuildingId(null); }}
                  title="Clear building (X)"
                  className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] whitespace-nowrap shrink-0 ${
                    activeTool === 'demolish'
                      ? 'border-[#C93B3B] bg-[#3D1818] text-[#F28B8B]'
                      : 'border-[#47362A] bg-[#2E221B] text-[#B9A58E]'
                  }`}
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => { setMovingBuildingId(null); onUndo(); }}
                  title="Undo last city edit (Z)"
                  className="inline-flex h-7 items-center gap-1 rounded border border-[#47362A] bg-[#2E221B] px-2 text-[11px] text-[#E5D8C7] hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>Undo</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setDockOpen((o) => !o)}
              aria-label={dockOpen ? 'Collapse dock' : 'Expand dock'}
              title="Toggle dock (H)"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#47362A] bg-[#2E221B] text-[#B9A58E] hover:text-[#F5ECE0] shrink-0"
            >
              {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {dockOpen && (
          <div className="px-3 py-2">
            {dockTab === 'build' && (
              <div>
                <div className="mb-1.5 flex items-center gap-1 overflow-x-auto">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                        category === c.id
                          ? 'bg-[#3D2E23] text-[#F2C16B]'
                          : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                  <span className="ml-auto hidden font-mono text-[10px] text-[#B9A58E] whitespace-nowrap sm:inline">
                    Synergies: <strong className="text-[#62E2DA]">{stats.synergyCount}</strong>
                    {costMult < 0.99 ? ` · Architect -${Math.round((1 - costMult) * 100)}%` : ''}
                  </span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {visibleBuildings.map((id) => {
                    const def = BUILDINGS[id];
                    const eff = getEffectiveCost(def.cost, costMult);
                    const affordable = canAffordCost(conquest.gold, conquest.iron, kingdom, eff);
                    const isSelected = activeTool === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          if (walkMode) toggleWalkMode(false);
                          setMovingBuildingId(null);
                          setActiveTool(id);
                        }}
                        title={def.description}
                        className={`flex w-36 shrink-0 flex-col rounded border px-2 py-1.5 text-left transition-colors ${
                          isSelected
                            ? 'border-[#F2C16B] bg-[#3C2A1A]'
                            : affordable
                              ? 'border-[#47362A] bg-[#2B2019] hover:border-[#8C6D4F]'
                              : 'border-[#3A2B22] bg-[#1C1410] opacity-65'
                        }`}
                      >
                        <span className="truncate text-xs font-semibold text-[#F5ECE0]">
                          {def.shortName}
                        </span>
                        <span className="truncate text-[10px] text-[#62E2DA]">{def.summary}</span>
                        <span className="mt-1 truncate font-mono text-[10px] text-[#D9A76A] tabular-nums">
                          {eff.gold}g {eff.timber > 0 ? `${eff.timber}t ` : ''}
                          {eff.stone > 0 ? `${eff.stone}s ` : ''}
                          {eff.iron > 0 ? `${eff.iron}i` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {dockTab === 'officials' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-40 overflow-y-auto pr-1">
                {OFFICIAL_ORDER.map((id) => {
                  const def = OFFICIALS[id];
                  const st = kingdom.officials.find((o) => o.id === id) ?? { id, hired: false, level: 1 };
                  const upCost = getOfficialUpgradeCost(id, st.level);
                  return (
                    <div
                      key={id}
                      className="flex flex-col justify-between rounded border border-[#47362A] bg-[#2B2019] p-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-semibold text-[#F5ECE0]">
                            {def.office}
                          </span>
                          <span className="font-mono text-[10px] text-[#E9A045] tabular-nums">
                            {st.hired ? `Lv ${st.level} · -${def.salaryPerDay * st.level}g/d` : 'Vacant'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#B9A58E]">{def.holderName}</p>
                        <p className="mt-1 text-[11px] text-[#62E2DA]">{def.effectLabel}</p>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5">
                        {!st.hired ? (
                          <button
                            type="button"
                            disabled={conquest.gold < def.hireCostGold}
                            onClick={() => onHireOfficial(id)}
                            className="flex-1 rounded bg-[#D98A2B] px-2 py-1 text-[11px] font-semibold text-[#140F0C] hover:bg-[#E9A045] disabled:bg-[#47362A] disabled:text-[#8F7B67]"
                          >
                            Appoint ({def.hireCostGold}g)
                          </button>
                        ) : (
                          <>
                            {st.level < def.maxLevel && (
                              <button
                                type="button"
                                disabled={conquest.gold < upCost}
                                onClick={() => onPromoteOfficial(id)}
                                className="flex-1 rounded bg-[#2E8B8B] px-2 py-1 text-[11px] font-semibold text-[#F5ECE0] hover:bg-[#38A3A3] disabled:bg-[#47362A] disabled:text-[#8F7B67]"
                              >
                                Promote ({upCost}g)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDismissOfficial(id)}
                              className="rounded border border-[#5A4537] px-2 py-1 text-[11px] text-[#B9A58E] hover:border-[#C93B3B] hover:text-[#F28B8B]"
                            >
                              Dismiss
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {dockTab === 'public' && (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-4 text-xs max-h-44 overflow-y-auto pr-1">
                <div className="rounded border border-[#47362A] bg-[#2B2019] p-2.5 space-y-1 font-mono text-[11px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#B9A58E]">Population</span>
                    <span className="text-[#62E2DA]">{stats.population} / {stats.housingCap}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#B9A58E]">Employment</span>
                    <span className="text-[#F5ECE0]">
                      {stats.jobsFilled}/{stats.jobsTotal} ({stats.employmentPct}%)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#B9A58E]">Food Net</span>
                    <span className={stats.foodNet >= 0 ? 'text-[#A3D977]' : 'text-[#F28B8B]'}>
                      {stats.foodNet >= 0 ? '+' : ''}{stats.foodNet}/d
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#B9A58E]">Synergies</span>
                    <span className="text-[#F2C16B]">{stats.synergyCount} (+{stats.synergyGoldBonus}g)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#B9A58E]">Caravans</span>
                    <span className="text-[#62E2DA]">{empire.tradeRouteCount} (+{empire.tradeGoldPerTurn}g/d)</span>
                  </div>
                </div>

                <div className="rounded border border-[#47362A] bg-[#2B2019] p-2.5 space-y-1.5">
                  <p className="font-display text-xs font-semibold text-[#F5ECE0]">Civic Needs</p>
                  {(
                    [
                      { label: 'Food', pct: stats.needs.foodPct },
                      { label: 'Housing', pct: stats.needs.housingPct },
                      { label: 'Comfort', pct: stats.needs.comfortPct },
                      { label: 'Order', pct: stats.needs.orderPct },
                      { label: 'Health & Faith', pct: stats.needs.healthFaithPct },
                    ] as const
                  ).map((n) => (
                    <div key={n.label} className="space-y-0.5">
                      <div className="flex justify-between text-[10px] font-mono tabular-nums">
                        <span className="text-[#CBBBA7]">{n.label}</span>
                        <span className="text-[#F5ECE0]">{n.pct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#140F0C]">
                        <div className={`h-full ${needBarColor(n.pct)} ${pctToWidthClass(n.pct)}`} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded border border-[#47362A] bg-[#2B2019] p-2.5">
                  <p className="font-display text-xs font-semibold text-[#F5ECE0]">City Tax Rate</p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {(['low', 'normal', 'high'] as TaxRate[]).map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => onSetTaxRate(safeCityId, rate)}
                        className={`rounded border px-1.5 py-1.5 text-center ${
                          city.taxRate === rate
                            ? 'border-[#F2C16B] bg-[#3C2A1A] text-[#F2C16B]'
                            : 'border-[#47362A] bg-[#221914] text-[#D6C6B2]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{TAX_LABELS[rate].label}</div>
                        <div className="text-[10px] text-[#B9A58E]">{TAX_LABELS[rate].hint}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col justify-between rounded border border-[#47362A] bg-[#2B2019] p-2.5">
                  <div>
                    <p className="font-display text-xs font-semibold text-[#F5ECE0]">Royal Festival</p>
                    <p className="mt-0.5 text-[11px] text-[#B9A58E]">
                      Host lantern banquets for +16 Happiness and +10 Order once per day.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={festivalUsed || conquest.gold < FESTIVAL_COST.gold || kingdom.food < FESTIVAL_COST.food}
                    onClick={() => onHostFestival(safeCityId)}
                    className="mt-2 rounded bg-[#D98A2B] px-3 py-1.5 text-xs font-semibold text-[#140F0C] hover:bg-[#E9A045] disabled:bg-[#47362A] disabled:text-[#8F7B67]"
                  >
                    {festivalUsed
                      ? 'Festival Held Today'
                      : `Host Festival (${FESTIVAL_COST.gold}g · ${FESTIVAL_COST.food} Food)`}
                  </button>
                </div>
              </div>
            )}

            {dockTab === 'army' && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-[#D6C6B2]">
                  <span>Supply: <strong className="text-[#F5ECE0]">{supplyUsed}/{supplyMax}</strong></span>
                  <span>Atk: <strong className="text-[#62E2DA]">+{empire.atkBonusPct}%</strong></span>
                  <span>HP: <strong className="text-[#62E2DA]">+{empire.hpBonusPct}%</strong></span>
                  <span>Medic: <strong className="text-[#A3D977]">+{empire.medicBonusPct}%</strong></span>
                  <span>Defense: <strong className="text-[#F2C16B]">{stats.defense}</strong></span>
                  <span>Walls {stats.wallCount} · Towers {stats.towerCount}</span>
                  <span>XP/d: <strong className="text-[#E9A045]">+{empire.xpPerTurn}</strong></span>
                  <button
                    type="button"
                    disabled={raidHud.active}
                    onClick={() => startLiveRaid(null, 5, '#C93B3B', '#F2C16B', true)}
                    className="ml-auto inline-flex h-6 items-center gap-1 rounded border border-[#C93B3B] bg-[#361616] px-2.5 text-[11px] font-sans font-semibold text-[#FF9E9E] hover:bg-[#4C1E1E] disabled:opacity-45 whitespace-nowrap"
                  >
                    <Swords className="h-3 w-3" />
                    <span>{raidHud.active ? 'Raid Active' : 'Raid Drill'}</span>
                  </button>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {UNIT_ORDER.map((u) => {
                    const def = UNITS[u];
                    const unlocked =
                      isUnitUnlocked(u, conquest) ||
                      (u === 'cavalry' && empire.hasStables) ||
                      (u === 'catapult' && empire.hasSiegeWorkshop);
                    const canBuy =
                      unlocked &&
                      conquest.gold >= def.goldCost &&
                      conquest.iron >= def.ironCost &&
                      supplyUsed + def.supply <= supplyMax;
                    return (
                      <div
                        key={u}
                        className="flex w-44 shrink-0 flex-col justify-between rounded border border-[#47362A] bg-[#2B2019] p-2"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#F5ECE0]">{def.name}</span>
                            <span className="font-mono text-xs text-[#F2C16B] tabular-nums">
                              x{conquest.army[u]}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#B9A58E]">{def.role}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onRecruitUnit(u, 1)}
                          className="mt-2 rounded bg-[#D98A2B] px-2 py-1 text-[11px] font-semibold text-[#140F0C] hover:bg-[#E9A045] disabled:bg-[#47362A] disabled:text-[#8F7B67]"
                        >
                          {unlocked
                            ? `Recruit (${def.goldCost}g${def.ironCost > 0 ? ` ${def.ironCost}i` : ''})`
                            : u === 'cavalry'
                              ? 'Build Stables / Samarkand'
                              : 'Build Siege / Kerman'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
