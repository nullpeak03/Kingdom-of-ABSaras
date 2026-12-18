import { ArrowRight, Check, ChevronDown, ChevronUp, ScrollText } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { QuestTargetMode, RoyalQuestStatus } from '../game/quests';

const WIDTH_STEPS = [
  'w-0',
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-full',
] as const;

export function pctToWidthClass(pct: number): string {
  const clamped = Math.max(0, Math.min(100, pct));
  const idx = Math.round(clamped / 5);
  return WIDTH_STEPS[idx] ?? 'w-0';
}

interface RoyalQuestTrackerProps {
  quests: RoyalQuestStatus[];
  currentMode?: QuestTargetMode;
  onClaim: (questId: string) => void;
  onJump: (mode: QuestTargetMode) => void;
  defaultOpen?: boolean;
  className?: string;
  conquestLocked?: boolean;
}

export function RoyalQuestTracker({
  quests,
  currentMode,
  onClaim,
  onJump,
  defaultOpen = false,
  className = '',
  conquestLocked = false,
}: RoyalQuestTrackerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [showAll, setShowAll] = useState(false);

  const claimableCount = useMemo(
    () => quests.filter((q) => q.completed && !q.claimed).length,
    [quests],
  );
  const claimedCount = useMemo(() => quests.filter((q) => q.claimed).length, [quests]);

  const ordered = useMemo(() => {
    const claimable = quests.filter((q) => q.completed && !q.claimed);
    const active = quests.filter((q) => !q.completed && !q.claimed);
    const done = quests.filter((q) => q.claimed);
    return [...claimable, ...active, ...done];
  }, [quests]);

  const visible = showAll ? ordered : ordered.slice(0, 3);

  return (
    <div className={`w-72 max-w-[calc(100vw-1.5rem)] ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded border px-3 py-1.5 text-left text-xs font-semibold shadow-md transition-colors ${
          claimableCount > 0
            ? 'border-[#F2C16B] bg-[#3B2616]/95 text-[#FFF2D6] hover:bg-[#4C311C]'
            : 'border-[#47362A] bg-[#221914]/95 text-[#E5D8C7] hover:border-[#D98A2B]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <ScrollText className="h-3.5 w-3.5 text-[#E9A045] shrink-0" />
          <span className="font-display">Royal Quests</span>
        </span>
        <span className="inline-flex items-center gap-2 font-mono text-[11px] tabular-nums whitespace-nowrap shrink-0">
          {claimableCount > 0 ? (
            <span className="rounded bg-[#D98A2B] px-1.5 py-0.5 text-[10px] font-bold text-[#140F0C]">
              {claimableCount} Ready
            </span>
          ) : (
            <span className="text-[#B9A58E]">
              {claimedCount}/{quests.length}
            </span>
          )}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open && (
        <div className="mt-1 rounded border border-[#47362A] bg-[#1E1612]/96 p-2 shadow-xl">
          <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
            {visible.map((q) => {
              const canClaim = q.completed && !q.claimed;
              const isCurrent = currentMode === q.target;
              const blocked = q.target === 'conquest' && conquestLocked;
              return (
                <div
                  key={q.id}
                  className={`rounded border p-2 ${
                    canClaim
                      ? 'border-[#E9A045] bg-[#302014]'
                      : q.claimed
                        ? 'border-[#33261D] bg-[#17110D] opacity-65'
                        : 'border-[#47362A] bg-[#281E18]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold leading-tight text-[#F5ECE0]">{q.title}</p>
                    <span
                      className={`font-mono text-[10px] tabular-nums whitespace-nowrap shrink-0 ${
                        q.claimed
                          ? 'text-[#62E2DA]'
                          : canClaim
                            ? 'text-[#F2C16B] font-semibold'
                            : 'text-[#B9A58E]'
                      }`}
                    >
                      {q.claimed ? 'Claimed' : q.progressText}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#B9A58E]">{q.description}</p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-[#140F0C]">
                    <div
                      className={`h-full transition-all ${
                        q.claimed
                          ? 'bg-[#2E8B8B]'
                          : canClaim
                            ? 'bg-[#F2C16B]'
                            : 'bg-[#D98A2B]'
                      } ${pctToWidthClass(q.claimed ? 100 : q.progressPct)}`}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="truncate font-mono text-[10px] text-[#62E2DA]">
                      {q.rewardText}
                    </span>
                    {canClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaim(q.id)}
                        className="inline-flex h-6 items-center gap-1 rounded bg-[#D98A2B] px-2 text-[10px] font-bold text-[#140F0C] hover:bg-[#E9A045] whitespace-nowrap shrink-0"
                      >
                        <Check className="h-3 w-3" />
                        <span>Claim</span>
                      </button>
                    ) : !q.claimed && !isCurrent && !blocked ? (
                      <button
                        type="button"
                        onClick={() => onJump(q.target)}
                        className="inline-flex h-6 items-center gap-1 rounded border border-[#5A4537] bg-[#221914] px-2 text-[10px] font-medium text-[#E5D8C7] hover:border-[#D98A2B] whitespace-nowrap shrink-0"
                      >
                        <span>{q.targetLabel}</span>
                        <ArrowRight className="h-2.5 w-2.5" />
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
          {ordered.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="mt-1.5 w-full rounded border border-[#3C2D23] bg-[#221914] py-1 text-center text-[11px] font-medium text-[#B9A58E] hover:border-[#8C6D4F] hover:text-[#F5ECE0]"
            >
              {showAll ? 'Show Fewer Quests' : `Show All Quests (${ordered.length})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
