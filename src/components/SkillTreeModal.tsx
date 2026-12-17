import { Check, Lock, RotateCcw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ARMOR_TIER_NAMES,
  BRANCH_META,
  BRANCH_ORDER,
  MAX_PLAYER_LEVEL,
  SKILL_NODES,
  SKILL_ORDER,
  SPELLS,
  STANCES,
  availableSkillPoints,
  canUnlockSkill,
  deriveSkillBonuses,
  getBranchSkills,
  getLevelProgress,
} from '../game/skills';
import type { MagicSpellId, PlayerProgression, SkillId, SwordStanceId } from '../game/types';

interface SkillTreeModalProps {
  progression: PlayerProgression;
  onUnlock: (id: SkillId) => void;
  onEquipStance: (stance: SwordStanceId) => void;
  onEquipSpell: (spell: MagicSpellId) => void;
  onResetSkills: () => void;
  onClose: () => void;
}

const ROMAN_TIER = ['', 'I', 'II', 'III', 'IV'] as const;

function SkillGlyph({ id, className = 'h-7 w-7' }: { id: SkillId; className?: string }) {
  switch (id) {
    case 'stance_zephyr':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M5 20C10 19 16 14 23 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M4 13.5C8.5 13 13 10.5 17 6.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M9.5 22C14 21.5 18.5 18.5 22.5 14"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.65"
          />
        </svg>
      );
    case 'stance_ironbreaker':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M14 4L22 7.5V14C22 18.8 18.5 22.4 14 24C9.5 22.4 6 18.8 6 14V7.5L14 4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M16.5 6L12 13L15.5 14.5L11.5 22"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'stance_lotus':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M14 5C16.8 9.2 16.8 14.8 14 19C11.2 14.8 11.2 9.2 14 5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M14 19C9.5 18.2 6.2 15.2 5 11C8.8 11 12 13.8 14 19Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M14 19C18.5 18.2 21.8 15.2 23 11C19.2 11 16 13.8 14 19Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M8 22.5H20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'stance_sovereign':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M6 12L9.5 7L14 10.5L18.5 7L22 12H6Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M14 12V24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M10.5 17H17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="14" cy="4.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'magic_ember':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M11 5.5C17 6.8 21.5 10.8 21.5 14C21.5 17.2 17 21.2 11 22.5C14.8 19.6 16.5 16.8 16.5 14C16.5 11.2 14.8 8.4 11 5.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 14H12.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            opacity="0.75"
          />
          <circle cx="8" cy="9.5" r="1.3" fill="currentColor" opacity="0.7" />
          <circle cx="8" cy="18.5" r="1.3" fill="currentColor" opacity="0.7" />
        </svg>
      );
    case 'magic_nova':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="3" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M14 5.5A8.5 8.5 0 0 1 22 11"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M22.5 14A8.5 8.5 0 0 1 17 22"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M14 22.5A8.5 8.5 0 0 1 6 17"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M5.5 14A8.5 8.5 0 0 1 11 6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'magic_chrono':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="9" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="14" cy="14" r="5" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
          <path
            d="M14 9V14L17.5 16"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'magic_reservoir':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path d="M8 5H20M8 23H20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M9.5 5C9.5 10.2 14 12.2 14 14C14 15.8 9.5 17.8 9.5 23"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M18.5 5C18.5 10.2 14 12.2 14 14C14 15.8 18.5 17.8 18.5 23"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path d="M11.5 20.5H16.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'armor_brigandine':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M5.5 15.5C5.5 9.8 10 6.5 16 6.5L22.5 10.5L20 19.5C15 20.5 9.5 19.5 5.5 15.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="11.5" cy="12" r="1.2" fill="currentColor" />
          <circle cx="16.5" cy="11.5" r="1.2" fill="currentColor" />
          <circle cx="14" cy="16" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'armor_lamellar':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M7 6L11 8L14 6L17 8L21 6L20 22H8L7 6Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M7.8 11.5H20.2M8 16H20M14 8V22" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />
        </svg>
      );
    case 'armor_aegis':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M14 4L21.5 8.2V19.8L14 24L6.5 19.8V8.2L14 4Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M14 9L18 14L14 19L10 14L14 9Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'armor_immortal':
      return (
        <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
          <path
            d="M5 18.5L7.5 10L11.5 13.5L14 7.5L16.5 13.5L20.5 10L23 18.5H5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M6.5 21.5H21.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="14" cy="15.5" r="1.5" fill="currentColor" />
        </svg>
      );
  }
}

