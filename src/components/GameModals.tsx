import {
  ArrowRight,
  BookOpen,
  Gamepad2,
  Map as MapIcon,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatTime } from '../game/storage';
import { ABSOLUTE_MAX_HP, type MedalTier, type RankGrade, type StageClearSummary } from '../game/types';

function formatMedal(medal: MedalTier): { label: string; color: string } {
  if (medal === 'gold') return { label: 'Gold', color: 'text-[#F2C16B]' };
  if (medal === 'silver') return { label: 'Silver', color: 'text-[#D6DDE5]' };
  if (medal === 'bronze') return { label: 'Bronze', color: 'text-[#D69260]' };
  return { label: 'None', color: 'text-[#8F7B67]' };
}

function rankColor(rank: RankGrade): string {
  if (rank === 'S') return 'text-[#F2C16B]';
  if (rank === 'A') return 'text-[#62E2DA]';
  if (rank === 'B') return 'text-[#E9A045]';
  return 'text-[#CBBBA7]';
}

interface PauseModalProps {
  stageNumber: number;
  stageName: string;
  ngPlus: boolean;
  muted: boolean;
  touchVisible: boolean;
  showMiniMap: boolean;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onRestartStage: () => void;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onToggleMiniMap: () => void;
  onOpenSkills?: () => void;
  skillPoints?: number;
  onOpenCodex?: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  stageNumber,
  stageName,
  ngPlus,
  muted,
  touchVisible,
  showMiniMap,
  onResume,
  onRestartCheckpoint,
  onRestartStage,
  onToggleMute,
  onToggleTouch,
  onToggleMiniMap,
  onOpenSkills,
  skillPoints = 0,
  onOpenCodex,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div
      className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="animate-panel-rise w-full max-w-sm rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-7">
        <p className="text-xs text-[#B9A58E]">
          Stage {stageNumber} · {stageName}
          {ngPlus ? ' · NG+' : ''}
        </p>
        <h2 id="pause-title" className="mt-1 font-display text-2xl font-semibold text-[#F5ECE0]">
          Paused
        </h2>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#D98A2B] px-4 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestartCheckpoint}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Restart Checkpoint</span>
          </button>

          <button
            type="button"
            onClick={onRestartStage}
            className="rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B]"
          >
            Restart Stage
          </button>

          {onOpenSkills && (
            <button
              type="button"
              onClick={onOpenSkills}
              className={`inline-flex items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors tabular-nums ${
                skillPoints > 0
                  ? 'border-[#D98A2B] bg-[#36261B] text-[#E9A045] hover:bg-[#422E20]'
                  : 'border-[#47362A] bg-[#2E221B] text-[#F5ECE0] hover:border-[#D98A2B]'
              }`}
            >
              <Sparkles className="h-4 w-4 text-[#E9A045]" />
              <span>
                Prince’s Skills{skillPoints > 0 ? ` · ${skillPoints} SP` : ''}
              </span>
            </button>
          )}

          {onOpenCodex && (
            <button
              type="button"
              onClick={onOpenCodex}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B]"
            >
              <BookOpen className="h-4 w-4 text-[#E9A045]" />
              <span>Royal Codex</span>
            </button>
          )}

          <div className="my-1 grid grid-cols-3 gap-2 border-y border-[#47362A] py-3">
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-[#47362A] bg-[#2A1F19] px-2 py-2 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTouch}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-[#47362A] bg-[#2A1F19] px-2 py-2 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span>{touchVisible ? 'Touch' : 'No Touch'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMiniMap}
              className="inline-flex items-center justify-center gap-1 rounded-md border border-[#47362A] bg-[#2A1F19] px-2 py-2 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>{showMiniMap ? 'Map On' : 'Map Off'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onMainMenu}
            className="rounded-md px-4 py-2 text-sm font-medium text-[#B9A58E] transition-colors hover:text-[#F5ECE0]"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface StageClearModalProps {
  summary: StageClearSummary;
  skillPoints?: number;
  onOpenSkills?: () => void;
  onNextStage: () => void;
  onReplayStage: () => void;
  onMainMenu: () => void;
}

export function StageClearModal({
  summary,
  skillPoints = 0,
  onOpenSkills,
  onNextStage,
  onReplayStage,
  onMainMenu,
}: StageClearModalProps) {
  const medalInfo = formatMedal(summary.medal);

  return (
    <div
      className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-clear-title"
    >
      <div className="animate-panel-rise w-full max-w-md rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#E9A045]">
              Stage {summary.stageNumber} Complete
              {summary.ngPlus ? ' · NG+' : ''}
              {summary.isNewBest ? ' · New Best Time' : ''}
            </p>
            <h2
              id="stage-clear-title"
              className="mt-1 font-display text-2xl font-semibold text-[#F5ECE0]"
            >
              {summary.stageName}
            </h2>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[11px] uppercase tracking-wider text-[#B9A58E]">Rank</p>
            <p className={`font-display text-4xl font-semibold leading-none ${rankColor(summary.rank)}`}>
              {summary.rank}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-4 border-y border-[#47362A] py-4 tabular-nums">
          <div>
            <dt className="text-xs text-[#B9A58E]">Time</dt>
            <dd className="mt-1 font-mono text-base font-semibold text-[#F5ECE0]">
              {formatTime(summary.stageElapsedMs, true)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#B9A58E]">Best</dt>
            <dd className="mt-1 font-mono text-base font-semibold text-[#D9A76A]">
              {formatTime(summary.bestMs, true)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#B9A58E]">Falls</dt>
            <dd className="mt-1 font-mono text-base font-semibold text-[#F5ECE0]">
              {summary.stageDeaths}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#B9A58E]">Medal</dt>
            <dd className={`mt-1 text-sm font-semibold ${medalInfo.color}`}>{medalInfo.label}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#B9A58E]">Relics</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-[#F5ECE0]">
              {summary.relicsFound}/{summary.relicsTotal}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#B9A58E]">War Treasury</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-[#E9A045]">
              +{summary.goldEarned}g
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-xs text-[#B9A58E] tabular-nums">
          {summary.xpEarned ? (
            <>
              Earned <span className="font-mono font-semibold text-[#62E2DA]">+{summary.xpEarned} XP</span>
              {(summary.overflowGold ?? 0) > 0 ? (
                <>
                  {' '}
                  <span className="font-mono font-semibold text-[#F2C16B]">
                    (+{summary.overflowGold}g overflow)
                  </span>
                </>
              ) : null}{' '}
              ·{' '}
            </>
          ) : null}
          Your maximum health ({summary.maxHp}/{ABSOLUTE_MAX_HP}) carries forward into Stage{' '}
          {summary.stageNumber + 1}.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap"
          >
            <span>Next Stage</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          {onOpenSkills && (
            <button
              type="button"
              onClick={onOpenSkills}
              className={`inline-flex items-center gap-1.5 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap tabular-nums ${
                skillPoints > 0
                  ? 'border-[#D98A2B] bg-[#36261B] text-[#E9A045] hover:bg-[#422E20]'
                  : 'border-[#47362A] bg-[#2E221B] text-[#F5ECE0] hover:border-[#D98A2B]'
              }`}
            >
              <Sparkles className="h-4 w-4 text-[#E9A045]" />
              <span>Skills{skillPoints > 0 ? ` · ${skillPoints}` : ''}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onReplayStage}
            className="rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap"
          >
            Replay
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="px-2 py-2 text-sm font-medium text-[#B9A58E] transition-colors hover:text-[#F5ECE0] whitespace-nowrap"
          >
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
