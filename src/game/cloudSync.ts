import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../firebase';
import { countConqueredRivals } from './conquestData';
import { sanitizeSaveData } from './storage';
import type { SaveData } from './types';

// Validation constants mirrored verbatim from firebase-blueprint.json & firestore.rules
export const ID_MAX_LENGTH = 128;
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const DISPLAY_NAME_MIN_LENGTH = 1;
export const DISPLAY_NAME_MAX_LENGTH = 40;
export const DISPLAY_NAME_PATTERN = /^[a-zA-Z0-9 _.'-]+$/;
export const MIN_SPEEDRUN_MS = 10000;
export const MAX_SPEEDRUN_MS = 86400000;
export const LEADERBOARD_LIMIT = 25;

export const CLOUD_SAVES_COLLECTION = 'cloudSaves';
export const SPEEDRUN_COLLECTION = 'speedrunRecords';
export const EMPIRE_COLLECTION = 'empireRankings';

const DISPLAY_NAME_STORAGE_KEY = 'kingdom_of_absaras_display_name_v1';

export interface CloudSaveSummary {
  stagesCleared: number;
  realmsConquered: number;
  level: number;
  kingdomDay: number;
  questsClaimed: number;
  bestFullRunMs: number | null;
}

export interface CloudSaveRecord {
  ownerId: string;
  schemaVersion: number;
  saveData: SaveData;
  summary: CloudSaveSummary;
  updatedAtMs: number | null;
}

export interface SpeedrunEntry {
  id: string;
  ownerId: string;
  displayName: string;
  bestFullRunMs: number;
  mode: 'standard' | 'ngplus';
  relicsFound: number;
  level: number;
  updatedAtMs: number | null;
}

export interface EmpireEntry {
  id: string;
  ownerId: string;
  displayName: string;
  empireScore: number;
  stagesCleared: number;
  realmsConquered: number;
  cycle: number;
  relicsFound: number;
  questsClaimed: number;
  level: number;
  kingdomDay: number;
  updatedAtMs: number | null;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function timestampToMs(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: unknown }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return null;
}

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Prince of ABSaras'): string {
  const cleaned = (raw ?? '')
    .replace(/[^a-zA-Z0-9 _.'-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, DISPLAY_NAME_MAX_LENGTH);
  if (cleaned.length >= DISPLAY_NAME_MIN_LENGTH && DISPLAY_NAME_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return fallback;
}

export function loadSavedDisplayName(authDisplayName: string | null | undefined): string {
  try {
    const stored = window.localStorage.getItem(DISPLAY_NAME_STORAGE_KEY);
    if (stored && stored.trim().length > 0) {
      return sanitizeDisplayName(stored);
    }
  } catch {
    // Ignore storage read failures in private mode.
  }
  return sanitizeDisplayName(authDisplayName);
}

export function persistDisplayName(name: string): string {
  const safe = sanitizeDisplayName(name);
  try {
    window.localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, safe);
  } catch {
    // Ignore storage write failures.
  }
  return safe;
}

/** Recursively strips `undefined` and non-finite numbers so SaveData stores as a native Firestore map. */
function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as T;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function prepareSaveForFirestore(save: SaveData): SaveData {
  const clean = sanitizeSaveData(stripUndefinedDeep(save), 4);
  return {
    ...clean,
    highestUnlockedStage: clampInt(clean.highestUnlockedStage, 0, 11),
    bestFullRunMs: clean.bestFullRunMs !== null ? clampInt(clean.bestFullRunMs, 100, MAX_SPEEDRUN_MS) : null,
    ngPlusBestFullRunMs:
      clean.ngPlusBestFullRunMs !== null ? clampInt(clean.ngPlusBestFullRunMs, 100, MAX_SPEEDRUN_MS) : null,
    collectedRelics: clean.collectedRelics.slice(0, 60),
    clearedStages: clean.clearedStages.slice(0, 12),
    ngPlusClearedStages: clean.ngPlusClearedStages.slice(0, 12),
    conquest: {
      ...clean.conquest,
      bounties: clean.conquest.bounties.slice(0, 12),
    },
    kingdom: {
      ...clean.kingdom,
      officials: clean.kingdom.officials.slice(0, 12),
      claimedQuests: (clean.kingdom.claimedQuests ?? []).slice(0, 40),
    },
    codex: {
      ...clean.codex,
      chronicle: clean.codex.chronicle.slice(0, 60),
    },
    progression: {
      ...clean.progression,
      unlockedSkills: clean.progression.unlockedSkills.slice(0, 40),
    },
    story: {
      ...clean.story,
      storyFlags: clean.story.storyFlags.slice(0, 60),
      unlockedEndings: clean.story.unlockedEndings.slice(0, 10),
    },
    campaignMode: clean.campaignMode === 'classic' ? 'classic' : 'open',
  };
}

export function getBestSpeedrunCandidate(save: SaveData): { ms: number; mode: 'standard' | 'ngplus' } | null {
  const std = save.bestFullRunMs !== null && save.bestFullRunMs >= MIN_SPEEDRUN_MS
    ? clampInt(save.bestFullRunMs, MIN_SPEEDRUN_MS, MAX_SPEEDRUN_MS)
    : null;
  const ngp = save.ngPlusBestFullRunMs !== null && save.ngPlusBestFullRunMs >= MIN_SPEEDRUN_MS
    ? clampInt(save.ngPlusBestFullRunMs, MIN_SPEEDRUN_MS, MAX_SPEEDRUN_MS)
    : null;
  if (std !== null && (ngp === null || std <= ngp)) {
    return { ms: std, mode: 'standard' };
  }
  if (ngp !== null) {
    return { ms: ngp, mode: 'ngplus' };
  }
  return null;
}

export function computeCloudSaveSummary(save: SaveData): CloudSaveSummary {
  const realmsConquered = countConqueredRivals(save.conquest);
  const best = save.bestFullRunMs !== null
    ? clampInt(save.bestFullRunMs, 100, MAX_SPEEDRUN_MS)
    : save.ngPlusBestFullRunMs !== null
      ? clampInt(save.ngPlusBestFullRunMs, 100, MAX_SPEEDRUN_MS)
      : null;
  return {
    stagesCleared: clampInt(save.clearedStages.length, 0, 12),
    realmsConquered: clampInt(realmsConquered, 0, 11),
    level: clampInt(save.progression.level, 1, 99),
    kingdomDay: clampInt(save.kingdom.day, 1, 999999),
    questsClaimed: clampInt(save.kingdom.claimedQuests?.length ?? 0, 0, 20),
    bestFullRunMs: best,
  };
}

export function computeEmpireScore(save: SaveData): number {
  const stages = clampInt(save.clearedStages.length, 0, 12);
  const ngStages = clampInt(save.ngPlusClearedStages.length, 0, 12);
  const relics = clampInt(save.collectedRelics.length, 0, 60);
  const realms = clampInt(countConqueredRivals(save.conquest), 0, 11);
  const completedCycles = Math.max(0, clampInt(save.conquest.cycle, 1, 999) - 1);
  const quests = clampInt(save.kingdom.claimedQuests?.length ?? 0, 0, 20);
  const level = clampInt(save.progression.level, 1, 99);
  const buildings = Math.min(200, Math.max(0, Math.floor(save.kingdom.buildingsConstructed ?? 0)));
  const raw =
    stages * 250 +
    ngStages * 350 +
    relics * 120 +
    realms * 450 +
    completedCycles * 3500 +
    quests * 200 +
    level * 60 +
    buildings * 15;
  return clampInt(raw, 1, 1000000);
}

function assertValidUid(uid: string): void {
  if (!uid || uid.length > ID_MAX_LENGTH || !ID_PATTERN.test(uid)) {
    throw new Error('Invalid user identifier.');
  }
}

export function formatCloudError(error: unknown): { message: string; linkUrl?: string; linkLabel?: string } {
  let raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (typeof parsed.error === 'string') {
      raw = parsed.error;
    }
  } catch {
    // Plain error string.
  }

  if (raw.includes('Free daily') && raw.includes('free tier database')) {
    return {
      message: 'Daily database quota exceeded. It resets at midnight Pacific time.',
      linkUrl: `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIRESTORE_DATABASE_ID}/data?openUpgradeDialog=true`,
      linkLabel: 'Open Firestore quota settings',
    };
  }
  if (raw.includes('Quota exceeded') || raw.includes('resource-exhausted')) {
    return {
      message: 'Daily database quota exceeded. It resets at midnight Pacific time.',
      linkUrl: 'https://firebase.google.com/pricing#cloud-firestore',
      linkLabel: 'View Spark plan quota limits',
    };
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return {
      message: 'Access denied. Make sure you are signed in with a verified Google account.',
    };
  }
  if (raw.includes('the client is offline') || raw.includes('unavailable')) {
    return {
      message: 'Unable to reach cloud storage right now. Your local save is unaffected.',
    };
  }
  if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
    return {
      message: 'Sign-in was canceled.',
    };
  }
  if (raw.includes('popup-blocked')) {
    return {
      message: 'Your browser blocked the Google sign-in popup. Please allow popups and try again.',
    };
  }
  return {
    message: 'Could not complete that request. Please try again in a moment.',
  };
}

