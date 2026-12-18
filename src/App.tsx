import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BattleView } from './components/BattleView';
import { CloudLeaderboardModal, type CloudModalTab } from './components/CloudLeaderboardModal';
import { ConquestMap } from './components/ConquestMap';
import { DialogueModal } from './components/DialogueModal';
import { GameHud } from './components/GameHud';
import { PauseModal, StageClearModal } from './components/GameModals';
import { KingdomBuilderView } from './components/KingdomBuilderView';
import { RoyalCodexModal, type CodexTab } from './components/RoyalCodexModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { ConquestEnding, ConquestIntro, StoryEnding, StoryIntro } from './components/StoryOverlay';
import { TitleMenu } from './components/TitleMenu';
import { TouchControls, type TouchAction } from './components/TouchControls';
import { auth, googleProvider } from './firebase';
import { GameAudio } from './game/audio';
import { loadSavedDisplayName, submitSpeedrunRecord } from './game/cloudSync';
import { BESTIARY_ENTRIES, commanderBestiaryId } from './game/bestiaryData';
import {
  BUILDINGS,
  FESTIVAL_COST,
  OFFICIALS,
  advanceKingdomDay,
  canAffordCost,
  canMoveBuildingAt,
  canPlaceBuildingAt,
  ensureCity,
  getBuildCostMult,
  getCityFortification,
  getEffectiveCost,
  getEmpireCityBonuses,
  getOfficialUpgradeCost,
  getUpgradeCost,
} from './game/cityData';
import type { CityBuildingType, KingdomState, OfficialId, TaxRate } from './game/cityTypes';
import { WEATHER_INFO } from './game/codexData';
import {
  DECREES,
  KINGDOMS,
  RIVAL_KINGDOMS,
  UNITS,
  UPGRADES,
  advanceConquestTurn,
  applyBattleOutcome,
  applyStoryConquestModifiers,
  autoResolveBattle,
  buildBattleConfig,
  completeBounty,
  countConqueredRivals,
  demandTribute,
  enactDecree,
  getDiplomacyCosts,
  holdFeast,
  isUnitUnlocked,
  maxSupply,
  sabotageKingdom,
  signTruce,
  stabilizeProvince,
  startNextEmpireCycle,
  totalUnits,
  upgradeCost,
  usedSupply,
} from './game/conquestData';
import type {
  BattleConfig,
  BattleOutcome,
  DecreeId,
  KingdomId,
  UnitClass,
  UpgradeKey,
} from './game/conquestTypes';
import {
  DIALOGUE_ENCOUNTERS,
  clampAlignment,
  getEndingForAlignment,
  type DialogueChoiceDef,
} from './game/dialogueData';
import { GameEngine } from './game/engine';
import type { PlatformerCameraMode } from './game/voxel/platformerRenderer3d';
import { getStage } from './game/levels';
import { evaluateRoyalQuests, getQuestById, type QuestTargetMode } from './game/quests';
import { getStageRelics } from './game/relics';
import {
  ENEMY_XP_REWARDS,
  RELIC_XP_REWARD,
  addProgressionXp,
  availableSkillPoints,
  computeStageClearXp,
  deriveSkillBonuses,
  equipSpell,
  equipStance,
  resetAllSkills,
  unlockSkillNode,
} from './game/skills';
import {
  computeMedalAndRank,
  createDefaultSave,
  loadSaveData,
  persistSaveData,
  recordFullRun,
  recordRelicFound,
  recordStageClear,
  withBestiaryDefeat,
  withBestiaryFall,
  withChronicleEntry,
  withKingdomConquered,
} from './game/storage';
import {
  ABSOLUTE_MAX_HP,
  INITIAL_MAX_HP,
  ROOM_H,
  ROOM_W,
  STAGE_COUNT,
  type DialogueId,
  type HudSnapshot,
  type MagicSpellId,
  type PlayerProgression,
  type RunCompleteSummary,
  type SaveData,
  type ScreenState,
  type SkillId,
  type StageClearSummary,
  type SwordStanceId,
} from './game/types';

function detectCoarsePointer(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
}

const INITIAL_HUD: HudSnapshot = {
  stageIndex: 0,
  stageNumber: 1,
  stageName: getStage(0).name,
  roomOrder: 1,
  roomCount: getStage(0).rooms.length,
  roomName: getStage(0).rooms[0].name,
  hp: INITIAL_MAX_HP,
  maxHp: INITIAL_MAX_HP,
  sandCharges: 3,
  maxSandCharges: 3,
  rewinding: false,
  stageRelicsFound: 0,
  stageRelicsTotal: getStageRelics(0).length,
  hasSword: false,
  ngPlus: false,
  elapsedMs: 0,
  stageElapsedMs: 0,
  deaths: 0,
  stageDeaths: 0,
  stance: 'balanced',
  unlockedStanceCount: 1,
  spell: null,
  unlockedSpellCount: 0,
  spellCooldown: 0,
  spellMaxCooldown: 0,
  hasAegis: false,
  aegisReady: false,
  aegisCooldown: 0,
  chronoTimer: 0,
  activeEnemy: null,
  isDead: false,
};

