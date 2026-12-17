import type {
  EnemyTier,
  MagicSpellId,
  PlayerProgression,
  RankGrade,
  SkillBranch,
  SkillId,
  SwordStanceId,
} from './types';

export interface SkillNodeDef {
  id: SkillId;
  branch: SkillBranch;
  tier: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  cost: number;
  requires: SkillId | null;
  summary: string;
  lore: string;
  effects: string[];
  unlocksStance?: SwordStanceId;
  unlocksSpell?: MagicSpellId;
  armorTier?: 1 | 2 | 3 | 4;
}

export interface StanceDef {
  id: SwordStanceId;
  name: string;
  shortName: string;
  tagline: string;
  slashDamage: number;
  riposteDamage: number;
  slashCooldown: number;
  slashDuration: number;
  reach: number;
  knockback: number;
  speedMult: number;
  parryBonusSec: number;
  staggerBonusSec: number;
  breaksShieldOnSlash: boolean;
  healOnRiposte: boolean;
  arcColor: string;
  arcGlow: string;
  bladeTint: string;
  requiredSkill: SkillId | null;
}

export interface SpellDef {
  id: MagicSpellId;
  name: string;
  shortName: string;
  tagline: string;
  sandCost: number;
  cooldownSec: number;
  accentColor: string;
  requiredSkill: SkillId;
}

export interface DerivedSkillBonuses {
  unlockedStances: SwordStanceId[];
  unlockedSpells: MagicSpellId[];
  armorTier: number; // 0..4
  bonusMaxHp: number;
  bonusMaxSand: number;
  sandPassiveRegenSec: number | null; // null if disabled
  dodgeCooldown: number;
  dodgeInvuln: number;
  postHitInvuln: number;
  hasAegis: boolean;
  aegisRegenSec: number;
  plungeBonusDamage: number;
  plungeRadius: number;
  kingBonusMaxHp: number;
  kingAttackMult: number;
}

export const MAX_PLAYER_LEVEL = 15;

/** Cumulative XP required to reach each level (index = level - 1). */
export const LEVEL_XP_THRESHOLDS: readonly number[] = [
  0, // Lv 1
  100, // Lv 2
  240, // Lv 3
  420, // Lv 4
  650, // Lv 5
  930, // Lv 6
  1270, // Lv 7
  1670, // Lv 8
  2140, // Lv 9
  2690, // Lv 10
  3330, // Lv 11
  4070, // Lv 12
  4920, // Lv 13
  5890, // Lv 14
  7000, // Lv 15
];

export const STARTING_SKILL_POINTS = 1;

export const ENEMY_XP_REWARDS: Record<EnemyTier, number> = {
  guard: 30,
  sentinel: 40,
  archer: 40,
  assassin: 50,
  shieldbearer: 60,
  captain: 75,
  juggernaut: 110,
  alchemist: 105,
  inquisitor: 115,
  immortal: 125,
  warden: 200,
  arbiter: 240,
  vizier: 280,
};

export const OVERFLOW_XP_PER_GOLD = 5;

export const RELIC_XP_REWARD = 90;

export const STANCE_ORDER: readonly SwordStanceId[] = [
  'balanced',
  'zephyr',
  'ironbreaker',
  'lotus',
];

