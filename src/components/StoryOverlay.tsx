import { ArrowRight, Crown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ART_ASSETS } from '../game/assets';
import { ENDING_META, getAlignmentTitle, getAlignmentToneClass } from '../game/dialogueData';
import { RELIC_CATALOG } from '../game/relics';
import { formatTime } from '../game/storage';
import { ABSOLUTE_MAX_HP, type MedalTier, type RunCompleteSummary } from '../game/types';
import { PaintedBackdrop } from './PaintedBackdrop';

interface StorySlide {
  image: string;
  alt: string;
  heading: string;
  body: string;
}

const INTRO_SLIDES: StorySlide[] = [
  {
    image: ART_ASSETS.title,
    alt: 'A Persian prince standing on a torchlit balcony looking toward the grand sandstone citadel of ABSaras at dusk',
    heading: 'A Throne Betrayed',
    body: 'While the Sultan rode beyond the northern dunes, the Grand Vizier seized the citadel of ABSaras under cover of night and cast its lone defender into the sunken cisterns below.',
  },
  {
    image: ART_ASSETS.intro,
    alt: 'The captive princess beside an arched window while the Grand Vizier stands at the shadowed doorway',
    heading: 'The Upper Sanctum',
    body: 'Locked behind iron portcullises, swinging blades, and the palace guard, the princess waits in the highest tower. Climb the twelve halls of ABSaras and reclaim the crown before dawn.',
  },
];

const CONQUEST_INTRO_SLIDES: StorySlide[] = [
  {
    image: ART_ASSETS.conquestIntro,
    alt: 'A royal war council gathered around a candlelit parchment map of desert kingdoms',
    heading: 'The War Council',
    body: 'While the Grand Vizier held ABSaras hostage, eleven rival realms tightened their grip on the desert roads, coastal straits, and northern iron mines. With the crown restored, your generals await orders.',
  },
  {
    image: ART_ASSETS.conquestIntro,
    alt: 'Brass campaign markers laid across desert trade routes on a war table',
    heading: 'Unite the Realm',
    body: 'Raise swordsmen, archers, shieldbearers, Savaran cavalry, and siege catapults. Upgrade your citadel, fight beside your soldiers in live sieges, and bring every rival citadel under the banner of ABSaras.',
  },
];

function formatMedalLabel(medal: MedalTier): string {
  if (medal === 'gold') return 'Gold';
  if (medal === 'silver') return 'Silver';
  if (medal === 'bronze') return 'Bronze';
  return 'None';
}

interface StoryIntroProps {
  onComplete: () => void;
}