interface PendingLaunch {
  stageIndex: number;
  carryMaxHp: number;
  priorTotalMs: number;
  priorTotalDeaths: number;
  isFullRun: boolean;
  ngPlus: boolean;
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<ScreenState>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [stageClear, setStageClear] = useState<StageClearSummary | null>(null);
  const [runComplete, setRunComplete] = useState<RunCompleteSummary | null>(null);
  const [activeBattleConfig, setActiveBattleConfig] = useState<BattleConfig | null>(null);
  const [lastBattleOutcome, setLastBattleOutcome] = useState<BattleOutcome | null>(null);
  const [isCoarse, setIsCoarse] = useState<boolean>(() => detectCoarsePointer());
  const [pendingStageLaunch, setPendingStageLaunch] = useState<PendingLaunch | null>(null);
  const [codexModal, setCodexModal] = useState<{
    open: boolean;
    tab: CodexTab;
    kingdomId?: KingdomId;
  }>({ open: false, tab: 'relics' });
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [activeDialogue, setActiveDialogue] = useState<DialogueId | null>(null);
  const [activeCityId, setActiveCityId] = useState<KingdomId>('absaras');
  const [cameraMode, setCameraMode] = useState<PlatformerCameraMode>('side3d');
  const [cityUndoCount, setCityUndoCount] = useState(0);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudModal, setCloudModal] = useState<{ open: boolean; tab: CloudModalTab }>({
    open: false,
    tab: 'cloud',
  });
  const cityUndoRef = useRef<
    Array<{ conquestGold: number; conquestIron: number; kingdom: KingdomState }>
  >([]);

  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const isFullRunRef = useRef(true);
  const ngPlusRef = useRef(false);
  const carryRef = useRef({
    maxHp: INITIAL_MAX_HP,
    stageStartMaxHp: INITIAL_MAX_HP,
    totalMs: 0,
    totalDeaths: 0,
  });
  const screenRef = useRef<ScreenState>(screen);
  screenRef.current = screen;

  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const codexOpenRef = useRef(codexModal.open);
  codexOpenRef.current = codexModal.open;

  const skillsOpenRef = useRef(skillsOpen);
  skillsOpenRef.current = skillsOpen;
  const skillsOpenedFromPlayRef = useRef(false);

  const activeDialogueRef = useRef<DialogueId | null>(activeDialogue);
  activeDialogueRef.current = activeDialogue;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setAuthUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const openCloudModal = useCallback((tab: CloudModalTab) => {
    audioRef.current?.unlock();
    setCloudModal({ open: true, tab });
  }, []);

  const closeCloudModal = useCallback(() => {
    setCloudModal((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const handleSignIn = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const openCodex = useCallback((tab: CodexTab = 'relics', kingdomId?: KingdomId) => {
    setCodexModal({ open: true, tab, kingdomId });
  }, []);

  const closeCodex = useCallback(() => {
    setCodexModal((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const openSkills = useCallback(
    (fromPlay = false) => {
      audioRef.current?.unlock();
      if (fromPlay && screenRef.current === 'PLAYING') {
        skillsOpenedFromPlayRef.current = true;
        setScreen('PAUSED');
      } else {
        skillsOpenedFromPlayRef.current = false;
      }
      closeCodex();
      setSkillsOpen(true);
    },
    [closeCodex],
  );

  const closeSkills = useCallback(() => {
    setSkillsOpen(false);
    if (skillsOpenedFromPlayRef.current) {
      skillsOpenedFromPlayRef.current = false;
      if (screenRef.current === 'PAUSED') {
        setScreen('PLAYING');
      }
    }
  }, []);

  const applyProgression = useCallback((nextProg: PlayerProgression) => {
    const next: SaveData = { ...saveRef.current, progression: nextProg };
    saveRef.current = next;
    persistSaveData(next);
    setSave(next);
    engineRef.current?.setProgression(nextProg);
    const bonuses = deriveSkillBonuses(nextProg);
    setStageClear((prev) =>
      prev
        ? {
            ...prev,
            maxHp: Math.min(ABSOLUTE_MAX_HP, carryRef.current.maxHp + bonuses.bonusMaxHp),
          }
        : prev,
    );
  }, []);

  const handleUnlockSkill = useCallback(
    (id: SkillId) => {
      const { next, unlocked } = unlockSkillNode(saveRef.current.progression, id);
      if (!unlocked) return;
      applyProgression(next);
      audioRef.current?.relicFound();
    },
    [applyProgression],
  );

  const handleEquipStance = useCallback(
    (stance: SwordStanceId) => {
      const next = equipStance(saveRef.current.progression, stance);
      if (next === saveRef.current.progression) return;
      applyProgression(next);
      audioRef.current?.coinSpend();
    },
    [applyProgression],
  );

  const handleEquipSpell = useCallback(
    (spell: MagicSpellId) => {
      const next = equipSpell(saveRef.current.progression, spell);
      if (next === saveRef.current.progression) return;
      applyProgression(next);
      audioRef.current?.coinSpend();
    },
    [applyProgression],
  );

  const handleResetSkills = useCallback(() => {
    const next = resetAllSkills(saveRef.current.progression);
    applyProgression(next);
    audioRef.current?.plateClick();
  }, [applyProgression]);

  const handleCommitDialogueChoice = useCallback((id: DialogueId, choice: DialogueChoiceDef) => {
    const prev = saveRef.current;
    if (prev.story.dialogueChoices[id]) return;
    const encounter = DIALOGUE_ENCOUNTERS[id];
    const nextFlags =
      choice.grants.flag && !prev.story.storyFlags.includes(choice.grants.flag)
        ? [...prev.story.storyFlags, choice.grants.flag]
        : prev.story.storyFlags;
    const nextStory = {
      ...prev.story,
      alignment: clampAlignment(prev.story.alignment + choice.alignmentDelta),
      dialogueChoices: { ...prev.story.dialogueChoices, [id]: choice.id },
      storyFlags: nextFlags,
    };

    const xpGain = choice.grants.xp ?? 0;
    const xpRes = xpGain > 0 ? addProgressionXp(prev.progression, xpGain) : null;
    const nextProgression = xpRes ? xpRes.next : prev.progression;
    const overflowGold = xpRes?.overflowGold ?? 0;

    const nextConquest = {
      ...prev.conquest,
      gold: prev.conquest.gold + (choice.grants.gold ?? 0) + overflowGold,
      iron: prev.conquest.iron + (choice.grants.iron ?? 0),
      morale:
        choice.grants.flag === 'charter_law'
          ? Math.min(100, prev.conquest.morale + 5)
          : prev.conquest.morale,
    };

    const nextCodex = withChronicleEntry(
      prev.codex,
      'story',
      encounter.location,
      `${encounter.speaker} — ${choice.label}`,
      overflowGold > 0
        ? `${choice.chronicleDetail} (+${overflowGold}g overflow)`
        : choice.chronicleDetail,
    );

    const next: SaveData = {
      ...prev,
      story: nextStory,
      progression: nextProgression,
      conquest: nextConquest,
      codex: nextCodex,
    };
    saveRef.current = next;
    persistSaveData(next);
    setSave(next);
    audioRef.current?.dialogueSeal();

    const engine = engineRef.current;
    if (engine) {
      engine.setCompletedDialogues(Object.keys(nextStory.dialogueChoices) as DialogueId[]);
      engine.setStoryFlags(nextStory.storyFlags);
      if (xpRes) {
        engine.setProgression(nextProgression);
      }
      if (choice.grants.sandDelta || choice.grants.sandRefill || choice.grants.healOne) {
        engine.applyDialogueEffect({
          sandDelta: choice.grants.sandDelta,
          sandRefill: choice.grants.sandRefill,
          healOne: choice.grants.healOne,
        });
      }
      if (xpRes?.leveledUp) {
        audioRef.current?.relicFound();
        engine.showToast(
          `Level ${xpRes.next.level}! +${xpRes.levelsGained} Skill Point${xpRes.levelsGained > 1 ? 's' : ''} (T)`,
          3.0,
        );
      }
    }
  }, []);

  const handleCloseDialogue = useCallback(() => {
    setActiveDialogue(null);
    engineRef.current?.clearAllInputs();
  }, []);

  // Create Web Audio instance once
  if (!audioRef.current) {
    audioRef.current = new GameAudio(save.muted);
  }

  // Track viewport/pointer changes for automatic touch controls
  useEffect(() => {
    const update = () => setIsCoarse(detectCoarsePointer());
    window.addEventListener('resize', update);
    const mq = window.matchMedia('(pointer: coarse)');
    mq.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq.removeEventListener?.('change', update);
    };
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
    };
  }, []);

  // Sync ambience active & mood across all screens
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const active =
      screen === 'PLAYING' ||
      screen === 'STORY_INTRO' ||
      screen === 'STORY_ENDING' ||
      screen === 'CONQUEST_INTRO' ||
      screen === 'CONQUEST_MAP' ||
      screen === 'KINGDOM_BUILDER' ||
      screen === 'SIEGE_BATTLE' ||
      screen === 'CONQUEST_ENDING';
    audio.setAmbienceActive(active);

    if (screen === 'PLAYING') {
      audio.setMood(getStage(hud.stageIndex).mood);
    } else if (screen === 'STORY_INTRO') {
      audio.setMood('cistern');
    } else if (screen === 'STORY_ENDING') {
      audio.setMood('sanctum');
    } else if (screen === 'KINGDOM_BUILDER') {
      audio.setMood('gardens');
    } else if (
      screen === 'CONQUEST_INTRO' ||
      screen === 'CONQUEST_MAP' ||
      screen === 'CONQUEST_ENDING'
    ) {
      audio.setMood('conquest');
    } else if (screen === 'SIEGE_BATTLE') {
      audio.setMood('battle');
    }
  }, [screen, hud.stageIndex]);

  // Apply Act II story modifiers once and trigger the opening Royal Decree on entering Conquest
  useEffect(() => {
    if (screen !== 'CONQUEST_MAP') return;
    const prev = saveRef.current;
    if (!prev.conquest.unlocked) return;

    if (!prev.story.conquestModifiersApplied) {
      const res = applyStoryConquestModifiers(prev.conquest, prev.story);
      let nextCodex = prev.codex;
      for (const note of res.notes) {
        nextCodex = withChronicleEntry(
          nextCodex,
          'story',
          'Act II · Royal Legacy',
          'Legacy of the Ascent',
          note,
        );
      }
      const next: SaveData = {
        ...prev,
        conquest: res.conquest,
        story: res.story,
        codex: nextCodex,
      };
      saveRef.current = next;
      persistSaveData(next);
      setSave(next);
    }

    if (!saveRef.current.story.dialogueChoices.dlg_decree) {
      setActiveDialogue('dlg_decree');
    }
  }, [screen]);

  const showPlayView = screen === 'PLAYING' || screen === 'PAUSED' || screen === 'STAGE_CLEAR';

  const handleToggleMiniMap = useCallback(() => {
    setSave((prev) => {
      const showMiniMap = !prev.showMiniMap;
      engineRef.current?.setShowMiniMap(showMiniMap);
      const next: SaveData = { ...prev, showMiniMap };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  // Mount & run decoupled canvas engine whenever the play view is active
  useEffect(() => {
    if (!showPlayView) {
      engineRef.current?.stop();
      engineRef.current = null;
      return;
    }

    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio) return;

    const engine = new GameEngine(
      canvas,
      audio,
      {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRelicCollected: (relicId) => {
        const { next, isNew } = recordRelicFound(saveRef.current, relicId);
        if (isNew) {
          const xpRes = addProgressionXp(next.progression, RELIC_XP_REWARD);
          const updated: SaveData = {
            ...next,
            progression: xpRes.next,
            conquest:
              xpRes.overflowGold > 0
                ? { ...next.conquest, gold: next.conquest.gold + xpRes.overflowGold }
                : next.conquest,
          };
          saveRef.current = updated;
          persistSaveData(updated);
          setSave(updated);
          if (xpRes.leveledUp) {
            audio.relicFound();
            engine.showToast(
              `Level ${xpRes.next.level}! +${xpRes.levelsGained} Skill Point${xpRes.levelsGained > 1 ? 's' : ''} (T)`,
              3.0,
            );
          }
        }
      },
      onEnemyDefeated: (tier, stageIndex) => {
        const prev = saveRef.current;
        const { codex, isFirstTime } = withBestiaryDefeat(prev.codex, tier, `Stage ${stageIndex + 1}`);
        const xpGain = Math.round(ENEMY_XP_REWARDS[tier] * (ngPlusRef.current ? 1.25 : 1));
        const xpRes = addProgressionXp(prev.progression, xpGain);
        const next: SaveData = {
          ...prev,
          codex,
          progression: xpRes.next,
          conquest:
            xpRes.overflowGold > 0
              ? { ...prev.conquest, gold: prev.conquest.gold + xpRes.overflowGold }
              : prev.conquest,
        };
        saveRef.current = next;
        persistSaveData(next);
        setSave(next);
        if (xpRes.leveledUp) {
          audio.relicFound();
          engine.showToast(
            `Level ${xpRes.next.level}! +${xpRes.levelsGained} Skill Point${xpRes.levelsGained > 1 ? 's' : ''} (T)`,
            3.0,
          );
        } else if (isFirstTime && tier !== 'warden' && tier !== 'arbiter' && tier !== 'vizier') {
          engine.showToast(`Bestiary unsealed · ${BESTIARY_ENTRIES[tier].name}`, 2.6);
        }
      },
      onPlayerFallenToEnemy: (tier) => {
        const prev = saveRef.current;
        const next: SaveData = { ...prev, codex: withBestiaryFall(prev.codex, tier) };
        saveRef.current = next;
        persistSaveData(next);
        setSave(next);
      },
      onLoadoutChange: (stance, spell) => {
        const prev = saveRef.current;
        const next: SaveData = {
          ...prev,
          progression: { ...prev.progression, equippedStance: stance, equippedSpell: spell },
        };
        saveRef.current = next;
        persistSaveData(next);
        setSave(next);
      },
      onTriggerDialogue: (id) => {
        if (saveRef.current.story.dialogueChoices[id]) return;
        engine.clearAllInputs();
        engine.setPaused(true);
        setActiveDialogue(id);
      },
      onStageClear: (stageIndex, stageElapsedMs, stageDeaths, hp, maxHp, relicsFound) => {
        engine.setPaused(true);
        const stage = getStage(stageIndex);
        const relicsTotal = getStageRelics(stageIndex).length;
        const { medal, rank } = computeMedalAndRank(
          stageElapsedMs,
          stageDeaths,
          relicsFound,
          relicsTotal,
          stage.parTimes,
        );
        const wasCleared = ngPlusRef.current
          ? saveRef.current.ngPlusClearedStages.includes(stageIndex)
          : saveRef.current.clearedStages.includes(stageIndex);
        const cleared = recordStageClear(
          saveRef.current,
          stageIndex,
          stageElapsedMs,
          stageDeaths,
          medal,
          rank,
          ngPlusRef.current,
        );
        let next = cleared.next;
        const { isNewBest, bestMs, goldEarned } = cleared;
        if (!wasCleared) {
          const bossNote =
            stageIndex === 3
              ? ' The Brass Warden fell before the prince’s blade.'
              : stageIndex === 6
                ? ' The Obsidian Arbiter fell inside the sealed vault.'
                : '';
          next = {
            ...next,
            codex: withChronicleEntry(
              next.codex,
              'campaign',
              `Act I · Stage ${stage.number}${ngPlusRef.current ? ' (NG+)' : ''}`,
              `Cleared ${stage.name}`,
              `Completed with Rank ${rank} and ${relicsFound}/${relicsTotal} relics found (+${goldEarned} Gold).${bossNote}`,
            ),
          };
        }
        const xpEarned = computeStageClearXp(stageIndex, wasCleared, rank, ngPlusRef.current);
        const xpRes = addProgressionXp(next.progression, xpEarned);
        next = {
          ...next,
          progression: xpRes.next,
          conquest:
            xpRes.overflowGold > 0
              ? { ...next.conquest, gold: next.conquest.gold + xpRes.overflowGold }
              : next.conquest,
        };
        persistSaveData(next);
        saveRef.current = next;
        setSave(next);
        const bonuses = deriveSkillBonuses(next.progression);
        const baseCarryMaxHp = Math.max(INITIAL_MAX_HP, maxHp - bonuses.bonusMaxHp);
        carryRef.current = {
          maxHp: baseCarryMaxHp,
          stageStartMaxHp: carryRef.current.stageStartMaxHp,
          totalMs: carryRef.current.totalMs + stageElapsedMs,
          totalDeaths: carryRef.current.totalDeaths + stageDeaths,
        };
        setStageClear({
          stageIndex,
          stageNumber: stage.number,
          stageName: stage.name,
          stageElapsedMs,
          stageDeaths,
          isNewBest,
          bestMs,
          hp,
          maxHp,
          relicsFound,
          relicsTotal,
          medal,
          rank,
          goldEarned,
          xpEarned,
          overflowGold: xpRes.overflowGold,
          ngPlus: ngPlusRef.current,
        });
        setScreen('STAGE_CLEAR');
      },
      onRescueComplete: (
        stageElapsedMs,
        totalElapsedMs,
        stageDeaths,
        totalDeaths,
        maxHp,
        relicsFound,
      ) => {
        engine.setPaused(true);
        const finalIndex = STAGE_COUNT - 1;
        const stage = getStage(finalIndex);
        const relicsTotal = getStageRelics(finalIndex).length;
        const { medal, rank } = computeMedalAndRank(
          stageElapsedMs,
          stageDeaths,
          relicsFound,
          relicsTotal,
          stage.parTimes,
        );
        const wasFinalCleared = ngPlusRef.current
          ? saveRef.current.ngPlusClearedStages.includes(finalIndex)
          : saveRef.current.clearedStages.includes(finalIndex);
        const cleared = recordStageClear(
          saveRef.current,
          finalIndex,
          stageElapsedMs,
          stageDeaths,
          medal,
          rank,
          ngPlusRef.current,
        );
        let updated = cleared.next;
        let isNewBestFullRun = false;
        let bestFullRunMs = ngPlusRef.current ? updated.ngPlusBestFullRunMs : updated.bestFullRunMs;

        if (isFullRunRef.current) {
          const full = recordFullRun(updated, totalElapsedMs, ngPlusRef.current);
          updated = full.next;
          isNewBestFullRun = full.isNewBest;
          bestFullRunMs = full.bestFullRunMs;
        }

        if (!wasFinalCleared) {
          updated = {
            ...updated,
            codex: withChronicleEntry(
              updated.codex,
              'campaign',
              `Act I · Stage ${stage.number}${ngPlusRef.current ? ' (NG+)' : ''}`,
              'Fall of the Grand Vizier',
              `Reclaimed the throne of ABSaras with Rank ${rank}.${
                cleared.justUnlockedConquest
                  ? ' Royal Conquest is now open — summon your banners against rival realms.'
                  : ''
              }`,
            ),
          };
        }

        const xpEarned = computeStageClearXp(finalIndex, wasFinalCleared, rank, ngPlusRef.current);
        const xpRes = addProgressionXp(updated.progression, xpEarned);
        const alignment = updated.story.alignment;
        const endingId = getEndingForAlignment(alignment);
        const unlockedEndings = updated.story.unlockedEndings.includes(endingId)
          ? updated.story.unlockedEndings
          : [...updated.story.unlockedEndings, endingId];
        updated = {
          ...updated,
          progression: xpRes.next,
          story: { ...updated.story, unlockedEndings },
          conquest:
            xpRes.overflowGold > 0
              ? { ...updated.conquest, gold: updated.conquest.gold + xpRes.overflowGold }
              : updated.conquest,
        };
        persistSaveData(updated);
        saveRef.current = updated;
        setSave(updated);
        const signedInUser = auth.currentUser;
        if (
          isFullRunRef.current &&
          isNewBestFullRun &&
          signedInUser?.emailVerified &&
          bestFullRunMs !== null &&
          bestFullRunMs >= 10000
        ) {
          const runnerName = loadSavedDisplayName(signedInUser.displayName);
          void submitSpeedrunRecord(signedInUser.uid, runnerName, updated).catch(() => {
            // Non-blocking background submission; structured error already logged by handleFirestoreError.
          });
        }
        setRunComplete({
          totalElapsedMs: isFullRunRef.current ? totalElapsedMs : stageElapsedMs,
          totalDeaths: isFullRunRef.current ? totalDeaths : stageDeaths,
          maxHp,
          isFullRun: isFullRunRef.current,
          isNewBestFullRun,
          bestFullRunMs,
          relicsTotalFound: updated.collectedRelics.length,
          medal,
          rank,
          ngPlus: ngPlusRef.current,
          goldEarned: cleared.goldEarned,
          xpEarned,
          overflowGold: xpRes.overflowGold,
          endingId,
          alignment,
          unlockedEndingsCount: unlockedEndings.length,
          justUnlockedConquest: cleared.justUnlockedConquest,
        });
        setScreen('STORY_ENDING');
      },
      },
      webglHostRef.current,
    );

    engineRef.current = engine;
    const launch: PendingLaunch = pendingStageLaunch ?? {
      stageIndex: 0,
      carryMaxHp: INITIAL_MAX_HP,
      priorTotalMs: 0,
      priorTotalDeaths: 0,
      isFullRun: true,
      ngPlus: false,
    };
    isFullRunRef.current = launch.isFullRun;
    ngPlusRef.current = launch.ngPlus;
    carryRef.current = {
      maxHp: launch.carryMaxHp,
      stageStartMaxHp: launch.carryMaxHp,
      totalMs: launch.priorTotalMs,
      totalDeaths: launch.priorTotalDeaths,
    };
    engine.setProgression(saveRef.current.progression);
    engine.setCompletedDialogues(
      Object.keys(saveRef.current.story.dialogueChoices) as DialogueId[],
    );
    engine.setStoryFlags(saveRef.current.story.storyFlags);
    engine.loadStage(launch.stageIndex, {
      carryMaxHp: launch.carryMaxHp,
      priorTotalMs: launch.priorTotalMs,
      priorTotalDeaths: launch.priorTotalDeaths,
      ngPlus: launch.ngPlus,
      collectedRelics: saveRef.current.collectedRelics,
    });
    engine.setShowMiniMap(saveRef.current.showMiniMap);
    engine.setCameraMode(cameraMode);
    engine.setPaused(screenRef.current !== 'PLAYING' || activeDialogueRef.current !== null);
    engine.start();

    return () => {
      engine.stop();
      engineRef.current = null;
    };
    // Intentionally mounted once per play-view session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPlayView]);

  // Sync engine pause state
  useEffect(() => {
    engineRef.current?.setPaused(screen !== 'PLAYING' || activeDialogue !== null);
    if (activeDialogue !== null) {
      engineRef.current?.clearAllInputs();
    }
  }, [screen, activeDialogue]);

  // Keyboard & window blur/visibility handlers for platformer play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeDialogueRef.current !== null) return;
      if (screenRef.current === 'PLAYING') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setScreen('PAUSED');
          return;
        }
        if (e.code === 'KeyM' && !e.repeat) {
          e.preventDefault();
          handleToggleMiniMap();
          return;
        }
        if (e.code === 'KeyT' && !e.repeat) {
          e.preventDefault();
          openSkills(true);
          return;
        }
        const handled = engineRef.current?.handleKeyDown(e.code);
        if (handled) e.preventDefault();
      } else if (screenRef.current === 'PAUSED') {
        if (codexOpenRef.current || skillsOpenRef.current) return;
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setScreen('PLAYING');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.code);
    };

    const onBlurOrHide = () => {
      engineRef.current?.clearAllInputs();
      if (screenRef.current === 'PLAYING' && activeDialogueRef.current === null) {
        setScreen('PAUSED');
      }
    };

    const onVisibility = () => {
      if (document.hidden) onBlurOrHide();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [handleToggleMiniMap, openSkills]);

  const launchStage = useCallback(
    (
      stageIndex: number,
      opts: {
        carryMaxHp?: number;
        priorTotalMs?: number;
        priorTotalDeaths?: number;
        isFullRun?: boolean;
        withIntro?: boolean;
        ngPlus?: boolean;
      } = {},
    ) => {
      audioRef.current?.unlock();
      const payload: PendingLaunch = {
        stageIndex,
        carryMaxHp: opts.carryMaxHp ?? INITIAL_MAX_HP,
        priorTotalMs: opts.priorTotalMs ?? 0,
        priorTotalDeaths: opts.priorTotalDeaths ?? 0,
        isFullRun: opts.isFullRun ?? stageIndex === 0,
        ngPlus: Boolean(opts.ngPlus),
      };
      setPendingStageLaunch(payload);
      setStageClear(null);
      setRunComplete(null);

      if (opts.withIntro) {
        setScreen('STORY_INTRO');
        return;
      }

      if (engineRef.current && showPlayView) {
        isFullRunRef.current = payload.isFullRun;
        ngPlusRef.current = payload.ngPlus;
        carryRef.current = {
          maxHp: payload.carryMaxHp,
          stageStartMaxHp: payload.carryMaxHp,
          totalMs: payload.priorTotalMs,
          totalDeaths: payload.priorTotalDeaths,
        };
        setSkillsOpen(false);
        skillsOpenedFromPlayRef.current = false;
        setActiveDialogue(null);
        engineRef.current.setProgression(saveRef.current.progression);
        engineRef.current.setCompletedDialogues(
          Object.keys(saveRef.current.story.dialogueChoices) as DialogueId[],
        );
        engineRef.current.setStoryFlags(saveRef.current.story.storyFlags);
        engineRef.current.loadStage(payload.stageIndex, {
          carryMaxHp: payload.carryMaxHp,
          priorTotalMs: payload.priorTotalMs,
          priorTotalDeaths: payload.priorTotalDeaths,
          ngPlus: payload.ngPlus,
          collectedRelics: saveRef.current.collectedRelics,
        });
        engineRef.current.setShowMiniMap(saveRef.current.showMiniMap);
        setScreen('PLAYING');
      } else {
        setScreen('PLAYING');
      }
    },
    [showPlayView],
  );

  const handleOpenConquest = useCallback(() => {
    audioRef.current?.unlock();
    const cur = saveRef.current;
    if ((cur.campaignMode ?? 'open') === 'classic' && !cur.conquest.unlocked) return;
    setLastBattleOutcome(null);
    if (!cur.conquest.hasSeenIntro) {
      setScreen('CONQUEST_INTRO');
    } else {
      setScreen('CONQUEST_MAP');
    }
  }, []);

  const handleCompleteConquestIntro = useCallback(() => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        conquest: { ...prev.conquest, hasSeenIntro: true },
      };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
    setScreen('CONQUEST_MAP');
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next: PlatformerCameraMode = prev === 'side3d' ? 'angled3d' : 'side3d';
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleOpenKingdomBuilder = useCallback((cityId?: KingdomId) => {
    audioRef.current?.unlock();
    if (cityId && saveRef.current.conquest.kingdoms[cityId]?.owner === 'player') {
      setActiveCityId(cityId);
    } else {
      setActiveCityId('absaras');
    }
    setSave((prev) => {
      const targetId =
        cityId && prev.conquest.kingdoms[cityId]?.owner === 'player' ? cityId : 'absaras';
      if (prev.kingdom.cities[targetId]) return prev;
      const next: SaveData = {
        ...prev,
        kingdom: {
          ...prev.kingdom,
          cities: { ...prev.kingdom.cities, [targetId]: ensureCity(prev.kingdom, targetId) },
        },
      };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
    setScreen('KINGDOM_BUILDER');
  }, []);

  const pushCityUndo = useCallback((prev: SaveData) => {
    const stack = cityUndoRef.current;
    if (stack.length > 0 && stack[stack.length - 1].kingdom === prev.kingdom) return;
    stack.push({
      conquestGold: prev.conquest.gold,
      conquestIron: prev.conquest.iron,
      kingdom: prev.kingdom,
    });
    if (stack.length > 15) stack.shift();
    setCityUndoCount(stack.length);
  }, []);

  const clearCityUndo = useCallback(() => {
    if (cityUndoRef.current.length === 0) return;
    cityUndoRef.current = [];
    setCityUndoCount(0);
  }, []);

  const handlePlaceBuilding = useCallback(
    (cityId: KingdomId, type: CityBuildingType, gx: number, gz: number, rotation: 0 | 1 | 2 | 3) => {
      audioRef.current?.unlock();
      setSave((prev) => {
        const city = ensureCity(prev.kingdom, cityId);
        const check = canPlaceBuildingAt(city, type, gx, gz);
        if (!check.ok) return prev;
        const cost = getEffectiveCost(BUILDINGS[type].cost, getBuildCostMult(prev.kingdom.officials));
        if (!canAffordCost(prev.conquest.gold, prev.conquest.iron, prev.kingdom, cost)) return prev;
        pushCityUndo(prev);
        const placed = {
          id: `${type}_${gx}_${gz}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type,
          gx,
          gz,
          level: 1,
          rotation,
          builtDay: prev.kingdom.day,
        };
        const nextCity = { ...city, buildings: [...city.buildings, placed] };
        const next: SaveData = {
          ...prev,
          conquest: {
            ...prev.conquest,
            gold: prev.conquest.gold - cost.gold,
            iron: prev.conquest.iron - cost.iron,
          },
          kingdom: {
            ...prev.kingdom,
            timber: prev.kingdom.timber - cost.timber,
            stone: prev.kingdom.stone - cost.stone,
            buildingsConstructed: (prev.kingdom.buildingsConstructed ?? 0) + 1,
            cities: { ...prev.kingdom.cities, [cityId]: nextCity },
            lastEvent: `Constructed ${BUILDINGS[type].name} in ${KINGDOMS[cityId].name}.`,
          },
        };
        audioRef.current?.buildPlace();
        saveRef.current = next;
        persistSaveData(next);
        return next;
      });
    },
    [pushCityUndo],
  );

  const handleMoveBuilding = useCallback(
    (cityId: KingdomId, buildingId: string, gx: number, gz: number) => {
      audioRef.current?.unlock();
      setSave((prev) => {
        const city = ensureCity(prev.kingdom, cityId);
        const idx = city.buildings.findIndex((b) => b.id === buildingId);
        if (idx < 0) return prev;
        const b = city.buildings[idx];
        if (b.gx === gx && b.gz === gz) return prev;
        if (!canMoveBuildingAt(city, buildingId, gx, gz).ok) return prev;
        pushCityUndo(prev);
        const nextBuildings = [...city.buildings];
        nextBuildings[idx] = { ...b, gx, gz };
        const next: SaveData = {
          ...prev,
          kingdom: {
            ...prev.kingdom,
            cities: { ...prev.kingdom.cities, [cityId]: { ...city, buildings: nextBuildings } },
            lastEvent: `Relocated ${BUILDINGS[b.type].name} in ${KINGDOMS[cityId].name}.`,
          },
        };
        audioRef.current?.buildMove();
        saveRef.current = next;
        persistSaveData(next);
        return next;
      });
    },
    [pushCityUndo],
  );

  const handleUndoCityAction = useCallback(() => {
    audioRef.current?.unlock();
    const stack = cityUndoRef.current;
    if (stack.length === 0) return;
    const snap = stack.pop();
    setCityUndoCount(stack.length);
    if (!snap) return;
    setSave((prev) => {
      const next: SaveData = {
        ...prev,
        conquest: {
          ...prev.conquest,
          gold: snap.conquestGold,
          iron: snap.conquestIron,
        },
        kingdom: {
          ...snap.kingdom,
          lastEvent: 'Undid last city build action.',
        },
      };
      audioRef.current?.buildMove();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleUpgradeBuilding = useCallback(
    (cityId: KingdomId, buildingId: string) => {
      audioRef.current?.unlock();
      setSave((prev) => {
        const city = ensureCity(prev.kingdom, cityId);
        const idx = city.buildings.findIndex((b) => b.id === buildingId);
        if (idx < 0) return prev;
        const b = city.buildings[idx];
        const def = BUILDINGS[b.type];
        if (b.level >= def.maxLevel) return prev;
        const cost = getUpgradeCost(b.type, b.level, prev.kingdom.officials);
        if (!canAffordCost(prev.conquest.gold, prev.conquest.iron, prev.kingdom, cost)) return prev;
        pushCityUndo(prev);
        const nextBuildings = [...city.buildings];
        nextBuildings[idx] = { ...b, level: b.level + 1 };
        const next: SaveData = {
          ...prev,
          conquest: {
            ...prev.conquest,
            gold: prev.conquest.gold - cost.gold,
            iron: prev.conquest.iron - cost.iron,
          },
          kingdom: {
            ...prev.kingdom,
            timber: prev.kingdom.timber - cost.timber,
            stone: prev.kingdom.stone - cost.stone,
            cities: { ...prev.kingdom.cities, [cityId]: { ...city, buildings: nextBuildings } },
            lastEvent: `Upgraded ${def.name} to Level ${b.level + 1}.`,
          },
        };
        audioRef.current?.buildUpgrade();
        saveRef.current = next;
        persistSaveData(next);
        return next;
      });
    },
    [pushCityUndo],
  );

  const handleDemolishBuilding = useCallback(
    (cityId: KingdomId, buildingId: string) => {
      audioRef.current?.unlock();
      setSave((prev) => {
        const city = ensureCity(prev.kingdom, cityId);
        const target = city.buildings.find((b) => b.id === buildingId);
        if (!target) return prev;
        const def = BUILDINGS[target.type];
        if (def.cannotDemolish) return prev;
        pushCityUndo(prev);
        const refundGold = Math.floor(def.cost.gold * 0.5);
        const refundIron = Math.floor(def.cost.iron * 0.5);
        const refundTimber = Math.floor(def.cost.timber * 0.5);
        const refundStone = Math.floor(def.cost.stone * 0.5);
        const next: SaveData = {
          ...prev,
          conquest: {
            ...prev.conquest,
            gold: prev.conquest.gold + refundGold,
            iron: prev.conquest.iron + refundIron,
          },
          kingdom: {
            ...prev.kingdom,
            timber: prev.kingdom.timber + refundTimber,
            stone: prev.kingdom.stone + refundStone,
            cities: {
              ...prev.kingdom.cities,
              [cityId]: { ...city, buildings: city.buildings.filter((b) => b.id !== buildingId) },
            },
            lastEvent: `Demolished ${def.name} (50% materials salvaged).`,
          },
        };
        audioRef.current?.buildDemolish();
        saveRef.current = next;
        persistSaveData(next);
        return next;
      });
    },
    [pushCityUndo],
  );

  const handleSetTaxRate = useCallback((cityId: KingdomId, rate: TaxRate) => {
    setSave((prev) => {
      const city = ensureCity(prev.kingdom, cityId);
      if (city.taxRate === rate) return prev;
      const next: SaveData = {
        ...prev,
        kingdom: {
          ...prev.kingdom,
          cities: { ...prev.kingdom.cities, [cityId]: { ...city, taxRate: rate } },
          lastEvent: `Set ${KINGDOMS[cityId].name} tax rate to ${rate}.`,
        },
      };
      audioRef.current?.plateClick();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleHireOfficial = useCallback((id: OfficialId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const def = OFFICIALS[id];
      const existing = prev.kingdom.officials.find((o) => o.id === id);
      if (!existing || existing.hired || prev.conquest.gold < def.hireCostGold) return prev;
      const next: SaveData = {
        ...prev,
        conquest: { ...prev.conquest, gold: prev.conquest.gold - def.hireCostGold },
        kingdom: {
          ...prev.kingdom,
          officials: prev.kingdom.officials.map((o) =>
            o.id === id ? { ...o, hired: true, level: 1 } : o,
          ),
          lastEvent: `Appointed ${def.holderName} as ${def.office}.`,
        },
        codex: withChronicleEntry(
          prev.codex,
          'city',
          `Kingdom Day ${prev.kingdom.day}`,
          `Appointed ${def.office}`,
          `${def.holderName} joined the royal court (${def.effectLabel}).`,
        ),
      };
      audioRef.current?.diplomacySeal();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handlePromoteOfficial = useCallback((id: OfficialId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const def = OFFICIALS[id];
      const existing = prev.kingdom.officials.find((o) => o.id === id);
      if (!existing || !existing.hired || existing.level >= def.maxLevel) return prev;
      const cost = getOfficialUpgradeCost(id, existing.level);
      if (prev.conquest.gold < cost) return prev;
      const next: SaveData = {
        ...prev,
        conquest: { ...prev.conquest, gold: prev.conquest.gold - cost },
        kingdom: {
          ...prev.kingdom,
          officials: prev.kingdom.officials.map((o) =>
            o.id === id ? { ...o, level: o.level + 1 } : o,
          ),
          lastEvent: `Promoted ${def.holderName} to Rank ${existing.level + 1}.`,
        },
      };
      audioRef.current?.coinSpend();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleDismissOfficial = useCallback((id: OfficialId) => {
    setSave((prev) => {
      const def = OFFICIALS[id];
      const existing = prev.kingdom.officials.find((o) => o.id === id);
      if (!existing || !existing.hired) return prev;
      const next: SaveData = {
        ...prev,
        kingdom: {
          ...prev.kingdom,
          officials: prev.kingdom.officials.map((o) =>
            o.id === id ? { ...o, hired: false } : o,
          ),
          lastEvent: `Dismissed ${def.holderName} from the council.`,
        },
      };
      audioRef.current?.plateClick();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleHostFestival = useCallback((cityId: KingdomId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const city = ensureCity(prev.kingdom, cityId);
      if (
        city.lastFestivalDay === prev.kingdom.day ||
        prev.conquest.gold < FESTIVAL_COST.gold ||
        prev.kingdom.food < FESTIVAL_COST.food
      ) {
        return prev;
      }
      const nextCity = {
        ...city,
        happiness: Math.min(100, city.happiness + 16),
        order: Math.min(100, city.order + 10),
        lastFestivalDay: prev.kingdom.day,
      };
      const next: SaveData = {
        ...prev,
        conquest: { ...prev.conquest, gold: prev.conquest.gold - FESTIVAL_COST.gold },
        kingdom: {
          ...prev.kingdom,
          food: prev.kingdom.food - FESTIVAL_COST.food,
          cities: { ...prev.kingdom.cities, [cityId]: nextCity },
          lastEvent: `Lantern festival held in ${KINGDOMS[cityId].name} (+16 Happy, +10 Order).`,
        },
      };
      audioRef.current?.hornRally();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleResolvePetition = useCallback((cityId: KingdomId, choiceId: string) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const pet = prev.kingdom.activePetition;
      if (!pet) return prev;
      const choice = pet.choices.find((c) => c.id === choiceId);
      if (!choice) return prev;
      const goldDelta = choice.goldDelta ?? 0;
      const ironDelta = choice.ironDelta ?? 0;
      const timberDelta = choice.timberDelta ?? 0;
      const stoneDelta = choice.stoneDelta ?? 0;
      const foodDelta = choice.foodDelta ?? 0;
      if (
        prev.conquest.gold + goldDelta < 0 ||
        prev.conquest.iron + ironDelta < 0 ||
        prev.kingdom.timber + timberDelta < 0 ||
        prev.kingdom.stone + stoneDelta < 0 ||
        prev.kingdom.food + foodDelta < 0
      ) {
        return prev;
      }
      const city = ensureCity(prev.kingdom, cityId);
      const nextCity = {
        ...city,
        population: Math.max(10, city.population + (choice.popDelta ?? 0)),
        happiness: Math.max(5, Math.min(100, city.happiness + (choice.happinessDelta ?? 0))),
        order: Math.max(5, Math.min(100, city.order + (choice.orderDelta ?? 0))),
      };
      const xpRes = choice.xpDelta ? addProgressionXp(prev.progression, choice.xpDelta) : null;
      const next: SaveData = {
        ...prev,
        progression: xpRes ? xpRes.next : prev.progression,
        conquest: {
          ...prev.conquest,
          gold: prev.conquest.gold + goldDelta + (xpRes?.overflowGold ?? 0),
          iron: prev.conquest.iron + ironDelta,
        },
        kingdom: {
          ...prev.kingdom,
          timber: prev.kingdom.timber + timberDelta,
          stone: prev.kingdom.stone + stoneDelta,
          food: prev.kingdom.food + foodDelta,
          cities: { ...prev.kingdom.cities, [cityId]: nextCity },
          activePetition: null,
          lastEvent: `Petition resolved: ${pet.title} — ${choice.label}.`,
        },
        codex: withChronicleEntry(
          prev.codex,
          'city',
          `Kingdom Day ${prev.kingdom.day}`,
          pet.title,
          `${pet.speaker} (${pet.role}): ${choice.label} (${choice.effectText}).`,
        ),
      };
      audioRef.current?.dialogueSeal();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleAdvanceKingdomDay = useCallback(() => {
    audioRef.current?.unlock();
    clearCityUndo();
    setSave((prev) => {
      const syncConquest = prev.conquest.unlocked || (prev.campaignMode ?? 'open') === 'open';
      const baseConquest = syncConquest ? advanceConquestTurn(prev.conquest) : prev.conquest;
      const res = advanceKingdomDay(prev.kingdom, baseConquest);
      const xpRes = res.xpDelta > 0 ? addProgressionXp(prev.progression, res.xpDelta) : null;
      let nextCodex = prev.codex;
      const turnEvent = baseConquest.lastTurnEvent;
      if (syncConquest && turnEvent && turnEvent.includes('raided ')) {
        nextCodex = withChronicleEntry(
          nextCodex,
          'battle',
          `Cycle ${baseConquest.cycle} · Turn ${baseConquest.turn}`,
          'Border Raid Struck',
          turnEvent,
        );
      }
      const next: SaveData = {
        ...prev,
        kingdom: res.nextKingdom,
        progression: xpRes ? xpRes.next : prev.progression,
        codex: nextCodex,
        conquest: {
          ...baseConquest,
          gold: Math.max(0, baseConquest.gold + res.goldDelta + (xpRes?.overflowGold ?? 0)),
          iron: Math.max(0, baseConquest.iron + res.ironDelta),
        },
      };
      audioRef.current?.coinSpend();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, [clearCityUndo]);

  const handleWalkEntered = useCallback(() => {
    setSave((prev) => {
      if (prev.kingdom.walkedInCity) return prev;
      const next: SaveData = {
        ...prev,
        kingdom: { ...prev.kingdom, walkedInCity: true },
      };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleCityRaidResolved = useCallback(
    (cityId: KingdomId, fromId: KingdomId | null, victory: boolean, isDrill: boolean) => {
      audioRef.current?.unlock();
      if (victory) audioRef.current?.victory();
      else audioRef.current?.playerHurt();
      setSave((prev) => {
        const city = ensureCity(prev.kingdom, cityId);
        let nextKingdoms = prev.conquest.kingdoms;
        if (!isDrill && fromId && prev.conquest.kingdoms[fromId]) {
          nextKingdoms = {
            ...prev.conquest.kingdoms,
            [fromId]: {
              ...prev.conquest.kingdoms[fromId],
              raidCountdown: 0,
              raidTarget: null,
            },
          };
        }
        if (victory) {
          const rewardGold = isDrill ? 25 : 60;
          const rewardXp = isDrill ? 25 : 40;
          const xpRes = addProgressionXp(prev.progression, rewardXp);
          const nextCity = { ...city, order: Math.min(100, city.order + (isDrill ? 2 : 5)) };
          const label = isDrill
            ? `Raid drill cleared in ${KINGDOMS[cityId].name} (+${rewardGold}g, +${rewardXp} XP).`
            : `Repelled ${fromId ? KINGDOMS[fromId].name : 'raiders'} at ${KINGDOMS[cityId].name}'s walls (+${rewardGold}g, +${rewardXp} XP, +5 Order).`;
          const next: SaveData = {
            ...prev,
            progression: xpRes.next,
            conquest: {
              ...prev.conquest,
              gold: prev.conquest.gold + rewardGold + xpRes.overflowGold,
              kingdoms: nextKingdoms,
              lastTurnEvent: !isDrill ? label : prev.conquest.lastTurnEvent,
            },
            kingdom: {
              ...prev.kingdom,
              raidsRepelledInCity: (prev.kingdom.raidsRepelledInCity ?? 0) + (isDrill ? 0 : 1),
              cities: { ...prev.kingdom.cities, [cityId]: nextCity },
              lastEvent: label,
            },
            codex: !isDrill
              ? withChronicleEntry(
                  prev.codex,
                  'battle',
                  `Kingdom Day ${prev.kingdom.day}`,
                  `Wall Defense: ${KINGDOMS[cityId].name}`,
                  label,
                )
              : prev.codex,
          };
          saveRef.current = next;
          persistSaveData(next);
          return next;
        }
        const goldLoss = isDrill ? 0 : Math.min(prev.conquest.gold, 45);
        const nextCity = { ...city, order: Math.max(5, city.order - (isDrill ? 2 : 6)) };
        const label = isDrill
          ? `Drill raiders breached the palace courtyard. Build more watchtowers!`
          : `Raiders plundered -${goldLoss}g from ${KINGDOMS[cityId].name} (-6 Order). No buildings destroyed.`;
        const next: SaveData = {
          ...prev,
          conquest: {
            ...prev.conquest,
            gold: Math.max(0, prev.conquest.gold - goldLoss),
            kingdoms: nextKingdoms,
            lastTurnEvent: !isDrill ? label : prev.conquest.lastTurnEvent,
          },
          kingdom: {
            ...prev.kingdom,
            cities: { ...prev.kingdom.cities, [cityId]: nextCity },
            lastEvent: label,
          },
        };
        saveRef.current = next;
        persistSaveData(next);
        return next;
      });
    },
    [],
  );

  const handleClaimQuest = useCallback((questId: string) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const def = getQuestById(questId);
      if (!def) return prev;
      const status = evaluateRoyalQuests(prev).find((q) => q.id === questId);
      if (!status || !status.completed || status.claimed) return prev;
      const r = def.reward;
      const xpRes = r.xp ? addProgressionXp(prev.progression, r.xp) : null;
      const claimed = [...(prev.kingdom.claimedQuests ?? []), questId];
      const next: SaveData = {
        ...prev,
        progression: xpRes ? xpRes.next : prev.progression,
        conquest: {
          ...prev.conquest,
          gold: prev.conquest.gold + (r.gold ?? 0) + (xpRes?.overflowGold ?? 0),
          iron: prev.conquest.iron + (r.iron ?? 0),
        },
        kingdom: {
          ...prev.kingdom,
          timber: prev.kingdom.timber + (r.timber ?? 0),
          stone: prev.kingdom.stone + (r.stone ?? 0),
          claimedQuests: claimed,
          lastEvent: `Quest claimed: ${def.title} (${status.rewardText}).`,
        },
        codex: withChronicleEntry(
          prev.codex,
          'city',
          `Kingdom Day ${prev.kingdom.day}`,
          `Quest: ${def.title}`,
          `${def.description} Reward: ${status.rewardText}.`,
        ),
      };
      audioRef.current?.questClaim();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleSetCampaignMode = useCallback((mode: 'open' | 'classic') => {
    setSave((prev) => {
      const clearedFinal = prev.clearedStages.includes(STAGE_COUNT - 1);
      const next: SaveData = {
        ...prev,
        campaignMode: mode,
        conquest: {
          ...prev.conquest,
          unlocked: mode === 'open' || clearedFinal,
        },
      };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleEnactDecree = useCallback((decreeId: DecreeId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const nextConquest = enactDecree(prev.conquest, decreeId);
      if (nextConquest === prev.conquest) return prev;
      const def = DECREES.find((d) => d.id === decreeId);
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'diplomacy',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          `Decree: ${def?.name ?? decreeId}`,
          def ? `Proclaimed ${def.name} (${def.effectLabel}).` : 'Enacted an imperial decree.',
        ),
      };
      audioRef.current?.diplomacySeal();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleRecruit = useCallback((unit: UnitClass, qty: number) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const def = UNITS[unit];
      const c = prev.conquest;
      const empire = getEmpireCityBonuses(prev.kingdom, c);
      const hasCityBuilding = (bType: CityBuildingType) =>
        (Object.keys(c.kingdoms) as KingdomId[]).some(
          (id) =>
            c.kingdoms[id]?.owner === 'player' &&
            ensureCity(prev.kingdom, id).buildings.some((b) => b.type === bType),
        );
      const unlocked =
        isUnitUnlocked(unit, c) ||
        (unit === 'cavalry' && hasCityBuilding('stables')) ||
        (unit === 'catapult' && hasCityBuilding('siege_workshop'));
      if (!unlocked) return prev;
      const goldCost = def.goldCost * qty;
      const ironCost = def.ironCost * qty;
      if (c.gold < goldCost || c.iron < ironCost) return prev;
      if (
        usedSupply(c.army) + def.supply * qty >
        maxSupply(c.upgrades, empire.supplyBonus, c.activeDecree)
      ) {
        return prev;
      }
      const next: SaveData = {
        ...prev,
        conquest: {
          ...c,
          gold: c.gold - goldCost,
          iron: c.iron - ironCost,
          army: { ...c.army, [unit]: c.army[unit] + qty },
        },
      };
      audioRef.current?.coinSpend();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleDismissUnit = useCallback((unit: UnitClass) => {
    setSave((prev) => {
      const c = prev.conquest;
      if (c.army[unit] <= 0) return prev;
      const def = UNITS[unit];
      const next: SaveData = {
        ...prev,
        conquest: {
          ...c,
          gold: c.gold + Math.floor(def.goldCost * 0.5),
          iron: c.iron + Math.floor(def.ironCost * 0.5),
          army: { ...c.army, [unit]: c.army[unit] - 1 },
        },
      };
      audioRef.current?.plateClick();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleUpgrade = useCallback((key: UpgradeKey) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const c = prev.conquest;
      const def = UPGRADES.find((u) => u.id === key);
      if (!def) return prev;
      const lvl = c.upgrades[key];
      if (lvl >= def.maxLevel) return prev;
      const cost = upgradeCost(key, lvl);
      if (c.gold < cost.gold || c.iron < cost.iron) return prev;
      const next: SaveData = {
        ...prev,
        conquest: {
          ...c,
          gold: c.gold - cost.gold,
          iron: c.iron - cost.iron,
          upgrades: { ...c.upgrades, [key]: lvl + 1 },
        },
      };
      audioRef.current?.coinSpend();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleHoldFeast = useCallback(() => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const nextConquest = holdFeast(prev.conquest);
      if (nextConquest === prev.conquest) return prev;
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'diplomacy',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          'Royal War-Feast',
          `Granted bonus pay and a banquet in ABSaras, lifting army morale to ${nextConquest.morale}/100.`,
        ),
      };
      audioRef.current?.hornRally();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleCompleteBounty = useCallback((bountyId: string) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const res = completeBounty(prev.conquest, bountyId);
      if (!res.success) return prev;
      const next: SaveData = {
        ...prev,
        conquest: res.next,
        codex: withChronicleEntry(
          prev.codex,
          'conquest',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          'Royal Bounty Claimed',
          `Completed skirmish bounty, claiming +${res.gold} Gold, +${res.iron} Iron, and +${res.recruits.qty} ${UNITS[res.recruits.unit as UnitClass].name}.`,
        ),
      };
      audioRef.current?.victory();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleSabotage = useCallback((kingdomId: KingdomId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const cost = getDiplomacyCosts(prev.story, kingdomId).sabotageCost;
      const nextConquest = sabotageKingdom(prev.conquest, kingdomId, cost);
      if (nextConquest === prev.conquest) return prev;
      const name = KINGDOMS[kingdomId].name;
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'diplomacy',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          `Sabotaged ${name}`,
          nextConquest.lastTurnEvent || `Royal spies weakened ${name}'s gate before the siege.`,
        ),
      };
      audioRef.current?.plateClick();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleSignTruce = useCallback((kingdomId: KingdomId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const cost = getDiplomacyCosts(prev.story, kingdomId).truceCost;
      const nextConquest = signTruce(prev.conquest, kingdomId, cost);
      if (nextConquest === prev.conquest) return prev;
      const name = KINGDOMS[kingdomId].name;
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'diplomacy',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          `Truce with ${name}`,
          `Sealed a 2-turn ceasefire with ${name}, suspending their border raids.`,
        ),
      };
      audioRef.current?.diplomacySeal();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleDemandTribute = useCallback((kingdomId: KingdomId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const ratio = getDiplomacyCosts(prev.story, kingdomId).tributePowerRatio;
      const { next: nextConquest, gold, iron } = demandTribute(
        prev.conquest,
        kingdomId,
        prev.collectedRelics.length,
        ratio,
      );
      if (nextConquest === prev.conquest) return prev;
      const name = KINGDOMS[kingdomId].name;
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'diplomacy',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          `Tribute from ${name}`,
          `Outmatched ${name} paid +${gold} Gold and +${iron} Iron in exchange for a 2-turn truce.`,
        ),
      };
      audioRef.current?.diplomacySeal();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleStabilize = useCallback((kingdomId: KingdomId) => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const cost = getDiplomacyCosts(prev.story, kingdomId).stabilizeCost;
      const nextConquest = stabilizeProvince(prev.conquest, kingdomId, cost);
      if (nextConquest === prev.conquest) return prev;
      const name = KINGDOMS[kingdomId].name;
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'diplomacy',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          `Stabilized ${name}`,
          `Restored civic order across ${name}; full tribute now flows to ABSaras.`,
        ),
      };
      audioRef.current?.coinSpend();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const handleEndTurn = useCallback(() => {
    audioRef.current?.unlock();
    clearCityUndo();
    setSave((prev) => {
      const baseConquest = advanceConquestTurn(prev.conquest);
      const dayRes = advanceKingdomDay(prev.kingdom, baseConquest);
      const xpRes = dayRes.xpDelta > 0 ? addProgressionXp(prev.progression, dayRes.xpDelta) : null;
      const nextConquest = {
        ...baseConquest,
        gold: Math.max(0, baseConquest.gold + dayRes.goldDelta + (xpRes?.overflowGold ?? 0)),
        iron: Math.max(0, baseConquest.iron + dayRes.ironDelta),
      };
      let nextCodex = prev.codex;
      const turnEvent = nextConquest.lastTurnEvent;
      if (turnEvent && turnEvent.includes('raided ')) {
        nextCodex = withChronicleEntry(
          nextCodex,
          'battle',
          `Cycle ${nextConquest.cycle} · Turn ${nextConquest.turn}`,
          'Border Raid Struck',
          turnEvent,
        );
      }
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        kingdom: dayRes.nextKingdom,
        progression: xpRes ? xpRes.next : prev.progression,
        codex: nextCodex,
      };
      audioRef.current?.coinSpend();
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, [clearCityUndo]);

  const commitBattleOutcome = useCallback((prev: SaveData, outcome: BattleOutcome): SaveData => {
    const baseNextConquest = applyBattleOutcome(prev.conquest, outcome);
    const stamp = `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`;
    const weatherLabel = WEATHER_INFO[outcome.weather].label.toLowerCase();
    const lostCount = totalUnits(outcome.lost);
    const isConquest = !outcome.isDefense && outcome.status === 'victory';

    let nextCodex = prev.codex;
    let firstNote = '';
    if (isConquest) {
      const res = withKingdomConquered(
        nextCodex,
        outcome.kingdomId,
        prev.conquest.cycle,
        prev.conquest.turn,
      );
      nextCodex = res.codex;
      if (res.isFirstTime) firstNote = ' Full dossier unsealed in the Royal Codex.';
    }

    const cmdBestiaryId = commanderBestiaryId(outcome.kingdomId);
    if (cmdBestiaryId) {
      if (outcome.commanderDefeated) {
        const bRes = withBestiaryDefeat(nextCodex, cmdBestiaryId, stamp);
        nextCodex = bRes.codex;
        if (bRes.isFirstTime) {
          firstNote = firstNote
            ? ' Realm & commander dossiers unsealed in the Royal Codex.'
            : ` Bestiary dossier unsealed: ${BESTIARY_ENTRIES[cmdBestiaryId].name}.`;
        }
      }
      if (outcome.status === 'defeat') {
        nextCodex = withBestiaryFall(nextCodex, cmdBestiaryId);
      }
    }

    const title = isConquest
      ? `Conquered ${outcome.kingdomName}`
      : outcome.isDefense
        ? outcome.status === 'victory'
          ? `Repelled ${outcome.kingdomName} Raid`
          : `Raid Loss to ${outcome.kingdomName}`
        : outcome.status === 'retreat'
          ? `Retreated from ${outcome.kingdomName}`
          : `Defeated at ${outcome.kingdomName}`;

    const spoilsText =
      outcome.lootGold > 0 || outcome.lootIron > 0
        ? ` Claimed +${outcome.lootGold} Gold, +${outcome.lootIron} Iron.`
        : '';

    const battleXp = isConquest
      ? 120
      : outcome.status === 'victory'
        ? 70
        : outcome.status === 'defeat'
          ? 25
          : 0;
    const battleXpRes = battleXp > 0 ? addProgressionXp(prev.progression, battleXp) : null;
    const nextProgression = battleXpRes ? battleXpRes.next : prev.progression;
    const overflowGold = battleXpRes?.overflowGold ?? 0;
    const nextConquest =
      overflowGold > 0
        ? { ...baseNextConquest, gold: baseNextConquest.gold + overflowGold }
        : baseNextConquest;
    const xpNote =
      battleXp > 0
        ? ` +${battleXp} XP${overflowGold > 0 ? ` (+${overflowGold}g overflow)` : ''}.`
        : '';

    nextCodex = withChronicleEntry(
      nextCodex,
      isConquest ? 'conquest' : 'battle',
      stamp,
      title,
      `Fought under ${weatherLabel}${outcome.autoResolved ? ' (auto-resolved)' : ''}: ${outcome.enemiesSlain} foes slain, ${lostCount} ABSaras soldiers lost.${spoilsText}${xpNote}${firstNote}`,
    );

    const next: SaveData = {
      ...prev,
      conquest: nextConquest,
      codex: nextCodex,
      progression: nextProgression,
    };
    saveRef.current = next;
    persistSaveData(next);
    return next;
  }, []);

  const handleStartBattle = useCallback(
    (kingdomId: KingdomId, isDefense: boolean) => {
      audioRef.current?.unlock();
      audioRef.current?.hornRally();
      closeCodex();
      setSkillsOpen(false);
      const cur = saveRef.current;
      const bonuses = deriveSkillBonuses(cur.progression);
      const empire = getEmpireCityBonuses(cur.kingdom, cur.conquest);
      const fortCityId: KingdomId = isDefense
        ? cur.conquest.kingdoms[kingdomId]?.raidTarget ?? 'absaras'
        : 'absaras';
      const fort = getCityFortification(ensureCity(cur.kingdom, fortCityId), cur.kingdom.officials);
      const config = buildBattleConfig(
        cur.conquest,
        kingdomId,
        cur.collectedRelics.length,
        isDefense,
        {
          bonusHp: bonuses.kingBonusMaxHp,
          attackMult: bonuses.kingAttackMult,
          ashOathFirstBattle: cur.story.storyFlags.includes('ash_oath'),
          cityAtkBonusPct: empire.atkBonusPct,
          cityHpBonusPct: empire.hpBonusPct,
          cityDefense: fort.defense,
          cityWallCount: fort.wallCount,
          cityTowerCount: fort.towerCount,
          medicBonusPct: empire.medicBonusPct,
        },
      );
      setActiveBattleConfig(config);
      setLastBattleOutcome(null);
      setScreen('SIEGE_BATTLE');
    },
    [closeCodex],
  );

  const handleAutoResolve = useCallback(
    (kingdomId: KingdomId, isDefense: boolean) => {
      audioRef.current?.unlock();
      const cur = saveRef.current;
      const bonuses = deriveSkillBonuses(cur.progression);
      const empire = getEmpireCityBonuses(cur.kingdom, cur.conquest);
      const fortCityId: KingdomId = isDefense
        ? cur.conquest.kingdoms[kingdomId]?.raidTarget ?? 'absaras'
        : 'absaras';
      const fort = getCityFortification(ensureCity(cur.kingdom, fortCityId), cur.kingdom.officials);
      const config = buildBattleConfig(
        cur.conquest,
        kingdomId,
        cur.collectedRelics.length,
        isDefense,
        {
          bonusHp: bonuses.kingBonusMaxHp,
          attackMult: bonuses.kingAttackMult,
          ashOathFirstBattle: cur.story.storyFlags.includes('ash_oath'),
          cityAtkBonusPct: empire.atkBonusPct,
          cityHpBonusPct: empire.hpBonusPct,
          cityDefense: fort.defense,
          cityWallCount: fort.wallCount,
          cityTowerCount: fort.towerCount,
          medicBonusPct: empire.medicBonusPct,
        },
      );
      const outcome = autoResolveBattle(config);
      const next = commitBattleOutcome(cur, outcome);
      setSave(next);
      if (outcome.status === 'victory') audioRef.current?.victory();
      else audioRef.current?.playerHurt();
      setLastBattleOutcome(outcome);
    },
    [commitBattleOutcome],
  );

  const handleBattleEnd = useCallback(
    (outcome: BattleOutcome) => {
      const next = commitBattleOutcome(saveRef.current, outcome);
      setSave(next);
      setActiveBattleConfig(null);
      setLastBattleOutcome(outcome);
      setScreen('CONQUEST_MAP');
    },
    [commitBattleOutcome],
  );

  const handleDismissOutcome = useCallback(() => {
    setLastBattleOutcome(null);
    if (countConqueredRivals(saveRef.current.conquest) >= RIVAL_KINGDOMS.length) {
      audioRef.current?.victory();
      setScreen('CONQUEST_ENDING');
    }
  }, []);

  const handleNextEmpireCycle = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.hornRally();
    setSave((prev) => {
      const nextConquest = startNextEmpireCycle(prev.conquest);
      const next: SaveData = {
        ...prev,
        conquest: nextConquest,
        codex: withChronicleEntry(
          prev.codex,
          'cycle',
          `Cycle ${prev.conquest.cycle} · Turn ${prev.conquest.turn}`,
          `Empire Cycle ${prev.conquest.cycle} Complete`,
          `All rival kingdoms bowed to ABSaras. Began Cycle ${nextConquest.cycle} against stronger garrisons.`,
        ),
      };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
    setLastBattleOutcome(null);
    setScreen('CONQUEST_MAP');
  }, []);

  const handleToggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setSave((prev) => {
      const muted = !prev.muted;
      audioRef.current?.setMuted(muted);
      const next = { ...prev, muted };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, []);

  const touchVisible =
    save.touchControlsMode === 'on' || (save.touchControlsMode === 'auto' && isCoarse);

  const handleToggleTouch = useCallback(() => {
    setSave((prev) => {
      const currentlyOn =
        prev.touchControlsMode === 'on' || (prev.touchControlsMode === 'auto' && isCoarse);
      const next: SaveData = {
        ...prev,
        touchControlsMode: currentlyOn ? 'off' : 'on',
      };
      saveRef.current = next;
      persistSaveData(next);
      return next;
    });
  }, [isCoarse]);

  const handleTouchControl = useCallback((action: TouchAction, active: boolean) => {
    engineRef.current?.setTouchControl(action, active);
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = createDefaultSave();
    fresh.muted = saveRef.current.muted;
    fresh.touchControlsMode = saveRef.current.touchControlsMode;
    fresh.showMiniMap = saveRef.current.showMiniMap;
    saveRef.current = fresh;
    persistSaveData(fresh);
    clearCityUndo();
    setActiveDialogue(null);
    setSave(fresh);
  }, [clearCityUndo]);

  const handleApplyCloudSave = useCallback(
    (nextSave: SaveData) => {
      saveRef.current = nextSave;
      persistSaveData(nextSave);
      clearCityUndo();
      setActiveDialogue(null);
      setActiveCityId('absaras');
      setSave(nextSave);
    },
    [clearCityUndo],
  );

  const handleJumpQuest = useCallback(
    (mode: QuestTargetMode) => {
      if (mode === 'city') {
        handleOpenKingdomBuilder('absaras');
      } else if (mode === 'conquest') {
        handleOpenConquest();
      } else {
        const cur = saveRef.current;
        launchStage(cur.highestUnlockedStage, {
          isFullRun: cur.highestUnlockedStage === 0,
          withIntro: false,
          ngPlus: false,
        });
      }
    },
    [handleOpenConquest, handleOpenKingdomBuilder, launchStage],
  );

  const skillPoints = availableSkillPoints(save.progression);
  const armorTier = useMemo(() => deriveSkillBonuses(save.progression).armorTier, [save.progression]);
  const empireBonuses = useMemo(
    () => getEmpireCityBonuses(save.kingdom, save.conquest),
    [save.kingdom, save.conquest],
  );
  const royalQuests = useMemo(() => evaluateRoyalQuests(save), [save]);
  const conquestLocked = (save.campaignMode ?? 'open') === 'classic' && !save.conquest.unlocked;
  const skillsOverlay = skillsOpen ? (
    <SkillTreeModal
      progression={save.progression}
      onUnlock={handleUnlockSkill}
      onEquipStance={handleEquipStance}
      onEquipSpell={handleEquipSpell}
      onResetSkills={handleResetSkills}
      onClose={closeSkills}
    />
  ) : null;

  const dialogueOverlay = activeDialogue ? (
    <DialogueModal
      encounter={DIALOGUE_ENCOUNTERS[activeDialogue]}
      availableSand={engineRef.current?.getPlayerSandCharges() ?? 0}
      alignment={save.story.alignment}
      onCommitChoice={(choice) => handleCommitDialogueChoice(activeDialogue, choice)}
      onClose={handleCloseDialogue}
    />
  ) : null;

  if (screen === 'TITLE_MENU') {
    return (
      <>
        <TitleMenu
          save={save}
          quests={royalQuests}
          onStartNew={(ngPlus = false) =>
            launchStage(0, { isFullRun: true, withIntro: true, ngPlus })
          }
          onContinue={() =>
            launchStage(save.highestUnlockedStage, {
              isFullRun: save.highestUnlockedStage === 0,
              withIntro: false,
              ngPlus: false,
            })
          }
          onSelectStage={(idx, ngPlus = false) =>
            launchStage(idx, { isFullRun: idx === 0, withIntro: false, ngPlus })
          }
          onOpenKingdomBuilder={() => handleOpenKingdomBuilder('absaras')}
          onOpenConquest={handleOpenConquest}
          onOpenSkills={() => openSkills(false)}
          onOpenStory={() => {
            audioRef.current?.unlock();
            setPendingStageLaunch(null);
            setScreen('STORY_INTRO');
          }}
          onSetCampaignMode={handleSetCampaignMode}
          onClaimQuest={handleClaimQuest}
          onJumpQuest={handleJumpQuest}
          authReady={authReady}
          authUser={authUser}
          onOpenCloud={openCloudModal}
          onToggleMute={handleToggleMute}
          onResetSave={handleResetSave}
        />
        {skillsOverlay}
        {cloudModal.open && (
          <CloudLeaderboardModal
            initialTab={cloudModal.tab}
            authReady={authReady}
            user={authUser}
            save={save}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onApplyCloudSave={handleApplyCloudSave}
            onClose={closeCloudModal}
          />
        )}
      </>
    );
  }

  if (screen === 'STORY_INTRO') {
    return (
      <StoryIntro
        onComplete={() => {
          audioRef.current?.unlock();
          if (pendingStageLaunch) {
            setScreen('PLAYING');
          } else {
            launchStage(0, { isFullRun: true, withIntro: false });
          }
        }}
      />
    );
  }

  if (screen === 'STORY_ENDING' && runComplete) {
    return (
      <StoryEnding
        summary={runComplete}
        onOpenConquest={handleOpenConquest}
        onPlayAgain={() =>
          launchStage(0, { isFullRun: true, withIntro: false, ngPlus: runComplete.ngPlus })
        }
        onMainMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  if (screen === 'CONQUEST_INTRO') {
    return <ConquestIntro onComplete={handleCompleteConquestIntro} />;
  }

  if (screen === 'KINGDOM_BUILDER') {
    const incomingRaiderId = RIVAL_KINGDOMS.find((id) => {
      const rt = save.conquest.kingdoms[id];
      return rt && rt.owner === 'enemy' && rt.raidCountdown > 0 && (rt.raidTarget ?? 'absaras') === activeCityId;
    });
    const incomingRaid = incomingRaiderId
      ? {
          fromId: incomingRaiderId,
          fromName: KINGDOMS[incomingRaiderId].name,
          bannerColor: KINGDOMS[incomingRaiderId].bannerColor,
          accentColor: KINGDOMS[incomingRaiderId].accentColor,
          countdown: save.conquest.kingdoms[incomingRaiderId].raidCountdown,
        }
      : null;

    return (
      <KingdomBuilderView
        kingdom={save.kingdom}
        conquest={save.conquest}
        activeCityId={activeCityId}
        armorTier={armorTier}
        quests={royalQuests}
        canUndo={cityUndoCount > 0}
        conquestLocked={conquestLocked}
        incomingRaid={incomingRaid}
        onChangeCity={(id) => {
          setActiveCityId(id);
          setSave((prev) => {
            if (prev.kingdom.cities[id]) return prev;
            const next: SaveData = {
              ...prev,
              kingdom: {
                ...prev.kingdom,
                cities: { ...prev.kingdom.cities, [id]: ensureCity(prev.kingdom, id) },
              },
            };
            saveRef.current = next;
            persistSaveData(next);
            return next;
          });
        }}
        onPlaceBuilding={handlePlaceBuilding}
        onMoveBuilding={handleMoveBuilding}
        onUpgradeBuilding={handleUpgradeBuilding}
        onDemolishBuilding={handleDemolishBuilding}
        onUndo={handleUndoCityAction}
        onSetTaxRate={handleSetTaxRate}
        onHireOfficial={handleHireOfficial}
        onPromoteOfficial={handlePromoteOfficial}
        onDismissOfficial={handleDismissOfficial}
        onHostFestival={handleHostFestival}
        onResolvePetition={handleResolvePetition}
        onAdvanceDay={handleAdvanceKingdomDay}
        onRecruitUnit={handleRecruit}
        onWalkEntered={handleWalkEntered}
        onWalkGreetAudio={() => audioRef.current?.citizenGreet()}
        onRaidResolved={handleCityRaidResolved}
        onDefendRaidSiege={(fromId) => handleStartBattle(fromId, true)}
        onClaimQuest={handleClaimQuest}
        onJumpQuest={handleJumpQuest}
        onOpenWarMap={handleOpenConquest}
        onMainMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  if (screen === 'CONQUEST_MAP') {
    return (
      <>
        <ConquestMap
          conquest={save.conquest}
          story={save.story}
          relicCount={save.collectedRelics.length}
          muted={save.muted}
          lastOutcome={lastBattleOutcome}
          empireSupplyBonus={empireBonuses.supplyBonus}
          empireAtkBonusPct={empireBonuses.atkBonusPct}
          empireHpBonusPct={empireBonuses.hpBonusPct}
          empireMedicBonusPct={empireBonuses.medicBonusPct}
          hasCityStables={empireBonuses.hasStables}
          hasCitySiegeWorkshop={empireBonuses.hasSiegeWorkshop}
          tradeRouteCount={empireBonuses.tradeRouteCount}
          tradeGoldPerTurn={empireBonuses.tradeGoldPerTurn}
          quests={royalQuests}
          onClaimQuest={handleClaimQuest}
          onJumpQuest={handleJumpQuest}
          onDismissOutcome={handleDismissOutcome}
          onRecruit={handleRecruit}
          onDismissUnit={handleDismissUnit}
          onUpgrade={handleUpgrade}
          onHoldFeast={handleHoldFeast}
          onEnactDecree={handleEnactDecree}
          onOpenCityBuilder={handleOpenKingdomBuilder}
          onSabotage={handleSabotage}
          onSignTruce={handleSignTruce}
          onDemandTribute={handleDemandTribute}
          onStabilize={handleStabilize}
          onEndTurn={handleEndTurn}
          onStartBattle={handleStartBattle}
          onAutoResolve={handleAutoResolve}
          onCompleteBounty={handleCompleteBounty}
          onOpenCodex={openCodex}
          onOpenSkills={() => openSkills(false)}
          skillPoints={skillPoints}
          onToggleMute={handleToggleMute}
          onMainMenu={() => {
            closeCodex();
            setSkillsOpen(false);
            setActiveDialogue(null);
            setScreen('TITLE_MENU');
          }}
        />
        {codexModal.open && (
          <RoyalCodexModal
            collectedRelics={save.collectedRelics}
            codex={save.codex}
            conquest={save.conquest}
            story={save.story}
            initialTab={codexModal.tab}
            initialKingdomId={codexModal.kingdomId}
            onClose={closeCodex}
          />
        )}
        {skillsOverlay}
        {dialogueOverlay}
      </>
    );
  }

  if (screen === 'SIEGE_BATTLE' && activeBattleConfig && audioRef.current) {
    return (
      <BattleView
        config={activeBattleConfig}
        audio={audioRef.current}
        muted={save.muted}
        touchVisible={touchVisible}
        onToggleMute={handleToggleMute}
        onBattleEnd={handleBattleEnd}
      />
    );
  }

  if (screen === 'CONQUEST_ENDING') {
    return (
      <ConquestEnding
        cycle={save.conquest.cycle}
        turns={save.conquest.turn}
        battlesWon={save.conquest.totalBattlesWon}
        battlesLost={save.conquest.totalBattlesLost}
        relicCount={save.collectedRelics.length}
        onNextCycle={handleNextEmpireCycle}
        onMainMenu={() => setScreen('TITLE_MENU')}
      />
    );
  }

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[#140F0C]">
      <GameHud
        hud={hud}
        skillPoints={skillPoints}
        muted={save.muted}
        showMiniMap={save.showMiniMap}
        cameraMode={cameraMode}
        onToggleCameraMode={handleToggleCameraMode}
        onToggleMiniMap={handleToggleMiniMap}
        onToggleMute={handleToggleMute}
        onOpenSkills={() => openSkills(screen === 'PLAYING')}
        onCycleStance={() => engineRef.current?.cycleStance()}
        onCastSpell={() => engineRef.current?.castEquippedSpell()}
        onPause={() => setScreen((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
      />

      {/* Compact active enemy indicator bar above canvas below xl breakpoint */}
      {hud.activeEnemy && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#47362A] bg-[#1D1510] px-3 py-1.5 text-xs xl:hidden">
          <span className={hud.activeEnemy.isBoss ? 'font-medium text-[#E9A045]' : 'text-[#F5ECE0]'}>
            {hud.activeEnemy.name}
            {hud.activeEnemy.isBoss && hud.activeEnemy.phase === 2 ? ' (Phase 2)' : ''}
            {hud.activeEnemy.staggered ? ' · Staggered' : ''}
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: hud.activeEnemy.maxHp }).map((_, i) => (
              <span
                key={i}
                className={`h-2 ${hud.activeEnemy!.isBoss ? 'w-3' : 'w-3.5'} rounded-[1px] ${
                  i < hud.activeEnemy!.hp
                    ? hud.activeEnemy!.isBoss
                      ? 'bg-[#D98A2B]'
                      : 'bg-[#C93B3B]'
                    : 'bg-[#3A2B22]'
                }`}
              />
            ))}
            <span className="ml-1 font-mono text-[11px] text-[#B9A58E] tabular-nums">
              {hud.activeEnemy.hp}/{hud.activeEnemy.maxHp}
            </span>
          </div>
        </div>
      )}

      {/* Main 16:9 Canvas Viewport */}
      <main className="relative flex min-h-0 flex-1 items-center justify-center bg-[#0E0A08] p-1 sm:p-2">
        <div className="relative aspect-video max-h-full w-full max-w-full overflow-hidden rounded-[2px] border border-[#34261D] bg-[#140F0C] shadow-2xl">
          <div ref={webglHostRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
          <canvas
            ref={canvasRef}
            width={ROOM_W}
            height={ROOM_H}
            className="pointer-events-none relative z-10 block h-full w-full"
            aria-label="Kingdom of ABSaras game canvas"
          />
        </div>
      </main>

      {/* Bottom Desktop Control Strip or Responsive Touch Controls */}
      {touchVisible ? (
        <TouchControls
          onControl={handleTouchControl}
          hasSword={hud.hasSword}
          hasSpell={hud.spell !== null}
          canCycleStance={hud.unlockedStanceCount > 1}
        />
      ) : (
        <footer className="flex h-9 shrink-0 items-center justify-between gap-4 border-t border-[#34261D] bg-[#1A130F] px-5 text-xs text-[#B9A58E]">
          <div className="flex items-center gap-2.5 overflow-x-auto whitespace-nowrap">
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">A/D</strong> Move
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">W / Space</strong> Jump / Wall-Jump
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">L</strong> Roll
            </span>
            {hud.hasSword && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-mono font-medium text-[#E9A045]">J</strong> Slash
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-mono font-medium text-[#E9A045]">S+J</strong> Plunge
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-mono font-medium text-[#62E2DA]">K</strong> Parry
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#E9A045]">Hold Q</strong> Rewind
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">Shift</strong> Step
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">E</strong> Drink
            </span>
            {hud.unlockedStanceCount > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-mono font-medium text-[#E9A045]">I</strong> Stance
                </span>
              </>
            )}
            {hud.spell && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="font-mono font-medium text-[#62E2DA]">U</strong> Cast
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">T</strong> Skills
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono font-medium text-[#F5ECE0]">M</strong> Map
            </span>
          </div>
          <span className="hidden text-[#8F7B67] whitespace-nowrap lg:inline">{hud.roomName}</span>
        </footer>
      )}

      {screen === 'PAUSED' && !skillsOpen && !activeDialogue && (
        <PauseModal
          stageNumber={hud.stageNumber}
          stageName={hud.stageName}
          ngPlus={hud.ngPlus}
          muted={save.muted}
          touchVisible={touchVisible}
          showMiniMap={save.showMiniMap}
          skillPoints={skillPoints}
          onResume={() => {
            closeCodex();
            setScreen('PLAYING');
          }}
          onRestartCheckpoint={() => {
            closeCodex();
            engineRef.current?.restartFromCheckpoint();
            setScreen('PLAYING');
          }}
          onRestartStage={() => {
            closeCodex();
            engineRef.current?.restartStage();
            setScreen('PLAYING');
          }}
          onToggleMute={handleToggleMute}
          onToggleTouch={handleToggleTouch}
          onToggleMiniMap={handleToggleMiniMap}
          onOpenSkills={() => openSkills(false)}
          onOpenCodex={() => openCodex('relics')}
          onMainMenu={() => {
            closeCodex();
            setScreen('TITLE_MENU');
          }}
        />
      )}

      {screen === 'PAUSED' && codexModal.open && (
        <RoyalCodexModal
          collectedRelics={save.collectedRelics}
          codex={save.codex}
          conquest={save.conquest}
          story={save.story}
          initialTab={codexModal.tab}
          initialKingdomId={codexModal.kingdomId}
          onClose={closeCodex}
        />
      )}

      {screen === 'STAGE_CLEAR' && stageClear && (
        <StageClearModal
          summary={stageClear}
          skillPoints={skillPoints}
          onOpenSkills={() => openSkills(false)}
          onNextStage={() =>
            launchStage(stageClear.stageIndex + 1, {
              carryMaxHp: carryRef.current.maxHp,
              priorTotalMs: carryRef.current.totalMs,
              priorTotalDeaths: carryRef.current.totalDeaths,
              isFullRun: isFullRunRef.current,
              ngPlus: ngPlusRef.current,
            })
          }
          onReplayStage={() =>
            launchStage(stageClear.stageIndex, {
              carryMaxHp:
                stageClear.stageIndex === 0 ? INITIAL_MAX_HP : carryRef.current.stageStartMaxHp,
              priorTotalMs: Math.max(0, carryRef.current.totalMs - stageClear.stageElapsedMs),
              priorTotalDeaths: Math.max(0, carryRef.current.totalDeaths - stageClear.stageDeaths),
              isFullRun: stageClear.stageIndex === 0,
              ngPlus: ngPlusRef.current,
            })
          }
          onMainMenu={() => setScreen('TITLE_MENU')}
        />
      )}

      {skillsOverlay}
      {dialogueOverlay}
    </div>
  );
}