export const STANCES: Record<SwordStanceId, StanceDef> = {
  balanced: {
    id: 'balanced',
    name: 'Royal Guard',
    shortName: 'Guard',
    tagline: 'Measured scimitar form of the ABSaras court.',
    slashDamage: 1,
    riposteDamage: 2,
    slashCooldown: 0.42,
    slashDuration: 0.38,
    reach: 94,
    knockback: 170,
    speedMult: 1,
    parryBonusSec: 0,
    staggerBonusSec: 0,
    breaksShieldOnSlash: false,
    healOnRiposte: false,
    arcColor: 'rgba(255, 240, 206, 0.88)',
    arcGlow: 'rgba(217, 160, 70, 0.45)',
    bladeTint: '#F7F4EE',
    requiredSkill: null,
  },
  zephyr: {
    id: 'zephyr',
    name: 'Zephyr Stance',
    shortName: 'Zephyr',
    tagline: 'Whisper-quick strikes and darting footwork.',
    slashDamage: 1,
    riposteDamage: 2,
    slashCooldown: 0.27,
    slashDuration: 0.25,
    reach: 86,
    knockback: 135,
    speedMult: 1.12,
    parryBonusSec: 0,
    staggerBonusSec: 0,
    breaksShieldOnSlash: false,
    healOnRiposte: false,
    arcColor: 'rgba(202, 250, 246, 0.92)',
    arcGlow: 'rgba(98, 226, 218, 0.48)',
    bladeTint: '#E0F7F5',
    requiredSkill: 'stance_zephyr',
  },
  ironbreaker: {
    id: 'ironbreaker',
    name: 'Ironbreaker Stance',
    shortName: 'Breaker',
    tagline: 'Cleaving two-handed arcs that crush iron shields.',
    slashDamage: 2,
    riposteDamage: 3,
    slashCooldown: 0.56,
    slashDuration: 0.48,
    reach: 108,
    knockback: 235,
    speedMult: 0.94,
    parryBonusSec: 0,
    staggerBonusSec: 0,
    breaksShieldOnSlash: true,
    healOnRiposte: false,
    arcColor: 'rgba(255, 214, 148, 0.94)',
    arcGlow: 'rgba(232, 108, 36, 0.56)',
    bladeTint: '#FFE3B8',
    requiredSkill: 'stance_ironbreaker',
  },
  lotus: {
    id: 'lotus',
    name: 'Lotus Counter',
    shortName: 'Lotus',
    tagline: 'Still poise that widens parries and heals on ripostes.',
    slashDamage: 1,
    riposteDamage: 3,
    slashCooldown: 0.4,
    slashDuration: 0.36,
    reach: 96,
    knockback: 195,
    speedMult: 1,
    parryBonusSec: 0.1,
    staggerBonusSec: 0.3,
    breaksShieldOnSlash: false,
    healOnRiposte: true,
    arcColor: 'rgba(218, 252, 228, 0.92)',
    arcGlow: 'rgba(110, 222, 168, 0.48)',
    bladeTint: '#E9FBF0',
    requiredSkill: 'stance_lotus',
  },
};

export const SPELL_ORDER: readonly MagicSpellId[] = [
  'ember_crescent',
  'sand_nova',
  'chrono_veil',
];

export const SPELLS: Record<MagicSpellId, SpellDef> = {
  ember_crescent: {
    id: 'ember_crescent',
    name: 'Solar Crescent',
    shortName: 'Solar',
    tagline: 'Hurls a blazing blade wave across stone and shields.',
    sandCost: 1,
    cooldownSec: 1.4,
    accentColor: '#F2C16B',
    requiredSkill: 'magic_ember',
  },
  sand_nova: {
    id: 'sand_nova',
    name: 'Gale of ABSaras',
    shortName: 'Gale',
    tagline: 'Radial cyclone staggering foes and reflecting arrows.',
    sandCost: 1,
    cooldownSec: 2.5,
    accentColor: '#62E2DA',
    requiredSkill: 'magic_nova',
  },
  chrono_veil: {
    id: 'chrono_veil',
    name: 'Chrono Veil',
    shortName: 'Chrono',
    tagline: 'Slows enemies, blades, and pendulums to 42% for 4s.',
    sandCost: 1,
    cooldownSec: 5.0,
    accentColor: '#9ED8F5',
    requiredSkill: 'magic_chrono',
  },
};

export const BRANCH_META: Record<
  SkillBranch,
  { label: string; subtitle: string; accent: string; lineColor: string }
