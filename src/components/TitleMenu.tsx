import type { User } from 'firebase/auth';
import { BookOpen, Castle, Cloud, Compass, Crown, Lock, Play, RotateCcw, ScrollText, Sparkles, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ART_ASSETS } from '../game/assets';
import { BESTIARY_ORDER } from '../game/bestiaryData';
import { RIVAL_KINGDOMS, countConqueredRivals } from '../game/conquestData';
import { STAGES } from '../game/levels';
import type { QuestTargetMode, RoyalQuestStatus } from '../game/quests';
import { RELIC_CATALOG, getStageRelics } from '../game/relics';
import { availableSkillPoints } from '../game/skills';
import { formatTime } from '../game/storage';
import type { MedalTier, RankGrade, SaveData } from '../game/types';
import { TitleDiorama3D } from '../game/voxel/titleDiorama3d';
import { loadSavedDisplayName } from '../game/cloudSync';
import type { CloudModalTab } from './CloudLeaderboardModal';
import { PaintedBackdrop } from './PaintedBackdrop';
import { RoyalCodexModal } from './RoyalCodexModal';
import { pctToWidthClass } from './RoyalQuestTracker';

interface TitleMenuProps {
  save: SaveData;
  quests: RoyalQuestStatus[];
  onStartNew: (ngPlus?: boolean) => void;
  onContinue: () => void;
  onSelectStage: (stageIndex: number, ngPlus?: boolean) => void;
  onOpenKingdomBuilder: () => void;
  onOpenConquest: () => void;
  onOpenSkills: () => void;
  onOpenStory: () => void;
  onSetCampaignMode: (mode: 'open' | 'classic') => void;
  onClaimQuest: (questId: string) => void;
  onJumpQuest: (mode: QuestTargetMode) => void;
  authReady: boolean;
  authUser: User | null;
  onOpenCloud: (tab: CloudModalTab) => void;
  onToggleMute: () => void;
  onResetSave: () => void;
}

const CONTROL_ROWS = [
  { action: 'Move left or right', keys: 'A / D or Arrow keys' },
  { action: 'Jump or climb ledge', keys: 'W, Up Arrow, or Space' },
  { action: 'Wall-slide & wall-jump', keys: 'Hold toward wall, W / Space (S drops)' },
  { action: 'Careful step past spikes', keys: 'Hold Shift while moving' },
  { action: 'Crouch or hang from edge', keys: 'S or Down Arrow' },
  { action: 'Dodge roll (evade)', keys: 'L or C' },
  { action: 'Slash with scimitar', keys: 'J, Z, or F' },
  { action: 'Plunging strike', keys: 'S + J / Z in mid-air' },
  { action: 'Parry strike or arrow', keys: 'K or X' },
  { action: 'Rewind time (Sands)', keys: 'Hold Q (even just after falling)' },
  { action: 'Cycle sword stance', keys: 'I or Tab' },
  { action: 'Cast equipped spell', keys: 'U or V' },
  { action: 'Cycle equipped spell', keys: 'O' },
  { action: 'Open skill tree', keys: 'T' },
  { action: 'Drink potion or elixir', keys: 'E or Down Arrow' },
  { action: 'Toggle mini-map', keys: 'M' },
  { action: 'Siege deploy / order', keys: '1–5 to deploy · F to cycle order' },
  { action: 'Siege fire arrow volley', keys: 'V (when ready)' },
  { action: 'Retry after falling', keys: 'Space or R' },
  { action: 'Pause game', keys: 'Esc or P' },
  { action: 'City: tabs / tools', keys: '1–4 · Q Inspect · M Move · R Rotate · X Clear' },
  { action: 'City: undo / clock / dock', keys: 'Z Undo · Space Pause/Play · H Dock · C Cam · T Time' },
  { action: 'City: walk as Prince', keys: 'V Toggle · WASD · Shift Sprint · Space Slash · E Greet' },
];

