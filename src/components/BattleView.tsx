import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flag,
  Flame,
  Pause,
  Play,
  Shield,
  Sword,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { GameAudio } from '../game/audio';
import { BattleEngine } from '../game/battleEngine';
import { WEATHER_INFO } from '../game/codexData';
import { UNITS, UNIT_ORDER, cloneArmy, totalUnits } from '../game/conquestData';
import type {
  BattleConfig,
  BattleHudSnapshot,
  BattleOrder,
  BattleOutcome,
  UnitClass,
} from '../game/conquestTypes';
import { ROOM_H, ROOM_W } from '../game/types';

type BattleTouchKey = 'left' | 'right' | 'down' | 'jump' | 'slash' | 'parry' | 'dodge';

interface BattleViewProps {
  config: BattleConfig;
  audio: GameAudio;
  muted: boolean;
  touchVisible: boolean;
  onToggleMute: () => void;
  onBattleEnd: (outcome: BattleOutcome) => void;
}

const ORDERS: Array<{ id: BattleOrder; label: string }> = [
  { id: 'charge', label: 'Charge' },
  { id: 'hold', label: 'Hold' },
  { id: 'rally', label: 'Rally' },
];

function Bar({
  value,
  max,
  fill,
  track = '#2E221B',
  className = 'h-2 w-full',
}: {
  value: number;
  max: number;
  fill: string;
  track?: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      className={`overflow-hidden rounded-[1px] ${className}`}
      aria-hidden="true"
    >
      <rect width="100" height="8" fill={track} />
      <rect width={pct} height="8" fill={fill} />
    </svg>
  );
}

function DualMoraleBar({ player, enemy }: { player: number; enemy: number }) {
  const p = Math.max(0, player);
  const e = Math.max(0, enemy);
  const sum = Math.max(1, p + e);
  const pPct = Math.max(6, Math.min(94, (p / sum) * 100));
  return (
    <svg
      viewBox="0 0 100 6"
      preserveAspectRatio="none"
      className="h-1.5 w-full overflow-hidden rounded-[1px]"
      aria-hidden="true"
    >
      <rect width="100" height="6" fill="#C93B3B" />
      <rect width={pPct} height="6" fill="#D98A2B" />
      <rect x={pPct - 0.6} width="1.2" height="6" fill="#140F0C" />
    </svg>
  );
}