export async function fetchCloudSave(uid: string): Promise<CloudSaveRecord | null> {
  assertValidUid(uid);
  const path = `${CLOUD_SAVES_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, CLOUD_SAVES_COLLECTION, uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const saveData = sanitizeSaveData(data.saveData, 4);
    const summary = computeCloudSaveSummary(saveData);
    return {
      ownerId: uid,
      schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : 4,
      saveData,
      summary,
      updatedAtMs: timestampToMs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function uploadCloudSave(uid: string, save: SaveData): Promise<CloudSaveRecord> {
  assertValidUid(uid);
  const path = `${CLOUD_SAVES_COLLECTION}/${uid}`;
  const ref = doc(db, CLOUD_SAVES_COLLECTION, uid);
  const prepared = prepareSaveForFirestore(save);
  const summary = computeCloudSaveSummary(prepared);

  let exists = false;
  try {
    const existingSnap = await getDoc(ref);
    exists = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    if (exists) {
      await updateDoc(ref, {
        schemaVersion: 4,
        saveData: prepared,
        summary,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        schemaVersion: 4,
        saveData: prepared,
        summary,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ownerId: uid,
      schemaVersion: 4,
      saveData: prepared,
      summary,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCloudSave(uid: string): Promise<void> {
  assertValidUid(uid);
  const path = `${CLOUD_SAVES_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, CLOUD_SAVES_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSpeedrunLeaderboard(): Promise<SpeedrunEntry[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, SPEEDRUN_COLLECTION),
      where('bestFullRunMs', '>=', MIN_SPEEDRUN_MS),
      orderBy('bestFullRunMs', 'asc'),
      limit(LEADERBOARD_LIMIT),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : d.id,
        displayName: sanitizeDisplayName(typeof data.displayName === 'string' ? data.displayName : null),
        bestFullRunMs: clampInt(Number(data.bestFullRunMs), MIN_SPEEDRUN_MS, MAX_SPEEDRUN_MS),
        mode: data.mode === 'ngplus' ? 'ngplus' : 'standard',
        relicsFound: clampInt(Number(data.relicsFound ?? 0), 0, 60),
        level: clampInt(Number(data.level ?? 1), 1, 99),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SPEEDRUN_COLLECTION);
  }
}

