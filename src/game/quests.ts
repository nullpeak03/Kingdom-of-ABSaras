import { getEmpireCityBonuses } from './cityData';
import { RIVAL_KINGDOMS, countConqueredRivals } from './conquestData';
import { STAGE_COUNT, type SaveData } from './types';

export type QuestTargetMode = 'story' | 'city' | 'conquest';

export interface QuestReward {
  gold?: number;
  iron?: number;
  timber?: number;
  stone?: number;
  xp?: number;
}

export interface RoyalQuestDef {
  id: string;
  title: string;
  description: string;
  target: QuestTargetMode;
  targetLabel: string;
  reward: QuestReward;
}

export interface RoyalQuestStatus extends RoyalQuestDef {
  completed: boolean;
  claimed: boolean;
  progressText: string;
  progressPct: number;
  rewardText: string;
}

export const ROYAL_QUESTS: RoyalQuestDef[] = [
  {
    id: 'q_stage_1',
    title: 'Escape the Cistern',
    description: 'Clear Stage 1 in the Story campaign to rally ABSaras.',
    target: 'story',
    targetLabel: 'Play Story',
    reward: { gold: 100, timber: 50, stone: 50, xp: 80 },
  },
  {
    id: 'q_build_2',
    title: 'Expand the Capital',
    description: 'Construct 2 new buildings in any owned 3D city.',
    target: 'city',
    targetLabel: 'Open City',
    reward: { gold: 90, timber: 60, stone: 40, xp: 60 },
  },
  {
    id: 'q_synergy_1',
    title: 'Master of Districts',
    description: 'Place adjacent buildings that trigger 6+ synergy bonuses.',
    target: 'city',
    targetLabel: 'Open City',
    reward: { gold: 130, timber: 40, stone: 60, xp: 90 },
  },
  {
    id: 'q_hire_official',
    title: 'Appoint a Councilor',
    description: 'Appoint at least 1 Royal Official in the City Builder.',
    target: 'city',
    targetLabel: 'Officials',
    reward: { gold: 110, xp: 100 },
  },
  {
    id: 'q_walk_city',
    title: 'Walk Among the People',
    description: 'Switch to Walk mode (V) and stroll through your 3D city as the Prince.',
    target: 'city',
    targetLabel: 'Visit City',
    reward: { gold: 80, xp: 80 },
  },
  {
    id: 'q_relics_3',
    title: 'Keeper of Relics',
    description: 'Recover 3 hidden relics across the twelve halls of ABSaras.',
    target: 'story',
    targetLabel: 'Play Story',
    reward: { gold: 160, iron: 45, xp: 120 },
  },
  {
    id: 'q_fortify_240',
    title: 'Fortify the Ramparts',
    description: 'Raise any owned city to 240+ Defense with walls and watchtowers.',
    target: 'city',
    targetLabel: 'Fortify',
    reward: { gold: 160, iron: 60, stone: 60, xp: 120 },
  },
  {
    id: 'q_elite_hall',
    title: 'Steeds & Siegecraft',
    description: 'Construct a Stables or Siege Workshop to unlock elite troops.',
    target: 'city',
    targetLabel: 'Build Military',
    reward: { gold: 160, iron: 55, xp: 110 },
  },
  {
    id: 'q_conquer_1',
    title: 'First Banner Claimed',
    description: 'Conquer your first rival realm on the 3D Conquest Map.',
    target: 'conquest',
    targetLabel: 'War Map',
    reward: { gold: 200, timber: 80, stone: 80, xp: 150 },
  },
  {
    id: 'q_trade_routes',
    title: 'Silk Road Sovereign',
    description: 'Maintain 2+ active caravan trade routes via linked realms or truces.',
    target: 'conquest',
    targetLabel: 'War Map',
    reward: { gold: 280, timber: 90, stone: 90, xp: 160 },
  },
  {
    id: 'q_stage_final',
    title: 'Defeat the Grand Vizier',
    description: `Clear Stage ${STAGE_COUNT} and reclaim the High Sanctum of ABSaras.`,
    target: 'story',
    targetLabel: 'Play Story',
    reward: { gold: 420, iron: 120, xp: 280 },
  },
  {
    id: 'q_emperor',
    title: 'Unite the Eleven Realms',
    description: 'Bring all eleven rival realms under the crimson banner of ABSaras.',
    target: 'conquest',
    targetLabel: 'War Map',
    reward: { gold: 900, iron: 260, timber: 200, stone: 200, xp: 500 },
  },
];

export function formatQuestReward(r: QuestReward): string {
  const parts: string[] = [];
  if (r.gold) parts.push(`+${r.gold}g`);
  if (r.iron) parts.push(`+${r.iron} Iron`);
  if (r.timber) parts.push(`+${r.timber} Timber`);
  if (r.stone) parts.push(`+${r.stone} Stone`);
  if (r.xp) parts.push(`+${r.xp} XP`);
  return parts.join(' · ');
}

export function evaluateRoyalQuests(save: SaveData): RoyalQuestStatus[] {
  const claimedSet = new Set(save.kingdom.claimedQuests ?? []);
  const empire = getEmpireCityBonuses(save.kingdom, save.conquest);
  const conquered = countConqueredRivals(save.conquest);
  const hiredCount = save.kingdom.officials.filter((o) => o.hired).length;
  const built = save.kingdom.buildingsConstructed ?? 0;
  const relics = save.collectedRelics.length;
  const clearedSet = new Set(save.clearedStages);
  const finalIdx = STAGE_COUNT - 1;

  return ROYAL_QUESTS.map((q) => {
    let cur = 0;
    let goal = 1;
    switch (q.id) {
      case 'q_stage_1':
        cur = clearedSet.has(0) || save.highestUnlockedStage >= 1 ? 1 : 0;
        break;
      case 'q_build_2':
        cur = built;
        goal = 2;
        break;
      case 'q_synergy_1':
        cur = empire.totalSynergies;
        goal = 6;
        break;
      case 'q_hire_official':
        cur = hiredCount;
        goal = 1;
        break;
      case 'q_walk_city':
        cur = save.kingdom.walkedInCity ? 1 : 0;
        break;
      case 'q_relics_3':
        cur = relics;
        goal = 3;
        break;
      case 'q_fortify_240':
        cur = empire.maxCityDefense;
        goal = 240;
        break;
      case 'q_elite_hall':
        cur = empire.hasStables || empire.hasSiegeWorkshop ? 1 : 0;
        break;
      case 'q_conquer_1':
        cur = conquered;
        goal = 1;
        break;
      case 'q_trade_routes':
        cur = empire.tradeRouteCount;
        goal = 2;
        break;
      case 'q_stage_final':
        cur = clearedSet.has(finalIdx) ? 1 : 0;
        break;
      case 'q_emperor':
        cur = conquered;
        goal = RIVAL_KINGDOMS.length;
        break;
    }
    const clamped = Math.min(goal, Math.max(0, cur));
    return {
      ...q,
      completed: clamped >= goal,
      claimed: claimedSet.has(q.id),
      progressText: goal === 1 ? (clamped >= 1 ? 'Done' : '0/1') : `${clamped}/${goal}`,
      progressPct: Math.round((clamped / goal) * 100),
      rewardText: formatQuestReward(q.reward),
    };
  });
}

export function getQuestById(id: string): RoyalQuestDef | undefined {
  return ROYAL_QUESTS.find((q) => q.id === id);
}
