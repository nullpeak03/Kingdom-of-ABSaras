import { createEmptyBackdrops, loadBackdropImages, type BackdropKey } from './assets';
import { GameAudio } from './audio';
import { getStage } from './levels';
import { RELIC_BY_ID } from './relics';
import { renderGame, type RenderContextData } from './renderer';
import {
  PlatformerVoxelRenderer,
  drawPlatformerOverlay2D,
  type PlatformerCameraMode,
} from './voxel/platformerRenderer3d';
import { afterDraw } from './voxel/voxelCore';
import {
  SPELLS,
  STANCES,
  createDefaultProgression,
  deriveSkillBonuses,
  type DerivedSkillBonuses,
} from './skills';
import {
  ABSOLUTE_MAX_HP,
  CAREFUL_SPEED,
  COLS,
  DODGE_SPEED,
  DUEL_SPEED,
  FIXED_DT,
  GRAVITY,
  INITIAL_MAX_HP,
  JUMP_VY,
  LEAP_BOOST_SPEED,
  PLAYER_H,
  PLAYER_W,
  PLUNGE_VY,
  REWIND_MAX_FRAMES,
  ROOM_H,
  ROOM_W,
  ROWS,
  RUN_SPEED,
  TILE,
  roomKeyOf,
  type ArrowProjectile,
  type CheckpointState,
  type ChomperState,
  type CrackedWallState,
  type DialogueId,
  type DialogueTriggerState,
  type EmberVentState,
  type EmberWave,
  type EnemyAIState,
  type EnemyState,
  type EnemyTier,
  type Facing,
  type FallingKeystone,
  type FirePatch,
  type GateState,
  type HudSnapshot,
  type InputSnapshot,
  type LooseTileState,
  type MagicSpellId,
  type MirrorBeamState,
  type MovingPlatformState,
  type NaphthaFlask,
  type Particle,
  type PendulumState,
  type PickupState,
  type PlateState,
  type PlayerAction,
  type PlayerProgression,
  type PlayerState,
  type PushBlockState,
  type RoomDef,
  type SpikeState,
  type StageDef,
  type SwordStanceId,
} from './types';

interface CheckpointSnapshot {
  x: number;
  y: number;
  facing: Facing;
  rx: number;
  ry: number;
  baseMaxHp: number;
  sandCharges: number;
  hasSword: boolean;
  collectedPickups: Set<string>;
  litCheckpoints: Set<string>;
  permanentOpenGates: Set<string>;
  defeatedEnemies: Set<string>;
  brokenWalls: Set<string>;
}

interface RewindFrame {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  grounded: boolean;
  action: PlayerAction;
  hp: number;
  fallStartY: number;
  hasSword: boolean;
  rx: number;
  ry: number;
  enemies: Array<{
    id: string;
    x: number;
    y: number;
    hp: number;
    ai: EnemyAIState;
    facing: Facing;
    phase: 1 | 2;
    guardBrokenTimer: number;
  }>;
  pushBlocks: Array<{ id: string; x: number; y: number }>;
  loose: Array<{ key: string; status: LooseTileState['status']; wy: number; timer: number }>;
  gates: Array<{ id: string; openRatio: number; targetOpen: number; closeTimer: number }>;
  brokenWalls: string[];
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRelicCollected: (relicId: string) => void;
  onEnemyDefeated?: (tier: EnemyTier, stageIndex: number) => void;
  onPlayerFallenToEnemy?: (tier: EnemyTier) => void;
  onLoadoutChange?: (stance: SwordStanceId, spell: MagicSpellId | null) => void;
  onTriggerDialogue?: (id: DialogueId) => void;
  onStageClear: (
    stageIndex: number,
    stageElapsedMs: number,
    stageDeaths: number,
    hp: number,
    maxHp: number,
    relicsFound: number,
  ) => void;
  onRescueComplete: (
    stageElapsedMs: number,
    totalElapsedMs: number,
    stageDeaths: number,
    totalDeaths: number,
    maxHp: number,
    relicsFound: number,
  ) => void;
}

const ENEMY_CONFIG: Record<
  EnemyTier,
  {
    name: string;
    hp: number;
    w: number;
    h: number;
    speed: number;
    windup: number;
    recover: number;
    cooldown: number;
    blockChance: number;
    reach: number;
  }
> = {
  guard: {
    name: 'Dungeon Guard',
    hp: 3,
    w: 38,
    h: 96,
    speed: 112,
    windup: 0.56,
    recover: 0.52,
    cooldown: 0.95,
    blockChance: 0.25,
    reach: 84,
  },
  sentinel: {
    name: 'Palace Sentinel',
    hp: 4,
    w: 40,
    h: 100,
    speed: 128,
    windup: 0.48,
    recover: 0.44,
    cooldown: 0.8,
    blockChance: 0.52,
    reach: 88,
  },
  captain: {
    name: 'Royal Guard Captain',
    hp: 5,
    w: 42,
    h: 104,
    speed: 142,
    windup: 0.44,
    recover: 0.38,
    cooldown: 0.68,
    blockChance: 0.66,
    reach: 92,
  },
  archer: {
    name: 'Palace Archer',
    hp: 3,
    w: 36,
    h: 94,
    speed: 108,
    windup: 0.68,
    recover: 0.52,
    cooldown: 1.5,
    blockChance: 0.12,
    reach: 430,
  },
  shieldbearer: {
    name: 'Iron Shieldbearer',
    hp: 5,
    w: 44,
    h: 100,
    speed: 92,
    windup: 0.58,
    recover: 0.55,
    cooldown: 1.05,
    blockChance: 0.98,
    reach: 84,
  },
  assassin: {
    name: 'Garden Assassin',
    hp: 3,
    w: 34,
    h: 94,
    speed: 174,
    windup: 0.36,
    recover: 0.34,
    cooldown: 0.62,
    blockChance: 0.42,
    reach: 82,
  },
  juggernaut: {
    name: 'Qanat Juggernaut',
    hp: 7,
    w: 48,
    h: 110,
    speed: 104,
    windup: 0.62,
    recover: 0.58,
    cooldown: 1.05,
    blockChance: 0.14,
    reach: 98,
  },
  alchemist: {
    name: 'Sunfire Alchemist',
    hp: 6,
    w: 38,
    h: 98,
    speed: 120,
    windup: 0.52,
    recover: 0.48,
    cooldown: 1.35,
    blockChance: 0.2,
    reach: 96,
  },
  inquisitor: {
    name: 'Chain-Halberd Inquisitor',
    hp: 6,
    w: 42,
    h: 104,
    speed: 132,
    windup: 0.46,
    recover: 0.46,
    cooldown: 0.95,
    blockChance: 0.36,
    reach: 108,
  },
  immortal: {
    name: 'Twin-Scimitar Immortal',
    hp: 7,
    w: 40,
    h: 102,
    speed: 156,
    windup: 0.38,
    recover: 0.4,
    cooldown: 0.78,
    blockChance: 0.42,
    reach: 92,
  },
  warden: {
    name: 'The Brass Warden',
    hp: 8,
    w: 50,
    h: 116,
    speed: 116,
    windup: 0.58,
    recover: 0.52,
    cooldown: 0.88,
    blockChance: 0.62,
    reach: 108,
  },
  arbiter: {
    name: 'The Obsidian Arbiter',
    hp: 10,
    w: 54,
    h: 120,
    speed: 126,
    windup: 0.54,
    recover: 0.5,
    cooldown: 0.86,
    blockChance: 0.55,
    reach: 114,
  },
  vizier: {
    name: 'Grand Vizier',
    hp: 7,
    w: 44,
    h: 110,
    speed: 152,
    windup: 0.44,
    recover: 0.4,
    cooldown: 0.66,
    blockChance: 0.72,
    reach: 98,
  },
};

function isBossTier(tier: EnemyTier): boolean {
  return tier === 'vizier' || tier === 'warden' || tier === 'arbiter';
}