export async function fetchEmpireLeaderboard(): Promise<EmpireEntry[]> {
  if (!auth.currentUser) return [];
  try {
    const q = query(
      collection(db, EMPIRE_COLLECTION),
      where('empireScore', '>=', 1),
      orderBy('empireScore', 'desc'),
      limit(LEADERBOARD_LIMIT),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : d.id,
        displayName: sanitizeDisplayName(typeof data.displayName === 'string' ? data.displayName : null),
        empireScore: clampInt(Number(data.empireScore ?? 1), 1, 1000000),
        stagesCleared: clampInt(Number(data.stagesCleared ?? 0), 0, 12),
        realmsConquered: clampInt(Number(data.realmsConquered ?? 0), 0, 11),
        cycle: clampInt(Number(data.cycle ?? 1), 1, 999),
        relicsFound: clampInt(Number(data.relicsFound ?? 0), 0, 60),
        questsClaimed: clampInt(Number(data.questsClaimed ?? 0), 0, 20),
        level: clampInt(Number(data.level ?? 1), 1, 99),
        kingdomDay: clampInt(Number(data.kingdomDay ?? 1), 1, 999999),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, EMPIRE_COLLECTION);
  }
}

export async function submitSpeedrunRecord(
  uid: string,
  rawDisplayName: string,
  save: SaveData,
): Promise<{ status: 'posted' | 'kept_faster' | 'ineligible'; bestFullRunMs?: number }> {
  assertValidUid(uid);
  const candidate = getBestSpeedrunCandidate(save);
  if (!candidate) return { status: 'ineligible' };

  const displayName = sanitizeDisplayName(rawDisplayName);
  const path = `${SPEEDRUN_COLLECTION}/${uid}`;
  const ref = doc(db, SPEEDRUN_COLLECTION, uid);
  const relicsFound = clampInt(save.collectedRelics.length, 0, 60);
  const level = clampInt(save.progression.level, 1, 99);

  let existingMs: number | null = null;
  let existingMode: 'standard' | 'ngplus' = candidate.mode;
  let exists = false;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      exists = true;
      const data = snap.data() as Record<string, unknown>;
      existingMs = clampInt(Number(data.bestFullRunMs), MIN_SPEEDRUN_MS, MAX_SPEEDRUN_MS);
      existingMode = data.mode === 'ngplus' ? 'ngplus' : 'standard';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (exists && existingMs !== null && existingMs < candidate.ms) {
    try {
      await updateDoc(ref, {
        displayName,
        bestFullRunMs: existingMs,
        mode: existingMode,
        relicsFound,
        level,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
    return { status: 'kept_faster', bestFullRunMs: existingMs };
  }

  try {
    if (exists) {
      await updateDoc(ref, {
        displayName,
        bestFullRunMs: candidate.ms,
        mode: candidate.mode,
        relicsFound,
        level,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        displayName,
        bestFullRunMs: candidate.ms,
        mode: candidate.mode,
        relicsFound,
        level,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { status: 'posted', bestFullRunMs: candidate.ms };
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSpeedrunRecord(uid: string): Promise<void> {
  assertValidUid(uid);
  const path = `${SPEEDRUN_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, SPEEDRUN_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitEmpireRanking(
  uid: string,
  rawDisplayName: string,
  save: SaveData,
): Promise<number> {
  assertValidUid(uid);
  const displayName = sanitizeDisplayName(rawDisplayName);
  const path = `${EMPIRE_COLLECTION}/${uid}`;
  const ref = doc(db, EMPIRE_COLLECTION, uid);

  const empireScore = computeEmpireScore(save);
  const stagesCleared = clampInt(save.clearedStages.length, 0, 12);
  const realmsConquered = clampInt(countConqueredRivals(save.conquest), 0, 11);
  const cycle = clampInt(save.conquest.cycle, 1, 999);
  const relicsFound = clampInt(save.collectedRelics.length, 0, 60);
  const questsClaimed = clampInt(save.kingdom.claimedQuests?.length ?? 0, 0, 20);
  const level = clampInt(save.progression.level, 1, 99);
  const kingdomDay = clampInt(save.kingdom.day, 1, 999999);

  let exists = false;
  try {
    const snap = await getDoc(ref);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    if (exists) {
      await updateDoc(ref, {
        displayName,
        empireScore,
        stagesCleared,
        realmsConquered,
        cycle,
        relicsFound,
        questsClaimed,
        level,
        kingdomDay,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        displayName,
        empireScore,
        stagesCleared,
        realmsConquered,
        cycle,
        relicsFound,
        questsClaimed,
        level,
        kingdomDay,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return empireScore;
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteEmpireRanking(uid: string): Promise<void> {
  assertValidUid(uid);
  const path = `${EMPIRE_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, EMPIRE_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
