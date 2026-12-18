import { ART_ASSETS, loadSingleImage } from './assets';
import type { GameAudio } from './audio';
import { renderBattle, type BattleRenderData } from './battleRenderer';
import { BattleVoxelRenderer, drawBattleOverlay2D } from './voxel/battleRenderer3d';
import { afterDraw } from './voxel/voxelCore';
import { WEATHER_INFO, type WeatherInfo } from './codexData';
import {
  KINGDOMS,
  UNITS,
  UNIT_ORDER,
  cloneArmy,
  emptyArmy,
  getDamageCounterMultiplier,
  totalUnits,
} from './conquestData';
import type {
  ArmyCounts,
  BattleConfig,
  BattleHudSnapshot,
  BattleOrder,
  BattleOutcome,
  UnitClass,
} from './conquestTypes';
import { FIXED_DT, GRAVITY, ROOM_H, ROOM_W, type Facing, type Particle } from './types';

export const BATTLE_W = 2400;
export const BATTLE_GROUND_Y = 576;
export const PLAYER_GATE_X = 132;
export const ENEMY_GATE_X = BATTLE_W - 132;
const VOLLEY_COOLDOWN = 14;
const KING_MAX_STAMINA = 100;

export interface BattleUnit {
  id: number;
  side: 'player' | 'enemy';
  unitClass: UnitClass;
  x: number;
  y: number;
  vx: number;
  knockVx: number;
  w: number;
  h: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  attack: number;
  range: number;
  speed: number;
  cooldown: number;
  attackAnim: number;
  flashTimer: number;
  braceTimer: number;
  chargeSpeed: number; // 0..1 momentum for cavalry lance charge
  routing: boolean;
  walkPhase: number;
}

export interface BattleCommander {
  active: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  attack: number;
  cooldown: number;
  windupTimer: number;
  windupIsSlam: boolean;
  swingCount: number;
  attackAnim: number;
  flashTimer: number;
  walkPhase: number;
}

export interface BattleKing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: Facing;
  grounded: boolean;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  downTimer: number;
  action: 'idle' | 'run' | 'jump' | 'slash' | 'parry' | 'dodge' | 'plunge' | 'hurt';
  actionTimer: number;
  invulnTimer: number;
  slashCooldown: number;
  parryCooldown: number;
  dodgeCooldown: number;
  slashDidHit: boolean;
  animTime: number;
  sashPoints: Array<{ x: number; y: number }>;
}

export interface BattleProjectile {
  id: number;
  kind: 'arrow' | 'boulder';
  flaming: boolean;
  side: 'player' | 'enemy';
  sourceClass: UnitClass;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
}

export interface BattleDecal {
  kind: 'fallen' | 'arrow' | 'crater';
  x: number;
  y: number;
  angle: number;
  side: 'player' | 'enemy';
  unitClass?: UnitClass;
  age: number;
  maxAge: number;
}

export interface BattleCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BattleCallbacks {
  onHudUpdate: (hud: BattleHudSnapshot) => void;
  onBattleEnd: (outcome: BattleOutcome) => void;
}