export function SkillTreeModal({
  progression,
  onUnlock,
  onEquipStance,
  onEquipSpell,
  onResetSkills,
  onClose,
}: SkillTreeModalProps) {
  const [selectedId, setSelectedId] = useState<SkillId>(() => {
    const unlocked = new Set(progression.unlockedSkills);
    const firstAvailable = SKILL_ORDER.find(
      (id) => !unlocked.has(id) && canUnlockSkill(progression, id).ok,
    );
    return firstAvailable ?? 'stance_zephyr';
  });
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || (e.code === 'KeyT' && !e.repeat)) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const unlockedSet = new Set<SkillId>(progression.unlockedSkills);
  const avail = availableSkillPoints(progression);
  const progress = getLevelProgress(progression.xp);
  const bonuses = deriveSkillBonuses(progression);
  const selected = SKILL_NODES[selectedId];
  const selectedUnlocked = unlockedSet.has(selectedId);
  const unlockCheck = canUnlockSkill(progression, selectedId);
  const branchMeta = BRANCH_META[selected.branch];

  const isSelectedEquipped =
    (selected.unlocksStance && progression.equippedStance === selected.unlocksStance) ||
    (selected.unlocksSpell && progression.equippedSpell === selected.unlocksSpell);

  const barWidth = Math.max(progress.ratio > 0 ? 4 : 0, Math.round(progress.ratio * 180));

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#0D0907]/84 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-tree-title"
    >
      <div className="animate-panel-rise flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#47362A] bg-[#221914] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#47362A] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div>
              <h2
                id="skill-tree-title"
                className="font-display text-xl font-semibold text-[#F5ECE0] sm:text-2xl"
              >
                Prince’s Skills
              </h2>
              <p className="text-xs text-[#B9A58E]">
                Evolve sword stances, Sands magic, and royal armor
              </p>
            </div>

            <div className="flex items-center gap-3 border-l border-[#47362A] pl-4 tabular-nums">
              <div>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-mono font-semibold text-[#F5ECE0]">
                    Level {progress.level}/{MAX_PLAYER_LEVEL}
                  </span>
                  <span className="font-mono text-[11px] text-[#B9A58E]">
                    {progress.isMax
                      ? 'Mastery Reached'
                      : `${progress.inLevelXp}/${progress.spanXp} XP`}
                  </span>
                </div>
                <svg
                  viewBox="0 0 180 6"
                  className="mt-1.5 h-1.5 w-44"
                  role="img"
                  aria-label={`Experience progress ${Math.round(progress.ratio * 100)} percent`}
                >
                  <rect x="0" y="0" width="180" height="6" rx="1" fill="#35271E" />
                  <rect x="0" y="0" width={barWidth} height="6" rx="1" fill="#D98A2B" />
                </svg>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right tabular-nums">
              <p className="text-[11px] uppercase tracking-wider text-[#B9A58E]">Skill Points</p>
              <p
                className={`font-mono text-lg font-semibold leading-tight ${
                  avail > 0 ? 'text-[#E9A045]' : 'text-[#8F7B67]'
                }`}
              >
                {avail} Available
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close skill tree"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#47362A] bg-[#2E221B] text-[#F5ECE0] transition-colors hover:border-[#D98A2B] hover:text-[#E9A045]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Active Loadout Summary Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[#47362A] bg-[#1B1410] px-5 py-2.5 text-xs sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-[#8F7B67]">Stance</span>
              <span className="font-medium text-[#E9A045]">
                {STANCES[progression.equippedStance].name}
              </span>
              {progression.equippedStance !== 'balanced' && (
                <button
                  type="button"
                  onClick={() => onEquipStance('balanced')}
                  className="text-[11px] text-[#B9A58E] underline underline-offset-4 transition-colors hover:text-[#F5ECE0] whitespace-nowrap"
                >
                  Use Royal Guard
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#8F7B67]">Spell</span>
              <span className="font-medium text-[#62E2DA]">
                {progression.equippedSpell ? SPELLS[progression.equippedSpell].name : 'None'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#8F7B67]">Armor</span>
              <span className="font-medium text-[#E5C99B]">
                {ARMOR_TIER_NAMES[bonuses.armorTier]}
              </span>
            </div>
          </div>
          <span className="font-mono text-[#B9A58E] tabular-nums whitespace-nowrap">
            {progression.unlockedSkills.length}/{SKILL_ORDER.length} Unlocked
          </span>
        </div>

        {/* Main Two-Pane Content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {/* Left: 3-Branch Skill Tree */}
          <div className="min-w-0 flex-1 p-4 sm:p-6 lg:overflow-y-auto">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-4">
              {BRANCH_ORDER.map((branch) => {
                const meta = BRANCH_META[branch];
                const nodes = getBranchSkills(branch);
                return (
                  <section key={branch} aria-label={meta.label} className="flex flex-col">
                    <div className="mb-3 border-b border-[#3A2B22] pb-2">
                      <h3 className={`font-display text-sm font-semibold ${meta.accent}`}>
                        {meta.label}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#8F7B67]">{meta.subtitle}</p>
                    </div>

                    <div className="flex flex-col">
                      {nodes.map((node, idx) => {
                        const isUnlocked = unlockedSet.has(node.id);
                        const isSelected = selectedId === node.id;
                        const check = canUnlockSkill(progression, node.id);
                        const isEquipped =
                          (node.unlocksStance &&
                            progression.equippedStance === node.unlocksStance) ||
                          (node.unlocksSpell && progression.equippedSpell === node.unlocksSpell);
                        const prevUnlocked = idx > 0 && unlockedSet.has(nodes[idx - 1].id);

                        const statusLabel = isEquipped
                          ? 'Equipped'
                          : isUnlocked
                            ? 'Unlocked'
                            : check.ok
                              ? `${node.cost} SP`
                              : node.requires && !unlockedSet.has(node.requires)
                                ? 'Locked'
                                : `${node.cost} SP`;

                        const statusTone = isEquipped
                          ? branch === 'magic'
                            ? 'text-[#62E2DA]'
                            : 'text-[#F2C16B]'
                          : isUnlocked
                            ? 'text-[#DFD1BF]'
                            : check.ok
                              ? 'text-[#E9A045]'
                              : 'text-[#786554]';

                        const cardTone = isSelected
                          ? 'border-[#E9A045] bg-[#33241A]'
                          : isUnlocked
                            ? 'border-[#6D523A] bg-[#2A1F17] hover:border-[#C2863C]'
                            : check.ok
                              ? 'border-[#574231] bg-[#241A14] hover:border-[#D98A2B]'
                              : 'border-[#33261E] bg-[#1B1410] opacity-75 hover:opacity-95 hover:border-[#523E2F]';

                        const iconTone = isUnlocked
                          ? meta.accent
                          : check.ok
                            ? 'text-[#DFD1BF]'
                            : 'text-[#736050]';

                        return (
                          <div key={node.id} className="flex flex-col items-center">
                            {idx > 0 && (
                              <svg
                                viewBox="0 0 12 20"
                                className="h-5 w-3 shrink-0"
                                aria-hidden="true"
                              >
                                <line
                                  x1="6"
                                  y1="0"
                                  x2="6"
                                  y2="20"
                                  stroke={prevUnlocked ? meta.lineColor : '#47362A'}
                                  strokeWidth={prevUnlocked ? '2' : '1.5'}
                                />
                              </svg>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedId(node.id);
                                setConfirmReset(false);
                              }}
                              aria-pressed={isSelected}
                              className={`flex min-h-[60px] w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors duration-150 ${cardTone}`}
                            >
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#3E2F24] bg-[#17110D] ${iconTone}`}
                              >
                                <SkillGlyph id={node.id} className="h-6 w-6" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-xs font-semibold text-[#F5ECE0]">
                                    {node.name}
                                  </span>
                                  <span className="font-mono text-[10px] text-[#8F7B67] shrink-0">
                                    {ROMAN_TIER[node.tier]}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 font-mono text-[11px] font-medium tabular-nums ${statusTone}`}
                                  >
                                    {isUnlocked ? (
                                      <Check className="h-3 w-3" />
                                    ) : node.requires && !unlockedSet.has(node.requires) ? (
                                      <Lock className="h-3 w-3" />
                                    ) : null}
                                    <span>{statusLabel}</span>
                                  </span>
                                  {node.tier === 4 && (
                                    <span className="text-[10px] uppercase tracking-wider text-[#B9A58E]">
                                      Mastery
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>

          {/* Right: Skill Inspector Pane */}
          <aside
            aria-label="Selected skill details"
            className="flex shrink-0 flex-col justify-between border-t border-[#47362A] bg-[#1B1410] p-5 lg:w-84 lg:overflow-y-auto lg:border-l lg:border-t-0"
          >
            <div>
              <div className="flex items-start gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#47362A] bg-[#140F0C] ${branchMeta.accent}`}
                >
                  <SkillGlyph id={selected.id} className="h-7 w-7" />
                </div>
                <div className="min-w-0">
                  <p className={`text-[11px] font-medium ${branchMeta.accent}`}>
                    {branchMeta.label} · Tier {ROMAN_TIER[selected.tier]}
                  </p>
                  <h3 className="mt-0.5 font-display text-xl font-semibold leading-snug text-[#F5ECE0]">
                    {selected.name}
                  </h3>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#DFD1BF]">{selected.summary}</p>

              <div className="mt-4 border-t border-[#34261D] pt-4">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#B9A58E]">
                  Effects
                </h4>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#F5ECE0]">
                  {selected.effects.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className={`mt-0.5 shrink-0 ${branchMeta.accent}`} aria-hidden="true">
                        ◆
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-4 border-t border-[#34261D] pt-3.5 text-xs italic leading-relaxed text-[#B9A58E]">
                “{selected.lore}”
              </p>

              {selected.requires && !unlockedSet.has(selected.requires) && (
                <p className="mt-3 text-xs text-[#D9A76A]">
                  Requires: {SKILL_NODES[selected.requires].name}
                </p>
              )}
            </div>

            <div className="mt-6 space-y-3 border-t border-[#34261D] pt-4">
              {selectedUnlocked ? (
                selected.unlocksStance ? (
                  isSelectedEquipped ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#5C4530] bg-[#281E17] px-4 py-2.5 text-sm font-medium text-[#D9A76A]"
                    >
                      <Check className="h-4 w-4" />
                      <span>Stance Equipped</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEquipStance(selected.unlocksStance!)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#D98A2B] px-4 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045]"
                    >
                      Equip Stance
                    </button>
                  )
                ) : selected.unlocksSpell ? (
                  isSelectedEquipped ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#2E8B8B]/60 bg-[#1B2B2B] px-4 py-2.5 text-sm font-medium text-[#62E2DA]"
                    >
                      <Check className="h-4 w-4" />
                      <span>Spell Equipped</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEquipSpell(selected.unlocksSpell!)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#2E8B8B] px-4 py-2.5 text-sm font-semibold text-[#F5ECE0] transition-colors hover:bg-[#38A3A3]"
                    >
                      Equip Spell
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#47362A] bg-[#261C16] px-4 py-2.5 text-sm font-medium text-[#CBBBA7]"
                  >
                    <Check className="h-4 w-4 text-[#E9A045]" />
                    <span>Always Active</span>
                  </button>
                )
              ) : unlockCheck.ok ? (
                <button
                  type="button"
                  onClick={() => onUnlock(selected.id)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md bg-[#D98A2B] px-4 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] tabular-nums"
                >
                  Unlock Skill ({selected.cost} SP)
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-md border border-[#3B2C22] bg-[#16100C] px-4 py-2.5 text-sm font-medium text-[#8F7B67]"
                >
                  <Lock className="h-4 w-4" />
                  <span>{unlockCheck.reason ?? 'Unavailable'}</span>
                </button>
              )}

              <p className="text-center text-[11px] text-[#8F7B67]">
                Keys: I / Tab stance · U / V cast · O spell · T skills
              </p>

              {progression.unlockedSkills.length > 0 && (
                <div className="flex items-center justify-center pt-1">
                  {confirmReset ? (
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-[#E68A8A]">Refund all points?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onResetSkills();
                          setConfirmReset(false);
                        }}
                        className="font-semibold text-[#E66363] underline-offset-4 hover:underline"
                      >
                        Confirm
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
                      <span>Reset Skills</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
