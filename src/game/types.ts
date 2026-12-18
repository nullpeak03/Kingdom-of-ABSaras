import type { BackdropKey } from './assets';
import type { KingdomState } from './cityTypes';
import type { ConquestState, KingdomId } from './conquestTypes';

export const TILE = 80;
export const COLS = 16;
export const ROWS = 9;
export const ROOM_W = COLS * TILE; // 1280
export const ROOM_H = ROWS * TILE; // 720
export const FIXED_DT = 1 / 60;

export const GRAVITY = 1680;
export const JUMP_VY = -760;
export const RUN_SPEED = 315;
export const LEAP_BOOST_SPEED = 340;
export const CAREFUL_SPEED = 98;
export const DUEL_SPEED = 175;
export const DODGE_SPEED = 450;
export const PLUNGE_VY = 880;

export const PLAYER_W = 36;
export const PLAYER_H = 96;
export const PLAYER_CROUCH_H = 62;

export const INITIAL_MAX_HP = 3;
export const ABSOLUTE_MAX_HP = 8;

export const STAGE_COUNT = 12;
export const REWIND_MAX_FRAMES = 180; // 3.0s at 60 Hz

export type ScreenState =
  | 'TITLE_MENU'
  | 'STORY_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'STORY_ENDING'
  | 'CONQUEST_INTRO'
  | 'CONQUEST_MAP'
  | 'KINGDOM_BUILDER'
  | 'SIEGE_BATTLE'
  | 'CONQUEST_ENDING';

export type Facing = 1 | -1;

export type TileKind = 'empty' | 'solid' | 'loose' | 'spike' | 'ledge' | 'cracked';

export type LinkColor = 'turquoise' | 'amber' | 'crimson';

export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export type RankGrade = 'C' | 'B' | 'A' | 'S';

export type AmbienceMood =
  | 'cistern'
  | 'colonnade'
  | 'gardens'
  | 'foundry'
  | 'observatory'
  | 'aqueduct'
  | 'obsidian'
  | 'sanctum'
  | 'conquest'
  | 'battle';

export interface GateDef {
  id: string;
  col: number;
  /** Bottom floor tile row is bottomRow + 1; gate occupies bottomRow and bottomRow - 1. */
  bottomRow: number;
  timedSeconds: number; // 0 = permanent (or counterweight-controlled if linked plate is counterweight)
  color: LinkColor;
  startsOpen?: boolean;
  bossSeal?: boolean;
  counterweight?: boolean;
}

export interface PlateDef {
  id: string;
  col: number;
  /** Row of the air tile just above the floor slab. */
  row: number;
  gateId: string;
  color: LinkColor;
  /** If true, gate stays open only while player or a pushable block rests on this plate. */
  counterweight?: boolean;
}

export interface ChomperDef {
  col: number;
  /** Row of the lower jaw tile directly above the floor. */
  row: number;
  phaseOffset: number; // seconds
}

export interface PendulumDef {
  id: string;
  col: number;
  /** Pivot row (top of the tile, mounted on ceiling). */
  row: number;
  lengthTiles: number;
  maxAngle: number; // radians
  speed: number; // rad/s
  phaseOffset: number;
}

export interface MovingPlatformDef {
  id: string;
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
  widthTiles: number;
  cycleSeconds: number;
  phaseOffset?: number;
}

export interface PushBlockDef {
  id: string;
  col: number;
  row: number;
}

export interface MirrorBeamDef {
  id: string;
  axis: 'horizontal' | 'vertical';
  col: number;
  row: number;
  lengthTiles: number;
  dir?: 1 | -1;
  periodSec?: number;
  activeSec?: number;
  telegraphSec?: number;
  phaseOffset?: number;
  linkedGateId?: string;
}

export interface EmberVentDef {
  id: string;
  col: number;
  row: number;
  heightTiles?: number;
  periodSec?: number;
  telegraphSec?: number;
  eruptSec?: number;
  phaseOffset?: number;
}

export interface WindZoneDef {
  dir: -1 | 1;
  periodSec: number;
  gustSec: number;
  telegraphSec: number;
  strength: number;
  phaseOffset?: number;
}

export interface WindState {
  dir: -1 | 1;
  phase: 'calm' | 'telegraph' | 'gust';
  intensity: number;
}

export interface DialogueTriggerDef {
  id: DialogueId;
  col: number;
  row: number;
  speaker: string;
}