export class BattleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private audio: GameAudio;
  private config: BattleConfig;
  private weatherInfo: WeatherInfo;
  private callbacks: BattleCallbacks;
  private backdrop: HTMLImageElement | null = null;

  private rafId: number | null = null;
  private lastTs = 0;
  private accum = 0;
  private running = false;
  private paused = false;
  private finished = false;

  private simTime = 0;
  private hitStopTimer = 0;
  private camX = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private nextId = 1;

  private king!: BattleKing;
  private commander!: BattleCommander;
  private commanderDefeated = false;
  private units: BattleUnit[] = [];
  private projectiles: BattleProjectile[] = [];
  private particles: Particle[] = [];
  private decals: BattleDecal[] = [];
  private callouts: BattleCallout[] = [];

  private playerGateHp: number;
  private playerGateMaxHp: number;
  private enemyGateHp: number;
  private enemyGateMaxHp: number;
  private playerMorale: number;
  private enemyMorale: number;
  private playerStartTotal: number;
  private enemyStartTotal: number;
  private enemiesSlain = 0;
  private enemyRoutHorned = false;

  private reserves: ArmyCounts;
  private deployed: ArmyCounts;
  private enemyReserves: ArmyCounts;
  private initialArchers: number;
  private cooldowns: Record<UnitClass, number> = {
    swordsman: 0,
    archer: 0,
    shieldbearer: 0,
    cavalry: 0,
    catapult: 0,
  };
  private enemySpawnTimer = 0.8;
  private playerRampartTimer = 1.6;
  private enemyRampartTimer = 1.9;
  private dustTimer = 0;
  private smokeTimer = 0;
  private order: BattleOrder = 'charge';
  private rallyBuffTimer = 0;
  private rallyCooldown = 0;
  private volleyCooldown = 3.5; // ready quickly after opening clash
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private hudAccum = 0;
  private lastClangTime = -1;

  private held = { left: false, right: false, down: false };
  private touchHeld = { left: false, right: false, down: false };
  private edges = { jump: false, slash: false, parry: false, dodge: false };

  private voxelRenderer: BattleVoxelRenderer | null = null;
  private cancelAfterDraw: (() => void) | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    audio: GameAudio,
    config: BattleConfig,
    callbacks: BattleCallbacks,
    webglContainer?: HTMLElement | null,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize battle canvas 2D context');
    this.ctx = context;
    this.audio = audio;
    this.config = config;
    this.weatherInfo = WEATHER_INFO[config.weather];
    this.callbacks = callbacks;

    this.playerGateHp = config.playerGateHp;
    this.playerGateMaxHp = config.playerGateHp;
    this.enemyGateHp = config.enemyGateHp;
    this.enemyGateMaxHp = config.enemyGateHp;
    this.playerMorale = config.playerStartMorale;
    this.enemyMorale = config.enemyStartMorale;

    this.reserves = cloneArmy(config.playerArmy);
    this.deployed = emptyArmy();
    this.enemyReserves = cloneArmy(config.enemyGarrison);
    this.initialArchers = config.playerArmy.archer;
    this.playerStartTotal = Math.max(6, totalUnits(config.playerArmy));
    this.enemyStartTotal = Math.max(6, totalUnits(config.enemyGarrison));

    if (webglContainer) {
      const vr = new BattleVoxelRenderer(webglContainer);
      if (vr.isReady()) {
        this.voxelRenderer = vr;
      } else {
        vr.dispose();
      }
    }

    if (!this.voxelRenderer) {
      loadSingleImage(ART_ASSETS.conquestBattlefield, (img) => {
        this.backdrop = img;
      });
    }

    this.king = this.createKing();
    this.commander = {
      active: false,
      name: config.commanderName,
      x: ENEMY_GATE_X - 88,
      y: BATTLE_GROUND_Y - 112,
      vx: 0,
      w: 48,
      h: 112,
      facing: -1,
      hp: config.commanderHp,
      maxHp: config.commanderHp,
      attack: 26 + Math.round((config.cycle - 1) * 7),
      cooldown: 1.0,
      windupTimer: 0,
      windupIsSlam: false,
      swingCount: 0,
      attackAnim: 0,
      flashTimer: 0,
      walkPhase: 0,
    };

    this.autoOpeningVanguard();
    this.bannerText = config.isDefense
      ? `Defend against ${config.kingdomName}`
      : config.sabotaged
        ? `Siege of ${config.kingdomName} · Gate Weakened`
        : `Siege of ${config.kingdomName}`;
    this.bannerTimer = 2.6;
    this.emitHud();
  }

  private createKing(): BattleKing {
    const x = PLAYER_GATE_X + 160;
    const y = BATTLE_GROUND_Y - 96;
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      w: 36,
      h: 96,
      facing: 1,
      grounded: true,
      hp: this.config.kingMaxHp,
      maxHp: this.config.kingMaxHp,
      stamina: KING_MAX_STAMINA,
      maxStamina: KING_MAX_STAMINA,
      downTimer: 0,
      action: 'idle',
      actionTimer: 0,
      invulnTimer: 0,
      slashCooldown: 0,
      parryCooldown: 0,
      dodgeCooldown: 0,
      slashDidHit: false,
      animTime: 0,
      sashPoints: Array.from({ length: 6 }, (_, i) => ({ x: x + 18 - i * 5, y: y + 52 })),
    };
  }

  private autoOpeningVanguard(): void {
    const starter: UnitClass[] = ['shieldbearer', 'swordsman', 'archer'];
    for (const cls of starter) {
      const avail = this.reserves[cls];
      if (avail > 0) {
        const take = Math.min(avail, cls === 'shieldbearer' ? 1 : 2);
        this.reserves[cls] -= take;
        this.deployed[cls] += take;
        for (let i = 0; i < take; i++) {
          this.spawnUnit('player', cls, PLAYER_GATE_X + 75 + Math.random() * 55);
        }
      }
    }
    this.spawnEnemyWave(3);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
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

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearInputs();
    } else {
      this.lastTs = performance.now();
      this.accum = 0;
    }
  }

  public clearInputs(): void {
    this.held = { left: false, right: false, down: false };
    this.touchHeld = { left: false, right: false, down: false };
    this.edges = { jump: false, slash: false, parry: false, dodge: false };
  }

  public handleKeyDown(code: string): boolean {
    this.audio.unlock();
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.held.left = true;
        return true;
      case 'ArrowRight':
      case 'KeyD':
        this.held.right = true;
        return true;
      case 'ArrowDown':
      case 'KeyS':
        this.held.down = true;
        return true;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        this.edges.jump = true;
        return true;
      case 'KeyJ':
      case 'KeyZ':
        this.edges.slash = true;
        return true;
      case 'KeyK':
      case 'KeyX':
        this.edges.parry = true;
        return true;
      case 'KeyL':
      case 'KeyC':
        this.edges.dodge = true;
        return true;
      case 'KeyF':
        this.cycleOrder();
        return true;
      case 'KeyV':
        this.fireVolley();
        return true;
      case 'Digit1':
        this.deployUnit('swordsman');
        return true;
      case 'Digit2':
        this.deployUnit('archer');
        return true;
      case 'Digit3':
        this.deployUnit('shieldbearer');
        return true;
      case 'Digit4':
        this.deployUnit('cavalry');
        return true;
      case 'Digit5':
        this.deployUnit('catapult');
        return true;
      default:
        return false;
    }
  }

  public handleKeyUp(code: string): void {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.held.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.held.right = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.held.down = false;
        break;
    }
  }

  public setTouch(
    control: 'left' | 'right' | 'down' | 'jump' | 'slash' | 'parry' | 'dodge',
    active: boolean,
  ): void {
    this.audio.unlock();
    if (control === 'left' || control === 'right' || control === 'down') {
      this.touchHeld[control] = active;
    } else if (active) {
      this.edges[control] = true;
    }
  }

  public deployUnit(cls: UnitClass): boolean {
    if (this.finished || this.paused) return false;
    if (this.reserves[cls] <= 0 || this.cooldowns[cls] > 0) return false;
    const def = UNITS[cls];
    const count = Math.min(this.reserves[cls], def.deployBatch);
    this.reserves[cls] -= count;
    this.deployed[cls] += count;
    this.cooldowns[cls] = def.deployCooldown;
    for (let i = 0; i < count; i++) {
      this.spawnUnit('player', cls, PLAYER_GATE_X + 62 + i * 26 + Math.random() * 14);
    }
    this.audio.step(false);
    this.emitHud();
    return true;
  }

  public fireVolley(): boolean {
    if (this.finished || this.paused || this.volleyCooldown > 0) return false;
    this.volleyCooldown = VOLLEY_COOLDOWN;

    // Aim at the densest/nearest enemy cluster ahead of the King
    let targetX = Math.min(ENEMY_GATE_X - 80, this.getFrontlineX() + 260);
    let nearestEnemy = Infinity;
    for (const u of this.units) {
      if (u.side === 'enemy' && !u.routing && u.x < nearestEnemy) {
        nearestEnemy = u.x + u.w / 2;
      }
    }
    if (Number.isFinite(nearestEnemy)) {
      targetX = Math.min(ENEMY_GATE_X - 40, nearestEnemy + 60);
    } else if (this.commander.active && this.commander.hp > 0) {
      targetX = this.commander.x;
    }

    const aliveArchers = this.units.filter(
      (u) => u.side === 'player' && u.unitClass === 'archer' && !u.routing,
    ).length;
    const arrows = Math.min(13, 7 + Math.floor((aliveArchers + this.initialArchers * 0.5) * 0.5));
    const sxBase = Math.max(PLAYER_GATE_X + 18, Math.min(targetX - 380, this.king.x - 160));
    const syBase = BATTLE_GROUND_Y - 250;
    const grav = 380;
    const dmg = Math.round(22 * this.config.attackMult * (this.rallyBuffTimer > 0 ? 1.2 : 1));

    for (let i = 0; i < arrows; i++) {
      const spread = (i - (arrows - 1) / 2) * 34 + (Math.random() - 0.5) * 26;
      const tx = Math.max(PLAYER_GATE_X + 220, Math.min(ENEMY_GATE_X - 16, targetX + spread));
      const sx = sxBase + (Math.random() - 0.5) * 40;
      const sy = syBase - Math.random() * 45;
      const flight = 0.95 + Math.random() * 0.28;
      // Partially compensate for wind so volleys remain responsive
      const windComp = this.weatherInfo.windAccelX * 0.45 * flight;
      this.projectiles.push({
        id: this.nextId++,
        kind: 'arrow',
        flaming: true,
        side: 'player',
        sourceClass: 'archer',
        x: sx,
        y: sy,
        vx: (tx - sx) / flight - windComp,
        vy: (BATTLE_GROUND_Y - 34 - sy - 0.5 * grav * flight * flight) / flight,
        damage: dmg,
        life: 0,
      });
    }

    this.audio.arrowVolley();
    this.addCallout(
      this.king.x + 18,
      this.king.y - 24,
      'FIRE VOLLEY!',
      '#F2C16B',
      1.1,
    );
    this.emitHud();
    return true;
  }

  public setOrder(order: BattleOrder): void {
    if (this.finished) return;
    this.order = order;
    if (order === 'rally' && this.rallyCooldown <= 0) {
      this.rallyBuffTimer = 5.0;
      this.rallyCooldown = 10;
      this.adjustMorale('player', 14);
      for (const u of this.units) {
        if (u.side === 'player') u.routing = false;
      }
      this.audio.hornRally();
      this.triggerShake(0.18, 3);
      this.bannerText = 'Rally! +20% Attack · +14 Morale';
      this.bannerTimer = 1.8;
    } else {
      this.audio.plateClick();
    }
    this.emitHud();
  }

  public cycleOrder(): void {
    const seq: BattleOrder[] = ['charge', 'hold', 'rally'];
    const next = seq[(seq.indexOf(this.order) + 1) % seq.length];
    this.setOrder(next);
  }

  public retreat(): void {
    if (this.finished) return;
    this.finishBattle('retreat');
  }

  private adjustMorale(side: 'player' | 'enemy', delta: number): void {
    if (side === 'player') {
      this.playerMorale = Math.max(0, Math.min(100, this.playerMorale + delta));
    } else {
      this.enemyMorale = Math.max(0, Math.min(100, this.enemyMorale + delta));
      if (this.enemyMorale <= 24 && !this.enemyRoutHorned) {
        this.enemyRoutHorned = true;
        this.audio.moraleHorn(true);
        this.bannerText = 'Enemy line wavering!';
        this.bannerTimer = 1.8;
      }
    }
  }

  private addCallout(x: number, y: number, text: string, color: string, maxLife = 0.85): void {
    if (this.callouts.length > 22) this.callouts.shift();
    this.callouts.push({ x, y, text, color, life: 0, maxLife });
  }

  private addDecal(decal: BattleDecal, cap: number): void {
    let count = 0;
    let firstIdx = -1;
    for (let i = 0; i < this.decals.length; i++) {
      if (this.decals[i].kind === decal.kind) {
        if (firstIdx === -1) firstIdx = i;
        count++;
      }
    }
    if (count >= cap && firstIdx !== -1) {
      this.decals.splice(firstIdx, 1);
    }
    this.decals.push(decal);
  }

  private spawnUnit(side: 'player' | 'enemy', cls: UnitClass, x: number): void {
    const def = UNITS[cls];
    const cycleScale = 1 + (this.config.cycle - 1) * 0.14;
    const hpMult = side === 'player' ? this.config.hpMult : cycleScale;
    const atkMult = side === 'player' ? this.config.attackMult : cycleScale;
    const size =
      cls === 'catapult'
        ? { w: 72, h: 68 }
        : cls === 'cavalry'
          ? { w: 58, h: 92 }
          : cls === 'shieldbearer'
            ? { w: 38, h: 78 }
            : { w: 30, h: 74 };
    const maxHp = Math.round(def.hp * hpMult);
    this.units.push({
      id: this.nextId++,
      side,
      unitClass: cls,
      x,
      y: BATTLE_GROUND_Y - size.h,
      vx: 0,
      knockVx: 0,
      w: size.w,
      h: size.h,
      facing: side === 'player' ? 1 : -1,
      hp: maxHp,
      maxHp,
      attack: Math.round(def.attack * atkMult),
      range: def.range,
      speed: def.speed * (0.94 + Math.random() * 0.12),
      cooldown: 0.25 + Math.random() * 0.35,
      attackAnim: 0,
      flashTimer: 0,
      braceTimer: 0,
      chargeSpeed: 0,
      routing: false,
      walkPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnEnemyWave(maxCount: number): void {
    let spawned = 0;
    const aliveEnemies = this.units.filter((u) => u.side === 'enemy').length;
    const cap = Math.min(maxCount, Math.max(0, 12 - aliveEnemies));
    if (cap <= 0) return;

    const priority: UnitClass[] = ['shieldbearer', 'swordsman', 'archer', 'cavalry', 'catapult'];
    for (let attempt = 0; attempt < 20 && spawned < cap; attempt++) {
      const cls = priority[(attempt + Math.floor(this.simTime * 3)) % priority.length];
      if (this.enemyReserves[cls] > 0) {
        this.enemyReserves[cls] -= 1;
        this.spawnUnit('enemy', cls, ENEMY_GATE_X - 74 - spawned * 28 - Math.random() * 14);
        spawned += 1;
      }
    }
  }

  private loop = (ts: number): void => {
    if (!this.running) return;
    const rawDt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    if (!this.paused && !this.finished) {
      this.accum += rawDt;
      while (this.accum >= FIXED_DT) {
        this.step(FIXED_DT);
        this.accum -= FIXED_DT;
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

  public step(dt: number): void {
    if (this.finished) return;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    this.simTime += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.rallyBuffTimer > 0) this.rallyBuffTimer = Math.max(0, this.rallyBuffTimer - dt);
    if (this.rallyCooldown > 0) this.rallyCooldown = Math.max(0, this.rallyCooldown - dt);
    if (this.volleyCooldown > 0) this.volleyCooldown = Math.max(0, this.volleyCooldown - dt);

    for (const cls of UNIT_ORDER) {
      if (this.cooldowns[cls] > 0) {
        this.cooldowns[cls] = Math.max(0, this.cooldowns[cls] - dt);
      }
    }

    // Periodic enemy reinforcements
    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0 && totalUnits(this.enemyReserves) > 0) {
      const pressure = this.enemyGateHp < this.enemyGateMaxHp * 0.6 ? 3 : 2;
      this.spawnEnemyWave(pressure);
      this.enemySpawnTimer = Math.max(1.6, 2.8 - (this.config.cycle - 1) * 0.16);
    }

    // Defensive rampart archers on intact fortress gates
    this.updateRampartArchers(dt);

    // Spawn Rival Commander when enemy gate drops below 55% or reserves run dry
    if (
      !this.commander.active &&
      !this.commanderDefeated &&
      (this.enemyGateHp <= this.enemyGateMaxHp * 0.55 || totalUnits(this.enemyReserves) === 0)
    ) {
      this.commander.active = true;
      this.commander.x = ENEMY_GATE_X - 90;
      this.adjustMorale('enemy', 12);
      this.audio.bossPhase();
      this.triggerShake(0.32, 6);
      this.bannerText = `${this.commander.name} takes the field`;
      this.bannerTimer = 2.6;
    }

    this.updateKing(dt);
    this.updateUnits(dt);
    this.updateCommander(dt);
    this.updateProjectiles(dt);
    this.updateAtmosphereParticles(dt);
    this.updateParticles(dt);
    this.updateDecalsAndCallouts(dt);

    // Camera smoothly follows King (or frontline if King is downed)
    const focusX = this.king.downTimer > 0 ? this.getFrontlineX() : this.king.x;
    const targetCam = Math.max(0, Math.min(BATTLE_W - ROOM_W, focusX - ROOM_W * 0.42));
    this.camX += (targetCam - this.camX) * (1 - Math.exp(-8 * dt));

    // Check victory / defeat
    const enemyUnitsLeft =
      totalUnits(this.enemyReserves) +
      this.units.filter((u) => u.side === 'enemy').length +
      (this.commander.active && this.commander.hp > 0 ? 1 : 0);

    if (this.enemyGateHp <= 0 || (this.config.isDefense && enemyUnitsLeft === 0)) {
      this.finishBattle('victory');
      return;
    }
    if (this.playerGateHp <= 0) {
      this.finishBattle('defeat');
      return;
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private updateRampartArchers(dt: number): void {
    // Player battlement archers
    this.playerRampartTimer -= dt;
    if (this.playerRampartTimer <= 0 && this.playerGateHp > 0) {
      const towers = Math.min(4, Math.max(0, this.config.cityTowerCount ?? 0));
      const range = 420 + towers * 45;
      const target = this.units.find(
        (u) => u.side === 'enemy' && !u.routing && u.x < PLAYER_GATE_X + range,
      );
      const targetX = target
        ? target.x + target.w / 2
        : this.commander.active && this.commander.x < PLAYER_GATE_X + range
          ? this.commander.x + this.commander.w / 2
          : null;
      if (targetX !== null) {
        const shots = 1 + (towers >= 2 ? 1 : 0) + (towers >= 4 ? 1 : 0);
        for (let s = 0; s < shots; s++) {
          const sx = PLAYER_GATE_X + 36 - s * 18;
          const sy = BATTLE_GROUND_Y - 260 - s * 16;
          const tx = targetX + (s - (shots - 1) * 0.5) * 26;
          const flight = Math.max(0.45, (tx - sx) / 560);
          this.projectiles.push({
            id: this.nextId++,
            kind: 'arrow',
            flaming: towers >= 3 && s === 1,
            side: 'player',
            sourceClass: 'archer',
            x: sx,
            y: sy,
            vx: (tx - sx) / flight,
            vy: (BATTLE_GROUND_Y - 38 - sy - 0.5 * 320 * flight * flight) / flight,
            damage: Math.round((11 + towers * 2) * this.config.attackMult),
            life: 0,
          });
        }
        this.playerRampartTimer = Math.max(0.85, 1.65 - towers * 0.16);
      } else {
        this.playerRampartTimer = 0.6;
      }
    }

    // Enemy battlement archers (fortresses only, not raid camps)
    if (this.config.isDefense || this.enemyGateHp <= 0) return;
    this.enemyRampartTimer -= dt;
    if (this.enemyRampartTimer <= 0) {
      const target = this.units.find(
        (u) => u.side === 'player' && !u.routing && u.x > ENEMY_GATE_X - 420,
      );
      const targetX = target
        ? target.x + target.w / 2
        : this.king.downTimer <= 0 && this.king.x > ENEMY_GATE_X - 420
          ? this.king.x + this.king.w / 2
          : null;
      if (targetX !== null) {
        const sx = ENEMY_GATE_X - 36;
        const sy = BATTLE_GROUND_Y - 260;
        const flight = Math.max(0.45, (sx - targetX) / 560);
        this.projectiles.push({
          id: this.nextId++,
          kind: 'arrow',
          flaming: false,
          side: 'enemy',
          sourceClass: 'archer',
          x: sx,
          y: sy,
          vx: (targetX - sx) / flight,
          vy: (BATTLE_GROUND_Y - 38 - sy - 0.5 * 320 * flight * flight) / flight,
          damage: 9 + Math.round((this.config.cycle - 1) * 2),
          life: 0,
        });
        this.enemyRampartTimer = Math.max(1.25, 2.0 - (this.config.cycle - 1) * 0.12);
      } else {
        this.enemyRampartTimer = 0.6;
      }
    }
  }

  private getFrontlineX(): number {
    let best = PLAYER_GATE_X + 260;
    for (const u of this.units) {
      if (u.side === 'player' && !u.routing && u.x > best) best = u.x;
    }
    return best;
  }

  private updateKing(dt: number): void {
    const k = this.king;
    const left = this.held.left || this.touchHeld.left;
    const right = this.held.right || this.touchHeld.right;
    const down = this.held.down || this.touchHeld.down;
    const jump = this.edges.jump;
    const slash = this.edges.slash;
    const parry = this.edges.parry;
    const dodge = this.edges.dodge;
    this.edges = { jump: false, slash: false, parry: false, dodge: false };

    k.animTime += dt;
    if (k.invulnTimer > 0) k.invulnTimer = Math.max(0, k.invulnTimer - dt);
    if (k.slashCooldown > 0) k.slashCooldown = Math.max(0, k.slashCooldown - dt);
    if (k.parryCooldown > 0) k.parryCooldown = Math.max(0, k.parryCooldown - dt);
    if (k.dodgeCooldown > 0) k.dodgeCooldown = Math.max(0, k.dodgeCooldown - dt);

    if (k.downTimer > 0) {
      k.downTimer = Math.max(0, k.downTimer - dt);
      if (k.downTimer <= 0) {
        k.hp = Math.round(k.maxHp * 0.65);
        k.stamina = KING_MAX_STAMINA;
        k.x = PLAYER_GATE_X + 110;
        k.y = BATTLE_GROUND_Y - k.h;
        k.invulnTimer = 1.6;
        k.action = 'idle';
        this.spawnBurst(k.x + 18, k.y + 44, 16, '#FFD27A', 150, -140, true);
      }
      return;
    }

    const move = (right ? 1 : 0) - (left ? 1 : 0);
    const moraleMult = this.playerMorale >= 70 ? 1.08 : this.playerMorale < 30 ? 0.88 : 1;
    const atkBonus =
      this.config.attackMult *
      (this.config.kingAttackMult ?? 1) *
      moraleMult *
      (this.rallyBuffTimer > 0 ? 1.2 : 1);

    // Regenerate stamina when not actively swinging/rolling/plunging
    if (k.action === 'idle' || k.action === 'run' || k.action === 'jump') {
      const rate = (k.action === 'idle' ? 54 : 36) * this.weatherInfo.staminaRegenMult;
      k.stamina = Math.min(k.maxStamina, k.stamina + rate * dt);
    }

    if (k.action === 'dodge') {
      k.actionTimer += dt;
      k.vx = k.facing * 435;
      if (Math.random() < 0.55) {
        this.spawnBurst(k.x + k.w / 2, BATTLE_GROUND_Y - 4, 1, '#C4A076', 35, -35);
      }
      if (k.actionTimer >= 0.32) k.action = 'idle';
    } else if (k.action === 'plunge') {
      k.actionTimer += dt;
      k.vx *= 0.85;
      k.vy = 860;
      if (k.grounded) {
        this.audio.plungeSlam();
        this.triggerShake(0.28, 7);
        this.hitStopTimer = 0.045;
        this.spawnBurst(k.x + k.w / 2, BATTLE_GROUND_Y - 8, 22, '#FFD27A', 260, -170, true);
        this.spawnBurst(k.x + k.w / 2, BATTLE_GROUND_Y - 4, 14, '#B99266', 240, -90);
        this.hitEnemyArea(k.x + k.w / 2 - 104, k.x + k.w / 2 + 104, Math.round(54 * atkBonus), 4, true);
        k.action = 'idle';
        k.slashCooldown = 0.32;
      }
    } else if (k.action === 'slash') {
      k.actionTimer += dt;
      k.vx *= 0.8;
      if (!k.slashDidHit && k.actionTimer >= 0.08) {
        k.slashDidHit = true;
        const leftX = k.facing === 1 ? k.x + 10 : k.x - 86;
        const rightX = k.facing === 1 ? k.x + k.w + 86 : k.x + k.w - 10;
        this.hitEnemyArea(leftX, rightX, Math.round(36 * atkBonus), 3, false);
      }
      if (k.actionTimer >= 0.3) k.action = 'idle';
    } else if (k.action === 'parry') {
      k.actionTimer += dt;
      k.vx *= 0.78;
      if (k.actionTimer >= 0.3) k.action = 'idle';
    } else if (k.action === 'hurt') {
      k.actionTimer += dt;
      k.vx *= 0.82;
      if (k.actionTimer >= 0.22) k.action = 'idle';
    } else {
      if (move !== 0) k.facing = move as Facing;
      if (dodge && k.grounded && k.dodgeCooldown <= 0 && k.stamina >= 22) {
        k.stamina -= 24;
        k.action = 'dodge';
        k.actionTimer = 0;
        k.dodgeCooldown = 0.52;
        k.invulnTimer = 0.24;
        this.audio.dodgeRoll();
      } else if (slash && !k.grounded && down && k.slashCooldown <= 0 && k.stamina >= 14) {
        k.stamina = Math.max(0, k.stamina - 16);
        k.action = 'plunge';
        k.actionTimer = 0;
        k.vy = 860;
        this.audio.slash();
      } else if (slash && k.slashCooldown <= 0 && k.stamina >= 14) {
        k.stamina = Math.max(0, k.stamina - 16);
        k.action = 'slash';
        k.actionTimer = 0;
        k.slashCooldown = 0.33;
        k.slashDidHit = false;
        k.vx = k.facing * 95;
        this.audio.slash();
      } else if (parry && k.grounded && k.parryCooldown <= 0) {
        k.action = 'parry';
        k.actionTimer = 0;
        k.parryCooldown = 0.4;
        k.vx = 0;
      } else {
        k.vx = move * 298;
        if (jump && k.grounded && k.stamina >= 10) {
          k.stamina = Math.max(0, k.stamina - 14);
          k.vy = -660;
          k.grounded = false;
          this.audio.jump();
          this.spawnBurst(k.x + k.w / 2, BATTLE_GROUND_Y - 4, 5, '#C4A076', 70, -45);
        }
        k.action = !k.grounded ? 'jump' : Math.abs(k.vx) > 20 ? 'run' : 'idle';
      }
    }

    k.vy = Math.min(980, k.vy + GRAVITY * dt);
    k.x = Math.max(PLAYER_GATE_X + 36, Math.min(ENEMY_GATE_X - 48 - k.w, k.x + k.vx * dt));
    k.y += k.vy * dt;
    if (k.y + k.h >= BATTLE_GROUND_Y) {
      k.y = BATTLE_GROUND_Y - k.h;
      k.vy = 0;
      k.grounded = true;
    } else {
      k.grounded = false;
    }

    // Update sash points (reacts to wind + velocity)
    const pts = k.sashPoints;
    pts[0].x = k.x + k.w / 2 - k.facing * 4;
    pts[0].y = k.y + k.h - 44;
    const windBias = this.weatherInfo.windAccelX * 0.08;
    const wx = -k.facing * 24 - k.vx * 0.14 + windBias + Math.sin(this.simTime * 5) * 10;
    for (let i = 1; i < pts.length; i++) {
      pts[i].x += (pts[i - 1].x + wx * 0.22 - pts[i].x) * Math.min(1, dt * 16);
      pts[i].y += (pts[i - 1].y + 4.5 - pts[i].y) * Math.min(1, dt * 16);
    }
  }

  private hitEnemyArea(
    minX: number,
    maxX: number,
    dmg: number,
    maxTargets: number,
    isHeavy: boolean,
  ): void {
    let hits = 0;
    let kills = 0;
    for (let i = this.units.length - 1; i >= 0 && hits < maxTargets; i--) {
      const u = this.units[i];
      if (u.side !== 'enemy') continue;
      if (u.x + u.w > minX && u.x < maxX) {
        const shielded =
          !isHeavy && u.unitClass === 'shieldbearer' && !u.routing && u.facing !== this.king.facing;
        const dealt = shielded ? Math.round(dmg * 0.58) : dmg;
        u.hp -= dealt;
        u.flashTimer = 0.12;
        if (shielded) {
          u.braceTimer = 0.26;
          this.playClang();
        }
        u.knockVx = this.king.facing * (isHeavy ? 260 : 150);
        hits += 1;
        this.spawnBurst(
          u.x + u.w / 2,
          u.y + u.h * 0.45,
          shielded ? 9 : 7,
          shielded ? '#AEECE8' : '#FFE0A0',
          150,
          -120,
          true,
        );
        if (u.hp <= 0) {
          this.killUnitAt(i, 'player');
          kills += 1;
        }
      }
    }
    if (this.commander.active && this.commander.hp > 0) {
      const c = this.commander;
      if (c.x + c.w > minX && c.x < maxX) {
        this.damageCommander(dmg, true);
        hits += 1;
      }
    }
    if (maxX >= ENEMY_GATE_X - 38) {
      const gd = Math.round(dmg * 0.9);
      this.enemyGateHp = Math.max(0, this.enemyGateHp - gd);
      this.spawnBurst(ENEMY_GATE_X - 32, BATTLE_GROUND_Y - 70, 9, '#D8B48A', 140, -130);
      hits += 1;
    }
    if (hits > 0) {
      this.audio.hit(isHeavy || hits >= 2);
      this.triggerShake(isHeavy ? 0.16 : 0.08, isHeavy ? 4.5 : 2.8);
      if (!isHeavy && (hits >= 2 || kills > 0)) {
        this.hitStopTimer = 0.032;
      }
      if (kills > 0) {
        this.adjustMorale('player', kills * 2);
      }
    }
  }

  private playClang(): void {
    if (this.simTime - this.lastClangTime > 0.14) {
      this.lastClangTime = this.simTime;
      this.audio.shieldClang();
    }
  }

  private damageKing(amount: number, knockDir: number): void {
    const k = this.king;
    if (k.downTimer > 0 || k.invulnTimer > 0) return;
    if (k.action === 'parry' && k.actionTimer <= 0.28) {
      this.audio.parry();
      this.hitStopTimer = 0.04;
      k.stamina = Math.min(k.maxStamina, k.stamina + 18);
      this.adjustMorale('player', 2);
      this.spawnBurst(k.x + k.w / 2 + k.facing * 20, k.y + 42, 16, '#88F2EA', 190, -140, true);
      this.addCallout(k.x + 18, k.y - 14, 'PARRY', '#62E2DA', 0.7);
      k.parryCooldown = 0.08;
      return;
    }
    k.hp = Math.max(0, k.hp - amount);
    k.invulnTimer = 0.55;
    k.vx = knockDir * 175;
    this.audio.playerHurt();
    this.triggerShake(0.14, 4);
    this.spawnBurst(k.x + k.w / 2, k.y + 42, 10, '#E85B5B', 140, -110);
    if (k.hp <= 0) {
      k.downTimer = 5.0;
      k.action = 'hurt';
      this.adjustMorale('player', -12);
      this.audio.moraleHorn(false);
      this.bannerText = 'You fell! Recovering at the gate…';
      this.bannerTimer = 2.0;
    } else {
      k.action = 'hurt';
      k.actionTimer = 0;
    }
  }

  private damageCommander(amount: number, showNum = false): void {
    const c = this.commander;
    c.hp = Math.max(0, c.hp - amount);
    c.flashTimer = 0.14;
    this.spawnBurst(c.x + c.w / 2, c.y + 48, 8, '#FFE4A0', 170, -140, true);
    if (showNum) {
      this.addCallout(c.x + c.w / 2, c.y - 8, `-${amount}`, '#FFE4A0', 0.65);
    }
    if (c.hp <= 0) {
      c.active = false;
      this.commanderDefeated = true;
      this.enemyGateHp = Math.max(0, this.enemyGateHp - 180);
      this.adjustMorale('enemy', -28);
      this.adjustMorale('player', 14);
      this.audio.victory();
      this.triggerShake(0.38, 7.5);
      this.hitStopTimer = 0.06;
      this.spawnBurst(c.x + c.w / 2, c.y + 40, 28, '#FFD27A', 280, -220, true);
      this.addDecal(
        {
          kind: 'fallen',
          x: c.x + c.w / 2,
          y: BATTLE_GROUND_Y,
          angle: 0,
          side: 'enemy',
          unitClass: 'swordsman',
          age: 0,
          maxAge: 28,
        },
        32,
      );
      this.bannerText = `${c.name} defeated! Enemy morale shattered`;
      this.bannerTimer = 2.6;
    }
  }

  private killUnitAt(index: number, killerSide: 'player' | 'enemy'): void {
    const u = this.units[index];
    this.units.splice(index, 1);
    this.spawnBurst(u.x + u.w / 2, u.y + 36, 8, '#B89A78', 120, -110);
    if (u.side === 'enemy') this.enemiesSlain += 1;

    const lossBase = u.side === 'player' ? this.playerStartTotal : this.enemyStartTotal;
    const drop = Math.max(1.5, Math.min(4.8, 44 / lossBase));
    this.adjustMorale(u.side, -drop);
    this.adjustMorale(killerSide, 0.8);

    this.addDecal(
      {
        kind: 'fallen',
        x: u.x + u.w / 2,
        y: BATTLE_GROUND_Y,
        angle: (Math.random() - 0.5) * 0.22,
        side: u.side,
        unitClass: u.unitClass,
        age: 0,
        maxAge: 22,
      },
      32,
    );
  }

  private updateUnits(dt: number): void {
    const rallyMult = this.rallyBuffTimer > 0 ? 1.2 : 1;
    const playerMoraleAtk = this.playerMorale >= 70 ? 1.08 : this.playerMorale < 30 ? 0.88 : 1;
    const enemyMoraleAtk = this.enemyMorale >= 75 ? 1.06 : this.enemyMorale < 30 ? 0.86 : 1;

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.cooldown > 0) u.cooldown = Math.max(0, u.cooldown - dt);
      if (u.attackAnim > 0) u.attackAnim = Math.max(0, u.attackAnim - dt);
      if (u.flashTimer > 0) u.flashTimer = Math.max(0, u.flashTimer - dt);
      if (u.braceTimer > 0) u.braceTimer = Math.max(0, u.braceTimer - dt);

      // Decay knockback velocity smoothly
      if (Math.abs(u.knockVx) > 2) {
        u.x += u.knockVx * dt;
        u.knockVx *= Math.exp(-10 * dt);
      } else {
        u.knockVx = 0;
      }

      // Check routing when side morale collapses
      const sideMorale = u.side === 'player' ? this.playerMorale : this.enemyMorale;
      const routThreshold = u.side === 'enemy' ? 26 : 15;
      if (
        !u.routing &&
        u.unitClass !== 'catapult' &&
        !(u.side === 'player' && u.unitClass === 'shieldbearer' && this.order === 'hold') &&
        sideMorale < routThreshold &&
        u.hp < u.maxHp * 0.48
      ) {
        u.routing = true;
        this.addCallout(u.x + u.w / 2, u.y - 10, 'ROUT!', '#E68A8A', 0.75);
      }

      const dir = u.side === 'player' ? 1 : -1;

      if (u.routing) {
        u.facing = -dir as Facing;
        u.vx = -dir * u.speed * 1.18;
        u.x += u.vx * dt;
        u.walkPhase += dt * 13;
        u.chargeSpeed = 0;
        if (
          (u.side === 'enemy' && u.x >= ENEMY_GATE_X - 58) ||
          (u.side === 'player' && u.x <= PLAYER_GATE_X + 36)
        ) {
          u.hp = -999; // fled back behind gate (marked to strip cleanly without kill decal)
        }
        continue;
      }

      u.facing = dir as Facing;
      const uCx = u.x + u.w / 2;
      const effectiveRange =
        u.unitClass === 'archer' ? u.range * this.weatherInfo.archerRangeMult : u.range;

      let targetDist = Infinity;
      let targetUnit: BattleUnit | null = null;
      let targetKind: 'unit' | 'commander' | 'king' | 'gate' | null = null;
      let targetX = uCx;

      for (const other of this.units) {
        if (other.side === u.side || other.hp <= 0) continue;
        const d = (other.x + other.w / 2 - uCx) * dir;
        if (d >= -18 && d < targetDist) {
          targetDist = Math.abs(d);
          targetUnit = other;
          targetKind = 'unit';
          targetX = other.x + other.w / 2;
        }
      }

      if (u.side === 'player' && this.commander.active && this.commander.hp > 0) {
        const d = (this.commander.x + this.commander.w / 2 - uCx) * dir;
        if (d >= -18 && Math.abs(d) < targetDist) {
          targetDist = Math.abs(d);
          targetUnit = null;
          targetKind = 'commander';
          targetX = this.commander.x + this.commander.w / 2;
        }
      } else if (u.side === 'enemy' && this.king.downTimer <= 0) {
        const d = (this.king.x + this.king.w / 2 - uCx) * dir;
        if (d >= -18 && Math.abs(d) < targetDist) {
          targetDist = Math.abs(d);
          targetUnit = null;
          targetKind = 'king';
          targetX = this.king.x + this.king.w / 2;
        }
      }

      const oppGateX = u.side === 'player' ? ENEMY_GATE_X - 38 : PLAYER_GATE_X + 38;
      const gateDist = Math.abs(oppGateX - uCx);
      if (gateDist < targetDist) {
        targetDist = gateDist;
        targetUnit = null;
        targetKind = 'gate';
        targetX = oppGateX;
      }

      const inRange = targetKind !== null && targetDist <= effectiveRange + 16;

      let desiredVx = 0;
      if (!inRange) {
        if (u.side === 'player' && this.order === 'hold') {
          const anchor =
            (this.king.downTimer <= 0 ? this.king.x : PLAYER_GATE_X + 420) -
            (u.unitClass === 'archer' || u.unitClass === 'catapult' ? 120 : 0);
          if (uCx < anchor - 24) desiredVx = u.speed;
          else if (uCx > anchor + 42) desiredVx = -u.speed * 0.7;
        } else if (u.side === 'player' && this.order === 'rally') {
          const anchor = PLAYER_GATE_X + 240;
          if (uCx > anchor) desiredVx = -u.speed * 0.9;
        } else {
          desiredVx = dir * u.speed;
        }
      } else if (u.side === 'player' && this.order === 'rally') {
        const anchor = PLAYER_GATE_X + 220;
        if (uCx > anchor + 60) desiredVx = -u.speed * 0.85;
      }

      if (Math.abs(desiredVx) < 5) {
        for (let j = 0; j < this.units.length; j++) {
          if (i === j) continue;
          const o = this.units[j];
          if (o.side !== u.side || o.unitClass !== u.unitClass) continue;
          const gap = uCx - (o.x + o.w / 2);
          if (Math.abs(gap) < 16) {
            desiredVx += (gap >= 0 ? 1 : -1) * 28;
          }
        }
      }

      // Cavalry charge momentum buildup while galloping forward
      if (u.unitClass === 'cavalry') {
        if (desiredVx * dir > u.speed * 0.75) {
          u.chargeSpeed = Math.min(1, u.chargeSpeed + dt * 0.68);
        } else {
          u.chargeSpeed = Math.max(0, u.chargeSpeed - dt * 1.4);
        }
      }

      u.vx = desiredVx;
      u.x = Math.max(PLAYER_GATE_X + 24, Math.min(ENEMY_GATE_X - 30 - u.w, u.x + u.vx * dt));
      if (Math.abs(u.vx) > 8) {
        u.walkPhase += dt * (u.unitClass === 'cavalry' ? 13 : 9);
      }

      if (inRange && u.cooldown <= 0 && targetKind) {
        const def = UNITS[u.unitClass];
        u.cooldown = def.attackCooldown * (0.92 + Math.random() * 0.16);
        u.attackAnim = 0.22;
        const dmgBase =
          u.attack * (u.side === 'player' ? rallyMult * playerMoraleAtk : enemyMoraleAtk);

        if (u.unitClass === 'archer' || u.unitClass === 'catapult') {
          const isCat = u.unitClass === 'catapult';
          const flightTime = Math.max(
            0.35,
            Math.min(isCat ? 1.25 : 0.72, targetDist / (isCat ? 400 : 540)),
          );
          const sx = uCx + dir * (isCat ? 22 : 12);
          const sy = u.y + (isCat ? 10 : 28);
          const tx = targetX;
          const ty = BATTLE_GROUND_Y - 38;
          const grav = isCat ? 580 : 320;
          this.projectiles.push({
            id: this.nextId++,
            kind: isCat ? 'boulder' : 'arrow',
            flaming: isCat,
            side: u.side,
            sourceClass: u.unitClass,
            x: sx,
            y: sy,
            vx: (tx - sx) / flightTime,
            vy: (ty - sy - 0.5 * grav * flightTime * flightTime) / flightTime,
            damage: Math.round(dmgBase),
            life: 0,
          });
          if (isCat) this.audio.catapultLaunch();
          else if (Math.abs(sx - (this.camX + ROOM_W / 2)) < ROOM_W * 0.65 && Math.random() < 0.4) {
            this.audio.arrowShoot();
          }
        } else {
          const isLanceCharge = u.unitClass === 'cavalry' && u.chargeSpeed >= 0.72;
          const chargeMult = isLanceCharge ? 1.85 : 1;
          if (isLanceCharge) {
            u.chargeSpeed = 0;
            this.audio.horseCharge();
            this.triggerShake(0.14, 3.8);
            this.spawnBurst(uCx + dir * 22, BATTLE_GROUND_Y - 12, 12, '#D9B88C', 170, -110);
            this.addCallout(uCx, u.y - 12, 'CHARGE!', '#F2C16B', 0.8);
          }

          if (targetKind === 'unit' && targetUnit) {
            const mult = getDamageCounterMultiplier(u.unitClass, targetUnit.unitClass);
            targetUnit.hp -= Math.round(dmgBase * mult * chargeMult);
            targetUnit.flashTimer = 0.1;
            if (isLanceCharge) targetUnit.knockVx = dir * 240;
            if (targetUnit.unitClass === 'shieldbearer' && !targetUnit.routing) {
              targetUnit.braceTimer = 0.24;
              this.playClang();
            }
            this.spawnBurst(
              targetUnit.x + targetUnit.w / 2,
              targetUnit.y + 30,
              isLanceCharge ? 8 : 3,
              '#FFE0A0',
              isLanceCharge ? 140 : 70,
              isLanceCharge ? -100 : -60,
              true,
            );
          } else if (targetKind === 'commander') {
            const mult = getDamageCounterMultiplier(u.unitClass, 'commander');
            this.damageCommander(Math.round(dmgBase * mult * chargeMult));
          } else if (targetKind === 'king') {
            this.damageKing(Math.round(dmgBase * 0.72 * chargeMult), dir);
          } else if (targetKind === 'gate') {
            const mult = getDamageCounterMultiplier(u.unitClass, 'gate');
            const gd = Math.round(dmgBase * mult);
            if (u.side === 'player') {
              this.enemyGateHp = Math.max(0, this.enemyGateHp - gd);
              this.spawnBurst(ENEMY_GATE_X - 30, BATTLE_GROUND_Y - 60, 4, '#C9A882', 80, -80);
            } else {
              this.playerGateHp = Math.max(0, this.playerGateHp - gd);
              this.spawnBurst(PLAYER_GATE_X + 30, BATTLE_GROUND_Y - 60, 4, '#C9A882', 80, -80);
            }
          }
        }
      }
    }

    // Remove dead or escaped-routing units
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.hp <= -500) {
        // Escaped via own gate while routing: player reserves recover them!
        if (u.side === 'player') {
          this.reserves[u.unitClass] += 1;
          this.deployed[u.unitClass] = Math.max(0, this.deployed[u.unitClass] - 1);
        }
        this.units.splice(i, 1);
      } else if (u.hp <= 0) {
        this.killUnitAt(i, u.side === 'player' ? 'enemy' : 'player');
      }
    }
  }

  private updateCommander(dt: number): void {
    const c = this.commander;
    if (!c.active || c.hp <= 0) return;
    if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
    if (c.attackAnim > 0) c.attackAnim = Math.max(0, c.attackAnim - dt);
    if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);

    const cCx = c.x + c.w / 2;
    if (c.windupTimer > 0) {
      c.windupTimer -= dt;
      if (c.windupTimer <= 0) {
        const isSlam = c.windupIsSlam;
        const reach = isSlam ? 148 : 94;
        const dmg = isSlam ? Math.round(c.attack * 1.4) : c.attack;
        c.attackAnim = 0.28;
        c.cooldown = isSlam ? 1.55 : 1.2;
        if (isSlam) {
          this.audio.plungeSlam();
          this.triggerShake(0.28, 6.5);
          this.spawnBurst(cCx, BATTLE_GROUND_Y - 8, 22, '#F2A25E', 240, -160, true);
          this.addCallout(cCx, c.y - 12, 'WAR SLAM!', '#E66363', 0.85);
        } else {
          this.audio.slash();
        }
        if (this.king.downTimer <= 0 && Math.abs(this.king.x + 18 - cCx) < reach) {
          this.damageKing(dmg, c.facing);
        }
        for (const u of this.units) {
          if (u.side === 'player' && Math.abs(u.x + u.w / 2 - cCx) < reach) {
            u.hp -= dmg;
            u.flashTimer = 0.12;
            u.knockVx = (u.x + u.w / 2 < cCx ? -1 : 1) * (isSlam ? 260 : 120);
          }
        }
        if (cCx - (PLAYER_GATE_X + 38) < reach) {
          this.playerGateHp = Math.max(0, this.playerGateHp - dmg);
        }
      }
      return;
    }

    let nearest = PLAYER_GATE_X + 38;
    let bestD = cCx - nearest;
    if (this.king.downTimer <= 0) {
      const d = Math.abs(cCx - (this.king.x + 18));
      if (d < bestD) {
        bestD = d;
        nearest = this.king.x + 18;
      }
    }
    for (const u of this.units) {
      if (u.side !== 'player') continue;
      const d = Math.abs(cCx - (u.x + u.w / 2));
      if (d < bestD) {
        bestD = d;
        nearest = u.x + u.w / 2;
      }
    }
    c.facing = nearest <= cCx ? -1 : 1;
    if (bestD > 78) {
      c.x += c.facing * 124 * dt;
      c.walkPhase += dt * 8;
    } else if (c.cooldown <= 0) {
      c.swingCount += 1;
      const doSlam = c.swingCount % 3 === 0 || (c.hp < c.maxHp * 0.5 && c.swingCount % 2 === 0);
      c.windupIsSlam = doSlam;
      c.windupTimer = doSlam ? 0.58 : 0.42;
      this.audio.telegraph();
    }
    c.x = Math.max(PLAYER_GATE_X + 54, Math.min(ENEMY_GATE_X - 64 - c.w, c.x));
  }

  private updateProjectiles(dt: number): void {
    const k = this.king;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life += dt;
      const grav = pr.kind === 'boulder' ? 580 : pr.flaming ? 380 : 320;
      pr.vy += grav * dt;
      if (pr.kind === 'arrow') {
        pr.vx += this.weatherInfo.windAccelX * dt;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.flaming && Math.random() < 0.65) {
        this.particles.push({
          x: pr.x,
          y: pr.y,
          vx: (Math.random() - 0.5) * 28,
          vy: -18 - Math.random() * 24,
          size: pr.kind === 'boulder' ? 4.5 : 2.5,
          color: Math.random() < 0.6 ? '#FF9C3B' : '#FFE28A',
          alpha: 0.85,
          life: 0,
          maxLife: 0.24,
          gravity: -20,
          glow: true,
        });
      }

      if (pr.kind === 'arrow') {
        // King parry deflects enemy arrows
        if (
          pr.side === 'enemy' &&
          k.downTimer <= 0 &&
          k.action === 'parry' &&
          Math.abs(pr.x - (k.x + k.w / 2 + k.facing * 18)) < 34 &&
          pr.y > k.y &&
          pr.y < k.y + k.h
        ) {
          pr.side = 'player';
          pr.vx = -pr.vx * 1.3;
          pr.vy = -80;
          pr.damage = Math.round(pr.damage * 1.8);
          k.stamina = Math.min(k.maxStamina, k.stamina + 14);
          this.audio.arrowDeflect();
          this.spawnBurst(pr.x, pr.y, 10, '#88F2EA', 160, -100, true);
          this.addCallout(k.x + 18, k.y - 12, 'DEFLECT', '#62E2DA', 0.65);
          continue;
        }

        let consumed = false;
        let pinned = false;
        for (const u of this.units) {
          if (u.side === pr.side || u.hp <= 0) continue;
          if (pr.x > u.x && pr.x < u.x + u.w && pr.y > u.y && pr.y < u.y + u.h) {
            const mult = getDamageCounterMultiplier(pr.sourceClass, u.unitClass);
            u.hp -= Math.round(pr.damage * mult);
            u.flashTimer = 0.1;
            if (u.unitClass === 'shieldbearer' && !u.routing) {
              u.braceTimer = 0.22;
              this.playClang();
              this.spawnBurst(pr.x, pr.y, 5, '#B5EAE6', 90, -70, true);
            } else if (pr.flaming) {
              this.spawnBurst(pr.x, pr.y, 6, '#FF9C3B', 100, -80, true);
            }
            consumed = true;
            break;
          }
        }
        if (!consumed && pr.side === 'player' && this.commander.active && this.commander.hp > 0) {
          const c = this.commander;
          if (pr.x > c.x && pr.x < c.x + c.w && pr.y > c.y && pr.y < c.y + c.h) {
            this.damageCommander(Math.round(pr.damage * 0.8));
            consumed = true;
          }
        }
        if (!consumed && pr.side === 'enemy' && k.downTimer <= 0) {
          if (pr.x > k.x && pr.x < k.x + k.w && pr.y > k.y && pr.y < k.y + k.h) {
            this.damageKing(Math.round(pr.damage * 0.7), Math.sign(pr.vx));
            consumed = true;
          }
        }
        if (
          !consumed &&
          pr.side === 'player' &&
          pr.x >= ENEMY_GATE_X - 32 &&
          pr.y > BATTLE_GROUND_Y - 190
        ) {
          this.enemyGateHp = Math.max(
            0,
            this.enemyGateHp - Math.round(pr.damage * (pr.flaming ? 0.65 : 0.35)),
          );
          if (pr.flaming) this.spawnBurst(pr.x, pr.y, 6, '#FF9C3B', 90, -90, true);
          consumed = true;
          pinned = true;
        } else if (
          !consumed &&
          pr.side === 'enemy' &&
          pr.x <= PLAYER_GATE_X + 32 &&
          pr.y > BATTLE_GROUND_Y - 190
        ) {
          this.playerGateHp = Math.max(0, this.playerGateHp - Math.round(pr.damage * 0.35));
          consumed = true;
          pinned = true;
        }
        if (!consumed && pr.y >= BATTLE_GROUND_Y) {
          pinned = true;
        }
        if (pinned) {
          this.addDecal(
            {
              kind: 'arrow',
              x: pr.x,
              y: Math.min(BATTLE_GROUND_Y, pr.y),
              angle: Math.atan2(pr.vy, pr.vx),
              side: pr.side,
              age: 0,
              maxAge: 18,
            },
            42,
          );
        }
        if (consumed || pr.y >= BATTLE_GROUND_Y || pr.life > 4.0) {
          this.projectiles.splice(i, 1);
        }
      } else {
        const hitEnemyGate =
          pr.side === 'player' && pr.x >= ENEMY_GATE_X - 40 && pr.y > BATTLE_GROUND_Y - 210;
        const hitPlayerGate =
          pr.side === 'enemy' && pr.x <= PLAYER_GATE_X + 40 && pr.y > BATTLE_GROUND_Y - 210;
        if (pr.y >= BATTLE_GROUND_Y - 6 || hitEnemyGate || hitPlayerGate || pr.life > 4.5) {
          this.audio.catapultHit();
          this.triggerShake(0.24, 5.5);
          const ix = pr.x;
          const iy = Math.min(BATTLE_GROUND_Y - 8, pr.y);
          this.spawnBurst(ix, iy, 18, '#D99B58', 220, -200);
          this.spawnBurst(ix, iy, 10, '#FF9C3B', 160, -170, true);
          this.addDecal(
            {
              kind: 'crater',
              x: ix,
              y: BATTLE_GROUND_Y + 2,
              angle: 0,
              side: pr.side,
              age: 0,
              maxAge: 34,
            },
            12,
          );
          for (const u of this.units) {
            if (u.side === pr.side || u.hp <= 0) continue;
            const dist = Math.abs(u.x + u.w / 2 - ix);
            if (dist < 84) {
              const mult = getDamageCounterMultiplier('catapult', u.unitClass);
              u.hp -= Math.round(pr.damage * mult);
              u.flashTimer = 0.14;
              u.knockVx = (u.x + u.w / 2 >= ix ? 1 : -1) * 210;
            }
          }
          if (
            pr.side === 'player' &&
            this.commander.active &&
            Math.abs(this.commander.x + 24 - ix) < 88
          ) {
            this.damageCommander(Math.round(pr.damage * 1.15));
          }
          if (pr.side === 'enemy' && k.downTimer <= 0 && Math.abs(k.x + 18 - ix) < 76) {
            this.damageKing(Math.round(pr.damage * 0.55), Math.sign(pr.vx));
          }
          if (pr.side === 'player' && Math.abs(ENEMY_GATE_X - 24 - ix) < 92) {
            this.enemyGateHp = Math.max(0, this.enemyGateHp - Math.round(pr.damage * 2.4));
          }
          if (pr.side === 'enemy' && Math.abs(PLAYER_GATE_X + 24 - ix) < 92) {
            this.playerGateHp = Math.max(0, this.playerGateHp - Math.round(pr.damage * 2.4));
          }
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private updateAtmosphereParticles(dt: number): void {
    // Footstep/hoof dust puffs behind marching units
    this.dustTimer -= dt;
    if (this.dustTimer <= 0) {
      this.dustTimer = 0.08;
      for (const u of this.units) {
        if (Math.abs(u.vx) < 35) continue;
        if (u.x < this.camX - 60 || u.x > this.camX + ROOM_W + 60) continue;
        const chance = u.unitClass === 'cavalry' ? 0.65 : 0.16;
        if (Math.random() < chance) {
          this.particles.push({
            x: u.x + u.w / 2 - u.facing * 8,
            y: BATTLE_GROUND_Y - 3,
            vx: -u.vx * 0.18 + this.weatherInfo.windAccelX * 0.12 + (Math.random() - 0.5) * 20,
            vy: -14 - Math.random() * 24,
            size: u.unitClass === 'cavalry' ? 5.5 : 3.5,
            color: '#C29D72',
            alpha: 0.42,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.25,
            gravity: -8,
          });
        }
      }
    }

    // Smoke & embers rising from damaged gates
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.12;
      const emitGateSmoke = (gx: number, ratio: number) => {
        if (ratio >= 0.58) return;
        const heavy = ratio < 0.3;
        this.particles.push({
          x: gx + (Math.random() - 0.5) * 54,
          y: BATTLE_GROUND_Y - 120 - Math.random() * 60,
          vx: this.weatherInfo.windAccelX * 0.16 + (Math.random() - 0.5) * 18,
          vy: -38 - Math.random() * 28,
          size: heavy ? 11 : 7,
          color: heavy ? '#241B17' : '#3E3028',
          alpha: heavy ? 0.52 : 0.36,
          life: 0,
          maxLife: 1.1 + Math.random() * 0.5,
          gravity: -12,
        });
        if (Math.random() < (heavy ? 0.7 : 0.35)) {
          this.particles.push({
            x: gx + (Math.random() - 0.5) * 44,
            y: BATTLE_GROUND_Y - 105 - Math.random() * 45,
            vx: this.weatherInfo.windAccelX * 0.2 + (Math.random() - 0.5) * 32,
            vy: -55 - Math.random() * 40,
            size: 3,
            color: '#FF9E3D',
            alpha: 0.9,
            life: 0,
            maxLife: 0.55,
            gravity: -15,
            glow: true,
          });
        }
      };
      emitGateSmoke(PLAYER_GATE_X, this.playerGateHp / Math.max(1, this.playerGateMaxHp));
      emitGateSmoke(ENEMY_GATE_X, this.enemyGateHp / Math.max(1, this.enemyGateMaxHp));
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
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
  }

  private updateDecalsAndCallouts(dt: number): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].age += dt;
      if (this.decals[i].age >= this.decals[i].maxAge) {
        this.decals.splice(i, 1);
      }
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life += dt;
      c.y -= 26 * dt;
      if (c.life >= c.maxLife) {
        this.callouts.splice(i, 1);
      }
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
        alpha: 0.9,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.3,
        gravity: glow ? 260 : 520,
        glow,
      });
    }
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private finishBattle(status: 'victory' | 'defeat' | 'retreat'): void {
    if (this.finished) return;
    this.finished = true;
    const def = KINGDOMS[this.config.kingdomId];

    const survivingField = emptyArmy();
    for (const u of this.units) {
      if (u.side === 'player' && u.hp > 0) {
        survivingField[u.unitClass] += 1;
      }
    }
    const recovered = emptyArmy();
    const lost = emptyArmy();
    const recoveryRate = Math.min(0.78, 0.35 + (this.config.medicBonusPct ?? 0) / 100);
    for (const cls of UNIT_ORDER) {
      const fallen = Math.max(0, this.deployed[cls] - survivingField[cls]);
      const rec = Math.round(fallen * recoveryRate);
      recovered[cls] = rec;
      lost[cls] = fallen - rec;
    }

    const enemyRemainingGarrison = cloneArmy(this.enemyReserves);
    if (status !== 'victory') {
      for (const u of this.units) {
        if (u.side === 'enemy' && u.hp > 0) {
          enemyRemainingGarrison[u.unitClass] += 1;
        }
      }
    } else {
      for (const cls of UNIT_ORDER) enemyRemainingGarrison[cls] = 0;
    }

    const cycleLoot = 1 + (this.config.cycle - 1) * 0.35;
    const lootGold =
      status === 'victory'
        ? Math.round(def.lootGold * cycleLoot * (this.config.isDefense ? 0.55 : 1))
        : 0;
    const lootIron =
      status === 'victory'
        ? Math.round(def.lootIron * cycleLoot * (this.config.isDefense ? 0.55 : 1))
        : 0;
    const moraleDelta =
      status === 'victory' ? (this.config.isDefense ? 6 : 10) : status === 'retreat' ? -8 : -14;

    if (status === 'victory') this.audio.victory();
    else this.audio.playerDeath();

    this.callbacks.onBattleEnd({
      kingdomId: this.config.kingdomId,
      kingdomName: this.config.kingdomName,
      isDefense: this.config.isDefense,
      weather: this.config.weather,
      status,
      autoResolved: false,
      deployed: cloneArmy(this.deployed),
      survivingReserves: cloneArmy(this.reserves),
      survivingField,
      recovered,
      lost,
      enemiesSlain: this.enemiesSlain,
      commanderDefeated:
        this.commanderDefeated || (status === 'victory' && !this.config.isDefense),
      moraleDelta,
      lootGold,
      lootIron,
      unlockedNote:
        status === 'victory' && !this.config.isDefense && def.unlockNote ? def.unlockNote : null,
      enemyRemainingGarrison,
    });
  }

  private emitHud(): void {
    const alliesAlive = this.units.filter((u) => u.side === 'player').length;
    const enemiesRemaining =
      totalUnits(this.enemyReserves) + this.units.filter((u) => u.side === 'enemy').length;
    this.callbacks.onHudUpdate({
      kingdomName: this.config.kingdomName,
      isDefense: this.config.isDefense,
      weather: this.config.weather,
      kingHp: this.king.hp,
      kingMaxHp: this.king.maxHp,
      kingStamina: Math.round(this.king.stamina),
      kingMaxStamina: this.king.maxStamina,
      kingDownTimer: this.king.downTimer,
      playerGateHp: Math.round(this.playerGateHp),
      playerGateMaxHp: this.playerGateMaxHp,
      enemyGateHp: Math.round(this.enemyGateHp),
      enemyGateMaxHp: this.enemyGateMaxHp,
      playerMorale: Math.round(this.playerMorale),
      enemyMorale: Math.round(this.enemyMorale),
      commanderActive: this.commander.active && this.commander.hp > 0,
      commanderName: this.commander.name,
      commanderHp: Math.round(this.commander.hp),
      commanderMaxHp: this.commander.maxHp,
      order: this.order,
      reserves: cloneArmy(this.reserves),
      cooldowns: { ...this.cooldowns },
      alliesAlive,
      enemiesRemaining,
      rallyCooldown: this.rallyCooldown,
      volleyCooldown: this.volleyCooldown,
      volleyMaxCooldown: VOLLEY_COOLDOWN,
      elapsedSec: this.simTime,
    });
  }

  public render(): void {
    const dpr = Math.min((typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1, 2);
    const tw = Math.round(ROOM_W * dpr);
    const th = Math.round(ROOM_H * dpr);
    if (this.canvas.width !== tw || this.canvas.height !== th) {
      this.canvas.width = tw;
      this.canvas.height = th;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const renderData: BattleRenderData = {
      backdrop: this.backdrop,
      camX: this.camX,
      shakeX,
      shakeY,
      time: this.simTime,
      config: this.config,
      windAccelX: this.weatherInfo.windAccelX,
      king: this.king,
      commander: this.commander,
      units: this.units,
      projectiles: this.projectiles,
      particles: this.particles,
      decals: this.decals,
      callouts: this.callouts,
      playerGateHp: this.playerGateHp,
      playerGateMaxHp: this.playerGateMaxHp,
      enemyGateHp: this.enemyGateHp,
      enemyGateMaxHp: this.enemyGateMaxHp,
      rallyBuff: this.rallyBuffTimer > 0,
      bannerText: this.bannerTimer > 0 ? this.bannerText : null,
      bannerAlpha: Math.min(1, this.bannerTimer * 1.8),
    };
    if (this.voxelRenderer?.isReady()) {
      this.voxelRenderer.render(renderData);
      this.ctx.clearRect(0, 0, ROOM_W, ROOM_H);
      drawBattleOverlay2D(this.ctx, renderData);
    } else {
      renderBattle(this.ctx, renderData);
    }
  }
}