> = {
  stance: {
    label: 'Sword Stances',
    subtitle: 'Evolve scimitar forms & steel mastery',
    accent: 'text-[#E9A045]',
    lineColor: '#D98A2B',
  },
  magic: {
    label: 'Sands Magic',
    subtitle: 'Channel hourglass charges into spells',
    accent: 'text-[#62E2DA]',
    lineColor: '#2E8B8B',
  },
  armor: {
    label: 'Royal Armor',
    subtitle: 'Forge plate, wards, and endurance',
    accent: 'text-[#E5C99B]',
    lineColor: '#B9925B',
  },
};

export const BRANCH_ORDER: readonly SkillBranch[] = ['stance', 'magic', 'armor'];

export const SKILL_NODES: Record<SkillId, SkillNodeDef> = {
  stance_zephyr: {
    id: 'stance_zephyr',
    branch: 'stance',
    tier: 1,
    name: 'Zephyr Stance',
    shortName: 'Zephyr',
    cost: 1,
    requires: null,
    summary: 'Unlocks a swift dueling stance with rapid slashes and agile footwork.',
    lore: 'Taught to palace couriers who crossed wind-scoured rooftops with curved light steel.',
    effects: [
      'Slash recovery drops from 0.42s to 0.27s',
      '+12% movement speed while running and dueling',
      'Cycle unlocked stances anytime with I or Tab',
    ],
    unlocksStance: 'zephyr',
  },
  stance_ironbreaker: {
    id: 'stance_ironbreaker',
    branch: 'stance',
    tier: 2,
    name: 'Ironbreaker Stance',
    shortName: 'Ironbreaker',
    cost: 1,
    requires: 'stance_zephyr',
    summary: 'Unlocks heavy cleaving strikes that shatter iron shields head-on.',
    lore: 'Forged after watching Kerman siege-breakers crack bronze tower shields with a single arc.',
    effects: [
      'Normal slashes deal 2 damage (3 on riposte)',
      'Slashes break Shieldbearer guard instead of bouncing',
      '+15% longer blade reach and heavy knockback (0.56s swing)',
    ],
    unlocksStance: 'ironbreaker',
  },
  stance_lotus: {
    id: 'stance_lotus',
    branch: 'stance',
    tier: 3,
    name: 'Lotus Counter',
    shortName: 'Lotus',
    cost: 1,
    requires: 'stance_ironbreaker',
    summary: 'Unlocks a poised counter-stance that rewards timely parries with vitality.',
    lore: 'The master-at-arms of the Hanging Gardens drew only when a blade was inches from his collar.',
    effects: [
      '+0.10s wider parry window against strikes and arrows',
      'Ripostes deal 3 damage and restore +1 HP',
      'Parried foes remain staggered 0.30s longer',
    ],
    unlocksStance: 'lotus',
  },
  stance_sovereign: {
    id: 'stance_sovereign',
    branch: 'stance',
    tier: 4,
    name: "Sovereign's Edge",
    shortName: 'Sovereign',
    cost: 2,
    requires: 'stance_lotus',
    summary: 'Passive mastery empowering plunging strikes and Royal Conquest command.',
    lore: 'When the prince lifts his ancestral shamshir, both court and battlefield fall silent.',
    effects: [
      'Plunging strikes deal +1 damage with a 38% wider shockwave',
      '+20% King melee damage during Act II live siege battles',
      'Applies permanently across every sword stance',
    ],
  },

  magic_ember: {
    id: 'magic_ember',
    branch: 'magic',
    tier: 1,
    name: 'Solar Crescent',
    shortName: 'Solar',
    cost: 1,
    requires: null,
    summary: 'Spend 1 Sand charge to sweep a piercing wave of fire along the stone.',
    lore: 'Stolen from the Grand Vizier’s own brazier-scripts, tempered with royal dawn-gold.',
    effects: [
      'Deals 2 damage to enemies along the floor path',
      'Shatters cracked secret walls and breaks iron shields',
      'Cast with U or V · 1.4s cooldown · 1 Sand charge',
    ],
    unlocksSpell: 'ember_crescent',
  },
  magic_nova: {
    id: 'magic_nova',
    branch: 'magic',
    tier: 2,
    name: 'Gale of ABSaras',
    shortName: 'Gale',
    cost: 1,
    requires: 'magic_ember',
    summary: 'Unleash a sudden radial cyclone that staggers foes and turns arrows back.',
    lore: 'The twin wind-towers of the High Sanctum can empty a courtyard in a single exhale.',
    effects: [
      'Deals 1 damage and staggers foes within 210px for 1.4s',
      'Reflects nearby enemy arrows right back at their archers',
      'Cycle unlocked spells with O · 2.5s cooldown · 1 Sand',
    ],
    unlocksSpell: 'sand_nova',
  },
  magic_chrono: {
    id: 'magic_chrono',
    branch: 'magic',
    tier: 3,
    name: 'Chrono Veil',
    shortName: 'Chrono',
    cost: 1,
    requires: 'magic_nova',
    summary: 'Steep the surrounding hall in slow sand while moving at full speed.',
    lore: 'For four quiet heartbeats, swinging iron becomes suspended amber.',
    effects: [
      'Slows enemies, arrows, waves, chompers, and pendulums to 42%',
      'Lasts 4.0 seconds while the prince moves and strikes normally',
      '5.0s cooldown · 1 Sand charge',
    ],
    unlocksSpell: 'chrono_veil',
  },
  magic_reservoir: {
    id: 'magic_reservoir',
    branch: 'magic',
    tier: 4,
    name: 'Eternal Hourglass',
    shortName: 'Hourglass',
    cost: 2,
    requires: 'magic_chrono',
    summary: 'Expands your Sands capacity and slowly refills spent charges on its own.',
    lore: 'Sealed in the crown’s inner filigree, fine glass grains drift endlessly upward.',
    effects: [
      '+1 maximum Sands of Time charge',
      'Passively restores 1 Sand charge every 18 seconds while alive',
      'Fuels both time rewinds and all Sands Magic spells',
    ],
  },

  armor_brigandine: {
    id: 'armor_brigandine',
    branch: 'armor',
    tier: 1,
    name: 'Desert Brigandine',
    shortName: 'Brigandine',
    cost: 1,
    requires: null,
    summary: 'Reinforce your tunic with riveted bronze pauldrons and leather lacing.',
    lore: 'Light enough for vertical wall-climbs, tough enough to blunt a sentry’s lunge.',
    effects: [
      '+1 maximum health heart (up to absolute cap)',
      '+30 King max HP in Act II siege battles',
      'Equips bronze shoulder pauldrons on the prince',
    ],
    armorTier: 1,
  },
  armor_lamellar: {
    id: 'armor_lamellar',
    branch: 'armor',
    tier: 2,
    name: 'Lamellar Cuirass',
    shortName: 'Lamellar',
    cost: 1,
    requires: 'armor_brigandine',
    summary: 'Overlapping gilded plates articulated for faster, safer evasion rolls.',
    lore: 'Laced by the palace armorer in secret using scales salvaged from old Savaran mail.',
    effects: [
      'Dodge roll invulnerability rises from 0.24s to 0.34s',
      'Dodge roll cooldown reduced from 0.55s to 0.40s',
      '+35 King max HP · Equips bronze-gold lamellar plate',
    ],
    armorTier: 2,
  },
  armor_aegis: {
    id: 'armor_aegis',
    branch: 'armor',
    tier: 3,
    name: 'Aegis of the Citadel',
    shortName: 'Aegis',
    cost: 1,
    requires: 'armor_lamellar',
    summary: 'Inlays a recharging turquoise ward that absorbs a single damaging blow.',
    lore: 'Carved with the seal of ABSaras’s inner keep, deflecting steel in a shower of sparks.',
    effects: [
      'Absorbs 1 damaging strike, arrow, or wave cleanly',
      'Recharges at checkpoints or after 22s without being hit',
      'Equips turquoise-inlaid gorget and visible ward halo',
    ],
    armorTier: 3,
  },
  armor_immortal: {
    id: 'armor_immortal',
    branch: 'armor',
    tier: 4,
    name: 'Crownplate of Immortals',
    shortName: 'Crownplate',
    cost: 2,
    requires: 'armor_aegis',
    summary: 'Ceremonial war-plate forged for the rightful sovereign of ABSaras.',
    lore: 'Worn by the founders during the siege of the Seven Gates; gleaming gold even in ash.',
    effects: [
      '+1 maximum health heart and +0.35s post-hit recovery grace',
      '+50 King max HP in Act II siege battles',
      'Equips gilded royal circlet and gold-trimmed regalia',
    ],
    armorTier: 4,
  },
};

