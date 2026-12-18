import {
  Box,
  Gem,
  Heart,
  Hourglass,
  Map as MapIcon,
  Pause,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { SPELLS, STANCES } from '../game/skills';
import { formatTime } from '../game/storage';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  skillPoints: number;
  muted: boolean;
  showMiniMap: boolean;
  cameraMode?: 'side3d' | 'angled3d';
  onToggleCameraMode?: () => void;
  onToggleMiniMap: () => void;
  onToggleMute: () => void;
  onOpenSkills: () => void;
  onCycleStance: () => void;
  onCastSpell: () => void;
  onPause: () => void;
}

export function GameHud({
  hud,
  skillPoints,
  muted,
  showMiniMap,
  cameraMode = 'side3d',
  onToggleCameraMode,
  onToggleMiniMap,
  onToggleMute,
  onOpenSkills,
  onCycleStance,
  onCastSpell,
  onPause,
}: GameHudProps) {
  const stanceDef = STANCES[hud.stance] ?? STANCES.balanced;
  const spellDef = hud.spell ? SPELLS[hud.spell] : null;
  const spellOnCooldown = hud.spellCooldown > 0.05;
  const spellNoSand = spellDef ? hud.sandCharges < spellDef.sandCost : false;
  return (
    <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[#47362A] bg-[#221914] px-2.5 sm:gap-4 sm:px-5">
      {/* Left: Stage & Room */}
      <div className="flex min-w-0 items-center gap-1.5 text-xs sm:gap-2 sm:text-sm">
        <span className="font-display font-semibold text-[#F5ECE0] whitespace-nowrap shrink-0">
          Stage {hud.stageNumber}
        </span>
        {hud.ngPlus && (
          <span className="font-mono text-[11px] font-semibold text-[#E9A045] whitespace-nowrap shrink-0">
            NG+
          </span>
        )}
        <span className="hidden text-[#47362A] lg:inline" aria-hidden="true">
          ·
        </span>
        <span className="hidden truncate text-[#B9A58E] lg:inline">{hud.stageName}</span>
        <span className="text-[#47362A]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono text-xs text-[#B9A58E] tabular-nums whitespace-nowrap shrink-0">
          Room {hud.roomOrder}/{hud.roomCount}
        </span>
      </div>

      {/* Center: HP, Sand Charges, Stage Relics & Active Enemy */}
      <div className="flex items-center gap-3 overflow-x-auto sm:gap-4">
        <div
          className="flex items-center gap-1.5 shrink-0"
          role="status"
          aria-label={`Player health ${hud.hp} of ${hud.maxHp}`}
        >
          <div className="flex items-center gap-0.5 sm:gap-1">
            {Array.from({ length: hud.maxHp }).map((_, i) => {
              const filled = i < hud.hp;
              return (
                <Heart
                  key={i}
                  className={`h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform duration-150 ${
                    filled
                      ? 'fill-[#C93B3B] text-[#E66363]'
                      : 'fill-transparent text-[#5A4537]'
                  }`}
                  strokeWidth={2}
                />
              );
            })}
          </div>
          <span className="hidden font-mono text-xs font-medium text-[#F5ECE0] tabular-nums whitespace-nowrap shrink-0 sm:inline">
            {hud.hp}/{hud.maxHp}
          </span>
          {hud.hasAegis && (
            <span
              className="ml-1 inline-flex items-center gap-0.5 shrink-0"
              title={
                hud.aegisReady
                  ? 'Aegis ward ready (absorbs 1 hit)'
                  : `Aegis recharging (${Math.ceil(hud.aegisCooldown)}s)`
              }
              aria-label={
                hud.aegisReady
                  ? 'Aegis ward ready'
                  : `Aegis recharging, ${Math.ceil(hud.aegisCooldown)} seconds`
              }
            >
              <Shield
                className={`h-3.5 w-3.5 ${
                  hud.aegisReady
                    ? 'fill-[#2E8B8B]/45 text-[#62E2DA]'
                    : 'fill-transparent text-[#5A4537]'
                }`}
              />
              {!hud.aegisReady && (
                <span className="hidden font-mono text-[10px] text-[#8F7B67] tabular-nums sm:inline">
                  {Math.ceil(hud.aegisCooldown)}s
                </span>
              )}
            </span>
          )}
        </div>

        {/* Sands of Time Charges */}
        <div
          className="flex items-center gap-1.5 border-l border-[#47362A] pl-3 shrink-0"
          title="Sands of Time rewind charges (Hold Q)"
          aria-label={`Sands of Time ${hud.sandCharges} of ${hud.maxSandCharges}`}
        >
          <Hourglass
            className={`h-3.5 w-3.5 shrink-0 ${
              hud.rewinding ? 'text-[#F5ECE0]' : 'text-[#E9A045]'
            }`}
          />
          <div className="flex items-center gap-1">
            {Array.from({ length: hud.maxSandCharges }).map((_, i) => {
              const filled = i < hud.sandCharges;
              return (
                <span
                  key={i}
                  className={`h-2.5 w-2 rounded-[1px] border ${
                    filled
                      ? 'border-[#F2C16B] bg-[#D98A2B]'
                      : 'border-[#5A4537] bg-transparent'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Stage Relics */}
        <div
          className="hidden items-center gap-1.5 border-l border-[#47362A] pl-3 shrink-0 md:inline-flex"
          title="Palace relics found in this stage"
          aria-label={`Relics ${hud.stageRelicsFound} of ${hud.stageRelicsTotal}`}
        >
          <Gem className="h-3.5 w-3.5 text-[#E9A045]" />
          <span className="font-mono text-xs text-[#F5ECE0] tabular-nums whitespace-nowrap">
            {hud.stageRelicsFound}/{hud.stageRelicsTotal}
          </span>
        </div>

        {/* Transient Wind Gust Cue */}
        {hud.windState && hud.windState.phase !== 'calm' && (
          <div
            className={`inline-flex items-center gap-1 border-l border-[#47362A] pl-3 text-[11px] font-medium whitespace-nowrap shrink-0 ${
              hud.windState.phase === 'gust' ? 'text-[#62E2DA]' : 'text-[#D9A76A]'
            }`}
            aria-label={
              hud.windState.phase === 'gust'
                ? `Gale blowing ${hud.windState.dir > 0 ? 'right' : 'left'}`
                : `Wind building ${hud.windState.dir > 0 ? 'right' : 'left'}`
            }
          >
            <Wind className="h-3.5 w-3.5 shrink-0" />
            <span>
              {hud.windState.dir > 0 ? '→' : '←'}{' '}
              {hud.windState.phase === 'gust' ? 'Gale' : 'Building'}
            </span>
          </div>
        )}

        {/* Active Sword Stance switcher (shown once a second stance is unlocked) */}
        {hud.unlockedStanceCount > 1 && (
          <button
            type="button"
            onClick={onCycleStance}
            title={`Active stance: ${stanceDef.name}. Click or press I / Tab to cycle.`}
            aria-label={`Sword stance ${stanceDef.name}. Cycle stance`}
            className="hidden h-7 items-center gap-1.5 rounded border border-[#47362A] bg-[#2A1F18] px-2 text-[11px] font-medium text-[#F5ECE0] transition-colors hover:border-[#D98A2B] whitespace-nowrap shrink-0 sm:inline-flex"
          >
            <Swords className="h-3 w-3 text-[#E9A045]" />
            <span>{stanceDef.shortName}</span>
          </button>
        )}

        {/* Active Sands Magic spell trigger */}
        {spellDef && (
          <button
            type="button"
            onClick={onCastSpell}
            title={`${spellDef.name} (${spellDef.sandCost} Sand). Click or press U / V to cast.`}
            aria-label={`Cast ${spellDef.name}`}
            className={`hidden h-7 items-center gap-1.5 rounded border px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums sm:inline-flex ${
              spellOnCooldown || spellNoSand
                ? 'border-[#3A2B22] bg-[#1C1510] text-[#8F7B67]'
                : 'border-[#2E8B8B]/80 bg-[#1B2B2B] text-[#62E2DA] hover:border-[#62E2DA]'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>
              {spellOnCooldown ? `${hud.spellCooldown.toFixed(1)}s` : spellDef.shortName}
            </span>
          </button>
        )}

        {hud.activeEnemy && (
          <div className="hidden items-center gap-2.5 border-l border-[#47362A] pl-4 xl:flex shrink-0">
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-xs">
                <span
                  className={`font-medium whitespace-nowrap ${
                    hud.activeEnemy.isBoss ? 'text-[#E9A045]' : 'text-[#F5ECE0]'
                  }`}
                >
                  {hud.activeEnemy.name}
                  {hud.activeEnemy.isBoss && hud.activeEnemy.phase === 2 ? ' (Phase 2)' : ''}
                </span>
                {hud.activeEnemy.staggered && (
                  <span className="inline-flex items-center gap-1 font-medium text-[#62E2DA] whitespace-nowrap">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Staggered
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1">
                {Array.from({ length: hud.activeEnemy.maxHp }).map((_, i) => {
                  const filled = i < hud.activeEnemy!.hp;
                  return (
                    <span
                      key={i}
                      className={`h-2 ${hud.activeEnemy!.isBoss ? 'w-3.5' : 'w-4'} rounded-[1px] transition-colors duration-150 ${
                        filled
                          ? hud.activeEnemy!.isBoss
                            ? 'bg-[#D98A2B]'
                            : 'bg-[#C93B3B]'
                          : 'bg-[#3A2B22]'
                      }`}
                    />
                  );
                })}
                <span className="ml-1.5 font-mono text-[11px] text-[#B9A58E] tabular-nums">
                  {hud.activeEnemy.hp}/{hud.activeEnemy.maxHp}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Elapsed Timer & Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <span
          className="font-mono text-xs sm:text-sm font-medium text-[#F5ECE0] tabular-nums whitespace-nowrap"
          aria-label={`Elapsed time ${formatTime(hud.elapsedMs, true)}`}
        >
          {formatTime(hud.elapsedMs, true)}
        </span>
        <button
          type="button"
          onClick={onOpenSkills}
          aria-label={
            skillPoints > 0
              ? `Open skills, ${skillPoints} points available`
              : 'Open skills'
          }
          title="Prince's Skills (T)"
          className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums ${
            skillPoints > 0
              ? 'border-[#D98A2B] bg-[#36261B] text-[#E9A045] hover:bg-[#422E20]'
              : 'border-[#47362A] bg-[#2E221B] text-[#F5ECE0] hover:border-[#D98A2B] hover:text-[#E9A045]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Skills</span>
          {skillPoints > 0 && <span className="font-mono">{skillPoints}</span>}
        </button>
        {onToggleCameraMode && (
          <button
            type="button"
            onClick={onToggleCameraMode}
            aria-label={cameraMode === 'angled3d' ? 'Switch to flat 3D camera' : 'Switch to angled 3D camera'}
            aria-pressed={cameraMode === 'angled3d'}
            title="Toggle 3D camera angle (C / View)"
            className={`hidden h-9 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 sm:inline-flex ${
              cameraMode === 'angled3d'
                ? 'border-[#D98A2B] bg-[#36261B] text-[#E9A045]'
                : 'border-[#47362A] bg-[#2E221B] text-[#B9A58E] hover:border-[#D98A2B] hover:text-[#F5ECE0]'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{cameraMode === 'angled3d' ? 'Tilt' : '3D'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleMiniMap}
          aria-label={showMiniMap ? 'Hide mini-map' : 'Show mini-map'}
          aria-pressed={showMiniMap}
          title="Toggle mini-map (M)"
          className={`hidden h-9 w-9 items-center justify-center rounded-md border transition-colors duration-150 sm:inline-flex shrink-0 ${
            showMiniMap
              ? 'border-[#D98A2B] bg-[#36261B] text-[#E9A045]'
              : 'border-[#47362A] bg-[#2E221B] text-[#B9A58E] hover:border-[#D98A2B] hover:text-[#F5ECE0]'
          }`}
        >
          <MapIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#47362A] bg-[#2E221B] text-[#F5ECE0] transition-colors duration-150 hover:border-[#D98A2B] hover:text-[#E9A045] shrink-0"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onPause}
          aria-label="Pause game"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#47362A] bg-[#2E221B] px-2.5 text-xs font-medium text-[#F5ECE0] transition-colors duration-150 hover:border-[#D98A2B] hover:text-[#E9A045] whitespace-nowrap shrink-0 sm:px-3"
        >
          <Pause className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Pause</span>
        </button>
      </div>
    </header>
  );
}
