import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Footprints,
  Hand,
  Hourglass,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Wind,
} from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';

export type TouchAction =
  | 'left'
  | 'right'
  | 'careful'
  | 'down'
  | 'jump'
  | 'slash'
  | 'parry'
  | 'dodge'
  | 'rewind'
  | 'interact'
  | 'cast'
  | 'stance';

interface TouchControlsProps {
  onControl: (action: TouchAction, active: boolean) => void;
  hasSword: boolean;
  hasSpell?: boolean;
  canCycleStance?: boolean;
}

interface PadButtonProps {
  label: string;
  action: TouchAction;
  onControl: (action: TouchAction, active: boolean) => void;
  children: ReactNode;
  accent?: 'primary' | 'turquoise' | 'amber' | 'neutral';
  sizeClass?: string;
}

function PadButton({
  label,
  action,
  onControl,
  children,
  accent = 'neutral',
  sizeClass = 'h-12 w-12',
}: PadButtonProps) {
  const handleDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failure
    }
    onControl(action, true);
  };

  const handleUp = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onControl(action, false);
  };

  const tone =
    accent === 'primary'
      ? 'border-[#D98A2B]/80 bg-[#D98A2B]/25 text-[#F5ECE0] active:bg-[#D98A2B]/55'
      : accent === 'amber'
        ? 'border-[#E9A045]/75 bg-[#5C3A16]/55 text-[#F5ECE0] active:bg-[#D98A2B]/50'
        : accent === 'turquoise'
          ? 'border-[#2E8B8B]/80 bg-[#2E8B8B]/25 text-[#F5ECE0] active:bg-[#2E8B8B]/55'
          : 'border-[#5B4536] bg-[#221914]/90 text-[#F5ECE0] active:bg-[#3A2B22]';

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={handleDown}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={() => onControl(action, false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex touch-none select-none flex-col items-center justify-center rounded-lg border text-[10px] font-medium transition-colors duration-100 ${sizeClass} ${tone}`}
    >
      {children}
    </button>
  );
}

export function TouchControls({
  onControl,
  hasSword,
  hasSpell = false,
  canCycleStance = false,
}: TouchControlsProps) {
  return (
    <div
      className="flex shrink-0 touch-none items-center justify-between gap-2 border-t border-[#47362A] bg-[#1A130F] px-2.5 py-2 sm:px-5"
      aria-label="Touch controls"
    >
      {/* Left: Movement & Careful Step */}
      <div className="flex items-center gap-1.5">
        <PadButton label="Move left" action="left" onControl={onControl} sizeClass="h-12 w-12 sm:h-13 sm:w-13">
          <ArrowLeft className="h-5 w-5" />
          <span className="mt-0.5 leading-none">Left</span>
        </PadButton>
        <div className="flex flex-col gap-1">
          <PadButton label="Careful step" action="careful" onControl={onControl} sizeClass="h-11 w-11">
            <Footprints className="h-3.5 w-3.5" />
            <span className="mt-0.5 leading-none">Step</span>
          </PadButton>
          <PadButton label="Crouch or drop" action="down" onControl={onControl} sizeClass="h-11 w-11">
            <ArrowDown className="h-3.5 w-3.5" />
            <span className="mt-0.5 leading-none">Down</span>
          </PadButton>
        </div>
        <PadButton label="Move right" action="right" onControl={onControl} sizeClass="h-12 w-12 sm:h-13 sm:w-13">
          <ArrowRight className="h-5 w-5" />
          <span className="mt-0.5 leading-none">Right</span>
        </PadButton>
      </div>

      {/* Right: Rewind, Roll, Combat & Jump */}
      <div className="flex items-center gap-1.5">
        <div className="flex flex-col gap-1">
          <PadButton label="Rewind time" action="rewind" onControl={onControl} accent="amber" sizeClass="h-11 w-11">
            <Hourglass className="h-3.5 w-3.5" />
            <span className="mt-0.5 leading-none">Sand</span>
          </PadButton>
          <PadButton label="Use or drink" action="interact" onControl={onControl} sizeClass="h-11 w-11">
            <Hand className="h-3.5 w-3.5" />
            <span className="mt-0.5 leading-none">Use</span>
          </PadButton>
        </div>

        {(hasSpell || canCycleStance) && (
          <div className="flex flex-col gap-1">
            {hasSpell && (
              <PadButton
                label="Cast spell"
                action="cast"
                onControl={onControl}
                accent="turquoise"
                sizeClass="h-11 w-11"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="mt-0.5 leading-none">Cast</span>
              </PadButton>
            )}
            {canCycleStance && (
              <PadButton
                label="Cycle stance"
                action="stance"
                onControl={onControl}
                accent="amber"
                sizeClass="h-11 w-11"
              >
                <Swords className="h-3.5 w-3.5" />
                <span className="mt-0.5 leading-none">Form</span>
              </PadButton>
            )}
          </div>
        )}

        <PadButton label="Dodge roll" action="dodge" onControl={onControl} sizeClass="h-12 w-11 sm:w-12">
          <Wind className="h-4 w-4" />
          <span className="mt-0.5 leading-none">Roll</span>
        </PadButton>

        {hasSword && (
          <>
            <PadButton
              label="Parry"
              action="parry"
              onControl={onControl}
              accent="turquoise"
              sizeClass="h-12 w-11 sm:h-13 sm:w-13"
            >
              <Shield className="h-4 w-4" />
              <span className="mt-0.5 leading-none">Parry</span>
            </PadButton>
            <PadButton
              label="Slash"
              action="slash"
              onControl={onControl}
              accent="primary"
              sizeClass="h-12 w-12 sm:h-13 sm:w-13"
            >
              <Sword className="h-4 w-4" />
              <span className="mt-0.5 leading-none">Slash</span>
            </PadButton>
          </>
        )}

        <PadButton
          label="Jump or climb"
          action="jump"
          onControl={onControl}
          accent={hasSword ? 'neutral' : 'primary'}
          sizeClass="h-13 w-12 sm:h-14 sm:w-14"
        >
          <ArrowUp className="h-5 w-5" />
          <span className="mt-0.5 leading-none">Jump</span>
        </PadButton>
      </div>
    </div>
  );
}