export const SKILL_ORDER: readonly SkillId[] = Object.keys(SKILL_NODES) as SkillId[];

export function getBranchSkills(branch: SkillBranch): SkillNodeDef[] {
  return SKILL_ORDER.map((id) => SKILL_NODES[id])
    .filter((n) => n.branch === branch)
    .sort((a, b) => a.tier - b.tier);
}

export const VALID_SKILL_IDS = new Set<SkillId>(SKILL_ORDER);

export const ARMOR_TIER_NAMES = [
  'Ivory Tunic',
  'Desert Brigandine',
  'Lamellar Cuirass',
  'Aegis Plate',
  'Crownplate',
] as const;

export function levelFromXp(xp: number): number {
  const safe = Math.max(0, Math.floor(xp));
  let lvl = 1;
  for (let i = 1; i < LEVEL_XP_THRESHOLDS.length; i++) {
    if (safe >= LEVEL_XP_THRESHOLDS[i]) lvl = i + 1;
    else break;
  }
  return lvl;
}

export function getLevelProgress(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  inLevelXp: number;
  spanXp: number;
  ratio: number;
  isMax: boolean;
} {
  const safe = Math.max(0, Math.floor(xp));
  const level = levelFromXp(safe);
  const currentLevelXp = LEVEL_XP_THRESHOLDS[level - 1];
  if (level >= MAX_PLAYER_LEVEL) {
    return {
      level,
      currentLevelXp,
      nextLevelXp: currentLevelXp,
      inLevelXp: 1,
      spanXp: 1,
      ratio: 1,
      isMax: true,
    };
  }
  const nextLevelXp = LEVEL_XP_THRESHOLDS[level];
  const spanXp = Math.max(1, nextLevelXp - currentLevelXp);
  const inLevelXp = safe - currentLevelXp;
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    inLevelXp,
    spanXp,
    ratio: Math.max(0, Math.min(1, inLevelXp / spanXp)),
    isMax: false,
  };
}