export interface MirrorBeamDef {
  id: string;
  axis: 'vertical' | 'horizontal';
  /** Start tile col/row (inclusive). */
  col: number;
  row: number;
  /** Length in tiles along the axis. */
  lengthTiles: number;
  /** Direction along the axis (+1 down/right, -1 up/left). */
  dir?: 1 | -1;
  /** Optional pulsing cycle; if omitted and plateId is set, toggled by gate/plateId. */
  periodSec?: number;
  activeSec?: number;
  telegraphSec?: number;
  phaseOffset?: number;
  /** If tied to a gateId, beam disables while that gate is open (or plate pressed). */
  linkedGateId?: string;
}

export interface EmberVentDef {
  id: string;
  col: number;
  /** Air tile row directly above the floor grate. */
  row: number;
  /** Height of erupting flame pillar in tiles (default 3). */
  heightTiles?: number;
  periodSec?: number;
  telegraphSec?: number;
  eruptSec?: number;
  phaseOffset?: number;
}

export interface WindZoneDef {
  dir: -1 | 1;
  periodSec: number;
  gustSec: number;
  telegraphSec: number;
  /** Horizontal acceleration applied to airborne/grounded player & push blocks (px/s^2). */
  strength: number;
  phaseOffset?: number;
}

export type DialogueId =
  | 'dlg_captain'
  | 'dlg_astronomer'
  | 'dlg_courier'
  | 'dlg_confessor'
  | 'dlg_vizier'
  | 'dlg_decree';

export type EndingId = 'merciful' | 'balanced' | 'iron';

export interface StoryState {
  /** -100 (Iron Conqueror) to +100 (Merciful Sovereign). */
  alignment: number;
  dialogueChoices: Partial<Record<DialogueId, string>>;
  storyFlags: string[];
  unlockedEndings: EndingId[];
  conquestModifiersApplied: boolean;
}

export interface DialogueTriggerDef {
  id: DialogueId;
  col: number;
  row: number;
  speaker: string;
}

export type PickupKind = 'sword' | 'heal' | 'max_hp' | 'sand' | 'relic';

export interface PickupDef {
  id: string;
  kind: PickupKind;
  col: number;
  row: number;
  relicId?: string;
}

export interface CheckpointDef {
  id: string;
  col: number;
  row: number;
}

export interface TorchDef {
  col: number;
  row: number;
}

export type EnemyTier =
  | 'guard'
  | 'sentinel'
  | 'captain'
  | 'archer'
  | 'shieldbearer'
  | 'assassin'
  | 'juggernaut'
  | 'alchemist'
  | 'inquisitor'
  | 'immortal'
  | 'warden'
  | 'arbiter'
  | 'vizier';

export interface EnemySpawnDef {
  id: string;
  tier: EnemyTier;
  col: number;
  row: number;
  patrolMinCol: number;
  patrolMaxCol: number;
  facing?: Facing;
}

export interface ExitDef {
  col: number;
  row: number;
}

export interface PrincessDef {
  col: number;
  row: number;
}

export interface RoomDef {
  rx: number;
  ry: number;
  orderIndex: number; // 1..6 for display
  name: string;
  /** 9 strings of length 16: '#' solid, '=' one-way ledge, '.' empty, 'L' loose, '^' spike, 'C' cracked secret wall */
  grid: string[];
  gates?: GateDef[];
  plates?: PlateDef[];
  chompers?: ChomperDef[];
  pendulums?: PendulumDef[];
  platforms?: MovingPlatformDef[];
  pushBlocks?: PushBlockDef[];
  mirrorBeams?: MirrorBeamDef[];
  emberVents?: EmberVentDef[];
  windZone?: WindZoneDef;
  dialogueTriggers?: DialogueTriggerDef[];
  pickups?: PickupDef[];
  checkpoints?: CheckpointDef[];
  torches?: TorchDef[];
  enemies?: EnemySpawnDef[];
  exit?: ExitDef;
  princess?: PrincessDef;
  isThroneRoom?: boolean;
  isSanctuary?: boolean;
}

export interface StageParTimes {
  goldMs: number;
  silverMs: number;
  bronzeMs: number;
}

export interface StageDef {
  index: number; // 0..7
  number: number; // 1..8
  name: string;
  subtitle: string;
  backdrop: BackdropKey;
  mood: AmbienceMood;
  startsArmed: boolean;
  wallFriction: { staticMu: number; kineticMu: number };
  parTimes: StageParTimes;
  spawn: { rx: number; ry: number; col: number; row: number };
  palette: {
    veil: string;
    stoneBase: string;
    stoneLight: string;
    stoneDark: string;
    stoneRim: string;
    trim: string;
    arch: string;
    banner: string;
    ambientWarmth: string;
  };
  rooms: RoomDef[];
}

