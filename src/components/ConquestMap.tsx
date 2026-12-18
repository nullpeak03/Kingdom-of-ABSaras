import {
  AlertTriangle,
  BookOpen,
  Building2,
  Castle,
  CloudRain,
  Coins,
  Crown,
  Flame,
  Hammer,
  Handshake,
  Lock,
  RotateCcw,
  Scale,
  ScrollText,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KINGDOM_CODEX_LORE, TERRAIN_LABELS, WEATHER_INFO } from '../game/codexData';
import {
  DECREES,
  FEAST_GOLD_COST,
  KINGDOMS,
  KINGDOM_ORDER,
  RIVAL_KINGDOMS,
  UNITS,
  UNIT_ORDER,
  UPGRADES,
  canDemandTribute,
  countConqueredRivals,
  estimateGarrisonTier,
  getArmyPower,
  getArmyUpkeep,
  getAttackMultiplier,
  getDiplomacyCosts,
  getHpMultiplier,
  getMoraleStatus,
  getTurnIncome,
  isKingdomAttackable,
  isUnitUnlocked,
  maxSupply,
  totalUnits,
  upgradeCost,
  usedSupply,
} from '../game/conquestData';
import type {
  BattleOutcome,
  ConquestState,
  DecreeId,
  KingdomId,
  UnitClass,
  UpgradeKey,
  WeatherKind,
} from '../game/conquestTypes';
import { getAlignmentTitle, getAlignmentToneClass } from '../game/dialogueData';
import { RELIC_MORALE_BONUS_PCT } from '../game/relics';
import type { QuestTargetMode, RoyalQuestStatus } from '../game/quests';
import type { StoryState } from '../game/types';
import { ConquestMap3D } from '../game/voxel/conquestMap3d';
import type { CodexTab } from './RoyalCodexModal';
import { RoyalQuestTracker } from './RoyalQuestTracker';

interface ConquestMapProps {
  conquest: ConquestState;
  story: StoryState;
  relicCount: number;
  muted: boolean;
  lastOutcome: BattleOutcome | null;
  empireSupplyBonus?: number;
  empireAtkBonusPct?: number;
  empireHpBonusPct?: number;
  empireMedicBonusPct?: number;
  hasCityStables?: boolean;
  hasCitySiegeWorkshop?: boolean;
  tradeRouteCount?: number;
  tradeGoldPerTurn?: number;
  quests?: RoyalQuestStatus[];
  onClaimQuest?: (questId: string) => void;
  onJumpQuest?: (mode: QuestTargetMode) => void;
  onDismissOutcome: () => void;
  onRecruit: (unit: UnitClass, qty: number) => void;
  onDismissUnit: (unit: UnitClass) => void;
  onUpgrade: (key: UpgradeKey) => void;
  onHoldFeast: () => void;
  onEnactDecree: (decreeId: DecreeId) => void;
  onOpenCityBuilder: (kingdomId: KingdomId) => void;
  onSabotage: (kingdomId: KingdomId) => void;
  onSignTruce: (kingdomId: KingdomId) => void;
  onDemandTribute: (kingdomId: KingdomId) => void;
  onStabilize: (kingdomId: KingdomId) => void;
  onEndTurn: () => void;
  onStartBattle: (kingdomId: KingdomId, isDefense: boolean) => void;
  onAutoResolve: (kingdomId: KingdomId, isDefense: boolean) => void;
  onOpenCodex: (tab?: CodexTab, kingdomId?: KingdomId) => void;
  onOpenSkills: () => void;
  skillPoints: number;
  onCompleteBounty: (bountyId: string) => void;
  onToggleMute: () => void;
  onMainMenu: () => void;
}

function computeOddsLabel(ratio: number): { label: string; color: string } {
  if (ratio >= 1.25) return { label: 'Favorable', color: 'text-[#62E2DA]' };
  if (ratio >= 0.94) return { label: 'Even', color: 'text-[#E9A045]' };
  return { label: 'Risky', color: 'text-[#E66363]' };
}

function moraleToneClass(morale: number): string {
  if (morale >= 75) return 'text-[#62E2DA]';
  if (morale >= 40) return 'text-[#E9A045]';
  return 'text-[#E66363]';
}

function WeatherGlyph({ weather }: { weather: WeatherKind }) {
  if (weather === 'dusk_rain') return <CloudRain className="h-3.5 w-3.5 shrink-0 text-[#62E2DA]" />;
  if (weather === 'clear' || weather === 'scorching') {
    return (
      <Sun
        className={`h-3.5 w-3.5 shrink-0 ${
          weather === 'scorching' ? 'text-[#E66363]' : 'text-[#E9A045]'
        }`}
      />
    );
  }
  return <Wind className="h-3.5 w-3.5 shrink-0 text-[#DFD1BF]" />;
}