export function totalSkillPointsForLevel(level: number): number {
  return STARTING_SKILL_POINTS + Math.max(0, level - 1);
}

export function spentSkillPoints(unlockedSkills: readonly SkillId[]): number {
  let sum = 0;
  for (const id of unlockedSkills) {
    const def = SKILL_NODES[id];
    if (def) sum += def.cost;
  }
  return sum;
}

export function availableSkillPoints(prog: PlayerProgression): number {
  return Math.max(0, totalSkillPointsForLevel(prog.level) - spentSkillPoints(prog.unlockedSkills));
}

export function createDefaultProgression(): PlayerProgression {
  return {
    xp: 0,
    level: 1,
    unlockedSkills: [],
    equippedStance: 'balanced',
    equippedSpell: null,
  };
}

export function computeStageClearXp(
  stageIndex: number,
  wasCleared: boolean,
  rank: RankGrade,
  ngPlus: boolean,
): number {
  const base = 100 + stageIndex * 35;
  const firstBonus = wasCleared ? 0 : 60;
  const rankBonus = rank === 'S' ? 50 : rank === 'A' ? 25 : 0;
  return Math.round((base + firstBonus + rankBonus) * (ngPlus ? 1.25 : 1));
}

export function deriveSkillBonuses(prog: PlayerProgression): DerivedSkillBonuses {
  const set = new Set<SkillId>(prog.unlockedSkills);
  const unlockedStances: SwordStanceId[] = ['balanced'];
  if (set.has('stance_zephyr')) unlockedStances.push('zephyr');
  if (set.has('stance_ironbreaker')) unlockedStances.push('ironbreaker');
  if (set.has('stance_lotus')) unlockedStances.push('lotus');

  const unlockedSpells: MagicSpellId[] = [];
  if (set.has('magic_ember')) unlockedSpells.push('ember_crescent');
  if (set.has('magic_nova')) unlockedSpells.push('sand_nova');
  if (set.has('magic_chrono')) unlockedSpells.push('chrono_veil');

  let armorTier = 0;
  if (set.has('armor_brigandine')) armorTier = 1;
  if (set.has('armor_lamellar')) armorTier = 2;
  if (set.has('armor_aegis')) armorTier = 3;
  if (set.has('armor_immortal')) armorTier = 4;

  const bonusMaxHp = (set.has('armor_brigandine') ? 1 : 0) + (set.has('armor_immortal') ? 1 : 0);
  const hasLamellar = set.has('armor_lamellar');
  const hasSovereign = set.has('stance_sovereign');
  const hasReservoir = set.has('magic_reservoir');
  const hasImmortal = set.has('armor_immortal');

  const kingBonusMaxHp =
    (set.has('armor_brigandine') ? 30 : 0) +
    (hasLamellar ? 35 : 0) +
    (hasImmortal ? 50 : 0);

  return {
    unlockedStances,
    unlockedSpells,
    armorTier,
    bonusMaxHp,
    bonusMaxSand: hasReservoir ? 1 : 0,
    sandPassiveRegenSec: hasReservoir ? 18 : null,
    dodgeCooldown: hasLamellar ? 0.4 : 0.55,
    dodgeInvuln: hasLamellar ? 0.34 : 0.24,
    postHitInvuln: hasImmortal ? 1.25 : 0.9,
    hasAegis: set.has('armor_aegis'),
    aegisRegenSec: 22,
    plungeBonusDamage: hasSovereign ? 1 : 0,
    plungeRadius: hasSovereign ? 145 : 105,
    kingBonusMaxHp,
    kingAttackMult: hasSovereign ? 1.2 : 1,
  };
}