export type PlayerAction =
  | 'idle'
  | 'run'
  | 'careful'
  | 'crouch'
  | 'jump'
  | 'fall'
  | 'wall_slide'
  | 'land_hard'
  | 'ledge_hang'
  | 'ledge_climb'
  | 'dodge'
  | 'plunge'
  | 'slash'
  | 'parry'
  | 'drink'
  | 'hurt'
  | 'dead';

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: Facing;
  grounded: boolean;
  action: PlayerAction;
  actionTimer: number;
  animTime: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  ledgeIgnoreTimer: number;
  ledgeTargetX: number;
  ledgeTargetY: number;
  ledgeStartX: number;
  ledgeStartY: number;
  fallStartY: number;
  hp: number;
  maxHp: number;
  sandCharges: number;
  maxSandCharges: number;
  sandRechargeTimer: number;
  hasSword: boolean;
  inDuel: boolean;
  invulnTimer: number;
  dodgeCooldown: number;
  plungeStartY: number;
  slashHitIds: Set<string>;
  slashCooldown: number;
  parryCooldown: number;
  parrySuccessTimer: number;
  wallDir: -1 | 0 | 1;
  wallCoyoteTimer: number;
  lastWallDir: -1 | 0 | 1;
  lastWallJumpDir: -1 | 0 | 1;
  wallJumpLockTimer: number;
  wallSlideTime: number;
  wallStictionTimer: number;
  wallImpactNormal: number;
  wallFrictionPower: number;
  wallJumpCount: number;
  pushingDir: -1 | 0 | 1;
  sashPoints: Array<{ x: number; y: number }>;
  stance: SwordStanceId;
  spell: MagicSpellId | null;
  armorTier: number; // 0..4 visual progression
  spellCooldown: number;
  spellMaxCooldown: number;
  aegisReady: boolean;
  aegisCooldown: number;
}

export type EnemyAIState =
  | 'patrol'
  | 'en_garde'
  | 'windup'
  | 'strike'
  | 'lunge_windup'
  | 'lunge'
  | 'cast_windup'
  | 'cast'
  | 'shoot_windup'
  | 'shoot'
  | 'backstep'
  | 'slam_windup'
  | 'slam'
  | 'charge_windup'
  | 'charge'
  | 'flask_windup'
  | 'sweep2_windup'
  | 'sweep2'
  | 'hook_windup'
  | 'hook'
  | 'vault_windup'
  | 'vault'
  | 'cross_guard'
  | 'whirlwind'
  | 'feint'
  | 'recover'
  | 'parry'
  | 'staggered'
  | 'hurt'
  | 'phase_shift'
  | 'dead';

export interface EnemyState {
  id: string;
  roomKey: string;
  tier: EnemyTier;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  patrolMinX: number;
  patrolMaxX: number;
  ai: EnemyAIState;
  stateTimer: number;
  stateDuration: number;
  attackCooldown: number;
  waveCooldown: number;
  animTime: number;
  hitPlayerThisSwing: boolean;
  parriedThisSwing: boolean;
  flashTimer: number;
  grounded: boolean;
  guardBrokenTimer: number;
  crossGuardActive?: boolean;
  whirlTickTimer?: number;
  hookLength?: number;
  hookActive?: boolean;
  unblockable?: boolean;
  sashPoints: Array<{ x: number; y: number }>;
}

export interface LooseTileState {
  key: string;
  rx: number;
  ry: number;
  col: number;
  row: number;
  wx: number;
  wy: number;
  vy: number;
  status: 'intact' | 'shaking' | 'falling' | 'broken';
  timer: number;
}

export interface CrackedWallState {
  key: string;
  rx: number;
  ry: number;
  col: number;
  row: number;
  wx: number;
  wy: number;
  broken: boolean;
}

export interface SpikeState {
  key: string;
  wx: number;
  wy: number;
  extension: number; // 0..1
  holdTimer: number;
}

export interface ChomperState {
  id: string;
  wx: number;
  wy: number;
  phaseOffset: number;
  cycleTime: number;
  closeness: number; // 0 open .. 1 shut
  telegraph: number; // 0..1
  dangerous: boolean;
  slammedThisCycle: boolean;
  clickedThisCycle: boolean;
}

export interface PendulumState {
  id: string;
  pivotX: number;
  pivotY: number;
  length: number;
  maxAngle: number;
  speed: number;
  phaseOffset: number;
  angle: number;
  bobX: number;
  bobY: number;
  lastSign: number;
}