function isEliteHeavyTier(tier: EnemyTier): boolean {
  return (
    tier === 'juggernaut' ||
    tier === 'alchemist' ||
    tier === 'inquisitor' ||
    tier === 'immortal'
  );
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: GameAudio;
  private callbacks: EngineCallbacks;
  private backdrops: Record<BackdropKey, HTMLImageElement | null> = createEmptyBackdrops();

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private accumulator = 0;
  private running = false;
  private paused = false;

  private stage: StageDef = getStage(0);
  private roomMap = new Map<string, RoomDef>();
  private currentRoom: RoomDef = this.stage.rooms[0];
  private visitedRooms = new Set<string>();
  private ngPlus = false;
  private showMiniMap = true;
  private knownRelics = new Set<string>();

  private player!: PlayerState;
  private enemies: EnemyState[] = [];
  private looseTiles: LooseTileState[] = [];
  private looseByKey = new Map<string, LooseTileState>();
  private crackedWalls: CrackedWallState[] = [];
  private crackedByKey = new Map<string, CrackedWallState>();
  private spikes: SpikeState[] = [];
  private spikeByKey = new Map<string, SpikeState>();
  private chompers: ChomperState[] = [];
  private pendulums: PendulumState[] = [];
  private platforms: MovingPlatformState[] = [];
  private pushBlocks: PushBlockState[] = [];
  private gates: GateState[] = [];
  private gateById = new Map<string, GateState>();
  private plates: PlateState[] = [];
  private pickups: PickupState[] = [];
  private checkpoints: CheckpointState[] = [];
  private waves: EmberWave[] = [];
  private arrows: ArrowProjectile[] = [];
  private flasks: NaphthaFlask[] = [];
  private firePatches: FirePatch[] = [];
  private keystones: FallingKeystone[] = [];
  private mirrorBeams: MirrorBeamState[] = [];
  private emberVents: EmberVentState[] = [];
  private dialogueTriggers: DialogueTriggerState[] = [];
  private particles: Particle[] = [];
  private nextWaveId = 1;

  private completedDialogues = new Set<DialogueId>();
  private storyFlags = new Set<string>();
  private currentWindState: { dir: -1 | 1; phase: 'calm' | 'telegraph' | 'gust'; intensity: number } | null =
    null;
  private lastWindPhase: 'calm' | 'telegraph' | 'gust' = 'calm';
  private pendingVizierDialogueTimer = -1;

  private rewindBuffer: RewindFrame[] = [];
  private rewinding = false;
  private rewindAlpha = 0;
  private rewindSoundTimer = 0;
  private blockSlideSoundTimer = 0;

  private progression: PlayerProgression = createDefaultProgression();
  private bonuses: DerivedSkillBonuses = deriveSkillBonuses(this.progression);
  private chronoTimer = 0;
  private chronoAlpha = 0;
  private worldTime = 0;

  private checkpoint!: CheckpointSnapshot;
  private stageStartMaxHp = INITIAL_MAX_HP;
  private basePlayerMaxHp = INITIAL_MAX_HP;
  private bossTriggered = false;
  private stageFinished = false;

  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitStopTimer = 0;
  private simTime = 0;
  private stageElapsedMs = 0;
  private totalElapsedMs = 0;
  private stageDeaths = 0;
  private totalDeaths = 0;
  private stepSoundTimer = 0;
  private wallSlideSoundTimer = 0;
  private deathTimer = 0;
  private roomFade = 0;

  private toastText: string | null = null;
  private toastTimer = 0;
  private bannerTitle: string | null = null;
  private bannerTimer = 0;

  private hudEmitAccum = 0;
  private lastHudKey = '';

  // Live input state (keyboard + touch combined)
  private keysHeld = {
    left: false,
    right: false,
    up: false,
    down: false,
    careful: false,
    rewind: false,
  };
  private touchHeld = {
    left: false,
    right: false,
    up: false,
    down: false,
    careful: false,
    rewind: false,
  };
  private edgeQueue = {
    jumpPressed: false,
    slashPressed: false,
    parryPressed: false,
    dodgePressed: false,
    interactPressed: false,
    retryPressed: false,
    castPressed: false,
    cycleStancePressed: false,
    cycleSpellPressed: false,
  };

  private voxelRenderer: PlatformerVoxelRenderer | null = null;
  private cancelAfterDraw: (() => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    audio: GameAudio,
    callbacks: EngineCallbacks,
    webglContainer?: HTMLElement | null,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.audio = audio;
    this.callbacks = callbacks;

    if (webglContainer) {
      const vr = new PlatformerVoxelRenderer(webglContainer);
      if (vr.isReady()) {
        this.voxelRenderer = vr;
      } else {
        vr.dispose();
      }
    }

    if (typeof Image !== 'undefined' && !this.voxelRenderer) {
      loadBackdropImages((imgs) => {
        this.backdrops = imgs;
      });
    }

    this.loadStage(0, { carryMaxHp: INITIAL_MAX_HP, priorTotalMs: 0, priorTotalDeaths: 0 });
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrameTs = performance.now();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.cancelAfterDraw) {
      this.cancelAfterDraw();
      this.cancelAfterDraw = null;
    }
    if (this.voxelRenderer) {
      this.voxelRenderer.dispose();
      this.voxelRenderer = null;
    }
  }

  public setCameraMode(mode: PlatformerCameraMode): void {
    this.voxelRenderer?.setCameraMode(mode);
  }

  public getCameraMode(): PlatformerCameraMode {
    return this.voxelRenderer?.getCameraMode() ?? 'side3d';
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearAllInputs();
    } else {
      this.lastFrameTs = performance.now();
      this.accumulator = 0;
    }
  }

  public setShowMiniMap(show: boolean): void {
    this.showMiniMap = show;
  }

  public setCompletedDialogues(ids: Iterable<DialogueId>): void {
    this.completedDialogues = new Set(ids);
    for (const trig of this.dialogueTriggers) {
      trig.completed = this.completedDialogues.has(trig.id);
    }
    if (this.completedDialogues.has('dlg_vizier')) {
      this.pendingVizierDialogueTimer = -1;
    }
    this.lastHudKey = '';
  }

  public setStoryFlags(flags: Iterable<string>): void {
    this.storyFlags = new Set(flags);
  }

  public getPlayerSandCharges(): number {
    return this.player ? this.player.sandCharges : 0;
  }

  public applyDialogueEffect(opts: {
    sandDelta?: number;
    sandRefill?: boolean;
    healOne?: boolean;
  }): void {
    if (!this.player) return;
    if (typeof opts.sandDelta === 'number' && opts.sandDelta !== 0) {
      this.player.sandCharges = Math.max(
        0,
        Math.min(this.player.maxSandCharges, this.player.sandCharges + opts.sandDelta),
      );
    }
    if (opts.sandRefill) {
      this.player.sandCharges = this.player.maxSandCharges;
      this.spawnBurst(
        this.player.x + this.player.w / 2,
        this.player.y + 44,
        20,
        '#F2C16B',
        160,
        -150,
        true,
      );
    }
    if (opts.healOne && this.player.hp < this.player.maxHp) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
    }
    this.lastHudKey = '';
    this.emitHud();
  }

  public setProgression(prog: PlayerProgression): void {
    const prevAegis = this.bonuses.hasAegis;
    const prevBonusSand = this.bonuses.bonusMaxSand;
    this.progression = prog;
    this.bonuses = deriveSkillBonuses(prog);

    if (!this.player) return;

    const p = this.player;
    const prevMax = p.maxHp;
    const nextMax = Math.max(
      INITIAL_MAX_HP,
      Math.min(ABSOLUTE_MAX_HP, this.basePlayerMaxHp + this.bonuses.bonusMaxHp),
    );
    const hpDiff = nextMax - prevMax;
    p.maxHp = nextMax;
    if (hpDiff > 0) {
      p.hp = Math.min(p.maxHp, p.hp + hpDiff);
    } else if (hpDiff < 0) {
      p.hp = Math.min(p.maxHp, p.hp);
    }

    const sandDiff = this.bonuses.bonusMaxSand - prevBonusSand;
    const baseSand = this.ngPlus ? 2 : 3;
    p.maxSandCharges = baseSand + this.bonuses.bonusMaxSand;
    if (sandDiff > 0) {
      p.sandCharges = Math.min(p.maxSandCharges, p.sandCharges + sandDiff);
    } else {
      p.sandCharges = Math.min(p.maxSandCharges, p.sandCharges);
    }
    if (this.checkpoint) {
      this.checkpoint.sandCharges = p.maxSandCharges;
    }

    p.armorTier = this.bonuses.armorTier;
    p.stance = this.bonuses.unlockedStances.includes(prog.equippedStance)
      ? prog.equippedStance
      : 'balanced';
    p.spell =
      prog.equippedSpell && this.bonuses.unlockedSpells.includes(prog.equippedSpell)
        ? prog.equippedSpell
        : this.bonuses.unlockedSpells[0] ?? null;

    if (this.bonuses.hasAegis && !prevAegis) {
      p.aegisReady = true;
      p.aegisCooldown = 0;
    } else if (!this.bonuses.hasAegis) {
      p.aegisReady = false;
      p.aegisCooldown = 0;
    }

    if (this.bonuses.sandPassiveRegenSec === null) {
      p.sandRechargeTimer = 0;
    }

    this.lastHudKey = '';
    this.emitHud();
  }

  public cycleStance(): void {
    const list = this.bonuses.unlockedStances;
    if (!this.player || list.length <= 1 || this.player.action === 'dead') return;
    const idx = list.indexOf(this.player.stance);
    const next = list[(idx + 1) % list.length];
    this.player.stance = next;
    this.progression = { ...this.progression, equippedStance: next };
    this.audio.coinSpend();
    this.showToast(STANCES[next].name, 1.2);
    this.callbacks.onLoadoutChange?.(next, this.player.spell);
    this.lastHudKey = '';
    this.emitHud();
  }

  public cycleSpell(): void {
    const list = this.bonuses.unlockedSpells;
    if (!this.player || list.length <= 1 || this.player.action === 'dead') return;
    const idx = this.player.spell ? list.indexOf(this.player.spell) : -1;
    const next = list[(idx + 1) % list.length];
    this.player.spell = next;
    this.progression = { ...this.progression, equippedSpell: next };
    this.audio.coinSpend();
    this.showToast(SPELLS[next].name, 1.2);
    this.callbacks.onLoadoutChange?.(this.player.stance, next);
    this.lastHudKey = '';
    this.emitHud();
  }

  public castEquippedSpell(): boolean {
    const p = this.player;
    if (!p || p.action === 'dead' || this.stageFinished || !p.spell) return false;
    const def = SPELLS[p.spell];
    if (p.spellCooldown > 0) return false;
    if (p.sandCharges < def.sandCost) {
      this.showToast(`Needs ${def.sandCost} Sand charge`, 1.1);
      return false;
    }

    p.sandCharges -= def.sandCost;
    p.spellCooldown = def.cooldownSec;
    p.spellMaxCooldown = def.cooldownSec;

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h * 0.5;

    if (p.spell === 'ember_crescent') {
      this.waves.push({
        id: this.nextWaveId++,
        x: cx + p.facing * 26,
        y: p.y + p.h,
        vx: p.facing * 520,
        life: 0,
        maxLife: 1.6,
        fromPlayer: true,
        hitIds: new Set<string>(),
      });
      this.audio.emberWave();
      this.triggerShake(0.14, 3.5);
      this.spawnBurst(cx + p.facing * 22, p.y + p.h - 28, 16, '#F2C16B', 160, -140, true);
    } else if (p.spell === 'sand_nova') {
      const radius = 210;
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        const spd = 210 + (i % 3) * 55;
        this.particles.push({
          x: cx + Math.cos(ang) * 14,
          y: cy + Math.sin(ang) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.72,
          size: i % 2 === 0 ? 4.5 : 3.5,
          color: i % 2 === 0 ? '#62E2DA' : '#F2C16B',
          alpha: 0.95,
          life: 0,
          maxLife: 0.42,
          gravity: 40,
          glow: true,
        });
      }
      this.audio.plungeSlam();
      this.triggerShake(0.28, 6);
      this.breakCrackedWallsInBox(cx - radius, cx + radius, cy - 110, cy + 90);
      for (const e of this.enemies) {
        if (e.ai === 'dead') continue;
        const dist = Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy);
        if (dist <= radius) {
          if (e.tier === 'shieldbearer' && e.guardBrokenTimer <= 0) {
            e.guardBrokenTimer = 2.4;
            this.audio.shieldBreak();
          }
          const dir = e.x + e.w / 2 >= cx ? 1 : -1;
          this.damageEnemy(e, 1, dir * 260, true);
          if (e.hp > 0 && e.ai !== 'phase_shift') {
            e.ai = 'staggered';
            e.stateTimer = 0;
            e.stateDuration = 1.4;
          }
        }
      }
      for (const ar of this.arrows) {
        if (!ar.fromPlayer && Math.hypot(ar.x - cx, ar.y - cy) <= radius + 10) {
          ar.fromPlayer = true;
          ar.vx = -ar.vx * 1.25;
          ar.vy = -30;
          this.audio.arrowDeflect();
          this.spawnBurst(ar.x, ar.y, 10, '#62E2DA', 150, -100, true);
        }
      }
    } else if (p.spell === 'chrono_veil') {
      this.chronoTimer = 4.0;
      this.audio.rewindTick();
      this.spawnBurst(cx, cy, 22, '#9ED8F5', 220, -120, true);
      this.showToast('Chrono Veil', 1.2);
    }

    this.lastHudKey = '';
    this.emitHud();
    return true;
  }

  public clearAllInputs(): void {
    this.keysHeld = { left: false, right: false, up: false, down: false, careful: false, rewind: false };
    this.touchHeld = { left: false, right: false, up: false, down: false, careful: false, rewind: false };
    this.edgeQueue = {
      jumpPressed: false,
      slashPressed: false,
      parryPressed: false,
      dodgePressed: false,
      interactPressed: false,
      retryPressed: false,
      castPressed: false,
      cycleStancePressed: false,
      cycleSpellPressed: false,
    };
  }

  public handleKeyDown(code: string): boolean {
    this.audio.unlock();
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.keysHeld.left = true;
        return true;
      case 'ArrowRight':
      case 'KeyD':
        this.keysHeld.right = true;
        return true;
      case 'ArrowUp':
      case 'KeyW':
        if (!this.keysHeld.up) this.edgeQueue.jumpPressed = true;
        this.keysHeld.up = true;
        return true;
      case 'Space':
        this.edgeQueue.jumpPressed = true;
        this.edgeQueue.retryPressed = true;
        return true;
      case 'ArrowDown':
      case 'KeyS':
        if (!this.keysHeld.down) this.edgeQueue.interactPressed = true;
        this.keysHeld.down = true;
        return true;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keysHeld.careful = true;
        return true;
      case 'KeyJ':
      case 'KeyZ':
      case 'KeyF':
        this.edgeQueue.slashPressed = true;
        return true;
      case 'KeyK':
      case 'KeyX':
        this.edgeQueue.parryPressed = true;
        return true;
      case 'KeyL':
      case 'KeyC':
        this.edgeQueue.dodgePressed = true;
        return true;
      case 'KeyQ':
        this.keysHeld.rewind = true;
        return true;
      case 'KeyE':
        this.edgeQueue.interactPressed = true;
        return true;
      case 'KeyR':
        this.edgeQueue.retryPressed = true;
        return true;
      case 'KeyI':
      case 'Tab':
        this.edgeQueue.cycleStancePressed = true;
        return true;
      case 'KeyU':
      case 'KeyV':
        this.edgeQueue.castPressed = true;
        return true;
      case 'KeyO':
        this.edgeQueue.cycleSpellPressed = true;
        return true;
      default:
        return false;
    }
  }

  public handleKeyUp(code: string): void {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.keysHeld.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.keysHeld.right = false;
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.keysHeld.up = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.keysHeld.down = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.keysHeld.careful = false;
        break;
      case 'KeyQ':
        this.keysHeld.rewind = false;
        break;
    }
  }

  public setTouchControl(
    control:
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
      | 'stance'
      | 'spell',
    active: boolean,
  ): void {
    this.audio.unlock();
    if (control === 'left' || control === 'right' || control === 'careful' || control === 'rewind') {
      this.touchHeld[control] = active;
    } else if (control === 'down') {
      if (active && !this.touchHeld.down) this.edgeQueue.interactPressed = true;
      this.touchHeld.down = active;
    } else if (control === 'jump') {
      if (active) {
        this.edgeQueue.jumpPressed = true;
        this.edgeQueue.retryPressed = true;
      }
      this.touchHeld.up = active;
    } else if (control === 'slash' && active) {
      this.edgeQueue.slashPressed = true;
    } else if (control === 'parry' && active) {
      this.edgeQueue.parryPressed = true;
    } else if (control === 'dodge' && active) {
      this.edgeQueue.dodgePressed = true;
    } else if (control === 'interact' && active) {
      this.edgeQueue.interactPressed = true;
    } else if (control === 'cast' && active) {
      this.edgeQueue.castPressed = true;
    } else if (control === 'stance' && active) {
      this.edgeQueue.cycleStancePressed = true;
    } else if (control === 'spell' && active) {
      this.edgeQueue.cycleSpellPressed = true;
    }
  }

  public loadStage(
    stageIndex: number,
    opts: {
      carryMaxHp: number;
      priorTotalMs: number;
      priorTotalDeaths: number;
      ngPlus?: boolean;
      collectedRelics?: string[];
    },
  ): void {
    this.stage = getStage(stageIndex);
    this.ngPlus = Boolean(opts.ngPlus);
    if (opts.collectedRelics) {
      this.knownRelics = new Set(opts.collectedRelics);
    }
    this.audio.setMood(this.stage.mood);

    this.roomMap.clear();
    for (const r of this.stage.rooms) {
      this.roomMap.set(roomKeyOf(r.rx, r.ry), r);
    }

    this.stageElapsedMs = 0;
    this.totalElapsedMs = opts.priorTotalMs;
    this.stageDeaths = 0;
    this.totalDeaths = opts.priorTotalDeaths;
    this.stageFinished = false;
    this.bossTriggered = false;
    this.deathTimer = 0;
    this.wallSlideSoundTimer = 0;
    this.hitStopTimer = 0;
    this.shakeTimer = 0;
    this.simTime = 0;
    this.worldTime = 0;
    this.chronoTimer = 0;
    this.chronoAlpha = 0;
    this.waves = [];
    this.arrows = [];
    this.flasks = [];
    this.firePatches = [];
    this.keystones = [];
    this.particles = [];
    this.currentWindState = null;
    this.lastWindPhase = 'calm';
    this.pendingVizierDialogueTimer = -1;
    this.rewindBuffer = [];
    this.rewinding = false;
    this.rewindAlpha = 0;
    this.visitedRooms.clear();
    this.roomFade = 0.85;

    const baseMaxHp = Math.max(INITIAL_MAX_HP, Math.min(ABSOLUTE_MAX_HP, opts.carryMaxHp));
    this.stageStartMaxHp = baseMaxHp;
    this.basePlayerMaxHp = baseMaxHp;
    const maxHp = Math.max(
      INITIAL_MAX_HP,
      Math.min(ABSOLUTE_MAX_HP, baseMaxHp + this.bonuses.bonusMaxHp),
    );

    const preCollected = new Set<string>();
    for (const room of this.stage.rooms) {
      for (const pk of room.pickups ?? []) {
        if (pk.kind === 'relic' && pk.relicId && this.knownRelics.has(pk.relicId)) {
          preCollected.add(pk.id);
        }
      }
    }

    this.buildStageEntities(preCollected, new Set(), new Set(), new Set(), new Set());

    const sp = this.stage.spawn;
    const spawnX = sp.rx * ROOM_W + sp.col * TILE + (TILE - PLAYER_W) / 2;
    const spawnY = sp.ry * ROOM_H + (sp.row + 1) * TILE - PLAYER_H;

    this.player = this.createPlayer(spawnX, spawnY, maxHp, this.stage.startsArmed);
    this.currentRoom = this.roomMap.get(roomKeyOf(sp.rx, sp.ry)) ?? this.stage.rooms[0];
    this.visitedRooms.add(roomKeyOf(this.currentRoom.rx, this.currentRoom.ry));
    this.camX = this.currentRoom.rx * ROOM_W;
    this.camY = this.currentRoom.ry * ROOM_H;

    for (const cp of this.checkpoints) {
      if (Math.hypot(cp.wx + TILE / 2 - (spawnX + PLAYER_W / 2), cp.wy - spawnY) < 120) {
        cp.lit = true;
      }
    }

    this.checkpoint = this.captureCheckpoint();
    const prefix = this.ngPlus ? 'NG+ · ' : '';
    this.showBanner(`${prefix}Stage ${this.stage.number} · ${this.stage.name}`, 2.6);
    this.toastText = null;
    this.toastTimer = 0;
    this.clearAllInputs();
    this.lastHudKey = '';
    this.emitHud();
  }

  public restartFromCheckpoint(): void {
    if (this.stageFinished) return;
    this.respawnAtCheckpoint(false);
    this.showToast('Returned to checkpoint', 1.8);
  }

  public restartStage(): void {
    const priorTotalMs = Math.max(0, this.totalElapsedMs - this.stageElapsedMs);
    const priorTotalDeaths = Math.max(0, this.totalDeaths - this.stageDeaths);
    this.loadStage(this.stage.index, {
      carryMaxHp: this.stageStartMaxHp,
      priorTotalMs,
      priorTotalDeaths,
      ngPlus: this.ngPlus,
    });
  }

  private createPlayer(x: number, y: number, maxHp: number, hasSword: boolean): PlayerState {
    const sashPoints = Array.from({ length: 6 }, (_, i) => ({
      x: x + PLAYER_W / 2 - i * 5,
      y: y + PLAYER_H - 44,
    }));
    const maxSand = (this.ngPlus ? 2 : 3) + this.bonuses.bonusMaxSand;
    const stance = this.bonuses.unlockedStances.includes(this.progression.equippedStance)
      ? this.progression.equippedStance
      : 'balanced';
    const spell =
      this.progression.equippedSpell &&
      this.bonuses.unlockedSpells.includes(this.progression.equippedSpell)
        ? this.progression.equippedSpell
        : this.bonuses.unlockedSpells[0] ?? null;
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      w: PLAYER_W,
      h: PLAYER_H,
      facing: 1,
      grounded: false,
      action: 'idle',
      actionTimer: 0,
      animTime: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      ledgeIgnoreTimer: 0,
      ledgeTargetX: 0,
      ledgeTargetY: 0,
      ledgeStartX: 0,
      ledgeStartY: 0,
      fallStartY: y,
      hp: maxHp,
      maxHp,
      sandCharges: maxSand,
      maxSandCharges: maxSand,
      sandRechargeTimer: 0,
      hasSword,
      inDuel: false,
      invulnTimer: 0,
      dodgeCooldown: 0,
      plungeStartY: y,
      slashHitIds: new Set(),
      slashCooldown: 0,
      parryCooldown: 0,
      parrySuccessTimer: 0,
      wallDir: 0,
      wallCoyoteTimer: 0,
      lastWallDir: 0,
      lastWallJumpDir: 0,
      wallJumpLockTimer: 0,
      wallSlideTime: 0,
      wallStictionTimer: 0,
      wallImpactNormal: 0,
      wallFrictionPower: 0,
      wallJumpCount: 0,
      pushingDir: 0,
      stance,
      spell,
      armorTier: this.bonuses.armorTier,
      spellCooldown: 0,
      spellMaxCooldown: 0,
      aegisReady: this.bonuses.hasAegis,
      aegisCooldown: 0,
      sashPoints,
    };
  }

  private buildStageEntities(
    collectedPickups: Set<string>,
    litCheckpoints: Set<string>,
    permanentOpenGates: Set<string>,
    defeatedEnemies: Set<string>,
    brokenWalls: Set<string>,
  ): void {
    this.enemies = [];
    this.looseTiles = [];
    this.looseByKey.clear();
    this.crackedWalls = [];
    this.crackedByKey.clear();
    this.spikes = [];
    this.spikeByKey.clear();
    this.chompers = [];
    this.pendulums = [];
    this.platforms = [];
    this.pushBlocks = [];
    this.gates = [];
    this.gateById.clear();
    this.plates = [];
    this.pickups = [];
    this.checkpoints = [];
    this.mirrorBeams = [];
    this.emberVents = [];
    this.dialogueTriggers = [];

    for (const room of this.stage.rooms) {
      const ox = room.rx * ROOM_W;
      const oy = room.ry * ROOM_H;
      const rKey = roomKeyOf(room.rx, room.ry);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = room.grid[r][c];
          if (ch === 'L') {
            const key = `${rKey}:${c},${r}`;
            const lt: LooseTileState = {
              key,
              rx: room.rx,
              ry: room.ry,
              col: c,
              row: r,
              wx: ox + c * TILE,
              wy: oy + r * TILE,
              vy: 0,
              status: 'intact',
              timer: 0,
            };
            this.looseTiles.push(lt);
            this.looseByKey.set(key, lt);
          } else if (ch === 'C') {
            const key = `${rKey}:${c},${r}`;
            const cw: CrackedWallState = {
              key,
              rx: room.rx,
              ry: room.ry,
              col: c,
              row: r,
              wx: ox + c * TILE,
              wy: oy + r * TILE,
              broken: brokenWalls.has(key),
            };
            this.crackedWalls.push(cw);
            this.crackedByKey.set(key, cw);
          } else if (ch === '^') {
            const key = `${rKey}:${c},${r}`;
            const sp: SpikeState = {
              key,
              wx: ox + c * TILE,
              wy: oy + r * TILE,
              extension: 0,
              holdTimer: 0,
            };
            this.spikes.push(sp);
            this.spikeByKey.set(key, sp);
          }
        }
      }

      if (room.chompers) {
        room.chompers.forEach((def, idx) => {
          this.chompers.push({
            id: `${rKey}:ch:${idx}`,
            wx: ox + def.col * TILE,
            wy: oy + def.row * TILE,
            phaseOffset: def.phaseOffset,
            cycleTime: def.phaseOffset % 2.1,
            closeness: 0,
            telegraph: 0,
            dangerous: false,
            slammedThisCycle: false,
            clickedThisCycle: false,
          });
        });
      }

      if (room.pendulums) {
        for (const def of room.pendulums) {
          const pivotX = ox + def.col * TILE + TILE / 2;
          const pivotY = oy + def.row * TILE;
          const length = def.lengthTiles * TILE;
          const angle = def.maxAngle * Math.sin(def.phaseOffset);
          this.pendulums.push({
            id: def.id,
            pivotX,
            pivotY,
            length,
            maxAngle: def.maxAngle,
            speed: def.speed,
            phaseOffset: def.phaseOffset,
            angle,
            bobX: pivotX + Math.sin(angle) * length,
            bobY: pivotY + Math.cos(angle) * length,
            lastSign: Math.sign(angle),
          });
        }
      }

      if (room.platforms) {
        for (const def of room.platforms) {
          const sx = ox + def.startCol * TILE;
          const sy = oy + def.startRow * TILE;
          const ex = ox + def.endCol * TILE;
          const ey = oy + def.endRow * TILE;
          this.platforms.push({
            id: def.id,
            startX: sx,
            startY: sy,
            endX: ex,
            endY: ey,
            w: def.widthTiles * TILE,
            h: 28,
            x: sx,
            y: sy,
            dx: 0,
            dy: 0,
            cycleSeconds: def.cycleSeconds,
            phaseOffset: def.phaseOffset ?? 0,
          });
        }
      }

      if (room.pushBlocks) {
        for (const def of room.pushBlocks) {
          const size = 64;
          this.pushBlocks.push({
            id: def.id,
            x: ox + def.col * TILE + (TILE - size) / 2,
            y: oy + (def.row + 1) * TILE - size,
            w: size,
            h: size,
            vx: 0,
            vy: 0,
            grounded: true,
          });
        }
      }

      if (room.gates) {
        for (const def of room.gates) {
          const isOpen =
            permanentOpenGates.has(def.id) || (Boolean(def.startsOpen) && !this.bossTriggered);
          const g: GateState = {
            id: def.id,
            roomKey: rKey,
            wx: ox + def.col * TILE,
            bottomY: oy + (def.bottomRow + 1) * TILE,
            height: TILE * 2,
            openRatio: isOpen ? 1 : 0,
            targetOpen: isOpen ? 1 : 0,
            timedSeconds: def.timedSeconds,
            closeTimer: 0,
            color: def.color,
            bossSeal: Boolean(def.bossSeal),
            startsOpen: Boolean(def.startsOpen),
            counterweight: Boolean(def.counterweight),
          };
          this.gates.push(g);
          this.gateById.set(g.id, g);
        }
      }

      if (room.plates) {
        for (const def of room.plates) {
          this.plates.push({
            id: def.id,
            wx: ox + def.col * TILE,
            wy: oy + def.row * TILE,
            gateId: def.gateId,
            color: def.color,
            depressed: 0,
            wasPressed: false,
            counterweight: Boolean(def.counterweight),
          });
        }
      }

      if (room.pickups) {
        for (const def of room.pickups) {
          const already =
            collectedPickups.has(def.id) ||
            (def.kind === 'relic' && Boolean(def.relicId && this.knownRelics.has(def.relicId)));
          this.pickups.push({
            id: def.id,
            kind: def.kind,
            wx: ox + def.col * TILE,
            wy: oy + def.row * TILE,
            collected: already,
            relicId: def.relicId,
          });
        }
      }

      if (room.checkpoints) {
        for (const def of room.checkpoints) {
          this.checkpoints.push({
            id: def.id,
            rx: room.rx,
            ry: room.ry,
            wx: ox + def.col * TILE,
            wy: oy + def.row * TILE,
            lit: litCheckpoints.has(def.id),
          });
        }
      }

      if (room.mirrorBeams) {
        for (const def of room.mirrorBeams) {
          const dir = def.dir ?? 1;
          const len = def.lengthTiles * TILE;
          const thick = 18;
          if (def.axis === 'vertical') {
            const cx = ox + def.col * TILE + TILE / 2;
            const y0 = oy + def.row * TILE;
            const y1 = y0 + dir * len;
            this.mirrorBeams.push({
              id: def.id,
              roomKey: rKey,
              axis: 'vertical',
              x: cx - thick / 2,
              y: Math.min(y0, y1),
              w: thick,
              h: Math.abs(y1 - y0),
              emitterX: cx,
              emitterY: y0,
              endX: cx,
              endY: y1,
              periodSec: def.periodSec ?? 3.6,
              activeSec: def.activeSec ?? 1.4,
              telegraphSec: def.telegraphSec ?? 0.75,
              phaseOffset: def.phaseOffset ?? 0,
              linkedGateId: def.linkedGateId,
              phase: 'off',
              intensity: 0,
            });
          } else {
            const cy = oy + def.row * TILE + TILE / 2;
            const x0 = ox + def.col * TILE;
            const x1 = x0 + dir * len;
            this.mirrorBeams.push({
              id: def.id,
              roomKey: rKey,
              axis: 'horizontal',
              x: Math.min(x0, x1),
              y: cy - thick / 2,
              w: Math.abs(x1 - x0),
              h: thick,
              emitterX: x0,
              emitterY: cy,
              endX: x1,
              endY: cy,
              periodSec: def.periodSec ?? 3.6,
              activeSec: def.activeSec ?? 1.4,
              telegraphSec: def.telegraphSec ?? 0.75,
              phaseOffset: def.phaseOffset ?? 0,
              linkedGateId: def.linkedGateId,
              phase: 'off',
              intensity: 0,
            });
          }
        }
      }

      if (room.emberVents) {
        for (const def of room.emberVents) {
          this.emberVents.push({
            id: def.id,
            roomKey: rKey,
            wx: ox + def.col * TILE,
            wy: oy + def.row * TILE,
            height: (def.heightTiles ?? 3) * TILE,
            periodSec: def.periodSec ?? 4.2,
            telegraphSec: def.telegraphSec ?? 1.0,
            eruptSec: def.eruptSec ?? 1.4,
            phaseOffset: def.phaseOffset ?? 0,
            phase: 'dormant',
            intensity: 0,
          });
        }
      }

      if (room.dialogueTriggers) {
        for (const def of room.dialogueTriggers) {
          this.dialogueTriggers.push({
            id: def.id,
            roomKey: rKey,
            wx: ox + def.col * TILE,
            wy: oy + def.row * TILE,
            speaker: def.speaker,
            completed: this.completedDialogues.has(def.id),
          });
        }
      }

      if (room.enemies) {
        for (const def of room.enemies) {
          if (defeatedEnemies.has(def.id)) continue;
          const cfg = ENEMY_CONFIG[def.tier];
          const ngBonus = this.ngPlus
            ? def.tier === 'arbiter'
              ? 3
              : isBossTier(def.tier) || isEliteHeavyTier(def.tier)
                ? 2
                : 1
            : 0;
          const hp = cfg.hp + ngBonus;
          const ex = ox + def.col * TILE + (TILE - cfg.w) / 2;
          const ey = oy + (def.row + 1) * TILE - cfg.h;
          const facing: Facing = def.facing ?? -1;
          this.enemies.push({
            id: def.id,
            roomKey: rKey,
            tier: def.tier,
            name: cfg.name,
            x: ex,
            y: ey,
            vx: 0,
            vy: 0,
            w: cfg.w,
            h: cfg.h,
            facing,
            hp,
            maxHp: hp,
            phase: 1,
            patrolMinX: ox + def.patrolMinCol * TILE,
            patrolMaxX: ox + (def.patrolMaxCol + 1) * TILE - cfg.w,
            ai: isBossTier(def.tier) ? 'en_garde' : 'patrol',
            stateTimer: 0,
            stateDuration: 0,
            attackCooldown: 0.7,
            waveCooldown: 2.2,
            animTime: Math.random() * 6,
            hitPlayerThisSwing: false,
            parriedThisSwing: false,
            flashTimer: 0,
            grounded: true,
            guardBrokenTimer: 0,
            sashPoints: Array.from({ length: 6 }, (_, i) => ({
              x: ex + cfg.w / 2 - facing * i * 6,
              y: ey + cfg.h - 52,
            })),
          });
        }
      }
    }
  }

  private captureCheckpoint(): CheckpointSnapshot {
    const permanentOpenGates = new Set<string>();
    for (const g of this.gates) {
      if (g.timedSeconds === 0 && !g.bossSeal && !g.counterweight && g.targetOpen >= 0.5) {
        permanentOpenGates.add(g.id);
      }
      if (g.bossSeal && !g.startsOpen && g.targetOpen >= 0.5) {
        permanentOpenGates.add(g.id);
      }
    }
    const collectedPickups = new Set(this.pickups.filter((p) => p.collected).map((p) => p.id));
    const litCheckpoints = new Set(this.checkpoints.filter((c) => c.lit).map((c) => c.id));
    const brokenWalls = new Set(this.crackedWalls.filter((w) => w.broken).map((w) => w.key));
    const aliveIds = new Set(this.enemies.filter((e) => e.ai !== 'dead').map((e) => e.id));
    const defeatedEnemies = new Set<string>();
    for (const room of this.stage.rooms) {
      for (const ed of room.enemies ?? []) {
        if (!aliveIds.has(ed.id)) defeatedEnemies.add(ed.id);
      }
    }

    return {
      x: this.player.x,
      y: this.player.y,
      facing: this.player.facing,
      rx: this.currentRoom.rx,
      ry: this.currentRoom.ry,
      baseMaxHp: this.basePlayerMaxHp,
      sandCharges: this.player.maxSandCharges,
      hasSword: this.player.hasSword,
      collectedPickups,
      litCheckpoints,
      permanentOpenGates,
      defeatedEnemies,
      brokenWalls,
    };
  }

  private respawnAtCheckpoint(countDeath: boolean): void {
    if (countDeath) {
      this.stageDeaths += 1;
      this.totalDeaths += 1;
    }
    const cp = this.checkpoint;
    this.bossTriggered = false;
    this.waves = [];
    this.arrows = [];
    this.flasks = [];
    this.firePatches = [];
    this.keystones = [];
    this.particles = [];
    this.currentWindState = null;
    this.lastWindPhase = 'calm';
    this.pendingVizierDialogueTimer = -1;
    this.rewindBuffer = [];
    this.rewinding = false;
    this.rewindAlpha = 0;
    this.chronoTimer = 0;
    this.chronoAlpha = 0;
    this.worldTime = 0;
    this.deathTimer = 0;
    this.wallSlideSoundTimer = 0;
    this.hitStopTimer = 0;
    this.roomFade = 0.65;

    this.buildStageEntities(
      cp.collectedPickups,
      cp.litCheckpoints,
      cp.permanentOpenGates,
      cp.defeatedEnemies,
      cp.brokenWalls,
    );

    this.basePlayerMaxHp = cp.baseMaxHp;
    const respawnMaxHp = Math.max(
      INITIAL_MAX_HP,
      Math.min(ABSOLUTE_MAX_HP, cp.baseMaxHp + this.bonuses.bonusMaxHp),
    );
    this.player = this.createPlayer(cp.x, cp.y, respawnMaxHp, cp.hasSword);
    this.player.sandCharges = this.player.maxSandCharges;
    this.player.facing = cp.facing;
    this.currentRoom = this.roomMap.get(roomKeyOf(cp.rx, cp.ry)) ?? this.stage.rooms[0];
    this.camX = this.currentRoom.rx * ROOM_W;
    this.camY = this.currentRoom.ry * ROOM_H;
    this.clearAllInputs();
    this.lastHudKey = '';
    this.emitHud();
  }

  private loop = (ts: number): void => {
    if (!this.running) return;
    const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastFrameTs) / 1000));
    this.lastFrameTs = ts;

    if (!this.paused) {
      this.accumulator += rawDt;
      while (this.accumulator >= FIXED_DT) {
        this.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
    }

    this.render();
    const glRenderer = this.voxelRenderer?.getRenderer();
    if (glRenderer && this.voxelRenderer?.isSoftwareGl()) {
      this.cancelAfterDraw = afterDraw(glRenderer, true, () => {
        this.cancelAfterDraw = null;
        this.loop(performance.now());
      });
    } else {
      this.rafId = window.requestAnimationFrame(this.loop);
    }
  };

  private consumeInput(): InputSnapshot {
    const snap: InputSnapshot = {
      left: this.keysHeld.left || this.touchHeld.left,
      right: this.keysHeld.right || this.touchHeld.right,
      up: this.keysHeld.up || this.touchHeld.up,
      down: this.keysHeld.down || this.touchHeld.down,
      careful: this.keysHeld.careful || this.touchHeld.careful,
      rewindHeld: this.keysHeld.rewind || this.touchHeld.rewind,
      jumpPressed: this.edgeQueue.jumpPressed,
      slashPressed: this.edgeQueue.slashPressed,
      parryPressed: this.edgeQueue.parryPressed,
      dodgePressed: this.edgeQueue.dodgePressed,
      interactPressed: this.edgeQueue.interactPressed,
      retryPressed: this.edgeQueue.retryPressed,
      castPressed: this.edgeQueue.castPressed,
      cycleStancePressed: this.edgeQueue.cycleStancePressed,
      cycleSpellPressed: this.edgeQueue.cycleSpellPressed,
    };
    this.edgeQueue.jumpPressed = false;
    this.edgeQueue.slashPressed = false;
    this.edgeQueue.parryPressed = false;
    this.edgeQueue.dodgePressed = false;
    this.edgeQueue.interactPressed = false;
    this.edgeQueue.retryPressed = false;
    this.edgeQueue.castPressed = false;
    this.edgeQueue.cycleStancePressed = false;
    this.edgeQueue.cycleSpellPressed = false;
    return snap;
  }

  private pushRewindFrame(): void {
    const p = this.player;
    const frame: RewindFrame = {
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      grounded: p.grounded,
      action: p.action,
      hp: p.hp,
      fallStartY: p.fallStartY,
      hasSword: p.hasSword,
      rx: this.currentRoom.rx,
      ry: this.currentRoom.ry,
      enemies: this.enemies.map((e) => ({
        id: e.id,
        x: e.x,
        y: e.y,
        hp: e.hp,
        ai: e.ai,
        facing: e.facing,
        phase: e.phase,
        guardBrokenTimer: e.guardBrokenTimer,
      })),
      pushBlocks: this.pushBlocks.map((b) => ({ id: b.id, x: b.x, y: b.y })),
      loose: this.looseTiles.map((l) => ({ key: l.key, status: l.status, wy: l.wy, timer: l.timer })),
      gates: this.gates.map((g) => ({
        id: g.id,
        openRatio: g.openRatio,
        targetOpen: g.targetOpen,
        closeTimer: g.closeTimer,
      })),
      brokenWalls: this.crackedWalls.filter((w) => w.broken).map((w) => w.key),
    };
    this.rewindBuffer.push(frame);
    if (this.rewindBuffer.length > REWIND_MAX_FRAMES) {
      this.rewindBuffer.shift();
    }
  }

  private applyRewindFrame(f: RewindFrame): void {
    const p = this.player;
    p.x = f.x;
    p.y = f.y;
    p.vx = f.vx;
    p.vy = f.vy;
    p.facing = f.facing;
    p.grounded = f.grounded;
    p.action = f.action === 'dead' ? 'idle' : f.action;
    p.hp = Math.max(1, f.hp);
    p.fallStartY = f.fallStartY;
    p.hasSword = f.hasSword || p.hasSword;
    const room = this.roomMap.get(roomKeyOf(f.rx, f.ry));
    if (room) this.currentRoom = room;
    for (const es of f.enemies) {
      const e = this.enemies.find((en) => en.id === es.id);
      if (e) {
        e.x = es.x;
        e.y = es.y;
        e.hp = es.hp;
        e.ai = es.ai;
        e.facing = es.facing;
        e.phase = es.phase;
        e.guardBrokenTimer = es.guardBrokenTimer;
      }
    }
    for (const bs of f.pushBlocks) {
      const b = this.pushBlocks.find((bk) => bk.id === bs.id);
      if (b) {
        b.x = bs.x;
        b.y = bs.y;
        b.vx = 0;
        b.vy = 0;
      }
    }
    for (const ls of f.loose) {
      const l = this.looseByKey.get(ls.key);
      if (l) {
        l.status = ls.status;
        l.wy = ls.wy;
        l.timer = ls.timer;
        l.vy = 0;
      }
    }
    for (const gs of f.gates) {
      const g = this.gateById.get(gs.id);
      if (g) {
        g.openRatio = gs.openRatio;
        g.targetOpen = gs.targetOpen;
        g.closeTimer = gs.closeTimer;
      }
    }
    const bwSet = new Set(f.brokenWalls);
    for (const cw of this.crackedWalls) {
      cw.broken = bwSet.has(cw.key);
    }
    this.waves = [];
    this.arrows = [];
    this.flasks = [];
    this.firePatches = [];
    this.keystones = [];
  }

  public step(dt: number): void {
    const input = this.consumeInput();

    // Handle Sands of Time rewind activation (alive or within 0.85s death-save window)
    const canStartRewind =
      !this.stageFinished &&
      this.player.sandCharges > 0 &&
      this.rewindBuffer.length > 4 &&
      (this.player.action !== 'dead' || this.deathTimer < 0.85);

    if (input.rewindHeld && !this.rewinding && canStartRewind) {
      const wasDead = this.player.action === 'dead';
      this.player.sandCharges -= 1;
      this.rewinding = true;
      if (wasDead) {
        this.stageDeaths = Math.max(0, this.stageDeaths - 1);
        this.totalDeaths = Math.max(0, this.totalDeaths - 1);
        this.deathTimer = 0;
        this.player.hp = Math.max(1, this.player.hp);
        this.player.action = 'idle';
      }
      this.showToast('Sands of Time', 1.1);
      this.emitHud();
    }

    if (this.rewinding) {
      this.rewindAlpha = Math.min(1, this.rewindAlpha + dt * 7);
      this.rewindSoundTimer -= dt;
      if (this.rewindSoundTimer <= 0) {
        this.audio.rewindTick();
        this.rewindSoundTimer = 0.085;
      }
      // Pop 2 frames per tick for crisp reverse feel
      const f = this.rewindBuffer.pop();
      const f2 = this.rewindBuffer.pop() ?? f;
      if (f2) {
        this.applyRewindFrame(f2);
        this.spawnBurst(
          this.player.x + this.player.w / 2,
          this.player.y + this.player.h * 0.5,
          3,
          '#F2C16B',
          55,
          -40,
          true,
        );
      }
      this.updateCamera(dt);
      if (!input.rewindHeld || this.rewindBuffer.length === 0) {
        this.rewinding = false;
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.4);
        this.emitHud();
      }
      return;
    }
    if (this.rewindAlpha > 0) {
      this.rewindAlpha = Math.max(0, this.rewindAlpha - dt * 5);
    }

    this.simTime += dt;
    if (this.blockSlideSoundTimer > 0) {
      this.blockSlideSoundTimer = Math.max(0, this.blockSlideSoundTimer - dt);
    }

    if (this.roomFade > 0) {
      this.roomFade = Math.max(0, this.roomFade - dt * 1.9);
    }
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      this.updateParticles(dt * 0.25);
      return;
    }

    if (!this.stageFinished && this.player.action !== 'dead') {
      this.stageElapsedMs += dt * 1000;
      this.totalElapsedMs += dt * 1000;
    }

    if (this.player.action === 'dead') {
      this.deathTimer += dt;
      this.updateParticles(dt);
      const canSave = this.player.sandCharges > 0 && this.rewindBuffer.length > 4;
      const autoDelay = canSave ? 1.55 : 1.25;
      if (this.deathTimer >= autoDelay || (this.deathTimer >= 0.3 && input.retryPressed)) {
        this.respawnAtCheckpoint(false);
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Record pre-step snapshot into Sands of Time ring buffer
    this.pushRewindFrame();

    if (this.chronoTimer > 0) {
      this.chronoTimer = Math.max(0, this.chronoTimer - dt);
      this.chronoAlpha = Math.min(1, this.chronoAlpha + dt * 6);
    } else if (this.chronoAlpha > 0) {
      this.chronoAlpha = Math.max(0, this.chronoAlpha - dt * 4);
    }

    const worldDt = this.chronoTimer > 0 ? dt * 0.42 : dt;
    this.worldTime += worldDt;
    const trapDt = dt * (this.ngPlus ? 1.18 : 1);
    const trapWorldDt = worldDt * (this.ngPlus ? 1.18 : 1);
    this.updateMovingPlatforms(trapDt);
    this.updatePlayer(dt, input);
    this.updatePushBlocks(dt);
    this.updateWindZone(dt);
    this.updateLooseTiles(dt);
    this.updateSpikes(dt);
    this.updateChompers(trapWorldDt);
    this.updatePendulums(trapWorldDt);
    this.updateMirrorBeams();
    this.updateEmberVents();
    this.updatePlatesAndGates(dt);
    this.updateCheckpoints();
    this.updatePickups(input);
    this.updateDialogueTriggers(input);
    this.updateBossTrigger();
    this.updateEnemies(worldDt);
    this.updateEmberWaves(worldDt, dt);
    this.updateArrows(worldDt);
    this.updateFlasksAndFire(worldDt);
    this.updateKeystones(worldDt);
    this.updateExitAndPrincess();
    this.updateParticles(dt);
    this.updateCamera(dt);

    if (this.pendingVizierDialogueTimer > 0) {
      this.pendingVizierDialogueTimer -= dt;
      if (this.pendingVizierDialogueTimer <= 0) {
        this.pendingVizierDialogueTimer = -1;
        if (!this.completedDialogues.has('dlg_vizier')) {
          this.callbacks.onTriggerDialogue?.('dlg_vizier');
        }
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private getNearestDuelEnemy(): EnemyState | null {
    if (!this.player.hasSword) return null;
    const pcx = this.player.x + this.player.w / 2;
    const pFeet = this.player.y + this.player.h;
    let best: EnemyState | null = null;
    let bestDist = 270;
    for (const e of this.enemies) {
      if (e.ai === 'dead') continue;
      const eFeet = e.y + e.h;
      if (Math.abs(eFeet - pFeet) > 56) continue;
      const ecx = e.x + e.w / 2;
      const dist = Math.abs(ecx - pcx);
      if (dist < bestDist) {
        bestDist = dist;
        best = e;
      }
    }
    return best;
  }

  private updatePlayer(dt: number, input: InputSnapshot): void {
    const p = this.player;
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.ledgeIgnoreTimer > 0) p.ledgeIgnoreTimer = Math.max(0, p.ledgeIgnoreTimer - dt);
    if (p.slashCooldown > 0) p.slashCooldown = Math.max(0, p.slashCooldown - dt);
    if (p.parryCooldown > 0) p.parryCooldown = Math.max(0, p.parryCooldown - dt);
    if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
    if (p.spellCooldown > 0) p.spellCooldown = Math.max(0, p.spellCooldown - dt);
    if (p.parrySuccessTimer > 0) p.parrySuccessTimer = Math.max(0, p.parrySuccessTimer - dt);
    if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    if (p.wallCoyoteTimer > 0) p.wallCoyoteTimer = Math.max(0, p.wallCoyoteTimer - dt);
    if (p.wallJumpLockTimer > 0) p.wallJumpLockTimer = Math.max(0, p.wallJumpLockTimer - dt);
    if (this.wallSlideSoundTimer > 0) this.wallSlideSoundTimer = Math.max(0, this.wallSlideSoundTimer - dt);
    if (this.bonuses.hasAegis && !p.aegisReady) {
      p.aegisCooldown = Math.max(0, p.aegisCooldown - dt);
      if (p.aegisCooldown <= 0) {
        p.aegisReady = true;
        this.audio.rewindTick();
        this.spawnBurst(p.x + p.w / 2, p.y + p.h * 0.5, 14, '#62E2DA', 120, -100, true);
        this.showToast('Aegis restored', 1.4);
        this.emitHud();
      }
    }
    if (
      this.bonuses.sandPassiveRegenSec !== null &&
      p.sandCharges < p.maxSandCharges &&
      !this.stageFinished
    ) {
      p.sandRechargeTimer += dt;
      if (p.sandRechargeTimer >= this.bonuses.sandPassiveRegenSec) {
        p.sandRechargeTimer = 0;
        p.sandCharges = Math.min(p.maxSandCharges, p.sandCharges + 1);
        this.spawnBurst(p.x + p.w / 2, p.y + 38, 10, '#F2C16B', 80, -90, true);
        this.showToast('Sand restored', 1.2);
        this.emitHud();
      }
    } else {
      p.sandRechargeTimer = 0;
    }
    p.pushingDir = 0;
    if (p.wallImpactNormal > 0) {
      p.wallImpactNormal *= Math.exp(-9.5 * dt);
      if (p.wallImpactNormal < 1) p.wallImpactNormal = 0;
    }
    if (input.jumpPressed) p.jumpBufferTimer = 0.13;
    if (input.cycleStancePressed) this.cycleStance();
    if (input.cycleSpellPressed) this.cycleSpell();
    if (input.castPressed && p.action !== 'ledge_climb' && p.action !== 'ledge_hang') {
      this.castEquippedSpell();
    }

    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Ledge climb animation
    if (p.action === 'ledge_climb') {
      p.actionTimer += dt;
      const dur = 0.28;
      const t = Math.min(1, p.actionTimer / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      if (t < 0.65) {
        const vt = t / 0.65;
        p.x = p.ledgeStartX;
        p.y = p.ledgeStartY + (p.ledgeTargetY - p.ledgeStartY) * vt;
      } else {
        const ht = (t - 0.65) / 0.35;
        p.x = p.ledgeStartX + (p.ledgeTargetX - p.ledgeStartX) * ht;
        p.y = p.ledgeTargetY;
      }
      if (ease >= 1) {
        p.x = p.ledgeTargetX;
        p.y = p.ledgeTargetY;
        p.vx = 0;
        p.vy = 0;
        p.grounded = true;
        p.fallStartY = p.y;
        p.action = 'idle';
      }
      this.updateSash(p.sashPoints, p.x + p.w / 2 - p.facing * 4, p.y + p.h - 44, p.facing, p.vx, dt);
      return;
    }

    // Ledge hang state
    if (p.action === 'ledge_hang') {
      p.actionTimer += dt;
      p.vx = 0;
      p.vy = 0;
      p.fallStartY = p.y;
      if (input.up || p.jumpBufferTimer > 0 || (moveDir === p.facing && p.actionTimer > 0.08)) {
        p.jumpBufferTimer = 0;
        p.action = 'ledge_climb';
        p.actionTimer = 0;
        p.ledgeStartX = p.x;
        p.ledgeStartY = p.y;
        this.audio.ledgeGrab();
      } else if (input.down) {
        p.action = 'fall';
        p.ledgeIgnoreTimer = 0.28;
        p.vy = 40;
      }
      this.updateSash(p.sashPoints, p.x + p.w / 2 - p.facing * 4, p.y + p.h - 44, p.facing, 0, dt);
      return;
    }

    // Locked brief timed actions
    if (p.action === 'dodge') {
      p.actionTimer += dt;
      p.vx = p.facing * DODGE_SPEED;
      if (p.actionTimer >= 0.34) {
        p.action = 'idle';
        p.vx *= 0.45;
      }
    } else if (p.action === 'plunge') {
      p.actionTimer += dt;
      p.vx *= 0.82;
      p.vy = PLUNGE_VY;
    } else if (p.action === 'slash') {
      const stance = STANCES[p.stance];
      p.actionTimer += dt;
      p.vx *= 0.8;
      // Active blade arc window scaled to active sword stance
      if (p.actionTimer >= stance.slashDuration * 0.21 && p.actionTimer <= stance.slashDuration * 0.63) {
        this.checkPlayerSlashHits();
      }
      if (p.actionTimer >= stance.slashDuration) {
        p.action = 'idle';
      }
    } else if (p.action === 'parry') {
      p.actionTimer += dt;
      p.vx *= 0.78;
      if (p.actionTimer >= 0.34) {
        p.action = 'idle';
      }
    } else if (p.action === 'hurt' || p.action === 'land_hard' || p.action === 'drink') {
      p.actionTimer += dt;
      p.vx *= 0.82;
      const limit = p.action === 'drink' ? 0.34 : 0.28;
      if (p.actionTimer >= limit) {
        p.action = 'idle';
      }
    } else {
      // Determine duel stance
      const duelTarget = p.grounded ? this.getNearestDuelEnemy() : null;
      p.inDuel = Boolean(duelTarget);

      if (duelTarget) {
        p.facing = duelTarget.x + duelTarget.w / 2 >= p.x + p.w / 2 ? 1 : -1;
      } else if (moveDir !== 0 && !(p.wallJumpLockTimer > 0 && moveDir === p.lastWallJumpDir)) {
        p.facing = moveDir as Facing;
      }

      // Combat & evasion actions
      if (input.dodgePressed && p.grounded && p.dodgeCooldown <= 0) {
        p.action = 'dodge';
        p.actionTimer = 0;
        p.dodgeCooldown = this.bonuses.dodgeCooldown;
        p.invulnTimer = Math.max(p.invulnTimer, this.bonuses.dodgeInvuln);
        if (moveDir !== 0) p.facing = moveDir as Facing;
        p.vx = p.facing * DODGE_SPEED;
        this.audio.dodgeRoll();
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, 6, '#C9A882', 80, -50);
      } else if (input.slashPressed && p.hasSword && !p.grounded && input.down && p.slashCooldown <= 0) {
        p.action = 'plunge';
        p.actionTimer = 0;
        p.slashCooldown = 0.45;
        p.plungeStartY = p.y;
        p.vy = PLUNGE_VY;
        p.vx *= 0.3;
        this.clearWallState(p);
        this.audio.slash();
      } else if (input.slashPressed && p.hasSword && p.grounded && p.slashCooldown <= 0) {
        p.action = 'slash';
        p.actionTimer = 0;
        p.slashCooldown = STANCES[p.stance].slashCooldown;
        p.slashHitIds.clear();
        p.vx = p.facing * 90;
        this.audio.slash();
      } else if (input.parryPressed && p.hasSword && p.grounded && p.parryCooldown <= 0) {
        p.action = 'parry';
        p.actionTimer = 0;
        p.parryCooldown = 0.44;
        p.vx = 0;
      } else if (input.down && p.grounded && !this.findNearbyPickup() && this.tryClimbDownLedge()) {
        this.updateSash(p.sashPoints, p.x + p.w / 2 - p.facing * 4, p.y + p.h - 44, p.facing, 0, dt);
        return;
      } else {
        // Horizontal locomotion
        const isCrouching = input.down && p.grounded && moveDir === 0;
        if (isCrouching) {
          p.vx *= 0.6;
          p.action = 'crouch';
          // Allow dropping through a one-way sandstone ledge with Down + Jump
          if (
            p.jumpBufferTimer > 0 &&
            this.isOneWayLedgeWorld(p.x + p.w / 2, p.y + p.h + 4) &&
            !this.isSolidWorld(p.x + p.w / 2, p.y + p.h + 4)
          ) {
            p.y += 16;
            p.vy = 80;
            p.grounded = false;
            p.coyoteTimer = 0;
            p.jumpBufferTimer = 0;
            p.ledgeIgnoreTimer = 0.25;
            p.fallStartY = p.y;
            p.action = 'fall';
          }
        } else {
          const baseSpd =
            input.careful && p.grounded
              ? CAREFUL_SPEED
              : p.inDuel
                ? DUEL_SPEED
                : RUN_SPEED;
          const maxSpd =
            input.careful && p.grounded ? baseSpd : baseSpd * STANCES[p.stance].speedMult;
          const targetVx = moveDir * maxSpd;
          if (p.grounded) {
            const accel = 2500;
            if (Math.abs(targetVx - p.vx) <= accel * dt) {
              p.vx = targetVx;
            } else {
              p.vx += Math.sign(targetVx - p.vx) * accel * dt;
            }
          } else {
            const lockedReturn = p.wallJumpLockTimer > 0 && moveDir === p.lastWallJumpDir;
            const ballisticCoast = p.lastWallJumpDir !== 0 && moveDir === 0;
            const ridingExcess =
              moveDir !== 0 && Math.sign(p.vx) === moveDir && Math.abs(p.vx) > maxSpd;
            if (lockedReturn || ballisticCoast || ridingExcess) {
              // Newton's 1st law: preserve wall-kick ballistic momentum with mild aerodynamic drag
              const drag = ridingExcess ? -1.1 : ballisticCoast ? -0.55 : -0.75;
              p.vx *= Math.exp(drag * dt);
            } else {
              const reversingToSameWall =
                p.lastWallJumpDir !== 0 && moveDir === p.lastWallJumpDir;
              const accel = reversingToSameWall ? 1150 : 1450;
              if (Math.abs(targetVx - p.vx) <= accel * dt) {
                p.vx = targetVx;
              } else {
                p.vx += Math.sign(targetVx - p.vx) * accel * dt;
              }
            }
          }

          // Prevent walking accidentally off a ledge while careful-stepping!
          if (input.careful && p.grounded && moveDir !== 0) {
            const probeX = moveDir > 0 ? p.x + p.w + 4 : p.x - 4;
            const probeY = p.y + p.h + 8;
            if (!this.isWalkableWorld(probeX, probeY)) {
              p.vx = 0;
            }
          }

          // Jump or Newton's 3rd Law wall-jump
          if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
            p.vy = JUMP_VY;
            if (Math.abs(p.vx) > 220 && moveDir !== 0 && !p.inDuel) {
              p.vx = moveDir * LEAP_BOOST_SPEED;
            }
            p.grounded = false;
            p.coyoteTimer = 0;
            p.jumpBufferTimer = 0;
            this.clearWallState(p);
            p.fallStartY = p.y;
            p.action = 'jump';
            this.audio.jump();
            this.spawnBurst(p.x + p.w / 2, p.y + p.h, 6, '#C9A882', 90, -80);
          } else if (
            p.jumpBufferTimer > 0 &&
            !p.grounded &&
            (p.wallDir !== 0 || (p.wallCoyoteTimer > 0 && p.lastWallDir !== 0))
          ) {
            const kickWall = (p.wallDir !== 0 ? p.wallDir : p.lastWallDir) as Facing;
            const normalX = (-kickWall) as Facing;
            // Cancelling faster downward momentum reduces upward launch velocity slightly
            const downPenalty = p.vy > 180 ? Math.min(60, (p.vy - 180) * 0.14) : 0;
            p.vx = normalX * (moveDir === kickWall ? 365 : 395);
            p.vy = -725 + downPenalty;
            p.facing = normalX;
            this.clearWallState(p);
            p.lastWallJumpDir = kickWall;
            p.wallJumpLockTimer = 0.18;
            p.jumpBufferTimer = 0;
            p.ledgeIgnoreTimer = Math.max(p.ledgeIgnoreTimer, 0.06);
            p.fallStartY = p.y;
            p.action = 'jump';
            p.actionTimer = 0;
            p.wallJumpCount += 1;

            // Action-reaction sandstone dust spray kicked back/down along the opposing wall
            const wallX = kickWall === 1 ? p.x + p.w : p.x;
            for (let i = 0; i < 9; i++) {
              const fromBoot = i < 6;
              this.particles.push({
                x: wallX - kickWall * 1.5,
                y: p.y + p.h * (fromBoot ? 0.62 + Math.random() * 0.16 : 0.3 + Math.random() * 0.12),
                vx: kickWall * (18 + Math.random() * 68) + (Math.random() - 0.5) * 45,
                vy: (fromBoot ? 55 : -25) + Math.random() * 110,
                size: 2.2 + Math.random() * 3.0,
                color: i % 3 === 0 ? '#D8BC98' : '#C9A882',
                alpha: 0.9,
                life: 0,
                maxLife: 0.24 + Math.random() * 0.28,
                gravity: 480,
              });
            }
            this.triggerShake(0.08, 2.2);
            this.audio.wallJump();
          } else if (p.grounded) {
            if (Math.abs(p.vx) > 18) {
              p.action = input.careful ? 'careful' : 'run';
              this.stepSoundTimer -= dt;
              if (this.stepSoundTimer <= 0) {
                this.audio.step(input.careful);
                this.stepSoundTimer = input.careful ? 0.34 : p.inDuel ? 0.28 : 0.22;
              }
            } else {
              p.action = 'idle';
              this.stepSoundTimer = 0.08;
            }
          } else {
            p.action = p.vy < 0 ? 'jump' : 'fall';
          }
        }
      }
    }

    const wasGrounded = p.grounded;
    const preVx = p.vx;
    const canWallInteract =
      !p.grounded &&
      p.action !== 'hurt' &&
      p.action !== 'slash' &&
      p.action !== 'parry' &&
      p.action !== 'dodge' &&
      p.action !== 'plunge' &&
      p.action !== 'drink' &&
      p.action !== 'land_hard';

    // Integrate X with solid + gate + push-block collision
    p.x += p.vx * dt;
    this.resolveHorizontal(p);
    this.resolvePlayerPushBlocks(p, moveDir, dt);

    // Solid vertical wall detection & impact momentum transfer
    const prevWallDir = p.wallDir;
    const wallDir: -1 | 0 | 1 = canWallInteract ? this.detectWallContact(moveDir) : 0;

    if (canWallInteract && Math.abs(preVx) > 120 && p.vx === 0) {
      const impactSide = Math.sign(preVx) as -1 | 1;
      if (wallDir === impactSide) {
        const oppositeCatch = p.lastWallJumpDir !== 0 && impactSide !== p.lastWallJumpDir;
        if (impactSide !== p.lastWallJumpDir) {
          // Opposite wall cleanly absorbs prior lateral momentum
          p.wallJumpLockTimer = 0;
          p.lastWallJumpDir = 0;
        }
        p.wallImpactNormal = Math.min(1800, Math.max(p.wallImpactNormal, Math.abs(preVx) * 3.8));
        const pressingInto = moveDir === impactSide;
        if (Math.abs(p.vy) < 130 && !input.down && (pressingInto || oppositeCatch)) {
          p.wallStictionTimer = 0.13;
        }
        if (prevWallDir !== impactSide) {
          const wallX = impactSide === 1 ? p.x + p.w : p.x;
          this.spawnBurst(
            wallX - impactSide * 1.5,
            p.y + p.h * 0.45,
            Math.abs(preVx) > 280 ? 7 : 4,
            '#C9A882',
            60,
            -40,
          );
          if (Math.abs(preVx) > 280) {
            this.triggerShake(0.06, 1.4);
            this.audio.wallSlide(0.45);
          }
        }
      }
    }

    // Apply gravity and Coulomb static/kinetic wall friction when braced against a wall
    if (wallDir !== 0) {
      p.wallDir = wallDir;
      p.lastWallDir = wallDir;
      p.wallCoyoteTimer = 0.13;

      const pressingAway =
        moveDir === -wallDir && !(p.wallJumpLockTimer > 0 && moveDir === p.lastWallJumpDir);
      const pressingInto = moveDir === wallDir;
      const nearApexOrFalling = p.vy >= (p.wallStictionTimer > 0 ? -130 : 0);

      if (
        nearApexOrFalling &&
        !pressingAway &&
        !input.down &&
        !(p.wallJumpLockTimer > 0 && wallDir === p.lastWallJumpDir)
      ) {
        const { staticMu, kineticMu } = this.stage.wallFriction;
        const fatigue = Math.max(0.62, 1 - p.wallSlideTime * 0.16);
        const nPress = pressingInto ? 1520 : 620;
        const normalForce = (nPress + p.wallImpactNormal) * fatigue;

        if (
          p.wallStictionTimer > 0 &&
          Math.abs(p.vy) < 140 &&
          staticMu * normalForce >= GRAVITY * 0.72
        ) {
          // Brief static-friction arrest near apex
          p.wallStictionTimer = Math.max(0, p.wallStictionTimer - dt);
          p.vy = 0;
          p.wallFrictionPower = 0;
        } else {
          p.wallStictionTimer = 0;
          const prevVy = p.vy;
          // Kinetic Coulomb friction + linear viscous drag opposing slip
          const fk = kineticMu * normalForce + 2.6 * Math.max(0, p.vy);
          let nextVy = p.vy + (GRAVITY - fk) * dt;
          // Friction opposes motion only and cannot reverse a downward slip upward
          if (prevVy > 0 && nextVy < 0) nextVy = 0;
          const maxSlideVy = pressingInto ? 165 : 340;
          p.vy = Math.min(maxSlideVy, nextVy);
          p.wallFrictionPower = p.vy > 20 ? Math.min(1, (fk * p.vy) / (GRAVITY * 260)) : 0;
        }

        p.wallSlideTime += dt;

        // Work-energy dissipation: effective fall height reflects remaining kinetic energy (v^2 / 2g)
        p.fallStartY = Math.max(p.fallStartY, p.y - (p.vy * p.vy) / (2 * GRAVITY));
        p.facing = wallDir;
        p.action = 'wall_slide';

        if (p.wallFrictionPower > 0.08 && p.vy > 25) {
          const wallX = wallDir === 1 ? p.x + p.w : p.x;
          if (Math.random() < 0.22 + p.wallFrictionPower * 0.45) {
            this.particles.push({
              x: wallX - wallDir * 1.5,
              y: p.y + p.h * (0.25 + Math.random() * 0.55),
              vx: -wallDir * (14 + Math.random() * 34),
              vy: -28 - p.vy * 0.14 - Math.random() * 24,
              size: 1.8 + Math.random() * 2.4,
              color: '#C9A882',
              alpha: 0.78,
              life: 0,
              maxLife: 0.22 + Math.random() * 0.26,
              gravity: 220,
            });
          }
          if (p.wallFrictionPower > 0.75 && Math.random() < 0.14) {
            this.particles.push({
              x: wallX - wallDir,
              y: p.y + p.h * (0.35 + Math.random() * 0.35),
              vx: -wallDir * (28 + Math.random() * 52),
              vy: -40 - Math.random() * 55,
              size: 1.8 + Math.random() * 1.4,
              color: '#F2C172',
              alpha: 0.9,
              life: 0,
              maxLife: 0.14 + Math.random() * 0.14,
              gravity: 420,
              glow: true,
            });
          }
          if (this.wallSlideSoundTimer <= 0) {
            this.audio.wallSlide(p.wallFrictionPower);
            this.wallSlideSoundTimer = 0.105 + Math.random() * 0.025;
          }
        }
      } else {
        p.wallFrictionPower = 0;
        p.wallStictionTimer = 0;
        if (pressingAway) {
          p.wallSlideTime = 0;
        }
        p.vy = Math.min(1080, p.vy + GRAVITY * dt);
      }
    } else {
      p.wallDir = 0;
      p.wallFrictionPower = 0;
      p.wallStictionTimer = 0;
      p.wallSlideTime = 0;
      p.vy = Math.min(1080, p.vy + GRAVITY * dt);
    }

    // Integrate Y with solid + loose tile + one-way ledge collision
    const prevY = p.y;
    p.y += p.vy * dt;
    p.grounded = false;
    this.resolveVertical(p, prevY);

    // Track fall start, plunge impact, & landing damage
    if (!wasGrounded && p.grounded) {
      this.clearWallState(p);
      if (p.action === 'plunge') {
        this.executePlungeImpact();
        p.action = 'land_hard';
        p.actionTimer = 0.08;
        p.fallStartY = p.y;
      } else {
        if (p.action === 'wall_slide') {
          p.action = 'idle';
        }
        const fallDist = p.y - p.fallStartY;
        if (fallDist > 580) {
          this.audio.land(true);
          this.triggerShake(0.28, 8);
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, 14, '#C9A882', 160, -140);
          this.killPlayer();
          return;
        } else if (fallDist > 345) {
          this.audio.land(true);
          this.triggerShake(0.2, 5);
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, 10, '#C9A882', 120, -100);
          this.damagePlayer(1, 0);
          if (p.hp > 0) {
            p.action = 'land_hard';
            p.actionTimer = 0;
          }
        } else if (fallDist > 90) {
          this.audio.land(false);
          this.spawnBurst(p.x + p.w / 2, p.y + p.h, 5, '#B89B7A', 70, -60);
        }
        p.fallStartY = p.y;
      }
    } else if (p.grounded) {
      this.clearWallState(p);
      p.coyoteTimer = 0.11;
      p.fallStartY = p.y;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      if (p.vy > 0 && p.y < p.fallStartY) {
        p.fallStartY = p.y;
      }
    }

    // Ledge grab check while airborne (catch on rise near apex or on descent)
    if (
      !p.grounded &&
      p.ledgeIgnoreTimer <= 0 &&
      !input.down &&
      p.vy > -440 &&
      p.action !== 'hurt' &&
      p.action !== 'plunge'
    ) {
      this.tryLedgeGrab(moveDir, input.up);
    }

    // Update current room based on player center
    const rx = Math.floor((p.x + p.w / 2) / ROOM_W);
    const ry = Math.floor((p.y + p.h / 2) / ROOM_H);
    const nextRoom = this.roomMap.get(roomKeyOf(rx, ry));
    if (nextRoom && nextRoom !== this.currentRoom) {
      this.currentRoom = nextRoom;
      this.visitedRooms.add(roomKeyOf(nextRoom.rx, nextRoom.ry));
      if (nextRoom.isSanctuary) {
        this.showBanner('The Dawn Sanctuary', 2.4);
      }
    }

    // Bottomless chasm check (no room directly beneath and fell past current room bottom)
    const belowRoom = this.roomMap.get(roomKeyOf(this.currentRoom.rx, this.currentRoom.ry + 1));
    if (!belowRoom && p.y > (this.currentRoom.ry + 1) * ROOM_H + 80) {
      this.killPlayer();
      return;
    }

    this.updateSash(
      p.sashPoints,
      p.x + p.w / 2 - p.facing * 4,
      p.y + p.h - 44,
      p.facing,
      p.vx,
      dt,
      p.vy,
    );
  }

  private clearWallState(p: PlayerState): void {
    p.wallDir = 0;
    p.wallCoyoteTimer = 0;
    p.lastWallDir = 0;
    p.lastWallJumpDir = 0;
    p.wallJumpLockTimer = 0;
    p.wallSlideTime = 0;
    p.wallStictionTimer = 0;
    p.wallImpactNormal = 0;
    p.wallFrictionPower = 0;
  }

  private isSolidWallWorld(wx: number, wy: number): boolean {
    const rx = Math.floor(wx / ROOM_W);
    const ry = Math.floor(wy / ROOM_H);
    const room = this.roomMap.get(roomKeyOf(rx, ry));
    if (!room) return false;
    const col = Math.floor((wx - rx * ROOM_W) / TILE);
    const row = Math.floor((wy - ry * ROOM_H) / TILE);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    const ch = room.grid[row][col];
    if (ch === '#') return true;
    if (ch === 'C') {
      const cw = this.crackedByKey.get(`${roomKeyOf(rx, ry)}:${col},${row}`);
      return Boolean(cw && !cw.broken);
    }
    if (ch === 'L') {
      const lt = this.looseByKey.get(`${roomKeyOf(rx, ry)}:${col},${row}`);
      return Boolean(lt && (lt.status === 'intact' || lt.status === 'shaking'));
    }
    return false;
  }

  private detectWallContact(moveDir: number): -1 | 0 | 1 {
    const p = this.player;
    const ys = [p.y + 18, p.y + p.h * 0.5, p.y + p.h - 14];
    const rightHits =
      (this.isSolidWallWorld(p.x + p.w + 3, ys[0]) ? 1 : 0) +
      (this.isSolidWallWorld(p.x + p.w + 3, ys[1]) ? 1 : 0) +
      (this.isSolidWallWorld(p.x + p.w + 3, ys[2]) ? 1 : 0);
    const leftHits =
      (this.isSolidWallWorld(p.x - 3, ys[0]) ? 1 : 0) +
      (this.isSolidWallWorld(p.x - 3, ys[1]) ? 1 : 0) +
      (this.isSolidWallWorld(p.x - 3, ys[2]) ? 1 : 0);
    const onRight = rightHits >= 2;
    const onLeft = leftHits >= 2;
    if (onRight && onLeft) {
      return (moveDir !== 0 ? moveDir : p.facing) as -1 | 1;
    }
    if (onRight) return 1;
    if (onLeft) return -1;
    return 0;
  }

  private tryLedgeGrab(moveDir: number, holdingUp: boolean): boolean {
    const p = this.player;
    // Allow auto-catch when moving toward ledge or holding up/jump
    const dirs: Facing[] = moveDir !== 0 ? [moveDir as Facing] : holdingUp ? [p.facing] : [p.facing];

    for (const dir of dirs) {
      const probeX = dir === 1 ? p.x + p.w + 14 : p.x - 14;
      const gCol = Math.floor(probeX / TILE);
      const handRow = Math.floor((p.y + 8) / TILE);

      for (let r = handRow - 1; r <= handRow + 1; r++) {
        const ledgeY = r * TILE;
        if (p.y + 6 < ledgeY - 38 || p.y > ledgeY + 38) continue;

        const tileCenterX = gCol * TILE + TILE / 2;
        const tileCenterY = ledgeY + TILE / 2;
        const isSolid = this.isSolidWorld(tileCenterX, tileCenterY);
        const isLedge = !isSolid && this.isOneWayLedgeWorld(tileCenterX, tileCenterY);
        if (!isSolid && !isLedge) continue;

        // Only grab a one-way ledge from its outside edge, not while jumping straight up through its center
        if (isLedge) {
          const outside = dir === 1 ? p.x + p.w <= gCol * TILE + 26 : p.x >= (gCol + 1) * TILE - 26;
          if (!outside) continue;
        }

        // Above ledge must have 2 tiles of open headroom
        if (this.isSolidWorld(tileCenterX, tileCenterY - TILE)) continue;
        if (this.isSolidWorld(tileCenterX, tileCenterY - TILE * 2)) continue;
        // Space in front of ledge must be open
        const frontX = (gCol - dir) * TILE + TILE / 2;
        if (this.isSolidWorld(frontX, tileCenterY)) continue;
        if (this.isSolidWorld(frontX, tileCenterY - TILE)) continue;

        p.facing = dir;
        p.x = dir === 1 ? gCol * TILE - p.w - 2 : (gCol + 1) * TILE + 2;
        p.y = ledgeY + 8;
        p.vx = 0;
        p.vy = 0;
        p.ledgeTargetX = dir === 1 ? gCol * TILE + 12 : (gCol + 1) * TILE - p.w - 12;
        p.ledgeTargetY = ledgeY - p.h;
        p.action = 'ledge_hang';
        p.actionTimer = 0;
        p.fallStartY = p.y;
        this.clearWallState(p);
        this.audio.ledgeGrab();
        this.spawnBurst(dir === 1 ? gCol * TILE : (gCol + 1) * TILE, ledgeY, 5, '#D1B28C', 60, -40);
        return true;
      }
    }
    return false;
  }

  private tryClimbDownLedge(): boolean {
    const p = this.player;
    const feetY = p.y + p.h;
    const floorRow = Math.floor((feetY + 4) / TILE);
    const ledgeY = floorRow * TILE;

    // Check if near an open edge on either side
    for (const edgeDir of [p.facing, -p.facing as Facing] as const) {
      const checkX = edgeDir === 1 ? p.x + p.w + 18 : p.x - 18;
      if (this.isWalkableWorld(checkX, ledgeY + TILE / 2)) continue;
      if (this.isSolidWorld(checkX, ledgeY + TILE * 1.5)) continue;

      const edgeCol = Math.floor(checkX / TILE) - edgeDir;
      const edgeX = edgeDir === 1 ? (edgeCol + 1) * TILE : edgeCol * TILE;
      if (Math.abs(p.x + p.w / 2 - edgeX) > 34) continue;

      // Turn to face the ledge and hang cleanly
      p.facing = -edgeDir as Facing;
      p.x = edgeDir === 1 ? edgeX + 2 : edgeX - p.w - 2;
      p.y = ledgeY + 8;
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      p.ledgeTargetX = edgeDir === 1 ? edgeX - p.w - 12 : edgeX + 12;
      p.ledgeTargetY = ledgeY - p.h;
      p.action = 'ledge_hang';
      p.actionTimer = 0;
      this.clearWallState(p);
      this.audio.ledgeGrab();
      return true;
    }
    return false;
  }

  private resolveHorizontal(body: { x: number; y: number; w: number; h: number; vx: number }): void {
    const top = body.y + 6;
    const mid = body.y + body.h * 0.5;
    const bot = body.y + body.h - 6;

    if (body.vx > 0) {
      const right = body.x + body.w;
      if (this.isSolidWorld(right, top) || this.isSolidWorld(right, mid) || this.isSolidWorld(right, bot)) {
        body.x = Math.floor(right / TILE) * TILE - body.w - 0.01;
        body.vx = 0;
      }
    } else if (body.vx < 0) {
      const left = body.x;
      if (this.isSolidWorld(left, top) || this.isSolidWorld(left, mid) || this.isSolidWorld(left, bot)) {
        body.x = (Math.floor(left / TILE) + 1) * TILE + 0.01;
        body.vx = 0;
      }
    }

    // Closed portcullis gates
    for (const g of this.gates) {
      if (g.openRatio >= 0.72) continue;
      const gx = g.wx + TILE / 2 - 14;
      const gw = 28;
      const gy = g.bottomY - g.height;
      if (
        body.x < gx + gw &&
        body.x + body.w > gx &&
        body.y + body.h > gy + 10 &&
        body.y < g.bottomY - 6
      ) {
        const bodyCx = body.x + body.w / 2;
        const gateCx = gx + gw / 2;
        if (bodyCx < gateCx) {
          body.x = gx - body.w - 0.01;
        } else {
          body.x = gx + gw + 0.01;
        }
        body.vx = 0;
      }
    }
  }

  private resolveVertical(
    body: {
      x: number;
      y: number;
      w: number;
      h: number;
      vy: number;
      grounded: boolean;
    },
    prevY?: number,
  ): void {
    const left = body.x + 6;
    const right = body.x + body.w - 6;

    if (body.vy >= 0) {
      const bot = body.y + body.h;
      if (this.isSolidWorld(left, bot) || this.isSolidWorld(right, bot)) {
        body.y = Math.floor(bot / TILE) * TILE - body.h;
        body.vy = 0;
        body.grounded = true;
      } else if (prevY !== undefined) {
        const tileTop = Math.floor(bot / TILE) * TILE;
        const prevBot = prevY + body.h;
        if (
          prevBot <= tileTop + 14 &&
          (this.isOneWayLedgeWorld(left, bot) || this.isOneWayLedgeWorld(right, bot))
        ) {
          body.y = tileTop - body.h;
          body.vy = 0;
          body.grounded = true;
        }
      }
      // One-way moving platforms
      if (!body.grounded && prevY !== undefined) {
        const prevBot = prevY + body.h;
        for (const plat of this.platforms) {
          if (
            right > plat.x + 2 &&
            left < plat.x + plat.w - 2 &&
            prevBot <= plat.y + 18 &&
            bot >= plat.y
          ) {
            body.y = plat.y - body.h;
            body.vy = 0;
            body.grounded = true;
            break;
          }
        }
      }
      // Standing atop push blocks (player/enemies)
      if (!body.grounded && prevY !== undefined) {
        const prevBot = prevY + body.h;
        for (const blk of this.pushBlocks) {
          if (blk === body) continue;
          if (
            right > blk.x + 4 &&
            left < blk.x + blk.w - 4 &&
            prevBot <= blk.y + 16 &&
            bot >= blk.y
          ) {
            body.y = blk.y - body.h;
            body.vy = 0;
            body.grounded = true;
            break;
          }
        }
      }
    } else if (body.vy < 0) {
      const top = body.y;
      if (this.isSolidWorld(left, top) || this.isSolidWorld(right, top)) {
        body.y = (Math.floor(top / TILE) + 1) * TILE + 0.01;
        body.vy = 0;
      }
    }
  }

  private isSolidStatic = (rx: number, ry: number, col: number, row: number): boolean => {
    let targetRx = rx;
    let targetRy = ry;
    let targetCol = col;
    let targetRow = row;
    while (targetCol < 0) {
      targetCol += COLS;
      targetRx -= 1;
    }
    while (targetCol >= COLS) {
      targetCol -= COLS;
      targetRx += 1;
    }
    while (targetRow < 0) {
      targetRow += ROWS;
      targetRy -= 1;
    }
    while (targetRow >= ROWS) {
      targetRow -= ROWS;
      targetRy += 1;
    }
    const room = this.roomMap.get(roomKeyOf(targetRx, targetRy));
    if (!room) return false;
    const ch = room.grid[targetRow][targetCol];
    return ch === '#' || ch === '^';
  };

  private isSolidWorld(wx: number, wy: number): boolean {
    const rx = Math.floor(wx / ROOM_W);
    const ry = Math.floor(wy / ROOM_H);
    const room = this.roomMap.get(roomKeyOf(rx, ry));
    if (!room) return false;
    const col = Math.floor((wx - rx * ROOM_W) / TILE);
    const row = Math.floor((wy - ry * ROOM_H) / TILE);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    const ch = room.grid[row][col];
    if (ch === '#' || ch === '^') return true;
    if (ch === 'C') {
      const cw = this.crackedByKey.get(`${roomKeyOf(rx, ry)}:${col},${row}`);
      return Boolean(cw && !cw.broken);
    }
    if (ch === 'L') {
      const lt = this.looseByKey.get(`${roomKeyOf(rx, ry)}:${col},${row}`);
      return Boolean(lt && (lt.status === 'intact' || lt.status === 'shaking'));
    }
    return false;
  }

  private isOneWayLedgeWorld(wx: number, wy: number): boolean {
    const rx = Math.floor(wx / ROOM_W);
    const ry = Math.floor(wy / ROOM_H);
    const room = this.roomMap.get(roomKeyOf(rx, ry));
    if (!room) return false;
    const col = Math.floor((wx - rx * ROOM_W) / TILE);
    const row = Math.floor((wy - ry * ROOM_H) / TILE);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    return room.grid[row][col] === '=';
  }

  private isWalkableWorld(wx: number, wy: number): boolean {
    if (this.isSolidWorld(wx, wy) || this.isOneWayLedgeWorld(wx, wy)) return true;
    for (const plat of this.platforms) {
      if (wx >= plat.x && wx <= plat.x + plat.w && wy >= plat.y - 6 && wy <= plat.y + plat.h + 8) {
        return true;
      }
    }
    return false;
  }

  private updateMovingPlatforms(_dt: number): void {
    const speedScale = this.ngPlus ? 1.18 : 1;
    const p = this.player;
    for (const plat of this.platforms) {
      const prevX = plat.x;
      const prevY = plat.y;
      const phase = ((this.simTime * speedScale + plat.phaseOffset) / plat.cycleSeconds) * Math.PI * 2;
      const t = 0.5 - 0.5 * Math.cos(phase);
      plat.x = plat.startX + (plat.endX - plat.startX) * t;
      plat.y = plat.startY + (plat.endY - plat.startY) * t;
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;

      // Carry grounded player
      if (
        p.grounded &&
        p.x + p.w - 4 > prevX &&
        p.x + 4 < prevX + plat.w &&
        Math.abs(p.y + p.h - prevY) <= 10
      ) {
        p.x += plat.dx;
        p.y += plat.dy;
      }

      // Carry push blocks
      for (const blk of this.pushBlocks) {
        if (
          blk.grounded &&
          blk.x + blk.w - 4 > prevX &&
          blk.x + 4 < prevX + plat.w &&
          Math.abs(blk.y + blk.h - prevY) <= 10
        ) {
          blk.x += plat.dx;
          blk.y += plat.dy;
        }
      }
    }
  }

  private resolvePlayerPushBlocks(p: PlayerState, moveDir: number, dt: number): void {
    for (const blk of this.pushBlocks) {
      const overlapY = p.y + p.h > blk.y + 10 && p.y < blk.y + blk.h - 4;
      if (!overlapY) continue;
      const overlapX = p.x < blk.x + blk.w && p.x + p.w > blk.x;
      if (!overlapX) continue;

      const pCx = p.x + p.w / 2;
      const bCx = blk.x + blk.w / 2;
      const pushDir: -1 | 1 = pCx < bCx ? 1 : -1;

      if (p.grounded && moveDir === pushDir && p.action !== 'dodge') {
        const pushSpeed = 120;
        const oldBx = blk.x;
        blk.vx = pushDir * pushSpeed;
        blk.x += blk.vx * dt;
        this.resolveHorizontal(blk);
        const moved = Math.abs(blk.x - oldBx) > 0.1;
        if (moved) {
          p.pushingDir = pushDir;
          if (this.blockSlideSoundTimer <= 0) {
            this.audio.blockSlide();
            this.blockSlideSoundTimer = 0.24;
          }
        }
      }

      if (pushDir === 1) {
        p.x = blk.x - p.w - 0.01;
      } else {
        p.x = blk.x + blk.w + 0.01;
      }
      if (p.vx * pushDir > 0) p.vx = 0;
    }
  }

  private updatePushBlocks(dt: number): void {
    for (const blk of this.pushBlocks) {
      blk.vx = 0;
      blk.vy = Math.min(920, blk.vy + GRAVITY * dt);
      const prevY = blk.y;
      blk.y += blk.vy * dt;
      blk.grounded = false;
      this.resolveVertical(blk, prevY);
    }
  }

  private updateWindZone(dt: number): void {
    const wz = this.currentRoom.windZone;
    if (!wz) {
      this.currentWindState = null;
      this.lastWindPhase = 'calm';
      return;
    }
    const cycle = Math.max(2.0, wz.periodSec);
    const t = ((this.simTime + (wz.phaseOffset ?? 0)) % cycle + cycle) % cycle;
    const activeStart = cycle - wz.gustSec;
    const teleStart = Math.max(0, activeStart - wz.telegraphSec);
    let phase: 'calm' | 'telegraph' | 'gust' = 'calm';
    let intensity = 0;
    if (t >= activeStart) {
      phase = 'gust';
      const u = (t - activeStart) / Math.max(0.1, wz.gustSec);
      intensity = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI * 0.85 + 0.15);
    } else if (t >= teleStart) {
      phase = 'telegraph';
      intensity = (t - teleStart) / Math.max(0.1, activeStart - teleStart);
    }
    if (phase === 'telegraph' && this.lastWindPhase === 'calm') {
      this.audio.galeHowl();
    }
    this.lastWindPhase = phase;
    this.currentWindState = { dir: wz.dir, phase, intensity };

    if (phase !== 'gust') return;
    const p = this.player;
    const sheltered =
      p.action === 'dead' ||
      p.action === 'wall_slide' ||
      p.action === 'ledge_hang' ||
      p.action === 'ledge_climb' ||
      p.action === 'dodge';
    if (!sheltered) {
      const groundFactor = p.grounded ? 0.52 : 1.0;
      const pushDx = wz.dir * wz.strength * intensity * groundFactor * dt * 0.22;
      p.x += pushDx;
      if (!p.grounded) {
        p.vx += wz.dir * wz.strength * intensity * 0.28 * dt;
      }
      this.resolveHorizontal(p);
    }
    const rKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);
    const rx0 = this.currentRoom.rx * ROOM_W;
    const rx1 = rx0 + ROOM_W;
    for (const blk of this.pushBlocks) {
      if (blk.x < rx0 || blk.x > rx1) continue;
      void rKey;
      blk.x += wz.dir * wz.strength * intensity * 0.08 * dt;
      this.resolveHorizontal(blk);
    }
  }

  private updateMirrorBeams(): void {
    const p = this.player;
    const currentKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);
    const speedScale = this.ngPlus ? 1.15 : 1;
    for (const b of this.mirrorBeams) {
      if (b.linkedGateId) {
        const g = this.gateById.get(b.linkedGateId);
        if (g && g.openRatio > 0.5) {
          b.phase = 'off';
          b.intensity = 0;
          continue;
        }
      }
      if (b.periodSec <= 0) {
        b.phase = 'active';
        b.intensity = 1;
      } else {
        const cycle = b.periodSec / speedScale;
        const active = Math.min(cycle * 0.65, b.activeSec / speedScale);
        const tele = Math.min(cycle - active, b.telegraphSec / speedScale);
        const t = ((this.worldTime + b.phaseOffset) % cycle + cycle) % cycle;
        if (t < active) {
          b.phase = 'active';
          b.intensity = 1;
        } else if (t >= cycle - tele) {
          b.phase = 'telegraph';
          b.intensity = (t - (cycle - tele)) / Math.max(0.05, tele);
        } else {
          b.phase = 'off';
          b.intensity = 0;
        }
      }
      if (b.roomKey !== currentKey || b.phase !== 'active' || p.invulnTimer > 0) continue;
      if (
        p.x + 6 < b.x + b.w &&
        p.x + p.w - 6 > b.x &&
        p.y + 8 < b.y + b.h &&
        p.y + p.h - 4 > b.y
      ) {
        const knock = b.axis === 'vertical' ? (p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1) : -p.facing;
        this.damagePlayer(1, knock * 210);
      }
    }
  }

  private updateEmberVents(): void {
    const p = this.player;
    const currentKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);
    const speedScale = this.ngPlus ? 1.15 : 1;
    for (const v of this.emberVents) {
      const cycle = v.periodSec / speedScale;
      const erupt = Math.min(cycle * 0.5, v.eruptSec / speedScale);
      const tele = Math.min(cycle - erupt, v.telegraphSec / speedScale);
      const t = ((this.worldTime + v.phaseOffset) % cycle + cycle) % cycle;
      if (t < erupt) {
        v.phase = 'erupting';
        v.intensity = 1;
      } else if (t >= cycle - tele) {
        v.phase = 'smoking';
        v.intensity = (t - (cycle - tele)) / Math.max(0.05, tele);
      } else {
        v.phase = 'dormant';
        v.intensity = 0;
      }
      if (v.roomKey !== currentKey || v.phase !== 'erupting' || p.invulnTimer > 0) continue;
      const vx0 = v.wx + 16;
      const vx1 = v.wx + TILE - 16;
      const vy1 = v.wy + TILE;
      const vy0 = vy1 - v.height;
      if (p.x + 6 < vx1 && p.x + p.w - 6 > vx0 && p.y + 10 < vy1 && p.y + p.h > vy0) {
        const knock = p.x + p.w / 2 < v.wx + TILE / 2 ? -1 : 1;
        this.damagePlayer(1, knock * 220);
      }
    }
  }

  private updateFlasksAndFire(dt: number): void {
    const p = this.player;
    for (let i = this.flasks.length - 1; i >= 0; i--) {
      const fl = this.flasks[i];
      fl.life += dt;
      fl.vy = Math.min(920, fl.vy + 1180 * dt);
      fl.x += fl.vx * dt;
      fl.y += fl.vy * dt;
      const hitGround = this.isSolidWorld(fl.x, fl.y + 6);
      const hitPlayer =
        p.invulnTimer <= 0 &&
        fl.x > p.x - 6 &&
        fl.x < p.x + p.w + 6 &&
        fl.y > p.y &&
        fl.y < p.y + p.h;
      if (hitGround || hitPlayer || fl.life > 3.0) {
        const py = hitGround ? Math.floor((fl.y + 6) / TILE) * TILE : p.y + p.h;
        if (hitPlayer) {
          this.damagePlayer(1, Math.sign(fl.vx) * 160, fl.sourceTier);
        }
        this.audio.flaskShatter();
        this.spawnBurst(fl.x, py - 8, 16, '#FF9E3B', 190, -150, true);
        this.firePatches.push({
          id: this.nextWaveId++,
          x: fl.x - 55,
          y: py,
          w: 110,
          life: 0,
          maxLife: 3.0,
          sourceTier: fl.sourceTier,
        });
        this.flasks.splice(i, 1);
      }
    }
    for (let i = this.firePatches.length - 1; i >= 0; i--) {
      const fp = this.firePatches[i];
      fp.life += dt;
      if (Math.random() < 0.35) {
        this.particles.push({
          x: fp.x + Math.random() * fp.w,
          y: fp.y - 4,
          vx: (Math.random() - 0.5) * 35,
          vy: -55 - Math.random() * 55,
          size: 3,
          color: Math.random() < 0.5 ? '#FFD166' : '#F26419',
          alpha: 0.8,
          life: 0,
          maxLife: 0.32,
          gravity: -25,
          glow: true,
        });
      }
      if (
        p.invulnTimer <= 0 &&
        p.action !== 'dodge' &&
        p.x + p.w - 6 > fp.x &&
        p.x + 6 < fp.x + fp.w &&
        p.y + p.h >= fp.y - 26 &&
        p.y + p.h <= fp.y + 12
      ) {
        const knock = p.x + p.w / 2 < fp.x + fp.w / 2 ? -1 : 1;
        this.damagePlayer(1, knock * 140, fp.sourceTier);
      }
      if (fp.life >= fp.maxLife) {
        this.firePatches.splice(i, 1);
      }
    }
  }

  private updateKeystones(dt: number): void {
    const p = this.player;
    for (let i = this.keystones.length - 1; i >= 0; i--) {
      const ks = this.keystones[i];
      if (!ks.falling) {
        ks.telegraphTimer -= dt;
        if (Math.random() < 0.35) {
          this.particles.push({
            x: ks.x + Math.random() * ks.w,
            y: ks.y + ks.h,
            vx: (Math.random() - 0.5) * 20,
            vy: 60 + Math.random() * 60,
            size: 2.5,
            color: '#C7A98B',
            alpha: 0.7,
            life: 0,
            maxLife: 0.45,
            gravity: 160,
          });
        }
        if (ks.telegraphTimer <= 0) {
          ks.falling = true;
          ks.vy = 180;
        }
        continue;
      }
      ks.vy = Math.min(1150, ks.vy + 1450 * dt);
      ks.y += ks.vy * dt;
      if (
        p.invulnTimer <= 0 &&
        p.x + 6 < ks.x + ks.w &&
        p.x + p.w - 6 > ks.x &&
        p.y + 8 < ks.y + ks.h &&
        p.y + p.h > ks.y
      ) {
        this.damagePlayer(1, p.x + p.w / 2 < ks.x + ks.w / 2 ? -190 : 190, ks.sourceTier);
      }
      if (ks.y + ks.h >= ks.targetY) {
        this.audio.tileShatter();
        this.triggerShake(0.16, 4.5);
        this.spawnBurst(ks.x + ks.w / 2, ks.targetY - 8, 16, '#8F7A6A', 210, -180);
        this.keystones.splice(i, 1);
      }
    }
  }

  private findNearbyDialogueTrigger(): DialogueTriggerState | null {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;
    const rKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);
    for (const trig of this.dialogueTriggers) {
      if (trig.completed || trig.roomKey !== rKey) continue;
      if (Math.abs(trig.wx + TILE / 2 - pCx) < 64 && Math.abs(trig.wy + TILE - pFeet) < 56) {
        return trig;
      }
    }
    return null;
  }

  private updateDialogueTriggers(input: InputSnapshot): void {
    if (!input.interactPressed || !this.player.grounded || this.stageFinished) return;
    if (this.findNearbyPickup()) return;
    const trig = this.findNearbyDialogueTrigger();
    if (trig) {
      this.callbacks.onTriggerDialogue?.(trig.id);
    }
  }

  private updatePendulums(_dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pCy = p.y + p.h * 0.5;
    const camCx = this.camX + ROOM_W / 2;
    const camCy = this.camY + ROOM_H / 2;
    const speedScale = this.ngPlus ? 1.18 : 1;

    for (const pen of this.pendulums) {
      pen.angle = pen.maxAngle * Math.sin(this.worldTime * pen.speed * speedScale + pen.phaseOffset);
      pen.bobX = pen.pivotX + Math.sin(pen.angle) * pen.length;
      pen.bobY = pen.pivotY + Math.cos(pen.angle) * pen.length;
      const sign = Math.sign(pen.angle);
      if (sign !== 0 && sign !== pen.lastSign) {
        pen.lastSign = sign;
        if (Math.abs(pen.pivotX - camCx) < ROOM_W * 0.65 && Math.abs(pen.pivotY - camCy) < ROOM_H * 0.7) {
          this.audio.pendulumWhoosh();
        }
      }

      if (p.invulnTimer <= 0 && Math.hypot(pCx - pen.bobX, pCy - pen.bobY) < 38) {
        const knock = pCx < pen.bobX ? -1 : 1;
        this.damagePlayer(1, knock * 230);
      }
    }
  }

  private updateArrows(dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const parryWindow = (this.ngPlus ? 0.24 : 0.3) + STANCES[p.stance].parryBonusSec;

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.life += dt;
      ar.vy += 120 * dt;
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;

      if (!ar.fromPlayer) {
        // Player parry deflects arrows right back!
        const parrying = p.action === 'parry' && p.actionTimer <= parryWindow;
        if (parrying && Math.abs(ar.x - (pCx + p.facing * 20)) < 30 && ar.y > p.y && ar.y < p.y + p.h) {
          ar.fromPlayer = true;
          ar.vx = -ar.vx * 1.35;
          ar.vy = -30;
          p.parrySuccessTimer = 0.25;
          p.parryCooldown = 0.1;
          this.audio.arrowDeflect();
          this.spawnBurst(ar.x, ar.y, 12, '#88F2EA', 160, -100, true);
          continue;
        }
        if (p.invulnTimer <= 0 && ar.x > p.x && ar.x < p.x + p.w && ar.y > p.y && ar.y < p.y + p.h) {
          this.damagePlayer(1, Math.sign(ar.vx) * 180, 'archer');
          this.arrows.splice(i, 1);
          continue;
        }
      } else {
        let hitEnemy = false;
        for (const e of this.enemies) {
          if (e.ai === 'dead') continue;
          if (ar.x > e.x && ar.x < e.x + e.w && ar.y > e.y && ar.y < e.y + e.h) {
            this.damageEnemy(e, 2, Math.sign(ar.vx) * 200, true);
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          this.arrows.splice(i, 1);
          continue;
        }
      }

      if (ar.life > 3.2 || this.isSolidWorld(ar.x, ar.y)) {
        this.arrows.splice(i, 1);
      }
    }
  }

  private updateLooseTiles(dt: number): void {
    const p = this.player;
    const pLeft = p.x + 6;
    const pRight = p.x + p.w - 6;
    const pFeet = p.y + p.h;

    for (const lt of this.looseTiles) {
      if (lt.status === 'broken') continue;

      if (lt.status === 'intact') {
        const playerStanding =
          p.grounded &&
          Math.abs(pFeet - lt.wy) < 6 &&
          pRight > lt.wx + 8 &&
          pLeft < lt.wx + TILE - 8;
        if (playerStanding) {
          lt.status = 'shaking';
          lt.timer = 0.42;
          this.audio.tileRattle();
          this.spawnBurst(lt.wx + TILE / 2, lt.wy + 32, 4, '#A88966', 45, 40);
        }
      } else if (lt.status === 'shaking') {
        lt.timer -= dt;
        if (Math.random() < 0.3) {
          this.particles.push({
            x: lt.wx + 12 + Math.random() * (TILE - 24),
            y: lt.wy + 34,
            vx: (Math.random() - 0.5) * 20,
            vy: 40 + Math.random() * 40,
            size: 3,
            color: '#9B7D5A',
            alpha: 0.75,
            life: 0,
            maxLife: 0.45,
            gravity: 420,
          });
        }
        if (lt.timer <= 0) {
          lt.status = 'falling';
          lt.vy = 80;
        }
      } else if (lt.status === 'falling') {
        lt.vy = Math.min(980, lt.vy + GRAVITY * dt);
        lt.wy += lt.vy * dt;

        // Check crushing enemies below
        for (const e of this.enemies) {
          if (e.ai === 'dead') continue;
          if (
            lt.wx < e.x + e.w &&
            lt.wx + TILE > e.x &&
            lt.wy + 36 > e.y &&
            lt.wy < e.y + e.h
          ) {
            this.damageEnemy(e, 3, 0, true);
          }
        }

        // Check depressing pressure plates below
        for (const pl of this.plates) {
          if (
            Math.abs(lt.wx - pl.wx) < 30 &&
            lt.wy + 36 >= pl.wy + TILE - 10 &&
            lt.wy <= pl.wy + TILE
          ) {
            this.activatePlate(pl);
          }
        }

        // Shatter on solid floor impact
        if (this.isSolidWorld(lt.wx + TILE / 2, lt.wy + 38)) {
          lt.status = 'broken';
          this.audio.tileShatter();
          this.triggerShake(0.16, 4);
          this.spawnBurst(lt.wx + TILE / 2, lt.wy + 24, 14, '#8C6B4A', 180, -180);
        } else if (lt.wy > (lt.ry + 3) * ROOM_H) {
          lt.status = 'broken';
        }
      }
    }
  }

  private updateSpikes(dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;
    const isCareful = p.action === 'careful' || (p.grounded && (this.keysHeld.careful || this.touchHeld.careful));

    for (const sp of this.spikes) {
      const overlapsPlayer =
        pCx > sp.wx + 10 &&
        pCx < sp.wx + TILE - 10 &&
        pFeet >= sp.wy - 4 &&
        pFeet <= sp.wy + 18;

      if (overlapsPlayer && !isCareful) {
        if (sp.extension < 0.25) {
          this.audio.spikeThrust();
        }
        sp.extension = 1;
        sp.holdTimer = 1.35;

        if (p.invulnTimer <= 0) {
          const heavyFall = p.y - p.fallStartY > 180 || p.vy > 420;
          if (heavyFall) {
            this.killPlayer();
          } else {
            this.damagePlayer(2, -p.facing * 200);
          }
        }
      }

      // Enemies pushed onto spikes also take damage
      for (const e of this.enemies) {
        if (e.ai === 'dead') continue;
        const eCx = e.x + e.w / 2;
        const eFeet = e.y + e.h;
        if (eCx > sp.wx + 12 && eCx < sp.wx + TILE - 12 && Math.abs(eFeet - sp.wy) < 12) {
          sp.extension = 1;
          sp.holdTimer = 1.0;
          if (e.flashTimer <= 0) {
            this.damageEnemy(e, 2, -e.facing * 120, false);
          }
        }
      }

      if (sp.holdTimer > 0) {
        sp.holdTimer -= dt;
      } else if (sp.extension > 0) {
        sp.extension = Math.max(0, sp.extension - dt * 2.2);
      }
    }
  }

  private updateChompers(dt: number): void {
    const period = 2.1;
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const camCx = this.camX + ROOM_W / 2;

    for (const ch of this.chompers) {
      const prev = ch.cycleTime;
      ch.cycleTime = (ch.cycleTime + dt) % period;
      if (ch.cycleTime < prev) {
        ch.slammedThisCycle = false;
        ch.clickedThisCycle = false;
      }

      const ct = ch.cycleTime;
      const inCurrentRoom = Math.abs(ch.wx - camCx) < ROOM_W * 0.72 && Math.abs(ch.wy - (this.camY + ROOM_H / 2)) < ROOM_H * 0.75;

      if (ct < 1.15) {
        ch.closeness = 0;
        ch.telegraph = 0;
        ch.dangerous = false;
      } else if (ct < 1.5) {
        const t = (ct - 1.15) / 0.35;
        ch.closeness = t * 0.16;
        ch.telegraph = t;
        ch.dangerous = false;
        if (!ch.clickedThisCycle && inCurrentRoom) {
          ch.clickedThisCycle = true;
          this.audio.chomperClick();
        }
      } else if (ct < 1.72) {
        const t = Math.min(1, (ct - 1.5) / 0.08);
        ch.closeness = 0.16 + t * 0.84;
        ch.telegraph = 0;
        ch.dangerous = ch.closeness > 0.72;
        if (!ch.slammedThisCycle && ch.closeness >= 0.95) {
          ch.slammedThisCycle = true;
          if (inCurrentRoom) {
            this.audio.chomperSlam();
            this.triggerShake(0.12, 3);
            this.spawnBurst(ch.wx + TILE / 2, ch.wy, 8, '#FFE1A6', 110, -60, true);
          }
        }
      } else {
        const t = (ct - 1.72) / (period - 1.72);
        ch.closeness = Math.max(0, 1 - t);
        ch.telegraph = 0;
        ch.dangerous = false;
      }

      if (ch.dangerous && p.invulnTimer <= 0) {
        const seamX = ch.wx + TILE / 2;
        const topY = ch.wy - TILE + 10;
        const botY = ch.wy + TILE;
        if (Math.abs(pCx - seamX) < 18 && p.y + p.h > topY + 12 && p.y < botY - 8) {
          const knockDir = pCx < seamX ? -1 : 1;
          this.damagePlayer(2, knockDir * 240);
        }
      }
    }
  }

  private activatePlate(pl: PlateState): void {
    const gate = this.gateById.get(pl.gateId);
    if (!gate) return;
    if (!pl.wasPressed) {
      this.audio.plateClick();
      if (gate.targetOpen < 0.5) {
        this.audio.gateRumble();
        this.triggerShake(0.18, 3);
        this.showToast(gate.timedSeconds > 0 ? 'Timed gate opened' : 'Gate opened', 1.8);
      }
    }
    gate.targetOpen = 1;
    if (gate.timedSeconds > 0) {
      gate.closeTimer = gate.timedSeconds;
    }
  }

  private updatePlatesAndGates(dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;

    for (const pl of this.plates) {
      const playerOn =
        p.grounded &&
        pCx > pl.wx + 10 &&
        pCx < pl.wx + TILE - 10 &&
        Math.abs(pFeet - (pl.wy + TILE)) < 8;

      let blockOn = false;
      for (const blk of this.pushBlocks) {
        const bCx = blk.x + blk.w / 2;
        if (
          bCx > pl.wx + 4 &&
          bCx < pl.wx + TILE - 4 &&
          Math.abs(blk.y + blk.h - (pl.wy + TILE)) < 10
        ) {
          blockOn = true;
          break;
        }
      }

      const pressed = playerOn || blockOn;
      if (pressed) {
        this.activatePlate(pl);
        pl.depressed = Math.min(1, pl.depressed + dt * 10);
      } else {
        if (pl.counterweight && pl.wasPressed) {
          const gate = this.gateById.get(pl.gateId);
          if (gate && gate.targetOpen > 0.5) {
            gate.targetOpen = 0;
            this.audio.gateRumble();
          }
        }
        pl.depressed = Math.max(0, pl.depressed - dt * 5);
      }
      pl.wasPressed = pressed;
    }

    for (const g of this.gates) {
      if (g.timedSeconds > 0 && g.closeTimer > 0) {
        g.closeTimer = Math.max(0, g.closeTimer - dt);
        if (g.closeTimer <= 0) {
          g.targetOpen = 0;
          this.audio.gateRumble();
        }
      }

      const speed = g.targetOpen > g.openRatio ? 1.85 : g.bossSeal ? 3.2 : 0.48;
      if (Math.abs(g.targetOpen - g.openRatio) <= speed * dt) {
        g.openRatio = g.targetOpen;
      } else {
        g.openRatio += Math.sign(g.targetOpen - g.openRatio) * speed * dt;
      }
    }
  }

  private updateCheckpoints(): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pCy = p.y + p.h / 2;

    for (const cp of this.checkpoints) {
      if (cp.lit) continue;
      const dist = Math.hypot(cp.wx + TILE / 2 - pCx, cp.wy + TILE / 2 - pCy);
      if (dist < 62) {
        cp.lit = true;
        p.sandCharges = p.maxSandCharges;
        if (this.bonuses.hasAegis) {
          p.aegisReady = true;
          p.aegisCooldown = 0;
        }
        this.checkpoint = this.captureCheckpoint();
        this.checkpoint.x = cp.wx + (TILE - PLAYER_W) / 2;
        this.checkpoint.y = cp.wy + TILE - PLAYER_H;
        this.audio.checkpoint();
        this.spawnBurst(cp.wx + TILE / 2, cp.wy + TILE - 38, 16, '#FFD27A', 110, -160, true);
        this.showToast(
          this.bonuses.hasAegis
            ? 'Checkpoint saved · Sands & Aegis refilled'
            : 'Checkpoint saved · Sands refilled',
          2.0,
        );
        this.emitHud();
      }
    }
  }

  private findNearbyPickup(): PickupState | null {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      if (Math.abs(pk.wx + TILE / 2 - pCx) < 48 && Math.abs(pk.wy + TILE - pFeet) < 48) {
        return pk;
      }
    }
    return null;
  }

  private updatePickups(input: InputSnapshot): void {
    const pk = this.findNearbyPickup();
    if (!pk) return;

    if (pk.kind === 'sword') {
      pk.collected = true;
      this.player.hasSword = true;
      this.audio.swordPickup();
      this.spawnBurst(pk.wx + TILE / 2, pk.wy + TILE - 36, 20, '#FFE4A0', 140, -140, true);
      this.showToast('Scimitar acquired · J slash · K parry · L roll', 3.4);
      this.emitHud();
      return;
    }

    if (pk.kind === 'relic' && pk.relicId) {
      pk.collected = true;
      this.knownRelics.add(pk.relicId);
      const entry = RELIC_BY_ID.get(pk.relicId);
      this.audio.relicFound();
      this.spawnBurst(pk.wx + TILE / 2, pk.wy + TILE - 32, 24, '#F5C45E', 160, -170, true);
      this.showToast(`Relic found · ${entry?.name ?? 'Palace Relic'} (+150 Gold)`, 3.2);
      this.callbacks.onRelicCollected(pk.relicId);
      this.emitHud();
      return;
    }

    if (pk.kind === 'sand') {
      if (this.player.sandCharges < this.player.maxSandCharges) {
        pk.collected = true;
        this.player.sandCharges = Math.min(this.player.maxSandCharges, this.player.sandCharges + 1);
        this.audio.potion(false);
        this.spawnBurst(pk.wx + TILE / 2, pk.wy + TILE - 28, 16, '#F2C16B', 110, -130, true);
        this.showToast('Sand Vial · Hold Q to rewind', 2.4);
        this.emitHud();
      }
      return;
    }

    if (!input.interactPressed || !this.player.grounded) return;

    if (pk.kind === 'heal') {
      if (this.player.hp >= this.player.maxHp) {
        this.showToast('Health is already full', 1.4);
        return;
      }
      pk.collected = true;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      this.player.action = 'drink';
      this.player.actionTimer = 0;
      this.audio.potion(false);
      this.spawnBurst(this.player.x + PLAYER_W / 2, this.player.y + 36, 14, '#F26B6B', 90, -120, true);
      this.showToast('Restored 1 health', 1.8);
      this.emitHud();
    } else if (pk.kind === 'max_hp') {
      pk.collected = true;
      this.basePlayerMaxHp = Math.min(ABSOLUTE_MAX_HP, this.basePlayerMaxHp + 1);
      this.player.maxHp = Math.min(ABSOLUTE_MAX_HP, this.basePlayerMaxHp + this.bonuses.bonusMaxHp);
      this.player.hp = this.player.maxHp;
      this.player.action = 'drink';
      this.player.actionTimer = 0;
      this.audio.potion(true);
      this.spawnBurst(this.player.x + PLAYER_W / 2, this.player.y + 36, 22, '#62E2DA', 130, -160, true);
      this.showToast('Max health increased · Fully restored', 2.4);
      this.emitHud();
    }
  }

  private updateBossTrigger(): void {
    if (this.bossTriggered || !this.currentRoom.isThroneRoom) return;
    const rKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);
    const boss = this.enemies.find((e) => e.roomKey === rKey && isBossTier(e.tier) && e.ai !== 'dead');
    if (!boss) return;

    const entrySeal = this.gates.find((g) => g.roomKey === rKey && g.bossSeal && g.startsOpen);
    const pCx = this.player.x + this.player.w / 2;
    const pastEntry = entrySeal
      ? Math.abs(pCx - (entrySeal.wx + TILE / 2)) > TILE * 1.4 &&
        pCx > this.currentRoom.rx * ROOM_W + TILE * 2.1 &&
        pCx < (this.currentRoom.rx + 1) * ROOM_W - TILE * 2.1
      : true;

    if (pastEntry) {
      this.bossTriggered = true;
      if (entrySeal) entrySeal.targetOpen = 0;
      this.audio.bossPhase();
      this.triggerShake(0.32, 6);
      this.showBanner(boss.name, 2.6);
    }
  }

  private breakCrackedWallsInBox(left: number, right: number, top: number, bot: number): void {
    for (const cw of this.crackedWalls) {
      if (cw.broken) continue;
      if (left < cw.wx + TILE && right > cw.wx && top < cw.wy + TILE && bot > cw.wy) {
        cw.broken = true;
        this.audio.wallBreak();
        this.triggerShake(0.18, 4.5);
        this.spawnBurst(cw.wx + TILE / 2, cw.wy + TILE / 2, 18, '#A68868', 180, -160);
      }
    }
  }

  private executePlungeImpact(): void {
    const p = this.player;
    const cx = p.x + p.w / 2;
    const bot = p.y + p.h;
    const radius = this.bonuses.plungeRadius;
    const wallReach = Math.max(72, Math.round(radius * 0.72));
    const dmg = 2 + this.bonuses.plungeBonusDamage;
    this.audio.plungeSlam();
    this.triggerShake(0.24, this.bonuses.plungeBonusDamage > 0 ? 7.5 : 6);
    this.spawnBurst(cx, bot - 4, this.bonuses.plungeBonusDamage > 0 ? 28 : 20, '#FFD27A', 240, -170, true);
    this.breakCrackedWallsInBox(cx - wallReach, cx + wallReach, p.y, bot + 12);

    for (const e of this.enemies) {
      if (e.ai === 'dead') continue;
      if (Math.abs(e.x + e.w / 2 - cx) < radius && Math.abs(e.y + e.h - bot) < 64) {
        if (
          (e.tier === 'shieldbearer' || e.tier === 'juggernaut') &&
          e.guardBrokenTimer <= 0
        ) {
          e.guardBrokenTimer = 2.4;
          this.audio.shieldBreak();
          this.showToast(e.tier === 'juggernaut' ? 'Poise broken!' : 'Guard broken!', 1.2);
        }
        if (e.tier === 'immortal' && e.ai === 'cross_guard') {
          e.crossGuardActive = false;
          e.ai = 'staggered';
          e.stateTimer = 0;
          e.stateDuration = 1.2;
          this.audio.shieldBreak();
          this.showToast('Cross-guard shattered!', 1.2);
        }
        const dir = e.x + e.w / 2 >= cx ? 1 : -1;
        this.damageEnemy(e, dmg, dir * 220, true);
      }
    }
  }

  private checkPlayerSlashHits(): void {
    const p = this.player;
    const stance = STANCES[p.stance];
    const reach = stance.reach;
    const hitLeft = p.facing === 1 ? p.x + p.w * 0.4 : p.x + p.w * 0.6 - reach;
    const hitRight = hitLeft + reach;
    const hitTop = p.y + 10;
    const hitBot = p.y + p.h - 10;

    this.breakCrackedWallsInBox(hitLeft, hitRight, hitTop, hitBot);

    for (const e of this.enemies) {
      if (e.ai === 'dead' || e.ai === 'feint' || p.slashHitIds.has(e.id)) continue;
      if (hitLeft < e.x + e.w && hitRight > e.x && hitTop < e.y + e.h && hitBot > e.y) {
        p.slashHitIds.add(e.id);
        const cfg = ENEMY_CONFIG[e.tier];
        const facingPlayer =
          (e.x + e.w / 2 > p.x + p.w / 2 && e.facing === -1) ||
          (e.x + e.w / 2 < p.x + p.w / 2 && e.facing === 1);

        if (e.tier === 'immortal' && e.ai === 'cross_guard' && facingPlayer) {
          if (stance.breaksShieldOnSlash || stance.slashDamage >= 2) {
            e.crossGuardActive = false;
            e.ai = 'staggered';
            e.stateTimer = 0;
            e.stateDuration = 1.25;
            this.audio.shieldBreak();
            this.showToast('Cross-guard shattered!', 1.3);
            this.damageEnemy(e, stance.slashDamage, p.facing * stance.knockback, true);
          } else {
            // Light slash triggers a counter-slash!
            e.crossGuardActive = false;
            e.ai = 'strike';
            e.stateTimer = 0;
            e.stateDuration = 0.2;
            e.unblockable = false;
            e.hitPlayerThisSwing = false;
            e.parriedThisSwing = false;
            e.vx = e.facing * 240;
            p.vx = -p.facing * 150;
            this.audio.parry();
            this.hitStopTimer = 0.05;
            this.spawnBurst(
              (p.x + p.w / 2 + e.x + e.w / 2) / 2,
              p.y + 42,
              14,
              '#F2C16B',
              210,
              -140,
              true,
            );
            this.showToast('Cross-guard! Break with Ironbreaker, Plunge, or Solar', 1.8);
          }
          continue;
        }

        if (e.ai === 'staggered') {
          this.damageEnemy(e, stance.riposteDamage, p.facing * (stance.knockback + 65), true);
          p.sandCharges = Math.min(p.maxSandCharges, p.sandCharges + 1);
          if (stance.healOnRiposte && p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + 1);
            this.audio.potion(false);
            this.spawnBurst(p.x + p.w / 2, p.y + 38, 12, '#6EE6A8', 95, -120, true);
            this.showToast('Lotus Riposte! +1 HP', 1.2);
          } else {
            this.showToast('Riposte!', 1.0);
          }
          this.emitHud();
        } else if (
          e.ai === 'recover' ||
          e.ai === 'hurt' ||
          e.ai === 'cast' ||
          e.guardBrokenTimer > 0 ||
          !facingPlayer
        ) {
          const dmg =
            !facingPlayer && e.tier === 'shieldbearer'
              ? Math.max(2, stance.slashDamage)
              : stance.slashDamage;
          this.damageEnemy(e, dmg, p.facing * stance.knockback, dmg >= 2);
        } else if (e.tier === 'shieldbearer' && stance.breaksShieldOnSlash) {
          e.guardBrokenTimer = 2.4;
          this.audio.shieldBreak();
          this.showToast('Guard shattered!', 1.2);
          this.damageEnemy(e, stance.slashDamage, p.facing * stance.knockback, true);
        } else if (e.tier === 'shieldbearer' || Math.random() < cfg.blockChance) {
          e.ai = 'parry';
          e.stateTimer = 0;
          e.stateDuration = 0.28;
          e.vx = p.facing * 60;
          p.vx = -p.facing * 140;
          this.audio.block();
          this.hitStopTimer = 0.04;
          const sx = (p.x + p.w / 2 + e.x + e.w / 2) / 2;
          this.spawnBurst(sx, p.y + 42, 10, '#FFE4A8', 180, -140, true);
          if (e.tier === 'shieldbearer') {
            this.showToast('Parry, roll behind, or plunge to break shield', 1.8);
          }
        } else {
          this.damageEnemy(e, stance.slashDamage, p.facing * stance.knockback, stance.slashDamage >= 2);
        }
      }
    }
  }

  private damageEnemy(e: EnemyState, amount: number, knockVx: number, heavy: boolean): void {
    if (e.ai === 'dead' || e.ai === 'phase_shift') return;
    e.hp = Math.max(0, e.hp - amount);
    e.flashTimer = 0.14;
    const hasPoise =
      e.tier === 'juggernaut' &&
      !heavy &&
      e.guardBrokenTimer <= 0 &&
      e.ai !== 'staggered';
    e.vx = hasPoise ? e.vx * 0.65 : knockVx;
    this.hitStopTimer = heavy ? 0.075 : 0.045;
    this.audio.hit(heavy);
    this.triggerShake(heavy ? 0.18 : 0.1, heavy ? 5 : 3);
    this.spawnBurst(
      e.x + e.w / 2,
      e.y + 44,
      heavy ? 18 : 10,
      heavy ? '#FFE4A0' : '#F29A6B',
      heavy ? 240 : 160,
      -150,
      true,
    );

    if (e.hp <= 0) {
      e.ai = 'dead';
      e.crossGuardActive = false;
      e.hookActive = false;
      e.unblockable = false;
      e.stateTimer = 0;
      e.vx = knockVx * 0.5;
      this.callbacks.onEnemyDefeated?.(e.tier, this.stage.index);
      if (isBossTier(e.tier)) {
        this.onBossDefeated(e);
      }
      this.emitHud();
      return;
    }

    // Trigger Boss Phase 2 at <= half HP
    if (isBossTier(e.tier) && e.phase === 1 && e.hp <= Math.ceil(e.maxHp / 2)) {
      e.phase = 2;
      e.ai = 'phase_shift';
      e.unblockable = false;
      e.stateTimer = 0;
      e.stateDuration = 0.85;
      e.vx = 0;
      this.audio.bossPhase();
      this.triggerShake(0.35, 7);
      this.spawnBurst(e.x + e.w / 2, e.y + 52, 28, '#FFA83E', 240, -240, true);
      this.showToast(
        e.tier === 'warden'
          ? 'The Warden superheats the forge'
          : e.tier === 'arbiter'
            ? 'The Obsidian Arbiter awakens the Eclipse'
            : 'The Vizier ignites his blade',
        2.4,
      );
      this.emitHud();
      return;
    }

    if (e.tier === 'juggernaut' && heavy) {
      e.guardBrokenTimer = Math.max(e.guardBrokenTimer, 1.4);
    }

    if (!hasPoise && e.ai !== 'staggered') {
      e.ai = 'hurt';
      e.crossGuardActive = false;
      e.hookActive = false;
      e.unblockable = false;
      e.stateTimer = 0;
      e.stateDuration = heavy ? 0.34 : 0.24;
    }
    this.emitHud();
  }

  private onBossDefeated(e: EnemyState): void {
    for (const g of this.gates) {
      if (g.roomKey === e.roomKey && g.bossSeal) {
        g.targetOpen = 1;
      }
    }
    this.waves = [];
    this.keystones = [];
    this.flasks = [];
    this.audio.victory();
    this.audio.gateRumble();
    this.triggerShake(0.4, 7);
    this.showBanner(
      e.tier === 'warden'
        ? 'Forge Unsealed'
        : e.tier === 'arbiter'
          ? 'Vault Unsealed'
          : 'Sanctuary Unsealed',
      2.8,
    );
    this.showToast(
      e.tier === 'warden'
        ? 'Proceed left to descend to the Sunken Observatory'
        : e.tier === 'arbiter'
          ? 'Proceed right to ascend to the High Sanctum'
          : 'Proceed right to free the princess',
      3.4,
    );
    if (e.tier === 'vizier' && !this.completedDialogues.has('dlg_vizier')) {
      this.pendingVizierDialogueTimer = 0.85;
    }
    this.checkpoint = this.captureCheckpoint();
  }

  private damagePlayer(amount: number, knockVx: number, sourceTier?: EnemyTier): void {
    const p = this.player;
    if (p.invulnTimer > 0 || p.action === 'dead') return;
    if (p.aegisReady && amount > 0) {
      p.aegisReady = false;
      p.aegisCooldown = this.bonuses.aegisRegenSec;
      p.invulnTimer = this.bonuses.postHitInvuln;
      p.vx = knockVx * 0.6;
      this.hitStopTimer = 0.05;
      this.triggerShake(0.16, 4.5);
      this.audio.parry();
      this.spawnBurst(p.x + p.w / 2, p.y + 44, 18, '#62E2DA', 210, -140, true);
      this.showToast('Aegis absorbed the blow', 1.4);
      this.emitHud();
      return;
    }
    p.hp = Math.max(0, p.hp - amount);
    p.invulnTimer = this.bonuses.postHitInvuln;
    if (this.bonuses.hasAegis) {
      p.aegisCooldown = this.bonuses.aegisRegenSec;
    }
    p.vx = knockVx;
    this.hitStopTimer = 0.055;
    this.triggerShake(0.22, 6);
    this.spawnBurst(p.x + p.w / 2, p.y + 44, 14, '#E85B5B', 190, -140);

    if (p.hp <= 0) {
      this.killPlayer(sourceTier);
    } else {
      p.action = 'hurt';
      p.actionTimer = 0;
      this.clearWallState(p);
      this.audio.playerHurt();
      this.emitHud();
    }
  }

  private killPlayer(sourceTier?: EnemyTier): void {
    const p = this.player;
    if (p.action === 'dead') return;
    p.hp = 0;
    p.action = 'dead';
    p.actionTimer = 0;
    p.vx = 0;
    this.clearWallState(p);
    this.deathTimer = 0;
    this.stageDeaths += 1;
    this.totalDeaths += 1;
    if (sourceTier) {
      this.callbacks.onPlayerFallenToEnemy?.(sourceTier);
    }
    this.audio.playerDeath();
    this.triggerShake(0.3, 8);
    this.emitHud();
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;
    const currentKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);

    for (const e of this.enemies) {
      e.animTime += dt;
      if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
      if (e.guardBrokenTimer > 0) e.guardBrokenTimer = Math.max(0, e.guardBrokenTimer - dt);
      e.stateTimer += dt;

      if (e.ai === 'dead') {
        e.vx *= 0.85;
        e.vy = Math.min(900, e.vy + GRAVITY * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        this.resolveHorizontal(e);
        this.resolveVertical(e);
        continue;
      }

      if (e.roomKey !== currentKey) continue;
      if (isBossTier(e.tier) && !this.bossTriggered) {
        this.updateSash(e.sashPoints, e.x + e.w / 2 - e.facing * 6, e.y + e.h - 54, e.facing, 0, dt);
        continue;
      }

      const cfg = ENEMY_CONFIG[e.tier];
      const windupMult = this.ngPlus ? 0.82 : 1;
      const eCx = e.x + e.w / 2;
      const eFeet = e.y + e.h;
      const dx = pCx - eCx;
      const dist = Math.abs(dx);
      const sameTier = Math.abs(eFeet - pFeet) < 76;

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.waveCooldown > 0) e.waveCooldown -= dt;

      switch (e.ai) {
        case 'patrol': {
          e.vx = e.facing * (cfg.speed * 0.45);
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x >= e.patrolMaxX) e.facing = -1;
          const aggro = e.tier === 'archer' || e.tier === 'alchemist' ? 540 : 400;
          if (sameTier && dist < aggro && p.action !== 'dead') {
            e.ai = 'en_garde';
            e.stateTimer = 0;
          }
          break;
        }
        case 'en_garde': {
          e.crossGuardActive = false;
          e.hookActive = false;
          e.unblockable = false;
          if (!sameTier || dist > 660) {
            if (!isBossTier(e.tier)) {
              e.ai = 'patrol';
            }
            e.vx = 0;
            break;
          }
          e.facing = dx >= 0 ? 1 : -1;

          // Archer keeps distance & fires parry-deflectable arrows
          if (e.tier === 'archer') {
            if (dist < 160) e.vx = -e.facing * cfg.speed * 0.8;
            else if (dist > 420) e.vx = e.facing * cfg.speed * 0.7;
            else e.vx *= 0.7;
            if (dist <= 500 && e.attackCooldown <= 0) {
              e.ai = 'shoot_windup';
              e.stateTimer = 0;
              e.stateDuration = cfg.windup * windupMult;
              e.vx = 0;
              this.audio.telegraph();
            }
            break;
          }

          // Sunfire Alchemist keeps mid-range, lobs naphtha flasks, sweeps censer close
          if (e.tier === 'alchemist') {
            if (dist < 105 && e.attackCooldown <= 0) {
              if (Math.random() < 0.42) {
                e.ai = 'backstep';
                e.stateTimer = 0;
                e.stateDuration = 0.3;
                e.vx = -e.facing * 290;
                e.attackCooldown = 0.55;
                this.spawnBurst(eCx, eFeet - 16, 8, '#FFAE42', 120, -80, true);
              } else {
                e.ai = 'windup';
                e.stateTimer = 0;
                e.stateDuration = cfg.windup * windupMult;
                e.unblockable = false;
                e.hitPlayerThisSwing = false;
                e.parriedThisSwing = false;
                e.vx = 0;
                this.audio.telegraph();
              }
              break;
            }
            if (dist < 185) e.vx = -e.facing * cfg.speed * 0.78;
            else if (dist > 380) e.vx = e.facing * cfg.speed * 0.75;
            else e.vx *= 0.72;
            if (dist >= 115 && dist <= 470 && e.waveCooldown <= 0) {
              e.ai = 'flask_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.54 * windupMult;
              e.vx = 0;
              e.waveCooldown = 2.6;
              this.audio.telegraph();
            }
            break;
          }

          const desiredDist = cfg.reach - 16;
          if (dist > desiredDist + 14) {
            e.vx = e.facing * cfg.speed;
          } else if (dist < desiredDist - 22) {
            e.vx = -e.facing * cfg.speed * 0.55;
          } else {
            e.vx *= 0.7;
          }

          // Qanat Juggernaut: Armored Charge & Seismic Maul
          if (e.tier === 'juggernaut') {
            if (dist > 155 && dist < 380 && e.waveCooldown <= 0) {
              e.ai = 'charge_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.85 * windupMult;
              e.unblockable = true;
              e.hitPlayerThisSwing = false;
              e.vx = 0;
              e.waveCooldown = 3.8;
              this.audio.telegraph();
              break;
            }
            if (dist <= 150 && e.attackCooldown <= 0 && Math.random() < 0.08) {
              e.ai = 'slam_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.78 * windupMult;
              e.unblockable = true;
              e.vx = 0;
              e.attackCooldown = 1.65;
              this.audio.telegraph();
              break;
            }
          }

          // Chain-Halberd Inquisitor: Hook-Tether Thrust & Vaulting Cleave
          if (e.tier === 'inquisitor') {
            if (dist > 145 && dist <= 235 && e.waveCooldown <= 0) {
              e.ai = 'hook_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.58 * windupMult;
              e.unblockable = false;
              e.hookLength = 0;
              e.hookActive = false;
              e.hitPlayerThisSwing = false;
              e.parriedThisSwing = false;
              e.vx = 0;
              e.waveCooldown = 3.1;
              this.audio.chainRattle();
              break;
            }
            if (dist > 115 && dist <= 220 && e.attackCooldown <= 0 && Math.random() < 0.045) {
              e.ai = 'vault_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.62 * windupMult;
              e.unblockable = true;
              e.hitPlayerThisSwing = false;
              e.vx = 0;
              e.attackCooldown = 1.5;
              this.audio.telegraph();
              break;
            }
          }

          // Twin-Scimitar Immortal: Cross-Guard, Whirlwind Advance, Shadow Feint
          if (e.tier === 'immortal') {
            if (dist < 140 && e.waveCooldown <= 0 && Math.random() < 0.06) {
              e.ai = 'cross_guard';
              e.crossGuardActive = true;
              e.stateTimer = 0;
              e.stateDuration = 0.85;
              e.vx = 0;
              e.waveCooldown = 3.0;
              this.audio.block();
              break;
            }
            if (dist >= 110 && dist < 245 && e.waveCooldown <= 0) {
              e.ai = 'whirlwind';
              e.stateTimer = 0;
              e.stateDuration = 0.82;
              e.whirlTickTimer = 0;
              e.unblockable = false;
              e.vx = e.facing * 245;
              e.waveCooldown = 3.2;
              this.audio.slash();
              break;
            }
            if (dist < 95 && e.attackCooldown <= 0 && Math.random() < 0.035) {
              e.ai = 'feint';
              e.stateTimer = 0;
              e.stateDuration = 0.34;
              e.vx = e.facing * 430;
              e.attackCooldown = 0.9;
              this.audio.dodgeRoll();
              this.spawnBurst(eCx, eFeet - 36, 10, '#E9A045', 140, -60, true);
              break;
            }
          }

          // Obsidian Arbiter (Stage 7 Boss)
          if (e.tier === 'arbiter') {
            if (e.phase === 2 && e.waveCooldown <= 0 && Math.random() < 0.5) {
              e.ai = 'cast_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.58 * windupMult;
              e.unblockable = true;
              e.vx = 0;
              e.waveCooldown = 3.4;
              this.audio.chainRattle();
              break;
            }
            if (e.waveCooldown <= 0 && dist < 390) {
              e.ai = 'slam_windup';
              e.stateTimer = 0;
              e.stateDuration = (e.phase === 2 ? 0.6 : 0.7) * windupMult;
              e.unblockable = true;
              e.vx = 0;
              e.waveCooldown = e.phase === 2 ? 2.7 : 3.5;
              this.audio.telegraph();
              break;
            }
            if (dist > 140 && dist < 310 && e.attackCooldown <= 0 && Math.random() < 0.05) {
              e.ai = 'vault_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.62 * windupMult;
              e.unblockable = true;
              e.hitPlayerThisSwing = false;
              e.vx = 0;
              e.attackCooldown = 1.45;
              this.audio.telegraph();
              break;
            }
          }

          // Assassin quick backstep-lunge
          if (e.tier === 'assassin' && dist > 110 && dist < 210 && e.attackCooldown <= 0 && Math.random() < 0.06) {
            e.ai = 'lunge_windup';
            e.stateTimer = 0;
            e.stateDuration = 0.44 * windupMult;
            e.unblockable = false;
            e.hitPlayerThisSwing = false;
            e.parriedThisSwing = false;
            e.vx = -e.facing * 90;
            this.audio.telegraph();
            break;
          }

          // Brass Warden shockwave slam (Phase 1 when close or Phase 2 periodically)
          if (e.tier === 'warden' && e.waveCooldown <= 0 && dist < 340) {
            e.ai = 'slam_windup';
            e.stateTimer = 0;
            e.stateDuration = (e.phase === 2 ? 0.62 : 0.72) * windupMult;
            e.unblockable = true;
            e.vx = 0;
            e.waveCooldown = e.phase === 2 ? 2.6 : 3.8;
            this.audio.telegraph();
            break;
          }

          // Vizier Phase 2 ranged ember wave
          if (e.tier === 'vizier' && e.phase === 2 && dist > 230 && e.waveCooldown <= 0) {
            e.ai = 'cast_windup';
            e.stateTimer = 0;
            e.stateDuration = 0.56 * windupMult;
            e.vx = 0;
            e.waveCooldown = 3.2;
            this.audio.telegraph();
            break;
          }

          // Vizier Phase 2 long telegraphed lunge
          if (
            e.tier === 'vizier' &&
            e.phase === 2 &&
            dist > 120 &&
            dist < 245 &&
            e.attackCooldown <= 0 &&
            Math.random() < 0.045
          ) {
            e.ai = 'lunge_windup';
            e.stateTimer = 0;
            e.stateDuration = 0.58 * windupMult;
            e.unblockable = false;
            e.hitPlayerThisSwing = false;
            e.parriedThisSwing = false;
            e.vx = 0;
            this.audio.telegraph();
            break;
          }

          // Standard melee wind-up
          if (dist <= cfg.reach + 8 && e.attackCooldown <= 0) {
            e.ai = 'windup';
            e.stateTimer = 0;
            e.stateDuration =
              (isBossTier(e.tier) && e.phase === 2 ? cfg.windup * 0.9 : cfg.windup) * windupMult;
            e.unblockable = false;
            e.hitPlayerThisSwing = false;
            e.parriedThisSwing = false;
            e.vx = 0;
            this.audio.telegraph();
          }
          break;
        }
        case 'shoot_windup': {
          e.vx *= 0.8;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'shoot';
            e.stateTimer = 0;
            e.stateDuration = 0.24;
            e.attackCooldown = cfg.cooldown;
            this.arrows.push({
              id: this.nextWaveId++,
              x: eCx + e.facing * 20,
              y: e.y + 40,
              vx: e.facing * (this.ngPlus ? 470 : 410),
              vy: -25,
              fromPlayer: false,
              life: 0,
            });
            this.audio.arrowShoot();
          }
          break;
        }
        case 'flask_windup': {
          e.vx *= 0.8;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'shoot';
            e.stateTimer = 0;
            e.stateDuration = 0.28;
            const flightTime = 0.72;
            const targetVx = Math.max(-390, Math.min(390, dx / flightTime));
            this.flasks.push({
              id: this.nextWaveId++,
              x: eCx + e.facing * 18,
              y: e.y + 34,
              vx: targetVx,
              vy: -420,
              life: 0,
              sourceTier: e.tier,
            });
            this.audio.slash();
          }
          break;
        }
        case 'charge_windup': {
          e.vx *= 0.7;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'charge';
            e.stateTimer = 0;
            e.stateDuration = 1.25;
            e.vx = e.facing * (this.ngPlus ? 430 : 385);
            this.audio.horseCharge();
            this.spawnBurst(eCx, eFeet - 10, 12, '#C7A27C', 160, -90);
          }
          break;
        }
        case 'charge': {
          e.vx = e.facing * (this.ngPlus ? 430 : 385);
          if (
            !e.hitPlayerThisSwing &&
            p.invulnTimer <= 0 &&
            p.x + p.w > e.x &&
            p.x < e.x + e.w &&
            p.y + p.h > e.y + 8 &&
            p.y < e.y + e.h
          ) {
            e.hitPlayerThisSwing = true;
            this.damagePlayer(1, e.facing * 300, e.tier);
          }
          const probeWallX = e.facing === 1 ? e.x + e.w + 8 : e.x - 8;
          const roomOx = this.currentRoom.rx * ROOM_W;
          const hitBound =
            e.x <= roomOx + TILE * 1.15 && e.facing === -1 ||
            e.x + e.w >= roomOx + ROOM_W - TILE * 1.15 && e.facing === 1;
          if (this.isSolidWorld(probeWallX, e.y + e.h * 0.5) || hitBound) {
            e.ai = 'staggered';
            e.unblockable = false;
            e.stateTimer = 0;
            e.stateDuration = 1.8;
            e.guardBrokenTimer = 2.0;
            e.vx = -e.facing * 140;
            this.audio.maulSlam();
            this.triggerShake(0.32, 7.5);
            this.spawnBurst(probeWallX, e.y + e.h * 0.5, 22, '#BFA382', 220, -180);
            this.showToast('Juggernaut staggered!', 1.4);
          } else if (e.stateTimer >= e.stateDuration) {
            e.ai = 'recover';
            e.unblockable = false;
            e.stateTimer = 0;
            e.stateDuration = 0.65;
          }
          break;
        }
        case 'hook_windup': {
          e.vx *= 0.8;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'hook';
            e.stateTimer = 0;
            e.stateDuration = 0.34;
            e.hookActive = true;
            this.audio.chainRattle();
          }
          break;
        }
        case 'hook': {
          e.vx *= 0.75;
          const u = Math.min(1, e.stateTimer / e.stateDuration);
          e.hookLength = Math.sin(u * Math.PI) * 220;
          const tipX = eCx + e.facing * (e.hookLength ?? 0);
          const inChain =
            (e.facing === 1 && pCx >= eCx && pCx <= tipX + 20) ||
            (e.facing === -1 && pCx <= eCx && pCx >= tipX - 20);
          if (inChain && sameTier && !e.hitPlayerThisSwing && !e.parriedThisSwing && u < 0.75) {
            const stance = STANCES[p.stance];
            const parryWindow = (this.ngPlus ? 0.24 : 0.3) + stance.parryBonusSec;
            const playerParrying = p.action === 'parry' && p.actionTimer <= parryWindow;
            if (playerParrying) {
              e.parriedThisSwing = true;
              e.hookActive = false;
              e.hookLength = 0;
              e.ai = 'staggered';
              e.stateTimer = 0;
              e.stateDuration = 1.35 + stance.staggerBonusSec;
              e.vx = e.facing * 260;
              p.parrySuccessTimer = 0.25;
              this.hitStopTimer = 0.07;
              this.audio.parry();
              this.spawnBurst(pCx + p.facing * 18, p.y + 42, 18, '#88F2EA', 220, -150, true);
              this.showToast('Chain parried!', 1.2);
              break;
            }
            if (p.invulnTimer <= 0) {
              e.hitPlayerThisSwing = true;
              this.damagePlayer(1, -e.facing * 320, e.tier);
              p.vy = -120;
            }
          }
          if (e.stateTimer >= e.stateDuration) {
            e.hookActive = false;
            e.hookLength = 0;
            e.ai = 'recover';
            e.stateTimer = 0;
            e.stateDuration = 0.45;
          }
          break;
        }
        case 'vault_windup': {
          e.vx *= 0.7;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'vault';
            e.stateTimer = 0;
            e.stateDuration = 0.9;
            e.vy = -490;
            e.vx = e.facing * (e.tier === 'arbiter' ? 320 : 285);
            e.grounded = false;
            this.audio.jump();
          }
          break;
        }
        case 'vault': {
          if (e.stateTimer > 0.14 && e.grounded) {
            this.audio.maulSlam();
            this.triggerShake(0.24, 6);
            this.spawnBurst(eCx, eFeet - 6, 20, '#F27D42', 220, -170, true);
            if (!e.hitPlayerThisSwing && p.invulnTimer <= 0 && dist < 82 && sameTier) {
              e.hitPlayerThisSwing = true;
              this.damagePlayer(1, (dx >= 0 ? 1 : -1) * 260, e.tier);
            }
            e.ai = 'recover';
            e.unblockable = false;
            e.stateTimer = 0;
            e.stateDuration = 0.52;
          } else if (e.stateTimer >= e.stateDuration) {
            e.ai = 'recover';
            e.unblockable = false;
            e.stateTimer = 0;
            e.stateDuration = 0.45;
          }
          break;
        }
        case 'cross_guard': {
          e.vx *= 0.7;
          e.crossGuardActive = true;
          e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer >= e.stateDuration) {
            e.crossGuardActive = false;
            e.ai = 'en_garde';
            e.stateTimer = 0;
          }
          break;
        }
        case 'whirlwind': {
          e.vx = e.facing * 245;
          e.whirlTickTimer = (e.whirlTickTimer ?? 0) - dt;
          if (e.whirlTickTimer <= 0) {
            e.whirlTickTimer = 0.26;
            this.audio.slash();
            if (dist < 64 && sameTier) {
              const stance = STANCES[p.stance];
              const parryWindow = (this.ngPlus ? 0.24 : 0.3) + stance.parryBonusSec;
              if (p.action === 'parry' && p.actionTimer <= parryWindow) {
                e.ai = 'staggered';
                e.stateTimer = 0;
                e.stateDuration = 1.1 + stance.staggerBonusSec;
                e.vx = -e.facing * 180;
                p.parrySuccessTimer = 0.25;
                this.audio.parry();
                this.spawnBurst(pCx, p.y + 42, 16, '#88F2EA', 210, -140, true);
                break;
              }
              if (p.invulnTimer <= 0) {
                this.damagePlayer(1, e.facing * 200, e.tier);
              }
            }
          }
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'recover';
            e.stateTimer = 0;
            e.stateDuration = 0.48;
          }
          break;
        }
        case 'feint': {
          if (e.stateTimer >= e.stateDuration) {
            e.facing = pCx >= e.x + e.w / 2 ? 1 : -1;
            e.ai = 'windup';
            e.stateTimer = 0;
            e.stateDuration = 0.32 * windupMult;
            e.unblockable = false;
            e.hitPlayerThisSwing = false;
            e.parriedThisSwing = false;
            e.vx = 0;
            this.audio.telegraph();
          }
          break;
        }
        case 'slam_windup': {
          e.vx *= 0.75;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'slam';
            e.unblockable = false;
            e.stateTimer = 0;
            e.stateDuration = 0.42;
            if (e.tier === 'juggernaut') {
              this.audio.maulSlam();
              this.triggerShake(0.3, 7);
              this.spawnBurst(eCx, eFeet - 6, 22, '#E6B88A', 220, -160);
              for (const dir of [-1, 1]) {
                this.waves.push({
                  id: this.nextWaveId++,
                  x: eCx + dir * 28,
                  y: eFeet,
                  vx: dir * 280,
                  life: 0,
                  maxLife: 0.72,
                  sourceTier: 'juggernaut',
                  kind: 'shockwave',
                  height: 28,
                });
              }
            } else {
              this.audio.plungeSlam();
              this.triggerShake(0.28, 6.5);
              this.spawnBurst(eCx, eFeet - 6, 22, '#FF9E40', 220, -180, true);
              const dirs = e.phase === 2 ? [-1, 1] : [e.facing];
              const isArbiter = e.tier === 'arbiter';
              for (const dir of dirs) {
                this.waves.push({
                  id: this.nextWaveId++,
                  x: eCx + dir * 40,
                  y: eFeet,
                  vx: dir * (e.phase === 2 ? 350 : 305),
                  life: 0,
                  maxLife: 2.6,
                  sourceTier: e.tier,
                  kind: isArbiter ? 'eclipse' : 'ember',
                });
              }
            }
          }
          break;
        }
        case 'windup':
        case 'lunge_windup':
        case 'sweep2_windup': {
          e.vx *= 0.8;
          if (e.ai === 'sweep2_windup') e.facing = dx >= 0 ? 1 : -1;
          if (e.stateTimer >= e.stateDuration) {
            e.ai =
              e.ai === 'lunge_windup'
                ? 'lunge'
                : e.ai === 'sweep2_windup'
                  ? 'sweep2'
                  : 'strike';
            e.stateTimer = 0;
            e.stateDuration = e.ai === 'lunge' ? 0.22 : 0.16;
            e.hitPlayerThisSwing = false;
            e.parriedThisSwing = false;
            e.vx = e.facing * (e.ai === 'lunge' ? 430 : 120);
            this.audio.slash();
          }
          break;
        }
        case 'strike':
        case 'lunge':
        case 'sweep2': {
          const strikeReach = e.ai === 'lunge' ? cfg.reach + 26 : cfg.reach + 4;
          const inFront =
            (e.facing === 1 && dx >= -10 && dx <= strikeReach) ||
            (e.facing === -1 && dx <= 10 && dx >= -strikeReach);
          if (inFront && sameTier && !e.hitPlayerThisSwing && !e.parriedThisSwing) {
            const stance = STANCES[p.stance];
            const parryWindow = (this.ngPlus ? 0.24 : 0.3) + stance.parryBonusSec;
            const playerParrying =
              !e.unblockable && p.action === 'parry' && p.actionTimer <= parryWindow;
            const playerFacingEnemy = (p.facing === 1 && eCx >= pCx) || (p.facing === -1 && eCx <= pCx);
            if (playerParrying && playerFacingEnemy) {
              const wasLunge = e.ai === 'lunge';
              e.parriedThisSwing = true;
              e.ai = 'staggered';
              e.stateTimer = 0;
              e.stateDuration = (wasLunge ? 1.15 : 0.92) + stance.staggerBonusSec;
              if (e.tier === 'shieldbearer' || e.tier === 'juggernaut') e.guardBrokenTimer = 2.0;
              e.vx = -e.facing * 200;
              e.attackCooldown = cfg.cooldown;
              p.parrySuccessTimer = 0.25;
              p.parryCooldown = 0.1;
              this.hitStopTimer = 0.07;
              this.audio.parry();
              this.triggerShake(0.16, 4.5);
              this.spawnBurst((pCx + eCx) / 2, p.y + 42, 20, '#88F2EA', 240, -160, true);
              this.spawnBurst((pCx + eCx) / 2, p.y + 42, 10, '#FFE4A0', 200, -120, true);
              break;
            }
            if (p.invulnTimer <= 0) {
              e.hitPlayerThisSwing = true;
              this.damagePlayer(1, e.facing * 220, e.tier);
            }
          }
          if (e.stateTimer >= e.stateDuration) {
            if (e.tier === 'inquisitor' && e.ai === 'strike') {
              e.ai = 'sweep2_windup';
              e.stateTimer = 0;
              e.stateDuration = 0.35 * windupMult;
              e.unblockable = false;
              this.audio.telegraph();
            } else {
              e.ai = 'recover';
              e.stateTimer = 0;
              e.stateDuration = cfg.recover;
              e.attackCooldown = cfg.cooldown * (isBossTier(e.tier) && e.phase === 2 ? 0.78 : 1);
            }
          }
          break;
        }
        case 'cast_windup': {
          e.vx *= 0.8;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'cast';
            e.unblockable = false;
            e.stateTimer = 0;
            e.stateDuration = 0.36;
            if (e.tier === 'arbiter') {
              const roomOx = this.currentRoom.rx * ROOM_W;
              const roomOy = this.currentRoom.ry * ROOM_H;
              const floorY = roomOy + 8 * TILE;
              const spots = [pCx - 24, pCx - 210, pCx + 170];
              for (const sx of spots) {
                const clampedX = Math.max(
                  roomOx + TILE * 2.2,
                  Math.min(roomOx + ROOM_W - TILE * 2.8, sx),
                );
                this.keystones.push({
                  id: this.nextWaveId++,
                  x: clampedX,
                  y: roomOy + TILE,
                  targetY: floorY,
                  vy: 0,
                  w: 48,
                  h: 52,
                  telegraphTimer: 0.85,
                  falling: false,
                  sourceTier: 'arbiter',
                });
              }
              this.audio.gateRumble();
              this.triggerShake(0.24, 5);
            } else {
              this.waves.push({
                id: this.nextWaveId++,
                x: eCx + e.facing * 42,
                y: eFeet,
                vx: e.facing * 360,
                life: 0,
                maxLife: 2.8,
                sourceTier: e.tier,
              });
              this.audio.emberWave();
              this.triggerShake(0.14, 3.5);
            }
          }
          break;
        }
        case 'cast':
        case 'shoot':
        case 'slam':
        case 'backstep':
        case 'recover':
        case 'parry':
        case 'hurt':
        case 'staggered':
        case 'phase_shift': {
          e.vx *= 0.82;
          if (e.stateTimer >= e.stateDuration) {
            e.ai = 'en_garde';
            e.stateTimer = 0;
          }
          break;
        }
      }

      // Gravity & collision
      e.vy = Math.min(960, e.vy + GRAVITY * dt);
      // Avoid casually walking off an open chasm during patrol/en_garde/whirlwind
      if ((e.ai === 'patrol' || e.ai === 'en_garde' || e.ai === 'whirlwind') && Math.abs(e.vx) > 5) {
        const probeX = e.vx > 0 ? e.x + e.w + 8 : e.x - 8;
        if (!this.isSolidWorld(probeX, e.y + e.h + 10)) {
          e.vx = 0;
        }
      }
      e.x += e.vx * dt;
      this.resolveHorizontal(e);
      const prevEY = e.y;
      e.y += e.vy * dt;
      e.grounded = false;
      this.resolveVertical(e, prevEY);

      // Keep enemy inside its stage room bounds horizontally
      const roomOx = this.currentRoom.rx * ROOM_W;
      e.x = Math.max(roomOx + TILE * 1.1, Math.min(roomOx + ROOM_W - TILE * 1.1 - e.w, e.x));

      this.updateSash(e.sashPoints, e.x + e.w / 2 - e.facing * 6, e.y + e.h - 54, e.facing, e.vx, dt);
    }
  }

  private updateEmberWaves(worldDt: number, playerDt: number = worldDt): void {
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      const stepDt = w.fromPlayer ? playerDt : worldDt;
      w.life += stepDt;
      w.x += w.vx * stepDt;

      if (Math.random() < 0.65) {
        this.particles.push({
          x: w.x + (Math.random() - 0.5) * 20,
          y: w.y - Math.random() * 28,
          vx: -w.vx * 0.2,
          vy: -40 - Math.random() * 60,
          size: 3.5,
          color: w.fromPlayer ? (Math.random() < 0.5 ? '#F2C16B' : '#62E2DA') : '#FFBA52',
          alpha: 0.85,
          life: 0,
          maxLife: 0.35,
          gravity: -40,
          glow: true,
        });
      }

      if (w.fromPlayer) {
        this.breakCrackedWallsInBox(w.x - 24, w.x + 24, w.y - 46, w.y);
        for (const e of this.enemies) {
          if (e.ai === 'dead' || w.hitIds?.has(e.id)) continue;
          if (
            Math.abs(e.x + e.w / 2 - w.x) < e.w / 2 + 24 &&
            e.y + e.h > w.y - 46 &&
            e.y < w.y
          ) {
            w.hitIds?.add(e.id);
            if (
              (e.tier === 'shieldbearer' || e.tier === 'juggernaut') &&
              e.guardBrokenTimer <= 0
            ) {
              e.guardBrokenTimer = 2.4;
              this.audio.shieldBreak();
              this.showToast(e.tier === 'juggernaut' ? 'Poise shattered!' : 'Guard shattered!', 1.2);
            }
            if (e.tier === 'immortal' && e.ai === 'cross_guard') {
              e.crossGuardActive = false;
              e.ai = 'staggered';
              e.stateTimer = 0;
              e.stateDuration = 1.2;
              this.audio.shieldBreak();
              this.showToast('Cross-guard shattered!', 1.2);
            }
            this.damageEnemy(e, 2, Math.sign(w.vx) * 200, true);
          }
        }
      } else if (
        p.invulnTimer <= 0 &&
        Math.abs(pCx - w.x) < 26 &&
        pFeet > w.y - (w.height ?? 38) &&
        p.y < w.y
      ) {
        this.damagePlayer(
          1,
          Math.sign(w.vx) * 210,
          w.sourceTier ??
            (this.stage.index === 3 ? 'warden' : this.stage.index === 6 ? 'arbiter' : 'vizier'),
        );
        this.waves.splice(i, 1);
        continue;
      }

      if (w.life >= w.maxLife || this.isSolidWorld(w.x, w.y - 20)) {
        this.spawnBurst(w.x, w.y - 20, 10, w.fromPlayer ? '#62E2DA' : '#FFAE42', 140, -120, true);
        this.waves.splice(i, 1);
      }
    }
  }

  private countStageRelics(): { found: number; total: number } {
    let total = 0;
    let found = 0;
    for (const pk of this.pickups) {
      if (pk.kind === 'relic') {
        total += 1;
        if (pk.collected) found += 1;
      }
    }
    return { found, total };
  }

  private updateExitAndPrincess(): void {
    if (this.stageFinished) return;
    const room = this.currentRoom;
    const p = this.player;
    const pCx = p.x + p.w / 2;
    const pFeet = p.y + p.h;
    const relics = this.countStageRelics();

    if (room.exit) {
      const ex = room.rx * ROOM_W + room.exit.col * TILE + TILE / 2;
      const ey = room.ry * ROOM_H + (room.exit.row + 1) * TILE;
      if (Math.abs(pCx - ex) < 38 && Math.abs(pFeet - ey) < 42) {
        this.stageFinished = true;
        this.audio.victory();
        this.callbacks.onStageClear(
          this.stage.index,
          this.stageElapsedMs,
          this.stageDeaths,
          p.hp,
          p.maxHp,
          relics.found,
        );
        return;
      }
    }

    if (room.princess) {
      const px = room.rx * ROOM_W + room.princess.col * TILE + TILE / 2;
      const py = room.ry * ROOM_H + (room.princess.row + 1) * TILE;
      if (Math.abs(pCx - px) < 72 && Math.abs(pFeet - py) < 56) {
        this.stageFinished = true;
        this.audio.victory();
        this.callbacks.onRescueComplete(
          this.stageElapsedMs,
          this.totalElapsedMs,
          this.stageDeaths,
          this.totalDeaths,
          p.maxHp,
          relics.found,
        );
      }
    }
  }

  private updateSash(
    points: Array<{ x: number; y: number }>,
    anchorX: number,
    anchorY: number,
    facing: Facing,
    vx: number,
    dt: number,
    vy = 0,
  ): void {
    if (points.length === 0) return;
    points[0].x = anchorX;
    points[0].y = anchorY;
    const windX = -facing * 26 - vx * 0.14 + Math.sin(this.simTime * 5.2 + anchorY * 0.05) * 14;
    const windY = Math.max(-12, Math.min(12, 4.8 - vy * 0.045));
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1];
      const cur = points[i];
      cur.x += (prev.x + windX * 0.22 - cur.x) * Math.min(1, dt * 16);
      cur.y += (prev.y + windY - cur.y) * Math.min(1, dt * 16);
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      const seg = 6.5;
      if (d > seg) {
        cur.x = prev.x + (dx / d) * seg;
        cur.y = prev.y + (dy / d) * seg;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    spreadX: number,
    vyBase: number,
    glow = false,
  ): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * spreadX * 2,
        vy: vyBase * (0.4 + Math.random() * 0.8),
        size: 2.5 + Math.random() * 3.5,
        color,
        alpha: 0.92,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.35,
        gravity: glow ? 260 : 540,
        glow,
      });
    }
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  public showToast(text: string, duration = 2.0): void {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private showBanner(title: string, duration = 2.5): void {
    this.bannerTitle = title;
    this.bannerTimer = duration;
  }

  private updateCamera(dt: number): void {
    const targetX = this.currentRoom.rx * ROOM_W;
    const targetY = this.currentRoom.ry * ROOM_H;
    const factor = 1 - Math.exp(-14 * dt);
    this.camX += (targetX - this.camX) * factor;
    this.camY += (targetY - this.camY) * factor;
    if (Math.abs(targetX - this.camX) < 0.5) this.camX = targetX;
    if (Math.abs(targetY - this.camY) < 0.5) this.camY = targetY;
  }

  private emitHud(): void {
    const currentKey = roomKeyOf(this.currentRoom.rx, this.currentRoom.ry);
    const active = this.enemies.find(
      (e) =>
        e.roomKey === currentKey &&
        e.ai !== 'dead' &&
        (isBossTier(e.tier) ? this.bossTriggered : Math.abs(e.x - this.player.x) < 420),
    );
    const relics = this.countStageRelics();

    const nearbyDlg = this.findNearbyDialogueTrigger();
    const windKey = this.currentWindState
      ? `${this.currentWindState.dir}:${this.currentWindState.phase}`
      : '-';

    const tenth = Math.floor(this.stageElapsedMs / 100);
    const key = [
      this.stage.index,
      this.currentRoom.orderIndex,
      this.player.hp,
      this.player.maxHp,
      this.player.sandCharges,
      this.player.maxSandCharges,
      this.rewinding ? 1 : 0,
      relics.found,
      this.player.hasSword ? 1 : 0,
      tenth,
      this.stageDeaths,
      this.player.action === 'dead' ? 1 : 0,
      this.player.stance,
      this.bonuses.unlockedStances.length,
      this.player.spell ?? '-',
      this.bonuses.unlockedSpells.length,
      Math.ceil(this.player.spellCooldown * 10),
      this.bonuses.hasAegis ? (this.player.aegisReady ? 'R' : Math.ceil(this.player.aegisCooldown)) : 'N',
      Math.ceil(this.chronoTimer * 10),
      windKey,
      nearbyDlg?.id ?? '-',
      active ? `${active.id}:${active.hp}:${active.ai === 'staggered' ? 1 : 0}:${active.phase}` : '-',
    ].join('|');

    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.callbacks.onHudUpdate({
      stageIndex: this.stage.index,
      stageNumber: this.stage.number,
      stageName: this.stage.name,
      roomOrder: this.currentRoom.orderIndex,
      roomCount: this.stage.rooms.length,
      roomName: this.currentRoom.name,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      sandCharges: this.player.sandCharges,
      maxSandCharges: this.player.maxSandCharges,
      rewinding: this.rewinding,
      stageRelicsFound: relics.found,
      stageRelicsTotal: relics.total,
      hasSword: this.player.hasSword,
      ngPlus: this.ngPlus,
      elapsedMs: this.totalElapsedMs,
      stageElapsedMs: this.stageElapsedMs,
      deaths: this.totalDeaths,
      stageDeaths: this.stageDeaths,
      stance: this.player.stance,
      unlockedStanceCount: this.bonuses.unlockedStances.length,
      spell: this.player.spell,
      unlockedSpellCount: this.bonuses.unlockedSpells.length,
      spellCooldown: this.player.spellCooldown,
      spellMaxCooldown: this.player.spellMaxCooldown,
      hasAegis: this.bonuses.hasAegis,
      aegisReady: this.player.aegisReady,
      aegisCooldown: this.player.aegisCooldown,
      chronoTimer: this.chronoTimer,
      windState: this.currentWindState,
      canInteractDialogue: nearbyDlg?.speaker ?? null,
      activeEnemy: active
        ? {
            name: active.name,
            hp: active.hp,
            maxHp: active.maxHp,
            isBoss: isBossTier(active.tier),
            staggered: active.ai === 'staggered',
            phase: active.phase,
          }
        : null,
      isDead: this.player.action === 'dead',
    });
  }

  public render(): void {
    const dpr = Math.min((typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1, 2);
    const targetW = Math.round(ROOM_W * dpr);
    const targetH = Math.round(ROOM_H * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    if (this.shakeTimer <= 0) this.shakeIntensity = 0;

    const nearby = this.findNearbyPickup();
    const nearbyDlg = nearby ? null : this.findNearbyDialogueTrigger();
    let promptText: string | null = null;
    let promptX = 0;
    let promptY = 0;

    if (nearby && nearby.kind === 'heal') {
      promptText =
        this.player.hp >= this.player.maxHp ? 'Health full' : 'E / Down · Drink healing potion';
      promptX = nearby.wx + TILE / 2;
      promptY = nearby.wy + TILE - 28;
    } else if (nearby && nearby.kind === 'max_hp') {
      promptText = 'E / Down · Drink max-health elixir';
      promptX = nearby.wx + TILE / 2;
      promptY = nearby.wy + TILE - 28;
    } else if (nearbyDlg) {
      promptText = `E · Speak with ${nearbyDlg.speaker}`;
      promptX = nearbyDlg.wx + TILE / 2;
      promptY = nearbyDlg.wy - 18;
    } else if (this.player.action === 'ledge_hang' && this.player.actionTimer > 0.2) {
      promptText = 'W / Space · Climb up · S · Drop';
      promptX = this.player.x + this.player.w / 2;
      promptY = this.player.y - 10;
    } else if (
      this.player.action === 'wall_slide' &&
      this.player.wallJumpCount === 0 &&
      this.player.wallSlideTime > 0.16
    ) {
      promptText = 'W / Space · Wall jump · S · Drop fast';
      promptX = this.player.x + this.player.w / 2;
      promptY = this.player.y - 12;
    } else if (
      this.stage.index === 1 &&
      this.currentRoom.orderIndex === 5 &&
      this.player.grounded &&
      this.player.wallJumpCount === 0 &&
      this.player.x >= this.currentRoom.rx * ROOM_W + 11 * TILE &&
      this.player.x <= this.currentRoom.rx * ROOM_W + 15 * TILE
    ) {
      promptText = 'Jump back and forth between walls';
      promptX = this.currentRoom.rx * ROOM_W + 13.5 * TILE;
      promptY = this.player.y - 14;
    } else if (
      this.stage.index === 0 &&
      this.currentRoom.orderIndex === 1 &&
      this.player.grounded &&
      this.player.x > 410 &&
      this.player.x < 545
    ) {
      promptText = 'Jump (W / Space) toward ledge to climb';
      promptX = this.player.x + this.player.w / 2;
      promptY = this.player.y - 12;
    }

    const renderData: RenderContextData = {
      stage: this.stage,
      currentRoom: this.currentRoom,
      rooms: this.stage.rooms,
      backdrops: this.backdrops,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      time: this.simTime,
      player: this.player,
      enemies: this.enemies,
      looseTiles: this.looseTiles,
      crackedWalls: this.crackedWalls,
      spikes: this.spikes,
      chompers: this.chompers,
      pendulums: this.pendulums,
      platforms: this.platforms,
      pushBlocks: this.pushBlocks,
      mirrorBeams: this.mirrorBeams,
      emberVents: this.emberVents,
      dialogueTriggers: this.dialogueTriggers,
      flasks: this.flasks,
      firePatches: this.firePatches,
      keystones: this.keystones,
      windState: this.currentWindState,
      revealSecretMap: this.storyFlags.has('captain_intel'),
      gates: this.gates,
      plates: this.plates,
      pickups: this.pickups,
      checkpoints: this.checkpoints,
      waves: this.waves,
      arrows: this.arrows,
      particles: this.particles,
      rewinding: this.rewinding,
      rewindAlpha: this.rewindAlpha,
      chronoAlpha: this.chronoAlpha,
      visitedRooms: this.visitedRooms,
      showMiniMap: this.showMiniMap,
      canRewindDeath:
        this.player.action === 'dead' &&
        this.deathTimer < 0.85 &&
        this.player.sandCharges > 0 &&
        this.rewindBuffer.length > 4,
      promptText,
      promptX,
      promptY,
      toastText: this.toastTimer > 0 ? this.toastText : null,
      toastAlpha: Math.min(1, this.toastTimer * 2.5),
      bannerTitle: this.bannerTimer > 0 ? this.bannerTitle : null,
      bannerAlpha: Math.min(1, this.bannerTimer * 1.8),
      deathFade: this.player.action === 'dead' ? Math.min(1, this.deathTimer / 0.55) : 0,
      roomFade: this.roomFade,
      isSolidStatic: this.isSolidStatic,
    };

    if (this.voxelRenderer?.isReady()) {
      this.voxelRenderer.render(renderData);
      this.ctx.clearRect(0, 0, ROOM_W, ROOM_H);
      drawPlatformerOverlay2D(this.ctx, renderData);
    } else {
      renderGame(this.ctx, renderData);
    }
  }
}