function BattleResultModal({
  outcome,
  onContinue,
}: {
  outcome: BattleOutcome;
  onContinue: () => void;
}) {
  const heading =
    outcome.status === 'victory'
      ? outcome.isDefense
        ? 'Raid Repelled'
        : 'Victory'
      : outcome.status === 'retreat'
        ? 'Retreat'
        : outcome.isDefense
          ? 'Raid Plundered'
          : 'Defeat';

  const tone =
    outcome.status === 'victory'
      ? 'text-[#62E2DA]'
      : outcome.status === 'retreat'
        ? 'text-[#E9A045]'
        : 'text-[#E66363]';

  const activeUnits = UNIT_ORDER.filter(
    (k) =>
      outcome.deployed[k] +
        outcome.survivingReserves[k] +
        outcome.survivingField[k] +
        outcome.recovered[k] +
        outcome.lost[k] >
      0,
  );

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#0D0907]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="battle-result-title"
    >
      <div className="animate-panel-rise w-full max-w-lg rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-8">
        <p className={`text-xs font-medium ${tone}`}>
          {outcome.isDefense ? 'Border Defense' : 'Siege'}
          {outcome.autoResolved ? ' · Auto-Resolved' : ''}
        </p>
        <h2
          id="battle-result-title"
          className="mt-1 font-display text-2xl font-semibold text-[#F5ECE0]"
        >
          {heading} — {outcome.kingdomName}
        </h2>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#47362A] pt-3.5 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-[#DFD1BF]">
            <WeatherGlyph weather={outcome.weather} />
            <span>{WEATHER_INFO[outcome.weather].label}</span>
          </span>
          <span className="text-[#47362A]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#B9A58E]">
            Enemies slain{' '}
            <span className="font-mono font-semibold text-[#F5ECE0]">{outcome.enemiesSlain}</span>
          </span>
          <span className="text-[#47362A]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#B9A58E]">
            Morale{' '}
            <span
              className={`font-mono font-semibold ${
                outcome.moraleDelta > 0
                  ? 'text-[#62E2DA]'
                  : outcome.moraleDelta < 0
                    ? 'text-[#E66363]'
                    : 'text-[#DFD1BF]'
              }`}
            >
              {outcome.moraleDelta >= 0 ? `+${outcome.moraleDelta}` : outcome.moraleDelta}
            </span>
          </span>
        </div>

        {(outcome.lootGold > 0 || outcome.lootIron > 0) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs tabular-nums">
            <span className="text-[#B9A58E]">Spoils</span>
            <span className="font-mono font-semibold text-[#E9A045]">
              +{outcome.lootGold} Gold
            </span>
            <span className="font-mono font-semibold text-[#D6C7B6]">
              +{outcome.lootIron} Iron
            </span>
          </div>
        )}

        {outcome.unlockedNote && (
          <p className="mt-2.5 text-xs font-medium text-[#62E2DA]">{outcome.unlockedNote}</p>
        )}

        {activeUnits.length > 0 && (
          <div className="mt-4 overflow-x-auto border-y border-[#47362A] py-3">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="text-[#B9A58E]">
                  <th className="pb-2 font-medium">Unit</th>
                  <th className="pb-2 text-right font-medium">Reserve</th>
                  <th className="pb-2 text-right font-medium">Survived</th>
                  <th className="pb-2 text-right font-medium">Recovered</th>
                  <th className="pb-2 text-right font-medium">Lost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#33261E] font-mono">
                {activeUnits.map((cls) => (
                  <tr key={cls}>
                    <td className="py-1.5 font-sans text-[#F5ECE0]">{UNITS[cls].name}</td>
                    <td className="py-1.5 text-right text-[#B9A58E]">
                      {outcome.survivingReserves[cls]}
                    </td>
                    <td className="py-1.5 text-right text-[#F5ECE0]">
                      {outcome.survivingField[cls]}
                    </td>
                    <td className="py-1.5 text-right text-[#62E2DA]">
                      +{outcome.recovered[cls]}
                    </td>
                    <td className="py-1.5 text-right text-[#E66363]">
                      {outcome.lost[cls] > 0 ? `-${outcome.lost[cls]}` : '0'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-[11px] text-[#8F7B67]">
              Field medics restore fallen soldiers after each battle (35% base plus city Clinic bonuses).
            </p>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onContinue}
            className="rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConquestMap({
  conquest,
  story,
  relicCount,
  muted,
  lastOutcome,
  empireSupplyBonus = 0,
  empireAtkBonusPct = 0,
  empireHpBonusPct = 0,
  empireMedicBonusPct = 0,
  hasCityStables = false,
  hasCitySiegeWorkshop = false,
  tradeRouteCount = 0,
  tradeGoldPerTurn = 0,
  quests = [],
  onClaimQuest,
  onJumpQuest,
  onDismissOutcome,
  onRecruit,
  onDismissUnit,
  onUpgrade,
  onHoldFeast,
  onEnactDecree,
  onOpenCityBuilder,
  onSabotage,
  onSignTruce,
  onDemandTribute,
  onStabilize,
  onEndTurn,
  onStartBattle,
  onAutoResolve,
  onOpenCodex,
  onOpenSkills,
  skillPoints,
  onCompleteBounty,
  onToggleMute,
  onMainMenu,
}: ConquestMapProps) {
  const [selectedId, setSelectedId] = useState<KingdomId>(() => {
    const firstTarget = RIVAL_KINGDOMS.find((id) => isKingdomAttackable(id, conquest));
    return firstTarget ?? 'yazd';
  });
  const [tab, setTab] = useState<'kingdom' | 'army' | 'bounties' | 'decrees'>('kingdom');
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const map3dRef = useRef<ConquestMap3D | null>(null);
  const [map3dReady, setMap3dReady] = useState(true);

  const selectKingdom = (id: KingdomId, fly = true) => {
    setSelectedId(id);
    setTab('kingdom');
    if (fly) {
      map3dRef.current?.focusKingdom(id);
    }
  };

  useEffect(() => {
    const host = mapHostRef.current;
    if (!host) return;
    const map = new ConquestMap3D(host, labelCanvasRef.current, conquest, selectedId, (id) => {
      setSelectedId(id);
      setTab('kingdom');
    });
    map3dRef.current = map;
    setMap3dReady(map.isReady());
    return () => {
      map.dispose();
      map3dRef.current = null;
    };
    // Mount once for the ConquestMap session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conqueredCount = countConqueredRivals(conquest);
  const uncompletedBountiesCount = (conquest.bounties ?? []).filter((b) => !b.completed).length;
  const supplyUsed = usedSupply(conquest.army);
  const supplyCap = maxSupply(conquest.upgrades, empireSupplyBonus, conquest.activeDecree);
  const income = getTurnIncome(conquest);
  const upkeep = getArmyUpkeep(conquest.army);
  const moraleStatus = getMoraleStatus(conquest.morale);
  const atkMult = getAttackMultiplier(
    conquest.upgrades,
    relicCount,
    conquest.morale,
    empireAtkBonusPct,
    conquest.activeDecree,
  );
  const hpMult = getHpMultiplier(conquest.upgrades, empireHpBonusPct);
  const relicBonusPct = relicCount * RELIC_MORALE_BONUS_PCT;
  const playerTotalUnits = totalUnits(conquest.army);

  const selectedDef = KINGDOMS[selectedId];
  const selectedRuntime = conquest.kingdoms[selectedId];
  const selectedAttackable = isKingdomAttackable(selectedId, conquest);
  const selectedOwned = selectedRuntime.owner === 'player';
  const selectedWeather = WEATHER_INFO[selectedRuntime.weather];
  const diplomacyCosts = getDiplomacyCosts(story, selectedId);
  const tributeEligible = canDemandTribute(conquest, selectedId, relicCount, diplomacyCosts.tributePowerRatio);

  useEffect(() => {
    map3dRef.current?.syncState(conquest, selectedId, selectedRuntime.weather);
  }, [conquest, selectedId, selectedRuntime.weather]);

  const odds = useMemo(() => {
    if (selectedOwned) return null;
    const cycleMult = 1 + (conquest.cycle - 1) * 0.25;
    const sabotageMult = selectedRuntime.sabotaged ? 0.82 : 1;
    const gateHp = Math.round(selectedDef.baseGateHp * cycleMult * sabotageMult);
    const playerPower = getArmyPower(conquest.army, atkMult, hpMult) + 45;
    const enemyPower =
      getArmyPower(
        selectedRuntime.garrison,
        1 + (conquest.cycle - 1) * 0.12,
        1 + (conquest.cycle - 1) * 0.12,
      ) + Math.round(gateHp * 0.045);
    const ratio = playerPower / Math.max(1, enemyPower);
    return {
      playerPower,
      enemyPower,
      gateHp,
      commanderHp: Math.round(selectedDef.commanderHp * cycleMult),
      ...computeOddsLabel(ratio),
    };
  }, [
    atkMult,
    conquest.army,
    conquest.cycle,
    hpMult,
    selectedDef,
    selectedOwned,
    selectedRuntime.garrison,
    selectedRuntime.sabotaged,
  ]);

  const cycleLootMult = 1 + (conquest.cycle - 1) * 0.35;
  const tributeGoldPreview = Math.round(selectedDef.lootGold * cycleLootMult * 0.42);
  const tributeIronPreview = Math.round(selectedDef.lootIron * cycleLootMult * 0.32);
  const feastDisabled =
    conquest.lastFeastTurn === conquest.turn ||
    conquest.gold < FEAST_GOLD_COST ||
    conquest.morale >= 100;
  const activeRaider = RIVAL_KINGDOMS.find(
    (id) => conquest.kingdoms[id].owner === 'enemy' && conquest.kingdoms[id].raidCountdown > 0,
  );

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#140F0C]">
      {/* Top Command Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#47362A] bg-[#221914] px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
          <Crown className="hidden h-4 w-4 shrink-0 text-[#E9A045] sm:block" />
          <span className="font-display font-semibold text-[#F5ECE0] whitespace-nowrap shrink-0">
            Royal Conquest
          </span>
          <span className="hidden text-[#47362A] md:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden font-mono text-xs text-[#B9A58E] tabular-nums whitespace-nowrap md:inline">
            Cycle {conquest.cycle} · Turn {conquest.turn} · {conqueredCount}/{RIVAL_KINGDOMS.length}
          </span>
          <span className="hidden text-[#47362A] xl:inline" aria-hidden="true">
            ·
          </span>
          <span
            className={`hidden text-xs font-medium whitespace-nowrap xl:inline ${getAlignmentToneClass(story.alignment)}`}
            title={`Royal Alignment ${story.alignment > 0 ? `+${story.alignment}` : story.alignment}`}
          >
            {getAlignmentTitle(story.alignment)}
          </span>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto text-xs tabular-nums sm:gap-4 lg:gap-5">
          <div
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            title={`Tribute +${income.grossGold}g − ${income.upkeepGold}g upkeep = ${income.gold >= 0 ? '+' : ''}${income.gold}g/turn`}
          >
            <Coins className="h-3.5 w-3.5 text-[#E9A045]" />
            <span className="font-mono font-semibold text-[#F5ECE0]">{conquest.gold}</span>
            <span
              className={`hidden font-mono text-[11px] lg:inline ${
                income.gold < 0 ? 'text-[#E66363]' : 'text-[#B9A58E]'
              }`}
            >
              ({income.gold >= 0 ? `+${income.gold}` : income.gold})
            </span>
          </div>
          <div
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            title={`Income +${income.iron}/turn`}
          >
            <Hammer className="h-3.5 w-3.5 text-[#CBBBA7]" />
            <span className="font-mono font-semibold text-[#F5ECE0]">{conquest.iron}</span>
            <span className="hidden font-mono text-[11px] text-[#B9A58E] lg:inline">
              (+{income.iron})
            </span>
          </div>
          <div
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            title={`Army supply used / cap (Upkeep -${upkeep}g/turn)`}
          >
            <Users className="h-3.5 w-3.5 text-[#62E2DA]" />
            <span className="font-mono font-semibold text-[#F5ECE0]">
              {supplyUsed}/{supplyCap}
            </span>
          </div>
          <div
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            title={`Army Morale: ${moraleStatus.label} (${moraleStatus.pctLabel})`}
          >
            <Flame className={`h-3.5 w-3.5 ${moraleToneClass(conquest.morale)}`} />
            <span className={`font-mono font-semibold ${moraleToneClass(conquest.morale)}`}>
              {conquest.morale}
            </span>
            <span className="hidden text-[11px] text-[#B9A58E] xl:inline">
              {moraleStatus.label}
            </span>
          </div>
          {relicBonusPct > 0 && (
            <span className="hidden font-mono text-[11px] text-[#E9A045] whitespace-nowrap shrink-0 2xl:inline">
              Relics +{relicBonusPct}% Atk
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
          <button
            type="button"
            onClick={onEndTurn}
            title={`Collect ${income.gold >= 0 ? '+' : ''}${income.gold} Gold net and +${income.iron} Iron`}
            className="inline-flex h-9 items-center rounded-md bg-[#D98A2B] px-3 text-xs font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap shrink-0 sm:px-3.5"
          >
            End Turn
          </button>
          <button
            type="button"
            onClick={onOpenSkills}
            aria-label={
              skillPoints > 0
                ? `Open Prince's Skills, ${skillPoints} points available`
                : "Open Prince's Skills"
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              skillPoints > 0
                ? 'border-[#D98A2B] bg-[#36261B] text-[#E9A045] hover:bg-[#422E20]'
                : 'border-[#47362A] bg-[#2E221B] text-[#F5ECE0] hover:border-[#D98A2B]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#E9A045]" />
            <span className="hidden md:inline">Skills</span>
            {skillPoints > 0 && <span className="font-mono">{skillPoints}</span>}
          </button>
          <button
            type="button"
            onClick={() => onOpenCodex('kingdoms', selectedId)}
            aria-label="Open Royal Codex"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#47362A] bg-[#2E221B] px-2.5 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#E9A045]" />
            <span className="hidden md:inline">Codex</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#47362A] bg-[#2E221B] text-[#F5ECE0] transition-colors hover:border-[#D98A2B] shrink-0"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="inline-flex h-9 items-center rounded-md border border-[#47362A] bg-[#2E221B] px-2.5 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap shrink-0 sm:px-3"
          >
            Menu
          </button>
        </div>
      </header>

      {/* Main Map + Single-Elevation Side Drawer */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
        {/* Interactive 3D Pixel-Voxel War Map */}
        <main className="relative flex min-h-0 flex-1 bg-[#100B08]">
          <div className="relative h-full w-full overflow-hidden">
            <div ref={mapHostRef} className="absolute inset-0 h-full w-full" />
            <canvas
              ref={labelCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            />

            {!map3dReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#3A2B1E] via-[#261B12] to-[#16100B] p-6">
                <p className="font-display text-lg font-semibold text-[#F5ECE0]">
                  Realms of ABSaras (Select a Citadel)
                </p>
                <div className="flex max-w-2xl flex-wrap justify-center gap-2">
                  {KINGDOM_ORDER.map((id) => {
                    const def = KINGDOMS[id];
                    const owned = conquest.kingdoms[id].owner === 'player';
                    const atk = isKingdomAttackable(id, conquest);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectKingdom(id, false)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold ${
                          id === selectedId
                            ? 'border-[#F2C16B] bg-[#4A3118] text-[#F5ECE0]'
                            : owned
                              ? 'border-[#D98A2B]/80 bg-[#2E2014] text-[#E9A045]'
                              : atk
                                ? 'border-[#62E2DA]/80 bg-[#173031] text-[#E5FFFD]'
                                : 'border-[#47362A] bg-[#1F1712] text-[#9B8773]'
                        }`}
                      >
                        {id === 'absaras' ? (
                          <Crown className="h-3.5 w-3.5" />
                        ) : owned ? (
                          <Castle className="h-3.5 w-3.5" />
                        ) : atk ? (
                          <Swords className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        <span>{def.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Top-left Weather & Raid Warning Strip */}
            <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-2">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-[#47362A] bg-[#140F0C]/92 px-3 py-1.5 text-xs text-[#F5ECE0]">
                <WeatherGlyph weather={selectedRuntime.weather} />
                <span className="font-medium whitespace-nowrap">{selectedWeather.label}</span>
                <span className="text-[#5B4536]" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#B9A58E] whitespace-nowrap">{selectedDef.name}</span>
                {tradeRouteCount > 0 && (
                  <>
                    <span className="text-[#5B4536]" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#F2C16B] tabular-nums whitespace-nowrap">
                      <Coins className="h-3 w-3" />
                      {tradeRouteCount} caravan{tradeRouteCount === 1 ? '' : 's'} (+{tradeGoldPerTurn}g/t)
                    </span>
                  </>
                )}
              </div>
              {activeRaider && (
                <button
                  type="button"
                  onClick={() => selectKingdom(activeRaider)}
                  className="pointer-events-auto flex items-center gap-2 rounded-md border border-[#C93B3B] bg-[#2D1412]/95 px-3 py-1.5 text-xs text-[#F5ECE0] hover:border-[#E66363]"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#E66363]" />
                  <span>
                    {KINGDOMS[activeRaider].name} raid in{' '}
                    <strong className="font-mono tabular-nums">
                      {conquest.kingdoms[activeRaider].raidCountdown}
                    </strong>{' '}
                    turn{conquest.kingdoms[activeRaider].raidCountdown === 1 ? '' : 's'}
                  </span>
                </button>
              )}
              {quests.length > 0 && onClaimQuest && onJumpQuest && (
                <div className="pointer-events-auto">
                  <RoyalQuestTracker
                    quests={quests}
                    currentMode="conquest"
                    onClaim={onClaimQuest}
                    onJump={onJumpQuest}
                  />
                </div>
              )}
            </div>

            {/* Top-right Quick Realm Actions */}
            <div className="absolute right-3 top-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenCityBuilder(selectedOwned ? selectedId : 'absaras')}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#2E8B8B]/90 bg-[#152829]/95 px-2.5 text-xs font-semibold text-[#62E2DA] transition-colors hover:border-[#62E2DA] whitespace-nowrap shrink-0"
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Build {selectedOwned ? selectedDef.name.replace(/^.*\bof\s+/i, '') : 'ABSaras'}</span>
              </button>
              {map3dReady && (
                <button
                  type="button"
                  onClick={() => map3dRef.current?.resetCamera()}
                  title="Reset 3D map camera"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[#47362A] bg-[#140F0C]/92 px-2.5 text-xs font-medium text-[#DFD1BF] transition-colors hover:border-[#D98A2B] hover:text-[#F5ECE0] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Reset View</span>
                </button>
              )}
            </div>

            {/* Last Turn Event Strip */}
            {conquest.lastTurnEvent && (
              <div className="pointer-events-none absolute bottom-3 left-3 max-w-[66%] rounded-md border border-[#47362A] bg-[#140F0C]/92 px-3 py-1.5 text-[11px] leading-snug text-[#E5D8C7] sm:text-xs">
                {conquest.lastTurnEvent}
              </div>
            )}

            {map3dReady && (
              <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-md border border-[#3A2B22] bg-[#140F0C]/88 px-2.5 py-1 text-[10px] text-[#B9A58E] lg:block">
                Drag to orbit · Scroll to zoom · Click citadel
              </div>
            )}
          </div>
        </main>

        {/* Right Command Drawer */}
        <aside className="flex max-h-[45%] w-full shrink-0 flex-col border-t border-[#47362A] bg-[#221914] sm:max-h-none sm:w-88 sm:border-l sm:border-t-0 lg:w-96">
          {/* Segmented Tabs */}
          <div className="grid shrink-0 grid-cols-4 border-b border-[#47362A]" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'kingdom'}
              onClick={() => setTab('kingdom')}
              className={`py-3 px-1 text-[11px] font-semibold transition-colors whitespace-nowrap sm:text-xs ${
                tab === 'kingdom'
                  ? 'bg-[#2E221B] text-[#E9A045] border-b-2 border-[#D98A2B]'
                  : 'text-[#B9A58E] hover:text-[#F5ECE0]'
              }`}
            >
              Realm
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'army'}
              onClick={() => setTab('army')}
              className={`py-3 px-1 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums sm:text-xs ${
                tab === 'army'
                  ? 'bg-[#2E221B] text-[#E9A045] border-b-2 border-[#D98A2B]'
                  : 'text-[#B9A58E] hover:text-[#F5ECE0]'
              }`}
            >
              Army ({playerTotalUnits})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'bounties'}
              onClick={() => setTab('bounties')}
              className={`py-3 px-1 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums sm:text-xs ${
                tab === 'bounties'
                  ? 'bg-[#2E221B] text-[#E9A045] border-b-2 border-[#D98A2B]'
                  : 'text-[#B9A58E] hover:text-[#F5ECE0]'
              }`}
            >
              Bounties{uncompletedBountiesCount > 0 ? ` (${uncompletedBountiesCount})` : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'decrees'}
              onClick={() => setTab('decrees')}
              className={`py-3 px-1 text-[11px] font-semibold transition-colors whitespace-nowrap sm:text-xs ${
                tab === 'decrees'
                  ? 'bg-[#2E221B] text-[#E9A045] border-b-2 border-[#D98A2B]'
                  : 'text-[#B9A58E] hover:text-[#F5ECE0]'
              }`}
            >
              Decrees
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {tab === 'bounties' ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-[#E9A045]">Skirmish Assignments</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#F5ECE0]">
                    Royal Bounties Board
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#B9A58E]">
                    Complete optional skirmish assignments across the desert trade routes for extra Gold,
                    Iron, and veteran recruits.
                  </p>
                </div>

                <div className="space-y-3">
                  {(conquest.bounties ?? []).map((b) => {
                    const targetUnitDef = UNITS[b.targetUnit];
                    const recruitDef = UNITS[b.rewardRecruits.unit];
                    return (
                      <div
                        key={b.id}
                        className={`rounded-md border p-3.5 transition-colors ${
                          b.completed
                            ? 'border-[#36281F] bg-[#1A130F]/60 opacity-60'
                            : 'border-[#47362A] bg-[#2A1F19] hover:border-[#D98A2B]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium text-[#E9A045]">
                              {KINGDOMS[b.kingdomId].name} · Target: {b.targetCount}{' '}
                              {targetUnitDef.name}
                            </p>
                            <h3 className="mt-0.5 font-display text-base font-semibold text-[#F5ECE0]">
                              {b.title}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-[#DFD1BF]">
                              {b.description}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                              b.completed ? 'bg-[#2E221B] text-[#8F7B67]' : 'bg-[#36261B] text-[#62E2DA]'
                            }`}
                          >
                            {b.completed ? 'Claimed' : 'Available'}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#47362A]/70 pt-2.5 text-xs font-mono tabular-nums">
                          <span className="text-[#E9A045]">+{b.rewardGold} Gold</span>
                          <span className="text-[#D6C7B6]">+{b.rewardIron} Iron</span>
                          <span className="text-[#62E2DA]">
                            +{b.rewardRecruits.qty} {recruitDef.name}
                          </span>
                        </div>

                        {!b.completed && (
                          <div className="mt-3 flex justify-end">
                            <button
                              type="button"
                              onClick={() => onCompleteBounty(b.id)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-[#D98A2B] px-4 py-2 text-xs font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap"
                            >
                              <span>Dispatch &amp; Claim Reward</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : tab === 'decrees' ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-[#E9A045]">Imperial Law</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#F5ECE0]">
                    Royal Decrees
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#B9A58E]">
                    Enact one empire-wide edict at a time. Each decree transforms tribute, army
                    supply, morale, or foundry output across every owned city.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {DECREES.map((d) => {
                    const active = conquest.activeDecree === d.id;
                    const affordable = conquest.gold >= d.costGold && conquest.iron >= d.costIron;
                    return (
                      <div
                        key={d.id}
                        className={`rounded-md border p-3.5 transition-colors ${
                          active
                            ? 'border-[#F2C16B] bg-[#362617]'
                            : 'border-[#47362A] bg-[#2A1F19] hover:border-[#D98A2B]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[#F5ECE0]">
                              <ScrollText className="h-3.5 w-3.5 text-[#E9A045]" />
                              <span>{d.name}</span>
                            </h3>
                            <p className="mt-0.5 font-mono text-[11px] font-semibold text-[#62E2DA]">
                              {d.effectLabel}
                            </p>
                          </div>
                          {active && (
                            <span className="shrink-0 rounded bg-[#D98A2B] px-2 py-0.5 text-[10px] font-semibold text-[#140F0C]">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#DFD1BF]">
                          {d.description}
                        </p>
                        {!active && (
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#47362A]/70 pt-2.5">
                            <span className="font-mono text-[11px] text-[#E9A045] tabular-nums">
                              {d.costGold}g{d.costIron > 0 ? ` · ${d.costIron}i` : ''}
                            </span>
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={() => onEnactDecree(d.id)}
                              className="rounded-md bg-[#D98A2B] px-3.5 py-1.5 text-xs font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] disabled:cursor-not-allowed disabled:bg-[#47362A] disabled:text-[#8F7B67] whitespace-nowrap"
                            >
                              Enact Decree
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : tab === 'kingdom' ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-[#B9A58E]">
                    {selectedDef.title} ·{' '}
                    {selectedId === 'absaras'
                      ? 'Capital'
                      : selectedOwned && selectedRuntime.unrestTurns > 0
                        ? 'Unrest'
                        : selectedOwned
                          ? 'Conquered'
                          : selectedRuntime.raidCountdown > 0
                            ? `Raiding (${selectedRuntime.raidCountdown}t)`
                            : selectedRuntime.truceTurns > 0
                              ? `Truce (${selectedRuntime.truceTurns}t)`
                              : selectedAttackable
                                ? 'Attackable'
                                : 'Locked'}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#F5ECE0]">
                    {selectedDef.name}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#DFD1BF]">
                    {selectedDef.description}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 border-y border-[#47362A] py-3 text-xs tabular-nums">
                  <div>
                    <dt className="text-[#B9A58E]">Tribute / Turn</dt>
                    <dd className="mt-0.5 font-mono text-[#F5ECE0]">
                      +{selectedDef.goldIncome}g · +{selectedDef.ironIncome}i
                    </dd>
                  </div>
                  {!selectedOwned ? (
                    <div>
                      <dt className="text-[#B9A58E]">Conquest Spoils</dt>
                      <dd className="mt-0.5 font-mono text-[#E9A045]">
                        +{Math.round(selectedDef.lootGold * cycleLootMult)}g · +
                        {Math.round(selectedDef.lootIron * cycleLootMult)}i
                      </dd>
                    </div>
                  ) : (
                    <div>
                      <dt className="text-[#B9A58E]">Rule</dt>
                      <dd className="mt-0.5 font-medium text-[#E9A045]">
                        {selectedRuntime.unrestTurns > 0 ? 'Unrest (50%)' : 'ABSaras Banner'}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[#B9A58E]">Terrain</dt>
                    <dd className="mt-0.5 text-[#F5ECE0]">{TERRAIN_LABELS[selectedDef.terrain]}</dd>
                  </div>
                  <div>
                    <dt className="text-[#B9A58E]">Weather</dt>
                    <dd className="mt-0.5 inline-flex items-center gap-1.5 text-[#F5ECE0]">
                      <WeatherGlyph weather={selectedRuntime.weather} />
                      <span>{selectedWeather.label}</span>
                    </dd>
                  </div>
                </dl>
                <p className="-mt-2 text-[11px] leading-snug text-[#B9A58E]">
                  {selectedWeather.effect}
                </p>

                {selectedDef.unlockNote && (
                  <p className="text-xs text-[#62E2DA]">{selectedDef.unlockNote}</p>
                )}

                {selectedOwned ? (
                  <div className="space-y-3 pt-1">
                    {selectedId !== 'absaras' && selectedRuntime.unrestTurns > 0 && (
                      <div className="space-y-2 border-y border-[#D98A2B]/60 py-2.5">
                        <p className="text-xs leading-snug text-[#F2C16B]">
                          Post-conquest unrest cuts tribute by 50% for{' '}
                          {selectedRuntime.unrestTurns} turn
                          {selectedRuntime.unrestTurns === 1 ? '' : 's'}.
                        </p>
                        <button
                          type="button"
                          disabled={conquest.gold < diplomacyCosts.stabilizeCost}
                          onClick={() => onStabilize(selectedId)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#D98A2B] bg-[#362413] px-4 py-2 text-xs font-semibold text-[#F5ECE0] transition-colors hover:bg-[#493018] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#E9A045]" />
                          <span>Stabilize Province ({diplomacyCosts.stabilizeCost}g)</span>
                        </button>
                      </div>
                    )}
                    <p className="text-xs text-[#B9A58E]">
                      {selectedId === 'absaras'
                        ? 'Recruit soldiers, upgrade your citadel, and march against bordering rival realms.'
                        : 'This province sends tribute to ABSaras each turn and opens adjacent borders for assault.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenCityBuilder(selectedId)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#D98A2B] px-4 py-2.5 text-xs font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045]"
                    >
                      <Building2 className="h-4 w-4" />
                      <span>Enter City &amp; Build (3D)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('army')}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-xs font-semibold text-[#F5ECE0] transition-colors hover:border-[#D98A2B]"
                    >
                      <Shield className="h-4 w-4 text-[#E9A045]" />
                      <span>Manage Army &amp; Citadel</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {selectedAttackable ? (
                      <div>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <h3 className="font-semibold text-[#F5ECE0]">Garrison</h3>
                          {odds && (
                            <span className="font-mono text-[11px] text-[#B9A58E] tabular-nums">
                              Gate {odds.gateHp} HP
                              {selectedRuntime.sabotaged ? (
                                <span className="ml-1 text-[#62E2DA]">(Sabotaged)</span>
                              ) : null}
                            </span>
                          )}
                        </div>
                        <ul className="mt-2 divide-y divide-[#33261E] border-y border-[#33261E] text-xs tabular-nums">
                          {UNIT_ORDER.map((cls) => {
                            const count = selectedRuntime.garrison[cls];
                            if (count <= 0) return null;
                            return (
                              <li key={cls} className="flex items-center justify-between py-1.5">
                                <span className="text-[#DFD1BF]">{UNITS[cls].name}</span>
                                <span className="font-mono text-[#F5ECE0]">×{count}</span>
                              </li>
                            );
                          })}
                          <li className="flex items-center justify-between py-1.5">
                            <span className="text-[#E9A045]">{selectedDef.commanderName}</span>
                            <span className="font-mono text-[#E9A045]">
                              {odds ? `${odds.commanderHp} HP` : 'Boss'}
                            </span>
                          </li>
                        </ul>
                      </div>
                    ) : (
                      <div className="space-y-2.5 border-y border-[#33261E] py-3">
                        <div className="flex items-baseline justify-between text-xs">
                          <h3 className="font-semibold text-[#F5ECE0]">Scout Intelligence</h3>
                          <span className="font-mono text-[11px] text-[#8F7B67]">Unscouted</span>
                        </div>
                        <dl className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <dt className="text-[#8F7B67]">Estimated Garrison</dt>
                            <dd className="mt-0.5 font-medium text-[#DFD1BF]">
                              {estimateGarrisonTier(selectedRuntime.garrison)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[#8F7B67]">Commander</dt>
                            <dd className="mt-0.5 text-[#E9A045]">{selectedDef.commanderName}</dd>
                          </div>
                        </dl>
                        <p className="text-[11px] italic leading-relaxed text-[#B9A58E]">
                          “{KINGDOM_CODEX_LORE[selectedId].scoutRumor}”
                        </p>
                      </div>
                    )}

                    {selectedAttackable && odds ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="text-[#B9A58E]">
                            Strength{' '}
                            <span className="font-mono text-[#F5ECE0]">{odds.playerPower}</span> vs{' '}
                            <span className="font-mono text-[#F5ECE0]">{odds.enemyPower}</span>
                          </span>
                          <span className={`font-semibold ${odds.color}`}>Odds: {odds.label}</span>
                        </div>

                        {selectedRuntime.truceTurns > 0 && (
                          <p className="border-y border-[#5B4536] py-2 text-[11px] leading-snug text-[#F2C16B]">
                            Truce active ({selectedRuntime.truceTurns} turn
                            {selectedRuntime.truceTurns === 1 ? '' : 's'} left). Attacking now
                            breaks the pact (-10 morale).
                          </p>
                        )}

                        {selectedRuntime.raidCountdown > 0 && (
                          <div className="space-y-2 border-y border-[#C93B3B]/60 py-2.5">
                            <p className="text-xs text-[#FFD6D6]">
                              Raiding party strikes{' '}
                              {selectedRuntime.raidTarget
                                ? KINGDOMS[selectedRuntime.raidTarget].name
                                : 'your border'}{' '}
                              in {selectedRuntime.raidCountdown} turn
                              {selectedRuntime.raidCountdown === 1 ? '' : 's'}.
                            </p>
                            <button
                              type="button"
                              onClick={() => onStartBattle(selectedId, true)}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#C93B3B] bg-[#3E1916] px-4 py-2 text-xs font-semibold text-[#F5ECE0] transition-colors hover:bg-[#52211D]"
                            >
                              <Shield className="h-3.5 w-3.5" />
                              <span>Intercept Raid</span>
                            </button>
                          </div>
                        )}

                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => onStartBattle(selectedId, false)}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#D98A2B] px-4 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045]"
                          >
                            <Swords className="h-4 w-4" />
                            <span>Lead Siege</span>
                          </button>
                          <button
                            type="button"
                            disabled={playerTotalUnits === 0}
                            onClick={() => onAutoResolve(selectedId, false)}
                            className="inline-flex w-full items-center justify-center rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            Auto-Resolve
                          </button>
                        </div>

                        {playerTotalUnits === 0 && (
                          <p className="text-[11px] text-[#E9A045]">
                            Recruit soldiers in Army &amp; Citadel before marching, or enter alone as King.
                          </p>
                        )}

                        {/* Diplomacy & Espionage */}
                        <div className="space-y-2 border-t border-[#47362A] pt-3">
                          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#B9A58E]">
                            Diplomacy &amp; Espionage
                          </h3>
                          <div className="grid grid-cols-1 gap-1.5">
                            <button
                              type="button"
                              disabled={
                                selectedRuntime.sabotaged ||
                                conquest.gold < diplomacyCosts.sabotageCost
                              }
                              onClick={() => onSabotage(selectedId)}
                              title="Send spies to weaken the gate (-18% HP), drop garrison morale (-8), and delay any raid by 1 turn."
                              className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md border border-[#47362A] bg-[#1A130F] px-3 py-1.5 text-left text-xs text-[#F5ECE0] transition-colors hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <span className="inline-flex items-center gap-1.5 font-medium">
                                <Flame className="h-3.5 w-3.5 text-[#E9A045]" />
                                <span>
                                  {selectedRuntime.sabotaged ? 'Gate Sabotaged' : 'Sabotage Gate'}
                                </span>
                              </span>
                              <span className="font-mono text-[11px] text-[#B9A58E] tabular-nums">
                                {selectedRuntime.sabotaged ? 'Done' : `${diplomacyCosts.sabotageCost}g`}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={
                                selectedRuntime.truceTurns > 0 ||
                                conquest.gold < diplomacyCosts.truceCost
                              }
                              onClick={() => onSignTruce(selectedId)}
                              title="Negotiate a 2-turn truce and cancel any active border raid from this kingdom."
                              className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md border border-[#47362A] bg-[#1A130F] px-3 py-1.5 text-left text-xs text-[#F5ECE0] transition-colors hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <span className="inline-flex items-center gap-1.5 font-medium">
                                <Handshake className="h-3.5 w-3.5 text-[#DFD1BF]" />
                                <span>
                                  {selectedRuntime.truceTurns > 0
                                    ? `Truce Active (${selectedRuntime.truceTurns}t)`
                                    : 'Sign Truce (2t)'}
                                </span>
                              </span>
                              <span className="font-mono text-[11px] text-[#B9A58E] tabular-nums">
                                {selectedRuntime.truceTurns > 0
                                  ? 'Active'
                                  : `${diplomacyCosts.truceCost}g`}
                              </span>
                            </button>

                            {tributeEligible && (
                              <button
                                type="button"
                                onClick={() => onDemandTribute(selectedId)}
                                title="Your army outmatches this garrison. Exact tribute for a 2-turn truce and +4 morale."
                                className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md border border-[#2E8B8B] bg-[#152E2F] px-3 py-1.5 text-left text-xs text-[#F5ECE0] transition-colors hover:border-[#62E2DA]"
                              >
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#62E2DA]">
                                  <Scale className="h-3.5 w-3.5" />
                                  <span>Demand Tribute</span>
                                </span>
                                <span className="font-mono text-[11px] text-[#E9A045] tabular-nums">
                                  +{tributeGoldPreview}g · +{tributeIronPreview}i
                                </span>
                              </button>
                            )}
                          </div>
                          <p className="text-[10px] leading-snug text-[#8F7B67]">
                            Sabotage lowers gate HP by 18%, garrison morale by 8, and delays raids.
                            Truce halts raids for 2 turns.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs leading-relaxed text-[#B9A58E]">
                        Locked. Conquer an adjacent realm first to advance and scout exact troop
                        numbers:{' '}
                        {selectedDef.neighbors
                          .filter((n) => conquest.kingdoms[n].owner !== 'player')
                          .map((n) => KINGDOMS[n].name)
                          .join(', ')}
                        .
                      </p>
                    )}
                  </>
                )}

                <div className="border-t border-[#36281F] pt-3">
                  <button
                    type="button"
                    onClick={() => onOpenCodex('kingdoms', selectedId)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#CBBBA7] underline-offset-4 transition-colors hover:text-[#E9A045] hover:underline"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Read Dossier in Royal Codex</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Morale & Upkeep */}
                <section className="space-y-2.5 border-b border-[#47362A] pb-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-[#F5ECE0]">
                      <Flame className={`h-3.5 w-3.5 ${moraleToneClass(conquest.morale)}`} />
                      <span>Army Morale</span>
                    </h3>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${moraleToneClass(conquest.morale)}`}
                    >
                      {conquest.morale}/100 · {moraleStatus.label} ({moraleStatus.pctLabel})
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 100 6"
                    preserveAspectRatio="none"
                    className="h-1.5 w-full overflow-hidden rounded-[1px]"
                    aria-hidden="true"
                  >
                    <rect width="100" height="6" fill="#2E221B" />
                    <rect
                      width={Math.max(0, Math.min(100, conquest.morale))}
                      height="6"
                      fill={
                        conquest.morale >= 75
                          ? '#2E8B8B'
                          : conquest.morale >= 40
                            ? '#D98A2B'
                            : '#C93B3B'
                      }
                    />
                  </svg>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#B9A58E] tabular-nums">
                    <span>Upkeep: -{upkeep}g/turn</span>
                    <button
                      type="button"
                      disabled={feastDisabled}
                      onClick={onHoldFeast}
                      className="h-8 rounded-md border border-[#5B4536] bg-[#2E221B] px-3 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      {conquest.lastFeastTurn === conquest.turn
                        ? 'Feast Held'
                        : `Hold Feast (${FEAST_GOLD_COST}g · +15)`}
                    </button>
                  </div>
                </section>

                {/* Army Recruitment */}
                <section>
                  <div className="flex items-baseline justify-between border-b border-[#47362A] pb-2">
                    <h3 className="font-display text-sm font-semibold text-[#F5ECE0]">
                      Royal Army
                    </h3>
                    <span className="font-mono text-[11px] text-[#B9A58E] tabular-nums">
                      Atk {Math.round(atkMult * 100)}% · HP {Math.round(hpMult * 100)}%
                      {empireMedicBonusPct > 0 ? ` · Med +${empireMedicBonusPct}%` : ''}
                    </span>
                  </div>
                  <div className="divide-y divide-[#33261E]">
                    {UNIT_ORDER.map((cls) => {
                      const def = UNITS[cls];
                      const count = conquest.army[cls];
                      const unlocked =
                        isUnitUnlocked(cls, conquest) ||
                        (cls === 'cavalry' && hasCityStables) ||
                        (cls === 'catapult' && hasCitySiegeWorkshop);
                      const canBuy = (qty: number) =>
                        unlocked &&
                        conquest.gold >= def.goldCost * qty &&
                        conquest.iron >= def.ironCost * qty &&
                        supplyUsed + def.supply * qty <= supplyCap;

                      return (
                        <div key={cls} className="py-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F5ECE0]">
                                <span className="mr-1.5 font-mono text-[#B9A58E]">
                                  [{def.hotkey}]
                                </span>
                                {def.name}
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#B9A58E]">
                                {def.strongAgainst} · {def.supply} sup
                              </p>
                            </div>
                            <span className="font-mono text-sm font-semibold text-[#E9A045] tabular-nums shrink-0">
                              ×{count}
                            </span>
                          </div>

                          {unlocked ? (
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] text-[#DFD1BF] tabular-nums">
                                {def.goldCost}g{def.ironCost > 0 ? ` · ${def.ironCost}i` : ''}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={count <= 0}
                                  onClick={() => onDismissUnit(cls)}
                                  title="Dismiss 1 soldier (50% refund)"
                                  className="h-7 rounded border border-[#47362A] bg-[#1A130F] px-2 font-mono text-[11px] text-[#B9A58E] hover:border-[#E66363] hover:text-[#F5ECE0] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  -1
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBuy(1)}
                                  onClick={() => onRecruit(cls, 1)}
                                  className="h-7 rounded border border-[#5B4536] bg-[#2E221B] px-2.5 font-mono text-[11px] font-medium text-[#F5ECE0] hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  +1
                                </button>
                                <button
                                  type="button"
                                  disabled={!canBuy(3)}
                                  onClick={() => onRecruit(cls, 3)}
                                  className="h-7 rounded border border-[#5B4536] bg-[#2E221B] px-2.5 font-mono text-[11px] font-medium text-[#E9A045] hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-35"
                                >
                                  +3
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-1.5 text-[11px] text-[#8F7B67]">
                              Unlock:{' '}
                              {cls === 'cavalry'
                                ? 'Build Stables in any city or conquer Samarkand'
                                : cls === 'catapult'
                                  ? 'Build Siege Workshop in any city or conquer Kerman'
                                  : [
                                      def.unlockedBy ? `Conquer ${KINGDOMS[def.unlockedBy].name}` : '',
                                      def.unlockedByBarracks ? `Barracks Lv ${def.unlockedByBarracks}` : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' or ')}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Citadel Upgrades */}
                <section>
                  <div className="flex items-baseline justify-between border-b border-[#47362A] pb-2">
                    <h3 className="font-display text-sm font-semibold text-[#F5ECE0]">
                      Citadel Upgrades
                    </h3>
                    <span className="font-mono text-[11px] text-[#B9A58E] tabular-nums">
                      Supply {supplyUsed}/{supplyCap}
                    </span>
                  </div>
                  <div className="divide-y divide-[#33261E]">
                    {UPGRADES.map((u) => {
                      const lvl = conquest.upgrades[u.id];
                      const maxed = lvl >= u.maxLevel;
                      const cost = upgradeCost(u.id, lvl);
                      const affordable =
                        !maxed && conquest.gold >= cost.gold && conquest.iron >= cost.iron;

                      return (
                        <div key={u.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F5ECE0]">
                              {u.name}{' '}
                              <span className="font-mono text-[11px] font-normal text-[#E9A045] tabular-nums">
                                Lv {lvl}/{u.maxLevel}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#B9A58E]">{u.effectLabel}</p>
                            {!maxed && (
                              <p className="mt-1 font-mono text-[11px] text-[#DFD1BF] tabular-nums">
                                {cost.gold}g · {cost.iron}i
                              </p>
                            )}
                          </div>
                          {maxed ? (
                            <span className="font-mono text-[11px] text-[#62E2DA] shrink-0">
                              Max
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={() => onUpgrade(u.id)}
                              className="h-8 rounded-md border border-[#5B4536] bg-[#2E221B] px-3 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0"
                            >
                              Upgrade
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </div>
        </aside>
      </div>

      {lastOutcome && (
        <BattleResultModal outcome={lastOutcome} onContinue={onDismissOutcome} />
      )}
    </div>
  );
}