export interface MovingPlatformState {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  w: number;
  h: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  cycleSeconds: number;
  phaseOffset: number;
}

export interface PushBlockState {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  grounded: boolean;
}

export interface GateState {
  id: string;
  roomKey: string;
  wx: number;
  bottomY: number;
  height: number;
  openRatio: number; // 0 closed .. 1 open
  targetOpen: number;
  timedSeconds: number;
  closeTimer: number;
  color: LinkColor;
  bossSeal: boolean;
  startsOpen: boolean;
  counterweight: boolean;
}

export interface PlateState {
  id: string;
  wx: number;
  wy: number;
  gateId: string;
  color: LinkColor;
  depressed: number; // 0..1
  wasPressed: boolean;
  counterweight: boolean;
}

export interface PickupState {
  id: string;
  kind: PickupKind;
  wx: number;
  wy: number;
  collected: boolean;
  relicId?: string;
}

export interface CheckpointState {
  id: string;
  rx: number;
  ry: number;
  wx: number;
  wy: number;
  lit: boolean;
}

export interface MirrorBeamState {
  id: string;
  roomKey: string;
  axis: 'vertical' | 'horizontal';
  x: number;
  y: number;
  w: number;
  h: number;
  emitterX: number;
  emitterY: number;
  endX: number;
  endY: number;
  periodSec: number;
  activeSec: number;
  telegraphSec: number;
  phaseOffset: number;
  linkedGateId?: string;
  phase: 'off' | 'telegraph' | 'active';
  intensity: number; // 0..1
}

export interface EmberVentState {
  id: string;
  roomKey: string;
  wx: number;
  wy: number;
  height: number;
  periodSec: number;
  telegraphSec: number;
  eruptSec: number;
  phaseOffset: number;
  phase: 'dormant' | 'smoking' | 'erupting';
  intensity: number; // 0..1
}

export interface DialogueTriggerState {
  id: DialogueId;
  roomKey: string;
  wx: number;
  wy: number;
  speaker: string;
  completed: boolean;
}

export interface NaphthaFlask {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  sourceTier: EnemyTier;
}

export interface FirePatch {
  id: number;
  x: number;
  y: number;
  w: number;
  life: number;
  maxLife: number;
  sourceTier: EnemyTier;
}

export interface FallingKeystone {
  id: number;
  x: number;
  y: number;
  targetY: number;
  vy: number;
  w: number;
  h: number;
  telegraphTimer: number;
  falling: boolean;
  sourceTier: EnemyTier;
}

export interface EmberWave {
  id: number;
  x: number;
  y: number;
  vx: number;
  life: number;
  maxLife: number;
  fromPlayer?: boolean;
  hitIds?: Set<string>;
  sourceTier?: EnemyTier;
  kind?: 'ember' | 'shockwave' | 'eclipse';
  height?: number;
}

export interface ArrowProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  glow?: boolean;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  careful: boolean;
  rewindHeld: boolean;
  jumpPressed: boolean;
  slashPressed: boolean;
  parryPressed: boolean;
  dodgePressed: boolean;
  interactPressed: boolean;
  castPressed: boolean;
  cycleStancePressed: boolean;
  cycleSpellPressed: boolean;
  retryPressed: boolean;
}

export interface HudSnapshot {
  stageIndex: number;
  stageNumber: number;
  stageName: string;
  roomOrder: number;
  roomCount: number;
  roomName: string;
  hp: number;
  maxHp: number;
  sandCharges: number;
  maxSandCharges: number;
  rewinding: boolean;
  stageRelicsFound: number;
  stageRelicsTotal: number;
  hasSword: boolean;
  ngPlus: boolean;
  elapsedMs: number;
  stageElapsedMs: number;
  deaths: number;
  stageDeaths: number;
  activeEnemy: {
    name: string;
    hp: number;
    maxHp: number;
    isBoss: boolean;
    staggered: boolean;
    phase: 1 | 2;
  } | null;
  isDead: boolean;
  stance: SwordStanceId;
  unlockedStanceCount: number;
  spell: MagicSpellId | null;
  unlockedSpellCount: number;
  spellCooldown: number;
  spellMaxCooldown: number;
  hasAegis: boolean;
  aegisReady: boolean;
  aegisCooldown: number;
  chronoTimer: number;
  windState?: { dir: -1 | 1; phase: 'calm' | 'telegraph' | 'gust'; intensity: number } | null;
  canInteractDialogue?: string | null;
}