function medalText(medal: MedalTier): { label: string; color: string } | null {
  if (medal === 'gold') return { label: 'Gold', color: 'text-[#F2C16B]' };
  if (medal === 'silver') return { label: 'Silver', color: 'text-[#D6DDE5]' };
  if (medal === 'bronze') return { label: 'Bronze', color: 'text-[#D69260]' };
  return null;
}

function rankTextColor(rank: RankGrade): string {
  if (rank === 'S') return 'text-[#F2C16B]';
  if (rank === 'A') return 'text-[#62E2DA]';
  if (rank === 'B') return 'text-[#E9A045]';
  return 'text-[#CBBBA7]';
}

export function TitleMenu({
  save,
  quests,
  onStartNew,
  onContinue,
  onSelectStage,
  onOpenKingdomBuilder,
  onOpenConquest,
  onOpenSkills,
  onOpenStory,
  onSetCampaignMode,
  onClaimQuest,
  onJumpQuest,
  authReady,
  authUser,
  onOpenCloud,
  onToggleMute,
  onResetSave,
}: TitleMenuProps) {
  const dioramaRef = useRef<HTMLDivElement | null>(null);
  const [dioramaReady, setDioramaReady] = useState(false);
  const [modal, setModal] = useState<'none' | 'stages' | 'controls' | 'codex' | 'quests'>('none');
  const [ngPlusMode, setNgPlusMode] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const el = dioramaRef.current;
    if (!el) return;
    const diorama = new TitleDiorama3D(el);
    setDioramaReady(diorama.isReady());
    return () => {
      diorama.dispose();
    };
  }, []);

  const skillPoints = availableSkillPoints(save.progression);
  const hasProgress =
    save.highestUnlockedStage > 0 ||
    save.clearedStages.length > 0 ||
    save.collectedRelics.length > 0 ||
    save.ngPlusClearedStages.length > 0 ||
    save.conquest.totalBattlesWon > 0 ||
    save.kingdom.day > 1 ||
    save.progression.xp > 0 ||
    save.progression.unlockedSkills.length > 0 ||
    Object.keys(save.codex.conqueredKingdoms).length > 0 ||
    Object.keys(save.story.dialogueChoices).length > 0 ||
    BESTIARY_ORDER.some((id) => (save.codex.bestiary[id]?.defeated ?? 0) > 0);

  const conqueredRealms = countConqueredRivals(save.conquest);
  const codexDiscovered =
    1 +
    RELIC_CATALOG.filter((r) => save.collectedRelics.includes(r.id)).length +
    RIVAL_KINGDOMS.filter((id) => Boolean(save.codex.conqueredKingdoms[id])).length +
    BESTIARY_ORDER.filter((id) => (save.codex.bestiary[id]?.defeated ?? 0) > 0).length;
  const codexTotal = 1 + RELIC_CATALOG.length + RIVAL_KINGDOMS.length + BESTIARY_ORDER.length;
  const campaignMode = save.campaignMode ?? 'open';
  const canOpenConquest = campaignMode === 'open' || save.conquest.unlocked;
  const claimedQuests = quests.filter((q) => q.claimed).length;
  const readyQuests = quests.filter((q) => q.completed && !q.claimed).length;

  return (
    <div className="relative flex h-dvh w-screen flex-col justify-between overflow-hidden bg-[#140F0C]">
      {!dioramaReady && (
        <PaintedBackdrop
          src={ART_ASSETS.title}
          alt="Solitary prince overlooking the torchlit sandstone palace of ABSaras at dusk"
          imageClassName="object-cover object-center"
          scrimClassName="bg-gradient-to-r from-[#140F0C]/92 via-[#140F0C]/62 to-[#140F0C]/20"
        />
      )}
      <div
        ref={dioramaRef}
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#140F0C]/88 via-[#140F0C]/48 to-transparent"
        aria-hidden="true"
      />

      {/* Minimal top-right account & sound controls */}
      <div className="relative z-10 flex items-center justify-end gap-2.5 p-5 sm:p-8">
        <button
          type="button"
          onClick={() => onOpenCloud('cloud')}
          className="inline-flex h-10 max-w-[200px] items-center gap-2 rounded-md border border-[#47362A]/90 bg-[#221914]/90 px-3.5 text-xs font-medium text-[#F5ECE0] transition-colors duration-150 hover:border-[#D98A2B] whitespace-nowrap shrink-0"
        >
          <Cloud className={`h-4 w-4 shrink-0 ${authUser ? 'text-[#62E2DA]' : 'text-[#E9A045]'}`} />
          <span className="truncate">
            {!authReady
              ? 'Cloud Save'
              : authUser
                ? loadSavedDisplayName(authUser.displayName)
                : 'Sign In'}
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-[#47362A]/90 bg-[#221914]/90 px-3.5 text-xs font-medium text-[#F5ECE0] transition-colors duration-150 hover:border-[#D98A2B] whitespace-nowrap shrink-0"
        >
          {save.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          <span>{save.muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Main focal lockup anchored cleanly on the left */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 sm:px-12">
        <div className="animate-panel-rise max-w-xl">
          <h1 className="font-display text-4xl font-semibold tracking-wide text-[#F5ECE0] [text-wrap:balance] sm:text-6xl">
            Kingdom of ABSaras
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-[#DFD1BF]">
            Ascend twelve 3D voxel halls of traps and duels, construct thriving royal cities with
            officials and citizens, and conquer eleven rival realms across the living world map.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {hasProgress ? (
              <>
                <button
                  type="button"
                  onClick={onContinue}
                  className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-6 py-3 text-sm font-semibold text-[#140F0C] transition-colors duration-150 hover:bg-[#E9A045] whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Continue Stage {save.highestUnlockedStage + 1}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenKingdomBuilder}
                  className="inline-flex items-center gap-2 rounded-md border border-[#2E8B8B]/90 bg-[#1A2D2E]/95 px-5 py-3 text-sm font-semibold text-[#F5ECE0] transition-colors duration-150 hover:border-[#62E2DA] hover:bg-[#223A3B] whitespace-nowrap shrink-0"
                >
                  <Castle className="h-4 w-4 text-[#62E2DA]" />
                  <span>Build Kingdom</span>
                </button>
                {canOpenConquest && (
                  <button
                    type="button"
                    onClick={onOpenConquest}
                    className="inline-flex items-center gap-2 rounded-md border border-[#D98A2B]/80 bg-[#2E221B]/95 px-5 py-3 text-sm font-semibold text-[#F5ECE0] transition-colors duration-150 hover:border-[#F2C16B] hover:bg-[#3A2B22] whitespace-nowrap shrink-0"
                  >
                    <Crown className="h-4 w-4 text-[#E9A045]" />
                    <span>Royal Conquest</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onStartNew(false)}
                  className="rounded-md border border-[#5B4536] bg-[#221914]/90 px-5 py-3 text-sm font-medium text-[#F5ECE0] transition-colors duration-150 hover:border-[#D98A2B] whitespace-nowrap shrink-0"
                >
                  New Game
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onStartNew(false)}
                  className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-6 py-3 text-sm font-semibold text-[#140F0C] transition-colors duration-150 hover:bg-[#E9A045] whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start Game</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenKingdomBuilder}
                  className="inline-flex items-center gap-2 rounded-md border border-[#2E8B8B]/90 bg-[#1A2D2E]/95 px-5 py-3 text-sm font-semibold text-[#F5ECE0] transition-colors duration-150 hover:border-[#62E2DA] hover:bg-[#223A3B] whitespace-nowrap shrink-0"
                >
                  <Castle className="h-4 w-4 text-[#62E2DA]" />
                  <span>Build Kingdom</span>
                </button>
                {canOpenConquest && (
                  <button
                    type="button"
                    onClick={onOpenConquest}
                    className="inline-flex items-center gap-2 rounded-md border border-[#D98A2B]/80 bg-[#2E221B]/95 px-5 py-3 text-sm font-semibold text-[#F5ECE0] transition-colors duration-150 hover:border-[#F2C16B] hover:bg-[#3A2B22] whitespace-nowrap shrink-0"
                  >
                    <Crown className="h-4 w-4 text-[#E9A045]" />
                    <span>Royal Conquest</span>
                  </button>
                )}
              </>
            )}
          </div>

          <nav
            className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-[#CBBBA7]"
            aria-label="Menu options"
          >
            <button
              type="button"
              onClick={() => {
                setConfirmReset(false);
                setNgPlusMode(false);
                setModal('stages');
              }}
              className="underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap"
            >
              Stage Select
            </button>
            <button
              type="button"
              onClick={onOpenSkills}
              className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap tabular-nums"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E9A045]" />
              <span>Skills (Lv. {save.progression.level})</span>
              {skillPoints > 0 && (
                <span className="font-mono text-xs font-semibold text-[#E9A045]">
                  +{skillPoints} SP
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setModal('codex')}
              className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap tabular-nums"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#E9A045]" />
              <span>
                Royal Codex ({codexDiscovered}/{codexTotal})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setModal('quests')}
              className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap tabular-nums"
            >
              <ScrollText className="h-3.5 w-3.5 text-[#E9A045]" />
              <span>
                Quests ({claimedQuests}/{quests.length})
              </span>
              {readyQuests > 0 && (
                <span className="font-mono text-xs font-semibold text-[#F2C16B]">
                  {readyQuests} Ready
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenCloud('leaderboards')}
              className="inline-flex items-center gap-1.5 underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5 text-[#E9A045]" />
              <span>Leaderboard</span>
            </button>
            <button
              type="button"
              onClick={() => setModal('controls')}
              className="underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap"
            >
              Controls
            </button>
            <button
              type="button"
              onClick={onOpenStory}
              className="underline-offset-4 transition-colors duration-150 hover:text-[#F5ECE0] hover:underline whitespace-nowrap"
            >
              Story
            </button>
            <button
              type="button"
              onClick={() => onSetCampaignMode(campaignMode === 'open' ? 'classic' : 'open')}
              title="Open Sandbox lets you enter all three modes freely. Classic Linked unlocks Conquest after clearing Stage 12."
              className="inline-flex items-center gap-1.5 text-xs text-[#B9A58E] underline-offset-4 transition-colors hover:text-[#F5ECE0] hover:underline whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-[#62E2DA]" />
              <span>Mode: {campaignMode === 'open' ? 'Open Sandbox' : 'Classic Linked'}</span>
            </button>
            {!canOpenConquest && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#8F7B67] whitespace-nowrap">
                <Lock className="h-3 w-3" />
                Royal Conquest unlocks after Stage 12
              </span>
            )}
          </nav>
        </div>
      </main>

      {/* Quiet unboxed saved records footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 pb-6 pt-4 text-xs text-[#B9A58E] sm:px-12 sm:pb-8">
        <div className="flex flex-wrap items-center gap-2.5 tabular-nums">
          <span>
            Stages {save.clearedStages.length}/{STAGES.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Relics {save.collectedRelics.length}/{RELIC_CATALOG.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Best full run{' '}
            <span className="font-mono text-[#F5ECE0]">
              {save.bestFullRunMs !== null ? formatTime(save.bestFullRunMs, true) : '--:--.-'}
            </span>
          </span>
          {save.conquest.unlocked && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Realms {conqueredRealms}/{RIVAL_KINGDOMS.length} (Cycle {save.conquest.cycle})
              </span>
            </>
          )}
        </div>
        <span>Keyboard and touch supported</span>
      </footer>

      {/* Stage Select Modal */}
      {modal === 'stages' && (
        <div
          className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stage-select-title"
        >
          <div className="animate-panel-rise flex max-h-[88dvh] w-full max-w-xl flex-col rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-8">
            <div className="flex shrink-0 items-start justify-between gap-4">
              <div>
                <h2
                  id="stage-select-title"
                  className="font-display text-2xl font-semibold text-[#F5ECE0]"
                >
                  Stage Select
                </h2>
                <p className="mt-1 text-xs text-[#B9A58E]">
                  Start from Stage 1 to record an official full-run best time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal('none')}
                aria-label="Close stage select"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#B9A58E] transition-colors hover:bg-[#2E221B] hover:text-[#F5ECE0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {save.ngPlusUnlocked && (
              <div className="mt-4 inline-flex shrink-0 self-start rounded-md border border-[#47362A] bg-[#1A130F] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setNgPlusMode(false)}
                  className={`rounded px-3 py-1.5 font-medium transition-colors ${
                    !ngPlusMode
                      ? 'bg-[#D98A2B] text-[#140F0C]'
                      : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setNgPlusMode(true)}
                  className={`rounded px-3 py-1.5 font-medium transition-colors ${
                    ngPlusMode
                      ? 'bg-[#D98A2B] text-[#140F0C]'
                      : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                  }`}
                >
                  New Game+
                </button>
              </div>
            )}

            <div className="mt-5 min-h-0 flex-1 overflow-y-auto divide-y divide-[#47362A] border-y border-[#47362A] pr-1">
              {STAGES.map((stage) => {
                const unlocked = ngPlusMode
                  ? save.ngPlusUnlocked
                  : stage.index <= save.highestUnlockedStage;
                const cleared = ngPlusMode
                  ? save.ngPlusClearedStages.includes(stage.index)
                  : save.clearedStages.includes(stage.index);
                const record = ngPlusMode
                  ? save.ngPlusRecords[stage.index]
                  : save.stageRecords[stage.index];
                const stageRelics = getStageRelics(stage.index);
                const stageRelicsFound = stageRelics.filter((r) =>
                  save.collectedRelics.includes(r.id),
                ).length;
                const medal = record ? medalText(record.bestMedal) : null;

                return (
                  <button
                    key={stage.index}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      setModal('none');
                      onSelectStage(stage.index, ngPlusMode);
                    }}
                    className={`flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors duration-150 ${
                      unlocked
                        ? 'hover:bg-[#2E221B]/70 px-2 rounded-md'
                        : 'cursor-not-allowed opacity-55 px-2'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#B9A58E] tabular-nums">
                        <span>Stage {stage.number}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cleared ? 'Cleared' : unlocked ? 'Unlocked' : 'Locked'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Relics {stageRelicsFound}/{stageRelics.length}
                        </span>
                      </div>
                      <p className="mt-0.5 font-display text-lg font-medium text-[#F5ECE0]">
                        {stage.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#B9A58E]">{stage.subtitle}</p>
                      {record && (
                        <p className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#D9A76A] tabular-nums">
                          <span>Best {formatTime(record.bestMs, true)}</span>
                          <span aria-hidden="true">·</span>
                          <span>Falls {record.fewestDeaths}</span>
                          {medal && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className={medal.color}>{medal.label}</span>
                            </>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      {record && (
                        <span
                          className={`font-display text-2xl font-semibold ${rankTextColor(record.bestRank)}`}
                          aria-label={`Rank ${record.bestRank}`}
                        >
                          {record.bestRank}
                        </span>
                      )}
                      {unlocked ? (
                        <Play className="h-4 w-4 fill-current text-[#D98A2B]" />
                      ) : (
                        <Lock className="h-4 w-4 text-[#8C7662]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {ngPlusMode && (
              <p className="mt-3 shrink-0 text-[11px] text-[#B9A58E]">
                New Game+: tougher enemies, faster traps, tighter parry timing, 2 Sand charges, and
                1.5× Gold rewards.
              </p>
            )}

            <div className="mt-5 flex shrink-0 items-center justify-between gap-4">
              {hasProgress ? (
                confirmReset ? (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-[#E68A8A]">Clear all saved progress?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetSave();
                        setConfirmReset(false);
                        setNgPlusMode(false);
                      }}
                      className="font-semibold text-[#E66363] underline-offset-4 hover:underline"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="text-[#B9A58E] hover:text-[#F5ECE0]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#B9A58E] transition-colors hover:text-[#F5ECE0]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Progress</span>
                  </button>
                )
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => setModal('none')}
                className="rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2 text-xs font-medium text-[#F5ECE0] hover:border-[#D98A2B]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Royal Codex Modal */}
      {modal === 'codex' && (
        <RoyalCodexModal
          collectedRelics={save.collectedRelics}
          codex={save.codex}
          conquest={save.conquest}
          story={save.story}
          onClose={() => setModal('none')}
        />
      )}

      {/* Controls Modal */}
      {modal === 'controls' && (
        <div
          className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="controls-title"
        >
          <div className="animate-panel-rise flex max-h-[88dvh] w-full max-w-lg flex-col rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-8">
            <div className="flex shrink-0 items-start justify-between gap-4">
              <h2
                id="controls-title"
                className="font-display text-2xl font-semibold text-[#F5ECE0]"
              >
                Controls
              </h2>
              <button
                type="button"
                onClick={() => setModal('none')}
                aria-label="Close controls"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#B9A58E] transition-colors hover:bg-[#2E221B] hover:text-[#F5ECE0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-5 min-h-0 flex-1 overflow-y-auto divide-y divide-[#47362A] border-y border-[#47362A] pr-1 text-sm">
              {CONTROL_ROWS.map((row) => (
                <div key={row.action} className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-[#E5D8C7]">{row.action}</dt>
                  <dd className="text-right font-mono text-xs text-[#E9A045]">{row.keys}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 shrink-0 text-xs leading-relaxed text-[#B9A58E]">
              Tip: Plunging strikes break Shieldbearer guards and cracked secret walls. Hold Q
              immediately after a fatal hit to rewind past death.
            </p>

            <div className="mt-5 flex shrink-0 justify-end">
              <button
                type="button"
                onClick={() => setModal('none')}
                className="rounded-md bg-[#D98A2B] px-5 py-2 text-sm font-semibold text-[#140F0C] hover:bg-[#E9A045]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Royal Quests Modal */}
      {modal === 'quests' && (
        <div
          className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quests-modal-title"
        >
          <div className="animate-panel-rise flex max-h-[88dvh] w-full max-w-xl flex-col rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-8">
            <div className="flex shrink-0 items-start justify-between gap-4">
              <div>
                <h2
                  id="quests-modal-title"
                  className="font-display text-2xl font-semibold text-[#F5ECE0]"
                >
                  Royal Quests
                </h2>
                <p className="mt-1 text-xs text-[#B9A58E]">
                  Linked milestones across Story halls, 3D City Builder, and the Conquest Map.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal('none')}
                aria-label="Close quests"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[#B9A58E] transition-colors hover:bg-[#2E221B] hover:text-[#F5ECE0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {quests.map((q) => {
                const canClaim = q.completed && !q.claimed;
                const blocked = q.target === 'conquest' && !canOpenConquest;
                return (
                  <div
                    key={q.id}
                    className={`rounded-md border p-3 ${
                      canClaim
                        ? 'border-[#F2C16B] bg-[#302014]'
                        : q.claimed
                          ? 'border-[#33261D] bg-[#18120E] opacity-70'
                          : 'border-[#47362A] bg-[#2A1F18]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-sm font-semibold text-[#F5ECE0]">{q.title}</p>
                      <span className="font-mono text-xs tabular-nums text-[#E9A045]">
                        {q.claimed ? 'Claimed' : q.progressText}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#B9A58E]">{q.description}</p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-[#140F0C]">
                      <div
                        className={`h-full ${
                          q.claimed ? 'bg-[#2E8B8B]' : canClaim ? 'bg-[#F2C16B]' : 'bg-[#D98A2B]'
                        } ${pctToWidthClass(q.claimed ? 100 : q.progressPct)}`}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#62E2DA]">{q.rewardText}</span>
                      {canClaim ? (
                        <button
                          type="button"
                          onClick={() => onClaimQuest(q.id)}
                          className="rounded bg-[#D98A2B] px-3 py-1 text-xs font-semibold text-[#140F0C] hover:bg-[#E9A045]"
                        >
                          Claim
                        </button>
                      ) : !q.claimed && !blocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            setModal('none');
                            onJumpQuest(q.target);
                          }}
                          className="rounded border border-[#5B4536] bg-[#221914] px-2.5 py-1 text-xs font-medium text-[#E5D8C7] hover:border-[#D98A2B]"
                        >
                          {q.targetLabel}
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