export function canUnlockSkill(
  prog: PlayerProgression,
  id: SkillId,
): { ok: boolean; reason?: string } {
  const def = SKILL_NODES[id];
  if (!def) return { ok: false, reason: 'Unknown skill' };
  const set = new Set(prog.unlockedSkills);
  if (set.has(id)) return { ok: false, reason: 'Already unlocked' };
  if (def.requires && !set.has(def.requires)) {
    return { ok: false, reason: `Requires ${SKILL_NODES[def.requires].name}` };
  }
  const avail = availableSkillPoints(prog);
  if (avail < def.cost) {
    return { ok: false, reason: `Needs ${def.cost} skill point${def.cost === 1 ? '' : 's'}` };
  }
  return { ok: true };
}

export function addProgressionXp(
  prog: PlayerProgression,
  deltaXp: number,
): { next: PlayerProgression; leveledUp: boolean; levelsGained: number; overflowGold: number } {
  const safeDelta = Math.max(0, Math.round(deltaXp));
  if (safeDelta === 0) return { next: prog, leveledUp: false, levelsGained: 0, overflowGold: 0 };
  const capXp = LEVEL_XP_THRESHOLDS[MAX_PLAYER_LEVEL - 1];
  const prevExcess = Math.max(0, prog.xp - capXp);
  const xp = prog.xp + safeDelta;
  const nextExcess = Math.max(0, xp - capXp);
  const overflowGold = Math.max(
    0,
    Math.floor(nextExcess / OVERFLOW_XP_PER_GOLD) - Math.floor(prevExcess / OVERFLOW_XP_PER_GOLD),
  );
  const level = levelFromXp(xp);
  const levelsGained = Math.max(0, level - prog.level);
  return {
    next: { ...prog, xp, level },
    leveledUp: levelsGained > 0,
    levelsGained,
    overflowGold,
  };
}