export interface StageClearSummary {
  stageIndex: number;
  stageNumber: number;
  stageName: string;
  stageElapsedMs: number;
  stageDeaths: number;
  isNewBest: boolean;
  bestMs: number;
  hp: number;
  maxHp: number;
  relicsFound: number;
  relicsTotal: number;
  medal: MedalTier;
  rank: RankGrade;
  goldEarned: number;
  xpEarned?: number;
  overflowGold?: number;
  ngPlus: boolean;
}

export interface RunCompleteSummary {
  totalElapsedMs: number;
  totalDeaths: number;
  maxHp: number;
  isFullRun: boolean;
  isNewBestFullRun: boolean;
  bestFullRunMs: number | null;
  relicsTotalFound: number;
  medal: MedalTier;
  rank: RankGrade;
  ngPlus: boolean;
  goldEarned: number;
  xpEarned?: number;
  overflowGold?: number;
  justUnlockedConquest: boolean;
  endingId?: EndingId;
  alignment?: number;
  unlockedEndingsCount?: number;
}

export interface StageRecord {
  bestMs: number;
  fewestDeaths: number;
  bestMedal: MedalTier;
  bestRank: RankGrade;
}

export interface RelicDiscoveryRecord {
  discoveredAt: number; // epoch ms
}

export interface KingdomConquestRecord {
  firstCycle: number;
  firstTurn: number;
  timesConquered: number;
  firstConqueredAt: number; // epoch ms
}

export type ChronicleKind =
  | 'relic'
  | 'campaign'
  | 'conquest'
  | 'battle'
  | 'diplomacy'
  | 'cycle'
  | 'story'
  | 'city';

export interface ChronicleEntry {
  id: string;
  kind: ChronicleKind;
  stamp: string; // e.g. "Act I · Stage 2" or "Cycle 1 · Turn 4"
  title: string;
  detail: string;
  createdAt: number;
}

export type BestiaryId =
  | EnemyTier
  | 'cmd_yazd'
  | 'cmd_hormuz'
  | 'cmd_alamut'
  | 'cmd_kerman'
  | 'cmd_samarkand'
  | 'cmd_ctesiphon'
  | 'cmd_bam'
  | 'cmd_shiraz'
  | 'cmd_merv'
  | 'cmd_bukhara'
  | 'cmd_persepolis';

export type BestiaryCategory = 'palace' | 'boss' | 'commander';

export interface BestiaryRecord {
  defeated: number;
  fellTo: number;
  firstDefeatedAt: number | null;
  lastFoughtAt: number;
  firstLocation: string | null;
}

export interface CodexData {
  relicRecords: Record<string, RelicDiscoveryRecord>;
  conqueredKingdoms: Partial<Record<KingdomId, KingdomConquestRecord>>;
  bestiary: Partial<Record<BestiaryId, BestiaryRecord>>;
  chronicle: ChronicleEntry[];
}

export type SkillBranch = 'stance' | 'magic' | 'armor';

export type SwordStanceId = 'balanced' | 'zephyr' | 'ironbreaker' | 'lotus';

export type MagicSpellId = 'ember_crescent' | 'sand_nova' | 'chrono_veil';

export type SkillId =
  | 'stance_zephyr'
  | 'stance_ironbreaker'
  | 'stance_lotus'
  | 'stance_sovereign'
  | 'magic_ember'
  | 'magic_nova'
  | 'magic_chrono'
  | 'magic_reservoir'
  | 'armor_brigandine'
  | 'armor_lamellar'
  | 'armor_aegis'
  | 'armor_immortal';

export interface PlayerProgression {
  xp: number;
  level: number;
  unlockedSkills: SkillId[];
  equippedStance: SwordStanceId;
  equippedSpell: MagicSpellId | null;
}

export interface SaveData {
  version: 4;
  highestUnlockedStage: number; // 0..11
  clearedStages: number[]; // indices cleared
  bestFullRunMs: number | null;
  stageRecords: Record<number, StageRecord>;
  collectedRelics: string[];
  ngPlusUnlocked: boolean;
  ngPlusClearedStages: number[];
  ngPlusRecords: Record<number, StageRecord>;
  ngPlusBestFullRunMs: number | null;
  conquest: ConquestState;
  kingdom: KingdomState;
  codex: CodexData;
  progression: PlayerProgression;
  story: StoryState;
  muted: boolean;
  touchControlsMode: 'auto' | 'on' | 'off';
  showMiniMap: boolean;
  campaignMode?: 'open' | 'classic';
}

export function roomKeyOf(rx: number, ry: number): string {
  return `${rx},${ry}`;
}
