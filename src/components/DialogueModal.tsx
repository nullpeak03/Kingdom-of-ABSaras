import { ArrowRight, Check, Lock } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  getAlignmentTitle,
  getAlignmentToneClass,
  type AlignmentTone,
  type DialogueChoiceDef,
  type DialogueEncounterDef,
  type PortraitKey,
} from '../game/dialogueData';

interface DialogueModalProps {
  encounter: DialogueEncounterDef;
  availableSand: number;
  alignment: number;
  onCommitChoice: (choice: DialogueChoiceDef) => void;
  onClose: () => void;
}

function toneLabel(tone: AlignmentTone): string {
  if (tone === 'merciful') return 'Merciful';
  if (tone === 'iron') return 'Iron';
  return 'Balanced';
}

function SpeakerPortrait({ portrait, speaker }: { portrait: PortraitKey; speaker: string }) {
  return (
    <svg
      viewBox="0 0 72 72"
      className="h-16 w-16 shrink-0 rounded-md border border-[#5B4536] bg-[#18110D] sm:h-[72px] sm:w-[72px]"
      role="img"
      aria-label={speaker}
    >
      <defs>
        <radialGradient id={`dlg-bg-${portrait}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#3B2B20" />
          <stop offset="100%" stopColor="#140E0A" />
        </radialGradient>
      </defs>
      <rect width="72" height="72" fill={`url(#dlg-bg-${portrait})`} />
      <rect x="4" y="4" width="64" height="64" rx="3" fill="none" stroke="#6B513E" strokeWidth="1" />

      {portrait === 'captain' && (
        <g>
          {/* Shoulders & bronze cuirass */}
          <path d="M12 66 C14 50 24 45 36 45 C48 45 58 50 60 66 Z" fill="#325E60" stroke="#1A120D" strokeWidth="1.5" />
          <path d="M22 48 L36 60 L50 48 L47 66 L25 66 Z" fill="#A6763E" />
          {/* Head & peaked bronze helm */}
          <ellipse cx="36" cy="34" rx="9" ry="10.5" fill="#C99A72" />
          <path d="M25 30 C25 18 31 12 36 9 C41 12 47 18 47 30 Z" fill="#8C6234" stroke="#E9A045" strokeWidth="1.2" />
          <rect x="24" y="28" width="24" height="3.5" rx="1" fill="#D99B43" />
          {/* Beard & scar */}
          <path d="M28 36 C28 43 32 46 36 46 C40 46 44 43 44 36 C41 39 31 39 28 36 Z" fill="#2E221B" />
          <line x1="39" y1="31" x2="42" y2="37" stroke="#8C3B2B" strokeWidth="1.2" />
          {/* Plume */}
          <path d="M36 9 C41 5 46 6 48 11 C43 10 39 11 36 13 Z" fill="#C93B3B" />
        </g>
      )}

      {portrait === 'astronomer' && (
        <g>
          {/* Indigo robe */}
          <path d="M11 66 C14 48 24 44 36 44 C48 44 58 48 61 66 Z" fill="#22354D" stroke="#140E0A" strokeWidth="1.5" />
          <path d="M29 45 L36 64 L43 45" fill="none" stroke="#E9A045" strokeWidth="1.5" />
          {/* Crescent astrolabe halo */}
          <circle cx="36" cy="24" r="16" fill="none" stroke="#62E2DA" strokeWidth="0.9" strokeOpacity="0.45" />
          {/* Head & scholar turban */}
          <ellipse cx="36" cy="33" rx="8.5" ry="10" fill="#CCA07A" />
          <ellipse cx="36" cy="22" rx="13" ry="8" fill="#E5D8C7" />
          <path d="M24 23 Q36 18 48 23" fill="none" stroke="#B9A58E" strokeWidth="1.4" />
          <circle cx="36" cy="21" r="2.2" fill="#62E2DA" />
          {/* Spectacles */}
          <circle cx="32.5" cy="33" r="2.4" fill="none" stroke="#E9A045" strokeWidth="1.2" />
          <circle cx="39.5" cy="33" r="2.4" fill="none" stroke="#E9A045" strokeWidth="1.2" />
          <line x1="34.9" y1="33" x2="37.1" y2="33" stroke="#E9A045" strokeWidth="1" />
          {/* Silver beard */}
          <path d="M28 37 C29 45 33 50 36 51 C39 50 43 45 44 37 C40 40 32 40 28 37 Z" fill="#D5CEC5" />
        </g>
      )}

      {portrait === 'courier' && (
        <g>
          {/* Ochre cloak */}
          <path d="M11 66 C13 49 23 45 36 45 C49 45 59 49 61 66 Z" fill="#8C5B2B" />
          <path d="M21 46 L50 66 L58 66 L29 45 Z" fill="#D9A74A" />
          {/* Head & keffiyeh scarf */}
          <path d="M21 44 L23 22 C24 14 48 14 49 22 L51 44 L44 47 L28 47 Z" fill="#C9A875" />
          <ellipse cx="36" cy="33" rx="8" ry="9" fill="#BA8B64" />
          <rect x="24" y="21" width="24" height="3" rx="1.2" fill="#3B2B20" />
          {/* Wind-wrap over chin */}
          <path d="M26 36 Q36 33 46 36 L44 45 Q36 47 28 45 Z" fill="#9E6E3B" />
          {/* Eyes */}
          <rect x="31" y="30.5" width="3" height="1.6" rx="0.6" fill="#1C140F" />
          <rect x="38" y="30.5" width="3" height="1.6" rx="0.6" fill="#1C140F" />
          {/* Dispatch tube */}
          <line x1="48" y1="42" x2="58" y2="62" stroke="#4A3222" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}

      {portrait === 'confessor' && (
        <g>
          {/* Ash cowl & robe */}
          <path d="M10 66 C14 44 22 39 36 39 C50 39 58 44 62 66 Z" fill="#2A2422" />
          <path d="M19 46 C20 20 27 11 36 10 C45 11 52 20 53 46 Z" fill="#3A312E" stroke="#6B513E" strokeWidth="1" />
          <ellipse cx="36" cy="32" rx="8.5" ry="11" fill="#120E0C" />
          {/* Subtle brass censer glow on hood */}
          <circle cx="33" cy="31" r="1.3" fill="#E87A64" />
          <circle cx="39" cy="31" r="1.3" fill="#E87A64" />
          {/* Smoking brass censer */}
          <ellipse cx="36" cy="56" rx="7" ry="4" fill="#A6763E" />
          <path d="M32 53 Q36 46 40 53" fill="none" stroke="#E87A64" strokeWidth="1.2" strokeOpacity="0.8" />
          <line x1="36" y1="44" x2="36" y2="52" stroke="#D9A74A" strokeWidth="1" />
        </g>
      )}

      {portrait === 'vizier' && (
        <g>
          {/* Crimson & obsidian mantle */}
          <path d="M10 66 C13 47 22 42 36 42 C50 42 59 47 62 66 Z" fill="#4D1A1D" />
          <path d="M22 43 L36 60 L50 43 L44 43 L36 53 L28 43 Z" fill="#D98A2B" />
          {/* Head & tall crimson turban */}
          <ellipse cx="36" cy="34" rx="8.5" ry="10" fill="#B88E6E" />
          <path d="M23 27 C22 15 30 10 36 10 C42 10 50 15 49 27 Z" fill="#7A1F24" stroke="#D98A2B" strokeWidth="1.1" />
          <polygon points="36,13 39,20 36,24 33,20" fill="#F2C16B" />
          {/* Sharp eyes & pointed beard */}
          <path d="M30 31 L34 32.5 M42 31 L38 32.5" stroke="#1E1410" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M29 38 L36 50 L43 38 C39 40 33 40 29 38 Z" fill="#1E1815" />
        </g>
      )}

      {portrait === 'herald' && (
        <g>
          {/* Royal ABSaras gold-trimmed coat */}
          <path d="M11 66 C14 48 24 44 36 44 C48 44 58 48 61 66 Z" fill="#1F4D52" />
          <path d="M26 45 L36 66 L46 45" fill="#D98A2B" />
          {/* Head & plumed court cap */}
          <ellipse cx="36" cy="33" rx="8.5" ry="10" fill="#CFA07A" />
          <path d="M25 27 C26 17 31 13 36 13 C41 13 46 17 47 27 Z" fill="#2E7A7E" stroke="#F2C16B" strokeWidth="1.2" />
          <path d="M36 13 C33 7 37 5 41 9" fill="none" stroke="#F5ECE0" strokeWidth="2.4" strokeLinecap="round" />
          {/* Mustache & trimmed beard */}
          <path d="M29 37 C30 43 33 45 36 45 C39 45 42 43 43 37 C40 39 32 39 29 37 Z" fill="#3B2B20" />
          <circle cx="32.8" cy="32" r="1.2" fill="#1E1410" />
          <circle cx="39.2" cy="32" r="1.2" fill="#1E1410" />
          {/* Scroll seal */}
          <rect x="47" y="50" width="10" height="12" rx="1.5" fill="#F2E4CE" />
          <circle cx="52" cy="57" r="2" fill="#C93B3B" />
        </g>
      )}
    </svg>
  );
}

export function DialogueModal({
  encounter,
  availableSand,
  alignment,
  onCommitChoice,
  onClose,
}: DialogueModalProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [chosen, setChosen] = useState<DialogueChoiceDef | null>(null);

  useEffect(() => {
    setLineIndex(0);
    setChosen(null);
  }, [encounter.id]);

  const atChoices = chosen === null && lineIndex >= encounter.lines.length - 1;
  const displayedAlignment = chosen
    ? Math.max(-100, Math.min(100, Math.round(alignment)))
    : alignment;

  const isChoiceDisabled = useCallback(
    (choice: DialogueChoiceDef) =>
      typeof choice.requiresSand === 'number' && availableSand < choice.requiresSand,
    [availableSand],
  );

  const handleSelectChoice = useCallback(
    (choice: DialogueChoiceDef) => {
      if (chosen || isChoiceDisabled(choice)) return;
      setChosen(choice);
      onCommitChoice(choice);
    },
    [chosen, isChoiceDisabled, onCommitChoice],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (chosen) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
        return;
      }

      if (!atChoices) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          setLineIndex((i) => Math.min(encounter.lines.length - 1, i + 1));
        }
        return;
      }

      if (e.code === 'Digit1' || e.code === 'Numpad1') {
        e.preventDefault();
        e.stopPropagation();
        handleSelectChoice(encounter.choices[0]);
      } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
        e.preventDefault();
        e.stopPropagation();
        handleSelectChoice(encounter.choices[1]);
      } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
        e.preventDefault();
        e.stopPropagation();
        handleSelectChoice(encounter.choices[2]);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [atChoices, chosen, encounter.choices, encounter.lines.length, handleSelectChoice, onClose]);

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center bg-[#0D0907]/84 p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialogue-speaker"
    >
      <div className="animate-panel-rise flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#47362A] bg-[#221914] shadow-2xl">
        {/* Speaker header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#47362A] bg-[#1C1410] px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex min-w-0 items-center gap-4">
            <SpeakerPortrait portrait={encounter.portrait} speaker={encounter.speaker} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#D98A2B]">{encounter.location}</p>
              <h2
                id="dialogue-speaker"
                className="mt-0.5 font-display text-2xl font-semibold text-[#F5ECE0] [text-wrap:balance]"
              >
                {encounter.speaker}
              </h2>
              <p className="mt-0.5 text-xs text-[#B9A58E]">{encounter.role}</p>
            </div>
          </div>

          <div className="hidden shrink-0 text-right sm:block">
            <p className="text-[11px] text-[#B9A58E]">Royal Alignment</p>
            <p
              className={`mt-0.5 text-xs font-semibold ${getAlignmentToneClass(displayedAlignment)}`}
            >
              {getAlignmentTitle(displayedAlignment)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#CBBBA7] tabular-nums">
              {displayedAlignment > 0 ? `+${displayedAlignment}` : displayedAlignment}
            </p>
          </div>
        </div>

        {/* Body & prose */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          {chosen ? (
            <div className="animate-fade-in space-y-5">
              <div className="flex items-start gap-2.5 border-b border-[#47362A]/80 pb-4">
                <Check className={`mt-0.5 h-4 w-4 shrink-0 ${getAlignmentToneClass(chosen.tone)}`} />
                <div>
                  <p className="text-xs font-medium text-[#B9A58E]">Decision Sealed</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#F5ECE0]">{chosen.label}</p>
                </div>
              </div>

              <p className="text-base leading-relaxed text-[#E5D8C7]">{chosen.outcomeLine}</p>

              <p className="border-t border-[#47362A]/80 pt-4 text-xs leading-relaxed text-[#D9A76A]">
                {chosen.hint}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {encounter.lines.slice(0, lineIndex + 1).map((line, idx) => (
                <p
                  key={idx}
                  className={`text-base leading-relaxed ${
                    idx === lineIndex ? 'text-[#F5ECE0]' : 'text-[#B9A58E]'
                  }`}
                >
                  {line}
                </p>
              ))}

              {atChoices && (
                <div className="mt-6 space-y-2.5 border-t border-[#47362A] pt-5">
                  <p className="text-xs font-medium text-[#B9A58E]">
                    Choose your answer (press 1, 2, or 3)
                  </p>
                  {encounter.choices.map((choice, idx) => {
                    const disabled = isChoiceDisabled(choice);
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSelectChoice(choice)}
                        className={`flex min-h-12 w-full flex-col items-start gap-1 rounded-md border px-4 py-3 text-left transition-colors duration-150 ${
                          disabled
                            ? 'cursor-not-allowed border-[#3A2B22] bg-[#1A130F] opacity-60'
                            : 'border-[#47362A] bg-[#2B2019] hover:border-[#D98A2B] hover:bg-[#35271E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98A2B]'
                        }`}
                      >
                        <div className="flex w-full items-baseline justify-between gap-3">
                          <span className="flex items-baseline gap-2.5 text-sm font-semibold text-[#F5ECE0]">
                            <span className="font-mono text-xs text-[#D98A2B] tabular-nums">
                              {idx + 1}.
                            </span>
                            <span>{choice.label}</span>
                          </span>
                          <span
                            className={`shrink-0 text-[11px] font-semibold whitespace-nowrap ${
                              disabled ? 'text-[#8F7B67]' : getAlignmentToneClass(choice.tone)
                            }`}
                          >
                            {toneLabel(choice.tone)}
                          </span>
                        </div>
                        <p className="pl-5 text-xs leading-snug text-[#B9A58E]">
                          {disabled ? (
                            <span className="inline-flex items-center gap-1.5 text-[#E87A64]">
                              <Lock className="h-3 w-3 shrink-0" />
                              <span>
                                Requires {choice.requiresSand} Sand charge
                                {choice.requiresSand === 1 ? '' : 's'}
                              </span>
                            </span>
                          ) : (
                            choice.hint
                          )}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[#47362A] bg-[#1C1410] px-5 py-3.5 sm:px-7">
          {chosen ? (
            <>
              <span className="text-xs text-[#B9A58E] tabular-nums">
                Alignment:{' '}
                <span className={`font-semibold ${getAlignmentToneClass(displayedAlignment)}`}>
                  {getAlignmentTitle(displayedAlignment)}
                </span>{' '}
                <span className="font-mono">
                  ({displayedAlignment > 0 ? `+${displayedAlignment}` : displayedAlignment})
                </span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap shrink-0"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          ) : atChoices ? (
            <span className="text-xs text-[#8F7B67]">
              Recorded in the Royal Codex chronicle once sealed.
            </span>
          ) : (
            <>
              <span className="font-mono text-xs text-[#8F7B67] tabular-nums">
                {lineIndex + 1} / {encounter.lines.length}
              </span>
              <button
                type="button"
                onClick={() => setLineIndex((i) => Math.min(encounter.lines.length - 1, i + 1))}
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap shrink-0"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