export function StoryIntro({ onComplete }: StoryIntroProps) {
  const [index, setIndex] = useState(0);
  const slide = INTRO_SLIDES[index];
  const isLast = index === INTRO_SLIDES.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (isLast) onComplete();
        else setIndex((i) => i + 1);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLast, onComplete]);

  return (
    <div className="relative flex h-dvh w-screen flex-col justify-end overflow-hidden bg-[#140F0C]">
      <PaintedBackdrop
        key={slide.image}
        src={slide.image}
        alt={slide.alt}
        scrimClassName="bg-gradient-to-t from-[#140F0C] via-[#140F0C]/65 to-[#140F0C]/20"
      />

      <div className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-10 pt-24 sm:px-10 sm:pb-14">
        <div key={index} className="animate-panel-rise max-w-2xl">
          <p className="text-xs font-medium text-[#D98A2B] tabular-nums">
            Part {index + 1} of {INTRO_SLIDES.length}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#F5ECE0] [text-wrap:balance] sm:text-4xl">
            {slide.heading}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#E5D8C7] sm:text-lg">{slide.body}</p>
        </div>

        <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#47362A]/80 pt-5">
          <button
            type="button"
            onClick={onComplete}
            className="text-sm font-medium text-[#B9A58E] transition-colors duration-150 hover:text-[#F5ECE0] whitespace-nowrap"
          >
            Skip
          </button>

          <button
            type="button"
            onClick={() => (isLast ? onComplete() : setIndex((i) => i + 1))}
            className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors duration-150 hover:bg-[#E9A045] whitespace-nowrap"
          >
            <span>{isLast ? 'Begin Climb' : 'Next'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface StoryEndingProps {
  summary: RunCompleteSummary;
  onOpenConquest: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function StoryEnding({
  summary,
  onOpenConquest,
  onPlayAgain,
  onMainMenu,
}: StoryEndingProps) {
  const [step, setStep] = useState<'slides' | 'summary'>('slides');
  const [index, setIndex] = useState(0);
  const ending = ENDING_META[summary.endingId ?? 'balanced'];
  const alignment = summary.alignment ?? 0;
  const unlockedEndingsCount = summary.unlockedEndingsCount ?? 1;
  const slide = ending.slides[index];
  const isLast = index === ending.slides.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (step !== 'slides') return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (isLast) setStep('summary');
        else setIndex((i) => i + 1);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        setStep('summary');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLast, step]);

  return (
    <div className="relative flex h-dvh w-screen flex-col justify-end overflow-hidden bg-[#140F0C]">
      <PaintedBackdrop
        src={ART_ASSETS.ending}
        alt="The prince and princess overlooking golden desert dunes at dawn"
        scrimClassName={
          step === 'summary'
            ? 'bg-gradient-to-t from-[#140F0C] via-[#140F0C]/80 to-[#140F0C]/50'
            : 'bg-gradient-to-t from-[#140F0C] via-[#140F0C]/60 to-[#140F0C]/15'
        }
      />

      {step === 'slides' ? (
        <div className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-10 pt-24 sm:px-10 sm:pb-14">
          <div key={index} className="animate-panel-rise max-w-2xl">
            <p className="text-xs font-medium text-[#E9A045] tabular-nums">
              {ending.epilogueTag} · {index + 1} of {ending.slides.length}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#F5ECE0] [text-wrap:balance] sm:text-4xl">
              {slide.heading}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#E5D8C7] sm:text-lg">
              {slide.text}
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#47362A]/80 pt-5">
            <button
              type="button"
              onClick={() => setStep('summary')}
              className="text-sm font-medium text-[#B9A58E] transition-colors duration-150 hover:text-[#F5ECE0] whitespace-nowrap"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => (isLast ? setStep('summary') : setIndex((i) => i + 1))}
              className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors duration-150 hover:bg-[#E9A045] whitespace-nowrap"
            >
              <span>{isLast ? 'View Summary' : 'Next'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex flex-1 items-center justify-center overflow-y-auto p-6">
          <div className="animate-panel-rise w-full max-w-lg rounded-lg border border-[#47362A] bg-[#221914]/95 p-7 sm:p-9">
            <p className="text-xs font-medium text-[#E9A045]">
              {ending.epilogueTag}
              {summary.isNewBestFullRun ? ' · New Best Full Run' : ''}
              {summary.ngPlus ? ' · New Game+' : ''}
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-semibold text-[#F5ECE0] [text-wrap:balance]">
              {ending.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#DFD1BF]">{ending.summary}</p>
            <p className="mt-2 text-xs text-[#B9A58E]">
              {summary.isFullRun
                ? 'You completed all twelve stages from the Sunken Cistern to the Dawn Sanctuary.'
                : 'You defeated the Grand Vizier and rescued the princess. Start from Stage 1 to record a full-run time.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
              <span className={`font-semibold ${getAlignmentToneClass(alignment)}`}>
                {getAlignmentTitle(alignment)} ({alignment > 0 ? `+${alignment}` : alignment})
              </span>
              <span className="text-[#B9A58E]">Endings unlocked: {unlockedEndingsCount}/3</span>
            </div>
            <p className="mt-1.5 text-xs text-[#D9A76A]">{ending.conquestBonusNote}</p>
            {summary.justUnlockedConquest && (
              <p className="mt-2 text-xs font-medium text-[#62E2DA]">
                Act II Unlocked: Royal Conquest and New Game+ are now available.
              </p>
            )}

            <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-4 border-y border-[#47362A] py-5 tabular-nums">
              <div>
                <dt className="text-xs text-[#B9A58E]">
                  {summary.isFullRun ? 'Total Time' : 'Stage Time'}
                </dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[#F5ECE0]">
                  {formatTime(summary.totalElapsedMs, true)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9A58E]">Falls</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[#F5ECE0]">
                  {summary.totalDeaths}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9A58E]">Max Health</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[#F5ECE0]">
                  {summary.maxHp}/{ABSOLUTE_MAX_HP}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9A58E]">Stage Rank</dt>
                <dd className="mt-1 font-display text-lg font-semibold text-[#F2C16B]">
                  {summary.rank}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9A58E]">Medal</dt>
                <dd className="mt-1 text-sm font-semibold text-[#F5ECE0]">
                  {formatMedalLabel(summary.medal)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9A58E]">Total Relics</dt>
                <dd className="mt-1 font-mono text-sm font-semibold text-[#E9A045]">
                  {summary.relicsTotalFound}/{RELIC_CATALOG.length}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B9A58E] tabular-nums">
              <span>
                Treasury reward:{' '}
                <span className="font-mono text-[#E9A045]">+{summary.goldEarned} Gold</span>
                {(summary.xpEarned ?? 0) > 0 && (
                  <>
                    {' · '}
                    <span className="font-mono text-[#62E2DA]">+{summary.xpEarned} XP</span>
                  </>
                )}
                {(summary.overflowGold ?? 0) > 0 && (
                  <>
                    {' · '}
                    <span className="font-mono text-[#F2C16B]">
                      +{summary.overflowGold}g overflow
                    </span>
                  </>
                )}
              </span>
              {summary.bestFullRunMs !== null && (
                <span>
                  Best full run:{' '}
                  <span className="font-mono text-[#F5ECE0]">
                    {formatTime(summary.bestFullRunMs, true)}
                  </span>
                </span>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenConquest}
                className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors duration-150 hover:bg-[#E9A045] whitespace-nowrap"
              >
                <Crown className="h-4 w-4" />
                <span>Begin Royal Conquest</span>
              </button>
              <button
                type="button"
                onClick={onPlayAgain}
                className="rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] transition-colors duration-150 hover:border-[#D98A2B] whitespace-nowrap"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onMainMenu}
                className="px-2 py-2 text-sm font-medium text-[#B9A58E] transition-colors duration-150 hover:text-[#F5ECE0] whitespace-nowrap"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ConquestIntroProps {
  onComplete: () => void;
}

export function ConquestIntro({ onComplete }: ConquestIntroProps) {
  const [index, setIndex] = useState(0);
  const slide = CONQUEST_INTRO_SLIDES[index];
  const isLast = index === CONQUEST_INTRO_SLIDES.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (isLast) onComplete();
        else setIndex((i) => i + 1);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLast, onComplete]);

  return (
    <div className="relative flex h-dvh w-screen flex-col justify-end overflow-hidden bg-[#140F0C]">
      <PaintedBackdrop
        src={slide.image}
        alt={slide.alt}
        scrimClassName="bg-gradient-to-t from-[#140F0C] via-[#140F0C]/68 to-[#140F0C]/25"
      />

      <div className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-10 pt-24 sm:px-10 sm:pb-14">
        <div key={index} className="animate-panel-rise max-w-2xl">
          <p className="text-xs font-medium text-[#E9A045] tabular-nums">
            Act II · Royal Conquest · {index + 1} of {CONQUEST_INTRO_SLIDES.length}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[#F5ECE0] [text-wrap:balance] sm:text-4xl">
            {slide.heading}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#E5D8C7] sm:text-lg">{slide.body}</p>
        </div>

        <div className="mt-8 flex items-center justify-between gap-4 border-t border-[#47362A]/80 pt-5">
          <button
            type="button"
            onClick={onComplete}
            className="text-sm font-medium text-[#B9A58E] transition-colors duration-150 hover:text-[#F5ECE0] whitespace-nowrap"
          >
            Skip
          </button>

          <button
            type="button"
            onClick={() => (isLast ? onComplete() : setIndex((i) => i + 1))}
            className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors duration-150 hover:bg-[#E9A045] whitespace-nowrap"
          >
            <span>{isLast ? 'Open War Map' : 'Next'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface ConquestEndingProps {
  cycle: number;
  turns: number;
  battlesWon: number;
  battlesLost: number;
  relicCount: number;
  onNextCycle: () => void;
  onMainMenu: () => void;
}

export function ConquestEnding({
  cycle,
  turns,
  battlesWon,
  battlesLost,
  relicCount,
  onNextCycle,
  onMainMenu,
}: ConquestEndingProps) {
  return (
    <div className="relative flex h-dvh w-screen flex-col justify-center overflow-hidden bg-[#140F0C]">
      <PaintedBackdrop
        src={ART_ASSETS.conquestVictory}
        alt="Royal banners of ABSaras raised across a unified sunlit desert empire"
        scrimClassName="bg-gradient-to-t from-[#140F0C] via-[#140F0C]/75 to-[#140F0C]/40"
      />

      <div className="relative z-10 mx-auto flex w-full max-w-lg items-center justify-center p-6">
        <div className="animate-panel-rise w-full rounded-lg border border-[#47362A] bg-[#221914]/95 p-7 sm:p-9">
          <p className="text-xs font-medium text-[#E9A045]">Realm United</p>
          <h1 className="mt-1.5 font-display text-3xl font-semibold text-[#F5ECE0] [text-wrap:balance]">
            Empire Cycle {cycle} Complete
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#DFD1BF]">
            Every rival citadel from the turquoise strait of Hormuz to the sovereign walls of
            Ctesiphon and Persepolis flies the banner of ABSaras. Advance to Empire Cycle {cycle + 1} with your
            standing army and upgraded citadel to face a stronger coalition (+350 Gold, +100 Iron).
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-4 border-y border-[#47362A] py-5 sm:grid-cols-4 tabular-nums">
            <div>
              <dt className="text-xs text-[#B9A58E]">Turns</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#F5ECE0]">{turns}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#B9A58E]">Victories</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#62E2DA]">{battlesWon}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#B9A58E]">Defeats</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#E66363]">{battlesLost}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#B9A58E]">Relics</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#E9A045]">
                {relicCount}/{RELIC_CATALOG.length}
              </dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onNextCycle}
              className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] whitespace-nowrap"
            >
              <Crown className="h-4 w-4" />
              <span>Start Empire Cycle {cycle + 1}</span>
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