export function unlockSkillNode(
  prog: PlayerProgression,
  id: SkillId,
): { next: PlayerProgression; unlocked: boolean } {
  if (!canUnlockSkill(prog, id).ok) return { next: prog, unlocked: false };
  const def = SKILL_NODES[id];
  const unlockedSkills = [...prog.unlockedSkills, id];
  // Auto-equip newly unlocked stance/spell when the player hasn't specialized yet
  const equippedStance =
    def.unlocksStance && prog.equippedStance === 'balanced'
      ? def.unlocksStance
      : prog.equippedStance;
  const equippedSpell =
    def.unlocksSpell && prog.equippedSpell === null
      ? def.unlocksSpell
      : prog.equippedSpell;
  return {
    unlocked: true,
    next: {
      ...prog,
      unlockedSkills,
      equippedStance,
      equippedSpell,
    },
  };
}

export function equipStance(prog: PlayerProgression, stance: SwordStanceId): PlayerProgression {
  const bonuses = deriveSkillBonuses(prog);
  if (!bonuses.unlockedStances.includes(stance)) return prog;
  return { ...prog, equippedStance: stance };
}

export function equipSpell(prog: PlayerProgression, spell: MagicSpellId | null): PlayerProgression {
  if (spell === null) return { ...prog, equippedSpell: null };
  const bonuses = deriveSkillBonuses(prog);
  if (!bonuses.unlockedSpells.includes(spell)) return prog;
  return { ...prog, equippedSpell: spell };
}

export function resetAllSkills(prog: PlayerProgression): PlayerProgression {
  return {
    ...prog,
    unlockedSkills: [],
    equippedStance: 'balanced',
    equippedSpell: null,
  };
}

export function sanitizeProgression(
  raw: unknown,
  backfillXp = 0,
): PlayerProgression {
  const base = createDefaultProgression();
  if (!raw || typeof raw !== 'object') {
    const xp = Math.max(0, Math.round(backfillXp));
    return { ...base, xp, level: levelFromXp(xp) };
  }
  const r = raw as Partial<PlayerProgression>;
  const rawXp = typeof r.xp === 'number' && Number.isFinite(r.xp) && r.xp >= 0 ? Math.round(r.xp) : 0;
  const xp = Math.max(rawXp, 0);
  const level = levelFromXp(xp);
  const budget = totalSkillPointsForLevel(level);

  const requested = Array.isArray(r.unlockedSkills)
    ? new Set(
        r.unlockedSkills.filter((id): id is SkillId => typeof id === 'string' && VALID_SKILL_IDS.has(id as SkillId)),
      )
    : new Set<SkillId>();

  // Validate prerequisite chain & point budget in tier order
  const unlockedSkills: SkillId[] = [];
  let spent = 0;
  const sorted = [...SKILL_ORDER].sort((a, b) => SKILL_NODES[a].tier - SKILL_NODES[b].tier);
  const accepted = new Set<SkillId>();
  for (const id of sorted) {
    if (!requested.has(id)) continue;
    const def = SKILL_NODES[id];
    if (def.requires && !accepted.has(def.requires)) continue;
    if (spent + def.cost > budget) continue;
    accepted.add(id);
    unlockedSkills.push(id);
    spent += def.cost;
  }

  const bonuses = deriveSkillBonuses({ ...base, xp, level, unlockedSkills });
  const equippedStance =
    typeof r.equippedStance === 'string' &&
    bonuses.unlockedStances.includes(r.equippedStance as SwordStanceId)
      ? (r.equippedStance as SwordStanceId)
      : 'balanced';
  const equippedSpell =
    typeof r.equippedSpell === 'string' &&
    bonuses.unlockedSpells.includes(r.equippedSpell as MagicSpellId)
      ? (r.equippedSpell as MagicSpellId)
      : bonuses.unlockedSpells[0] ?? null;

  return { xp, level, unlockedSkills, equippedStance, equippedSpell };
}