function BattlePad({
  label,
  control,
  onTouch,
  children,
  accent = 'neutral',
}: {
  label: string;
  control: BattleTouchKey;
  onTouch: (control: BattleTouchKey, active: boolean) => void;
  children: ReactNode;
  accent?: 'primary' | 'turquoise' | 'neutral';
}) {
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic capture error
    }
    onTouch(control, true);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onTouch(control, false);
  };
  const tone =
    accent === 'primary'
      ? 'border-[#D98A2B]/80 bg-[#D98A2B]/25 text-[#F5ECE0] active:bg-[#D98A2B]/55'
      : accent === 'turquoise'
        ? 'border-[#2E8B8B]/80 bg-[#2E8B8B]/25 text-[#F5ECE0] active:bg-[#2E8B8B]/55'
        : 'border-[#5B4536] bg-[#221914]/90 text-[#F5ECE0] active:bg-[#3A2B22]';
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={() => onTouch(control, false)}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex h-11 w-11 touch-none select-none flex-col items-center justify-center rounded-md border text-[9px] font-medium ${tone}`}
    >
      {children}
    </button>
  );
}

function initialBattleHud(config: BattleConfig): BattleHudSnapshot {
  return {
    kingdomName: config.kingdomName,
    isDefense: config.isDefense,
    weather: config.weather,
    kingHp: config.kingMaxHp,
    kingMaxHp: config.kingMaxHp,
    kingStamina: 100,
    kingMaxStamina: 100,
    kingDownTimer: 0,
    playerGateHp: config.playerGateHp,
    playerGateMaxHp: config.playerGateHp,
    enemyGateHp: config.enemyGateHp,
    enemyGateMaxHp: config.enemyGateHp,
    playerMorale: config.playerStartMorale,
    enemyMorale: config.enemyStartMorale,
    commanderActive: false,
    commanderName: config.commanderName,
    commanderHp: config.commanderHp,
    commanderMaxHp: config.commanderHp,
    order: 'charge',
    reserves: cloneArmy(config.playerArmy),
    cooldowns: { swordsman: 0, archer: 0, shieldbearer: 0, cavalry: 0, catapult: 0 },
    alliesAlive: 0,
    enemiesRemaining: totalUnits(config.enemyGarrison),
    rallyCooldown: 0,
    volleyCooldown: 3.5,
    volleyMaxCooldown: 14,
    elapsedSec: 0,
  };
}

export function BattleView({
  config,
  audio,
  muted,
  touchVisible,
  onToggleMute,
  onBattleEnd,
}: BattleViewProps) {
  const glRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const onEndRef = useRef(onBattleEnd);
  onEndRef.current = onBattleEnd;

  const [hud, setHud] = useState<BattleHudSnapshot>(() => initialBattleHud(config));
  const [paused, setPaused] = useState(false);
  const [confirmRetreat, setConfirmRetreat] = useState(false);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new BattleEngine(
      canvas,
      audio,
      config,
      {
        onHudUpdate: (snap) => setHud(snap),
        onBattleEnd: (outcome) => {
          engine.stop();
          onEndRef.current(outcome);
        },
      },
      glRef.current,
    );
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.stop();
      engineRef.current = null;
    };
  }, [audio, config]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        setConfirmRetreat(false);
        setPaused((p) => !p);
        return;
      }
      if (pausedRef.current) return;
      const handled = engineRef.current?.handleKeyDown(e.code);
      if (handled) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.code);
    };
    const onBlur = () => {
      engineRef.current?.clearInputs();
      setPaused(true);
    };
    const onVis = () => {
      if (document.hidden) onBlur();
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const handleTouch = useCallback((control: BattleTouchKey, active: boolean) => {
    engineRef.current?.setTouch(control, active);
  }, []);

  const handleDeploy = useCallback((cls: UnitClass) => {
    engineRef.current?.deployUnit(cls);
  }, []);

  const handleOrder = useCallback((order: BattleOrder) => {
    engineRef.current?.setOrder(order);
  }, []);

  const handleVolley = useCallback(() => {
    engineRef.current?.fireVolley();
  }, []);

  const handleRetreat = useCallback(() => {
    setPaused(false);
    setConfirmRetreat(false);
    engineRef.current?.retreat();
  }, []);

  const weatherInfo = WEATHER_INFO[hud.weather];
  const volleyCooling = hud.volleyCooldown > 0.05;

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#140F0C]">
      {/* Top Siege HUD */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2.5 border-b border-[#47362A] bg-[#221914] px-2.5 sm:gap-4 sm:px-5">
        {/* Player Gate & King */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="w-24 sm:w-36 shrink-0">
            <div className="flex items-baseline justify-between text-[10px] sm:text-[11px] tabular-nums">
              <span className="font-semibold text-[#E9A045] truncate">ABSaras Gate</span>
              <span className="font-mono text-[#F5ECE0] ml-1">
                {Math.max(0, Math.ceil(hud.playerGateHp))}
              </span>
            </div>
            <Bar
              value={hud.playerGateHp}
              max={hud.playerGateMaxHp}
              fill="#D98A2B"
              className="mt-1 h-2 w-full"
            />
          </div>

          <div className="hidden w-28 sm:block lg:w-36 shrink-0">
            <div className="flex items-baseline justify-between text-[11px] tabular-nums">
              <span className="text-[#F5ECE0]">
                {hud.kingDownTimer > 0
                  ? `Recovering ${hud.kingDownTimer.toFixed(1)}s`
                  : 'King'}
              </span>
              {hud.kingDownTimer <= 0 && (
                <span className="font-mono text-[#DFD1BF]">
                  {Math.max(0, Math.ceil(hud.kingHp))}/{hud.kingMaxHp}
                </span>
              )}
            </div>
            <Bar
              value={hud.kingDownTimer > 0 ? 0 : hud.kingHp}
              max={hud.kingMaxHp}
              fill="#C93B3B"
              className="mt-1 h-1.5 w-full"
            />
            <Bar
              value={hud.kingDownTimer > 0 ? 0 : hud.kingStamina}
              max={hud.kingMaxStamina}
              fill="#2E8B8B"
              track="#1A130F"
              className="mt-0.5 h-1.5 w-full"
            />
          </div>

          <span className="hidden font-mono text-[11px] text-[#B9A58E] tabular-nums whitespace-nowrap xl:inline">
            Allies {hud.alliesAlive} · Foes {hud.enemiesRemaining}
          </span>
        </div>

        {/* Center Morale Tug-of-War & Weather */}
        <div
          className="hidden w-32 shrink-0 flex-col items-center md:flex lg:w-40"
          title={`${weatherInfo.label}: ${weatherInfo.effect} · Morale ${Math.round(hud.playerMorale)} vs ${Math.round(hud.enemyMorale)}`}
        >
          <div className="flex w-full items-baseline justify-between gap-1 text-[10px] tabular-nums">
            <span className="font-mono font-semibold text-[#E9A045]">
              {Math.round(hud.playerMorale)}
            </span>
            <span className="truncate font-medium text-[#DFD1BF]">{weatherInfo.shortLabel}</span>
            <span className="font-mono font-semibold text-[#E66363]">
              {Math.round(hud.enemyMorale)}
            </span>
          </div>
          <div className="mt-1 w-full">
            <DualMoraleBar player={hud.playerMorale} enemy={hud.enemyMorale} />
          </div>
        </div>

        {/* Enemy Gate & Commander */}
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          {hud.commanderActive && (
            <div className="hidden w-32 md:block lg:w-40 shrink-0">
              <div className="flex items-baseline justify-between text-[11px] tabular-nums">
                <span className="truncate font-medium text-[#E9A045]">{hud.commanderName}</span>
                <span className="ml-1 font-mono text-[#F5ECE0]">
                  {Math.max(0, Math.ceil(hud.commanderHp))}
                </span>
              </div>
              <Bar
                value={hud.commanderHp}
                max={hud.commanderMaxHp}
                fill="#E9A045"
                className="mt-1 h-2 w-full"
              />
            </div>
          )}

          <div className="w-24 sm:w-36 shrink-0">
            <div className="flex items-baseline justify-between text-[10px] sm:text-[11px] tabular-nums">
              <span className="truncate font-semibold text-[#E66363]">
                {hud.isDefense ? 'Raid Camp' : hud.kingdomName}
              </span>
              <span className="ml-1 font-mono text-[#F5ECE0]">
                {Math.max(0, Math.ceil(hud.enemyGateHp))}
              </span>
            </div>
            <Bar
              value={hud.enemyGateHp}
              max={hud.enemyGateMaxHp}
              fill="#C93B3B"
              className="mt-1 h-2 w-full"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {confirmRetreat ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleRetreat}
                  className="h-9 rounded-md border border-[#C93B3B] bg-[#5A1E1E] px-2.5 text-xs font-semibold text-[#F5ECE0] hover:bg-[#742626] whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRetreat(false)}
                  className="h-9 rounded-md border border-[#47362A] bg-[#2E221B] px-2 text-xs text-[#B9A58E] hover:text-[#F5ECE0] whitespace-nowrap"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmRetreat(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#47362A] bg-[#2E221B] px-2.5 text-xs font-medium text-[#F5ECE0] transition-colors hover:border-[#E66363] whitespace-nowrap shrink-0"
              >
                <Flag className="h-3.5 w-3.5 text-[#E66363]" />
                <span className="hidden sm:inline">Retreat</span>
              </button>
            )}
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
              onClick={() => setPaused((p) => !p)}
              aria-label="Pause siege"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#47362A] bg-[#2E221B] text-[#F5ECE0] transition-colors hover:border-[#D98A2B] shrink-0"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main 16:9 Battlefield Canvas */}
      <main className="relative flex min-h-0 flex-1 items-center justify-center bg-[#0E0A08] p-1 sm:p-2">
        <div className="relative aspect-video max-h-full w-full max-w-full overflow-hidden rounded-[2px] border border-[#34261D] bg-[#140F0C] shadow-2xl">
          <div ref={glRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
          <canvas
            ref={canvasRef}
            width={ROOM_W}
            height={ROOM_H}
            className="pointer-events-none relative z-10 block h-full w-full"
            aria-label={`Siege battle against ${hud.kingdomName}`}
          />
        </div>
      </main>

      {/* Bottom Squad Deploy & Order Command Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#47362A] bg-[#221914] px-2.5 py-2 sm:flex-nowrap sm:px-5">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {UNIT_ORDER.map((cls) => {
            const def = UNITS[cls];
            const rem = hud.reserves[cls];
            const cd = hud.cooldowns[cls];
            const cooling = cd > 0.05;
            const disabled = rem <= 0 || cooling;
            return (
              <button
                key={cls}
                type="button"
                disabled={disabled}
                onClick={() => handleDeploy(cls)}
                className={`relative flex h-11 min-w-20 flex-col justify-center rounded-md border px-2.5 text-left transition-colors whitespace-nowrap shrink-0 sm:min-w-26 ${
                  disabled
                    ? 'cursor-not-allowed border-[#3A2B22] bg-[#1A130F] text-[#7C6856]'
                    : 'border-[#5B4536] bg-[#2E221B] text-[#F5ECE0] hover:border-[#D98A2B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium">
                    <span className="mr-1 font-mono text-[10px] text-[#B9A58E]">
                      {def.hotkey}
                    </span>
                    {def.shortName}
                  </span>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      rem > 0 ? 'text-[#E9A045]' : 'text-[#6E5948]'
                    }`}
                  >
                    {cooling ? `${cd.toFixed(1)}s` : rem}
                  </span>
                </div>
                {cooling && (
                  <Bar
                    value={def.deployCooldown - cd}
                    max={def.deployCooldown}
                    fill="#D98A2B"
                    track="#2A1F19"
                    className="mt-1 h-1 w-full"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Flaming Arrow Volley & 3-Way Order Segmented Control */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={volleyCooling}
            onClick={handleVolley}
            title="Rain flaming arrows from the ABSaras ramparts (Key V)"
            className={`flex h-11 min-w-22 flex-col justify-center rounded-md border px-2.5 text-left transition-colors whitespace-nowrap shrink-0 ${
              volleyCooling
                ? 'cursor-not-allowed border-[#3A2B22] bg-[#1A130F] text-[#7C6856]'
                : 'border-[#D98A2B] bg-[#3B2312] text-[#F5ECE0] hover:bg-[#4E2E17]'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold">
                <Flame
                  className={`h-3.5 w-3.5 ${volleyCooling ? 'text-[#7C6856]' : 'text-[#E9A045]'}`}
                />
                <span>Volley</span>
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[#E9A045]">
                {volleyCooling ? `${Math.ceil(hud.volleyCooldown)}s` : '[V]'}
              </span>
            </div>
            {volleyCooling && (
              <Bar
                value={hud.volleyMaxCooldown - hud.volleyCooldown}
                max={hud.volleyMaxCooldown}
                fill="#D98A2B"
                track="#2A1F19"
                className="mt-1 h-1 w-full"
              />
            )}
          </button>

          <span className="hidden font-mono text-[11px] text-[#B9A58E] xl:inline">Order [F]</span>
          <div className="inline-flex rounded-md border border-[#47362A] bg-[#1A130F] p-0.5">
            {ORDERS.map((o) => {
              const active = hud.order === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => handleOrder(o.id)}
                  className={`h-9 rounded px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? o.id === 'rally'
                        ? 'bg-[#2E8B8B] text-[#F5ECE0]'
                        : 'bg-[#D98A2B] text-[#140F0C]'
                      : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                  }`}
                >
                  {o.label}
                  {o.id === 'rally' && hud.rallyCooldown > 0.5
                    ? ` (${Math.ceil(hud.rallyCooldown)}s)`
                    : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Compact Touch Controls or Desktop Footer */}
      {touchVisible ? (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#34261D] bg-[#1A130F] px-2.5 py-2">
          <div className="flex items-center gap-1.5">
            <BattlePad label="Move left" control="left" onTouch={handleTouch}>
              <ArrowLeft className="h-4 w-4" />
              <span>Left</span>
            </BattlePad>
            <BattlePad label="Down" control="down" onTouch={handleTouch}>
              <ArrowDown className="h-4 w-4" />
              <span>Down</span>
            </BattlePad>
            <BattlePad label="Move right" control="right" onTouch={handleTouch}>
              <ArrowRight className="h-4 w-4" />
              <span>Right</span>
            </BattlePad>
          </div>
          <div className="flex items-center gap-1.5">
            <BattlePad label="Dodge roll" control="dodge" onTouch={handleTouch}>
              <Wind className="h-4 w-4" />
              <span>Roll</span>
            </BattlePad>
            <BattlePad label="Parry" control="parry" onTouch={handleTouch} accent="turquoise">
              <Shield className="h-4 w-4" />
              <span>Parry</span>
            </BattlePad>
            <BattlePad label="Slash" control="slash" onTouch={handleTouch} accent="primary">
              <Sword className="h-4 w-4" />
              <span>Slash</span>
            </BattlePad>
            <BattlePad label="Jump" control="jump" onTouch={handleTouch}>
              <ArrowUp className="h-4 w-4" />
              <span>Jump</span>
            </BattlePad>
          </div>
        </div>
      ) : (
        <footer className="flex h-8 shrink-0 items-center justify-between gap-4 border-t border-[#34261D] bg-[#1A130F] px-5 text-xs text-[#B9A58E]">
          <div className="flex items-center gap-2.5 overflow-x-auto whitespace-nowrap">
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">A/D</strong> Move
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">W / Space</strong> Jump
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#E9A045]">J</strong> Slash
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#62E2DA]">K</strong> Parry
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">L</strong> Roll
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">S+J</strong> Plunge
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#E9A045]">1–5</strong> Deploy
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#E9A045]">V</strong> Volley
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">F</strong> Cycle Order
            </span>
          </div>
          <span className="hidden text-[#8F7B67] whitespace-nowrap lg:inline">
            {hud.isDefense ? 'Raid Defense' : `Siege of ${hud.kingdomName}`}
          </span>
        </footer>
      )}

      {/* Siege Pause Overlay */}
      {paused && (
        <div
          className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/78 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="siege-pause-title"
        >
          <div className="animate-panel-rise w-full max-w-xs rounded-lg border border-[#47362A] bg-[#221914] p-6">
            <h2
              id="siege-pause-title"
              className="font-display text-xl font-semibold text-[#F5ECE0]"
            >
              Siege Paused
            </h2>
            <p className="mt-1 text-xs text-[#B9A58E]">{hud.kingdomName}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#D98A2B] px-4 py-2.5 text-sm font-semibold text-[#140F0C] hover:bg-[#E9A045]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Resume Battle</span>
              </button>
              <button
                type="button"
                onClick={handleRetreat}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#C93B3B]/70 bg-[#2E221B] px-4 py-2.5 text-sm font-medium text-[#F5ECE0] hover:border-[#E66363]"
              >
                <Flag className="h-4 w-4 text-[#E66363]" />
                <span>Retreat to War Map</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
