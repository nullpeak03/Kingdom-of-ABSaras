import type { User } from 'firebase/auth';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  LogIn,
  LogOut,
  RefreshCw,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DISPLAY_NAME_MAX_LENGTH,
  type CloudSaveRecord,
  type EmpireEntry,
  type SpeedrunEntry,
  computeCloudSaveSummary,
  computeEmpireScore,
  deleteCloudSave,
  deleteEmpireRanking,
  deleteSpeedrunRecord,
  fetchCloudSave,
  fetchEmpireLeaderboard,
  fetchSpeedrunLeaderboard,
  formatCloudError,
  getBestSpeedrunCandidate,
  loadSavedDisplayName,
  persistDisplayName,
  sanitizeDisplayName,
  submitEmpireRanking,
  submitSpeedrunRecord,
  uploadCloudSave,
} from '../game/cloudSync';
import { formatTime } from '../game/storage';
import type { SaveData } from '../game/types';

export type CloudModalTab = 'cloud' | 'leaderboards';

interface CloudLeaderboardModalProps {
  initialTab: CloudModalTab;
  authReady: boolean;
  user: User | null;
  save: SaveData;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onApplyCloudSave: (nextSave: SaveData) => void;
  onClose: () => void;
}

interface FeedbackState {
  tone: 'info' | 'error';
  message: string;
  linkUrl?: string;
  linkLabel?: string;
}

function formatSyncDate(ms: number | null): string {
  if (!ms) return 'Just now';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'Saved';
  }
}

function rankColor(rank: number): string {
  if (rank === 1) return 'text-[#F2C16B]';
  if (rank === 2) return 'text-[#D6DDE5]';
  if (rank === 3) return 'text-[#D69260]';
  return 'text-[#B9A58E]';
}

export function CloudLeaderboardModal({
  initialTab,
  authReady,
  user,
  save,
  onSignIn,
  onSignOut,
  onApplyCloudSave,
  onClose,
}: CloudLeaderboardModalProps) {
  const [tab, setTab] = useState<CloudModalTab>(initialTab);
  const [boardTab, setBoardTab] = useState<'speedrun' | 'empire'>('speedrun');
  const [displayNameInput, setDisplayNameInput] = useState<string>(() =>
    loadSavedDisplayName(user?.displayName),
  );
  const [cloudSave, setCloudSave] = useState<CloudSaveRecord | null>(null);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [speedruns, setSpeedruns] = useState<SpeedrunEntry[]>([]);
  const [empires, setEmpires] = useState<EmpireEntry[]>([]);
  const [boardsLoaded, setBoardsLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'none' | 'load' | 'delete_save' | 'delete_board'>('none');
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const uid = user?.uid ?? null;
  const emailVerified = Boolean(user?.emailVerified);
  const localSummary = useMemo(() => computeCloudSaveSummary(save), [save]);
  const localEmpireScore = useMemo(() => computeEmpireScore(save), [save]);
  const speedrunCandidate = useMemo(() => getBestSpeedrunCandidate(save), [save]);

  useEffect(() => {
    setDisplayNameInput(loadSavedDisplayName(user?.displayName));
    setCloudSave(null);
    setCloudLoaded(false);
    setSpeedruns([]);
    setEmpires([]);
    setBoardsLoaded(false);
    setConfirmAction('none');
    setFeedback(null);
  }, [uid, user?.displayName]);

  const loadCloudSlot = useCallback(async () => {
    if (!uid) return;
    setBusy(true);
    setFeedback(null);
    try {
      const rec = await fetchCloudSave(uid);
      setCloudSave(rec);
      setCloudLoaded(true);
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  }, [uid]);

  const loadLeaderboards = useCallback(async () => {
    if (!uid) return;
    setBusy(true);
    setFeedback(null);
    try {
      const [sr, emp] = await Promise.all([
        fetchSpeedrunLeaderboard(),
        fetchEmpireLeaderboard(),
      ]);
      setSpeedruns(sr);
      setEmpires(emp);
      setBoardsLoaded(true);
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!authReady || !uid) return;
    if (tab === 'cloud' && !cloudLoaded) {
      void loadCloudSlot();
    } else if (tab === 'leaderboards' && !boardsLoaded) {
      void loadLeaderboards();
    }
  }, [authReady, uid, tab, cloudLoaded, boardsLoaded, loadCloudSlot, loadLeaderboards]);

  const handleSignInClick = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSignIn();
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutClick = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSignOut();
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async () => {
    if (!uid || !emailVerified) return;
    setBusy(true);
    setConfirmAction('none');
    setFeedback(null);
    try {
      const uploaded = await uploadCloudSave(uid, save);
      setCloudSave(uploaded);
      setCloudLoaded(true);
      setFeedback({ tone: 'info', message: 'Progress uploaded to your private cloud save.' });
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    if (!cloudSave) return;
    onApplyCloudSave(cloudSave.saveData);
    setConfirmAction('none');
    setFeedback({ tone: 'info', message: 'Cloud save loaded onto this device.' });
  };

  const handleDeleteSave = async () => {
    if (!uid || !emailVerified) return;
    setBusy(true);
    setConfirmAction('none');
    setFeedback(null);
    try {
      await deleteCloudSave(uid);
      setCloudSave(null);
      setFeedback({ tone: 'info', message: 'Cloud save removed. Your local save remains intact.' });
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  };

  const handlePostScore = async () => {
    if (!uid || !emailVerified) return;
    const safeName = persistDisplayName(displayNameInput);
    setDisplayNameInput(safeName);
    setBusy(true);
    setConfirmAction('none');
    setFeedback(null);
    try {
      if (boardTab === 'speedrun') {
        const res = await submitSpeedrunRecord(uid, safeName, save);
        if (res.status === 'ineligible') {
          setFeedback({
            tone: 'info',
            message: 'Complete a full run from Stage 1 to Stage 12 to post a speedrun time.',
          });
        } else if (res.status === 'kept_faster' && res.bestFullRunMs) {
          setFeedback({
            tone: 'info',
            message: `Updated your display name and kept your faster record of ${formatTime(res.bestFullRunMs, true)}.`,
          });
        } else if (res.bestFullRunMs) {
          setFeedback({
            tone: 'info',
            message: `Posted best full run of ${formatTime(res.bestFullRunMs, true)}.`,
          });
        }
        const sr = await fetchSpeedrunLeaderboard();
        setSpeedruns(sr);
      } else {
        const score = await submitEmpireRanking(uid, safeName, save);
        setFeedback({
          tone: 'info',
          message: `Posted Empire standing of ${score.toLocaleString()} points.`,
        });
        const emp = await fetchEmpireLeaderboard();
        setEmpires(emp);
      }
      setBoardsLoaded(true);
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBoardEntry = async () => {
    if (!uid || !emailVerified) return;
    setBusy(true);
    setConfirmAction('none');
    setFeedback(null);
    try {
      if (boardTab === 'speedrun') {
        await deleteSpeedrunRecord(uid);
        setSpeedruns((prev) => prev.filter((e) => e.ownerId !== uid));
      } else {
        await deleteEmpireRanking(uid);
        setEmpires((prev) => prev.filter((e) => e.ownerId !== uid));
      }
      setFeedback({ tone: 'info', message: 'Removed your entry from this leaderboard.' });
    } catch (err) {
      const info = formatCloudError(err);
      setFeedback({ tone: 'error', ...info });
    } finally {
      setBusy(false);
    }
  };

  const hasOwnSpeedrun = Boolean(uid && speedruns.some((e) => e.ownerId === uid));
  const hasOwnEmpire = Boolean(uid && empires.some((e) => e.ownerId === uid));
  const previewName = sanitizeDisplayName(displayNameInput);

  return (
    <div
      className="animate-fade-in fixed inset-0 z-30 flex items-center justify-center bg-[#0D0907]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-modal-title"
    >
      <div className="animate-panel-rise flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-lg border border-[#47362A] bg-[#221914] p-6 sm:p-8">
        <div className="flex shrink-0 items-start justify-between gap-4">
          <div>
            <h2
              id="cloud-modal-title"
              className="font-display text-2xl font-semibold text-[#F5ECE0]"
            >
              Royal Archive &amp; Leaderboards
            </h2>
            <p className="mt-1 text-xs text-[#B9A58E]">
              Sync your private save across devices and compare top runs with other players.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close archive"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-[#B9A58E] transition-colors hover:bg-[#2E221B] hover:text-[#F5ECE0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Account bar */}
        {!authReady ? (
          <p className="mt-5 text-sm text-[#B9A58E]">Checking account...</p>
        ) : !user ? (
          <div className="mt-6 rounded-md border border-[#47362A] bg-[#1A130F] p-6">
            <p className="text-sm leading-relaxed text-[#E5D8C7]">
              Sign in with Google to back up your campaign, 3D cities, and conquest map to your
              private cloud slot, and to submit records to the shared Royal Leaderboards.
            </p>
            <p className="mt-2 text-xs text-[#B9A58E]">
              Only your chosen display name and game stats are shown publicly if you post a score.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSignInClick()}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-5 py-2.5 text-sm font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] disabled:opacity-50 whitespace-nowrap"
            >
              <LogIn className="h-4 w-4" />
              <span>{busy ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-md border border-[#47362A] bg-[#1A130F] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#F5ECE0]">{previewName}</p>
                {user.email && (
                  <p className="truncate text-xs text-[#8F7B67]">Private account · {user.email}</p>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOutClick()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#47362A] bg-[#221914] px-3 py-1.5 text-xs font-medium text-[#CBBBA7] transition-colors hover:border-[#D98A2B] hover:text-[#F5ECE0] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            {!emailVerified && (
              <p className="mt-3 shrink-0 rounded-md border border-[#8A4A3A] bg-[#2B1914] px-3 py-2 text-xs text-[#F2B8A2]">
                Verify your Google account email before uploading saves or posting scores.
              </p>
            )}

            {/* Primary tabs */}
            <div className="mt-4 inline-flex shrink-0 self-start rounded-md border border-[#47362A] bg-[#1A130F] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTab('cloud');
                  setConfirmAction('none');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  tab === 'cloud'
                    ? 'bg-[#D98A2B] text-[#140F0C]'
                    : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                }`}
              >
                <Cloud className="h-3.5 w-3.5" />
                <span>Cloud Save</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('leaderboards');
                  setConfirmAction('none');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 font-medium transition-colors whitespace-nowrap ${
                  tab === 'leaderboards'
                    ? 'bg-[#D98A2B] text-[#140F0C]'
                    : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Leaderboards</span>
              </button>
            </div>

            <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
              {tab === 'cloud' ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <section className="rounded-md border border-[#47362A] bg-[#1A130F] p-4">
                      <h3 className="font-display text-base font-semibold text-[#F5ECE0]">
                        This Device
                      </h3>
                      <p className="mt-0.5 text-xs text-[#8F7B67]">Saved automatically in browser</p>
                      <dl className="mt-3 space-y-1.5 text-xs tabular-nums">
                        <div className="flex justify-between">
                          <dt className="text-[#B9A58E]">Stages cleared</dt>
                          <dd className="font-mono text-[#F5ECE0]">{localSummary.stagesCleared}/12</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-[#B9A58E]">Realms conquered</dt>
                          <dd className="font-mono text-[#F5ECE0]">{localSummary.realmsConquered}/11</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-[#B9A58E]">Prince level</dt>
                          <dd className="font-mono text-[#F5ECE0]">Lv. {localSummary.level}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-[#B9A58E]">Kingdom day</dt>
                          <dd className="font-mono text-[#F5ECE0]">Day {localSummary.kingdomDay}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-[#B9A58E]">Quests claimed</dt>
                          <dd className="font-mono text-[#F5ECE0]">{localSummary.questsClaimed}/12</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-[#B9A58E]">Best full run</dt>
                          <dd className="font-mono text-[#E9A045]">
                            {localSummary.bestFullRunMs !== null
                              ? formatTime(localSummary.bestFullRunMs, true)
                              : '--:--.-'}
                          </dd>
                        </div>
                      </dl>
                    </section>

                    <section className="rounded-md border border-[#47362A] bg-[#1A130F] p-4">
                      <h3 className="font-display text-base font-semibold text-[#F5ECE0]">
                        Cloud Save
                      </h3>
                      <p className="mt-0.5 text-xs text-[#8F7B67]">
                        {!cloudLoaded
                          ? 'Loading...'
                          : cloudSave
                            ? `Updated ${formatSyncDate(cloudSave.updatedAtMs)}`
                            : 'No cloud save yet'}
                      </p>
                      {cloudSave ? (
                        <dl className="mt-3 space-y-1.5 text-xs tabular-nums">
                          <div className="flex justify-between">
                            <dt className="text-[#B9A58E]">Stages cleared</dt>
                            <dd className="font-mono text-[#F5ECE0]">
                              {cloudSave.summary.stagesCleared}/12
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#B9A58E]">Realms conquered</dt>
                            <dd className="font-mono text-[#F5ECE0]">
                              {cloudSave.summary.realmsConquered}/11
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#B9A58E]">Prince level</dt>
                            <dd className="font-mono text-[#F5ECE0]">
                              Lv. {cloudSave.summary.level}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#B9A58E]">Kingdom day</dt>
                            <dd className="font-mono text-[#F5ECE0]">
                              Day {cloudSave.summary.kingdomDay}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#B9A58E]">Quests claimed</dt>
                            <dd className="font-mono text-[#F5ECE0]">
                              {cloudSave.summary.questsClaimed}/12
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[#B9A58E]">Best full run</dt>
                            <dd className="font-mono text-[#62E2DA]">
                              {cloudSave.summary.bestFullRunMs !== null
                                ? formatTime(cloudSave.summary.bestFullRunMs, true)
                                : '--:--.-'}
                            </dd>
                          </div>
                        </dl>
                      ) : (
                        <p className="mt-4 text-xs leading-relaxed text-[#B9A58E]">
                          {cloudLoaded
                            ? 'Upload your current progress to access it from any signed-in browser.'
                            : 'Fetching your cloud slot...'}
                        </p>
                      )}
                    </section>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busy || !emailVerified}
                      onClick={() => void handleUpload()}
                      className="inline-flex items-center gap-2 rounded-md bg-[#D98A2B] px-4 py-2 text-xs font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] disabled:opacity-50 whitespace-nowrap"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      <span>{cloudSave ? 'Overwrite Cloud Save' : 'Upload to Cloud'}</span>
                    </button>

                    {cloudSave &&
                      (confirmAction === 'load' ? (
                        <div className="inline-flex items-center gap-2 text-xs">
                          <span className="text-[#F2C16B]">Replace local save?</span>
                          <button
                            type="button"
                            onClick={handleDownload}
                            className="rounded bg-[#2E8B8B] px-3 py-1.5 font-semibold text-[#140F0C] hover:bg-[#62E2DA] whitespace-nowrap"
                          >
                            Confirm Load
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction('none')}
                            className="text-[#B9A58E] hover:text-[#F5ECE0]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmAction('load')}
                          className="inline-flex items-center gap-2 rounded-md border border-[#2E8B8B] bg-[#1A2D2E] px-4 py-2 text-xs font-semibold text-[#F5ECE0] transition-colors hover:border-[#62E2DA] disabled:opacity-50 whitespace-nowrap"
                        >
                          <CloudDownload className="h-3.5 w-3.5 text-[#62E2DA]" />
                          <span>Load from Cloud</span>
                        </button>
                      ))}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void loadCloudSlot()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#47362A] bg-[#2E221B] px-3 py-2 text-xs text-[#CBBBA7] transition-colors hover:border-[#D98A2B] hover:text-[#F5ECE0] disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>

                    {cloudSave &&
                      (confirmAction === 'delete_save' ? (
                        <div className="ml-auto inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteSave()}
                            className="font-semibold text-[#E66363] hover:underline whitespace-nowrap"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction('none')}
                            className="text-[#B9A58E] hover:text-[#F5ECE0]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !emailVerified}
                          onClick={() => setConfirmAction('delete_save')}
                          className="ml-auto inline-flex items-center gap-1.5 text-xs text-[#B9A58E] transition-colors hover:text-[#E68A8A] disabled:opacity-50 whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete Cloud Save</span>
                        </button>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="inline-flex rounded-md border border-[#47362A] bg-[#1A130F] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setBoardTab('speedrun');
                          setConfirmAction('none');
                        }}
                        className={`rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          boardTab === 'speedrun'
                            ? 'bg-[#2E221B] text-[#F2C16B]'
                            : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                        }`}
                      >
                        Speedrun (Top 25)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBoardTab('empire');
                          setConfirmAction('none');
                        }}
                        className={`rounded px-3 py-1.5 font-medium transition-colors whitespace-nowrap ${
                          boardTab === 'empire'
                            ? 'bg-[#2E221B] text-[#62E2DA]'
                            : 'text-[#B9A58E] hover:text-[#F5ECE0]'
                        }`}
                      >
                        Empire Hall of Fame
                      </button>
                    </div>

                    <label className="flex flex-col gap-1 text-[11px] text-[#B9A58E]">
                      <span>Public display name</span>
                      <input
                        type="text"
                        value={displayNameInput}
                        maxLength={DISPLAY_NAME_MAX_LENGTH}
                        onChange={(e) => setDisplayNameInput(e.target.value)}
                        onBlur={() => setDisplayNameInput(persistDisplayName(displayNameInput))}
                        placeholder="Prince of ABSaras"
                        className="w-48 rounded-md border border-[#47362A] bg-[#1A130F] px-2.5 py-1.5 text-xs text-[#F5ECE0] outline-none focus:border-[#D98A2B]"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={
                        busy ||
                        !emailVerified ||
                        (boardTab === 'speedrun' && speedrunCandidate === null)
                      }
                      onClick={() => void handlePostScore()}
                      className="rounded-md bg-[#D98A2B] px-4 py-2 text-xs font-semibold text-[#140F0C] transition-colors hover:bg-[#E9A045] disabled:opacity-50 whitespace-nowrap"
                    >
                      {boardTab === 'speedrun'
                        ? speedrunCandidate
                          ? `Post Best (${formatTime(speedrunCandidate.ms, true)})`
                          : 'Finish Full Run to Post'
                        : `Post Empire (${localEmpireScore.toLocaleString()} pts)`}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void loadLeaderboards()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#47362A] bg-[#2E221B] px-3 py-2 text-xs text-[#CBBBA7] transition-colors hover:border-[#D98A2B] hover:text-[#F5ECE0] disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refresh</span>
                    </button>

                    {((boardTab === 'speedrun' && hasOwnSpeedrun) ||
                      (boardTab === 'empire' && hasOwnEmpire)) &&
                      (confirmAction === 'delete_board' ? (
                        <div className="ml-auto inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemoveBoardEntry()}
                            className="font-semibold text-[#E66363] hover:underline whitespace-nowrap"
                          >
                            Confirm Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmAction('none')}
                            className="text-[#B9A58E] hover:text-[#F5ECE0]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !emailVerified}
                          onClick={() => setConfirmAction('delete_board')}
                          className="ml-auto text-xs text-[#B9A58E] transition-colors hover:text-[#E68A8A] disabled:opacity-50 whitespace-nowrap"
                        >
                          Remove My Entry
                        </button>
                      ))}
                  </div>

                  {!boardsLoaded ? (
                    <p className="py-6 text-center text-xs text-[#B9A58E]">
                      Loading leaderboard...
                    </p>
                  ) : boardTab === 'speedrun' ? (
                    speedruns.length === 0 ? (
                      <p className="rounded-md border border-[#47362A] bg-[#1A130F] px-4 py-8 text-center text-xs text-[#B9A58E]">
                        No full-run times posted yet. Start from Stage 1 and clear Stage 12 to claim
                        first place.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#47362A] rounded-md border border-[#47362A] bg-[#1A130F]">
                        {speedruns.map((entry, idx) => {
                          const isOwn = entry.ownerId === uid;
                          const rank = idx + 1;
                          return (
                            <div
                              key={entry.id}
                              className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs ${
                                isOwn ? 'bg-[#2C2016]' : ''
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span
                                  className={`w-7 shrink-0 font-mono font-semibold tabular-nums ${rankColor(rank)}`}
                                >
                                  #{rank}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-[#F5ECE0]">
                                    {entry.displayName}
                                    {isOwn && (
                                      <span className="ml-1.5 text-[11px] text-[#E9A045]">
                                        (You)
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[11px] text-[#8F7B67] tabular-nums">
                                    {entry.mode === 'ngplus' ? 'NG+' : 'Standard'} · Relics{' '}
                                    {entry.relicsFound} · Lv. {entry.level}
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#F2C16B]">
                                {formatTime(entry.bestFullRunMs, true)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : empires.length === 0 ? (
                    <p className="rounded-md border border-[#47362A] bg-[#1A130F] px-4 py-8 text-center text-xs text-[#B9A58E]">
                      No empires posted yet. Post your standing above to claim the first banner.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#47362A] rounded-md border border-[#47362A] bg-[#1A130F]">
                      {empires.map((entry, idx) => {
                        const isOwn = entry.ownerId === uid;
                        const rank = idx + 1;
                        return (
                          <div
                            key={entry.id}
                            className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs ${
                              isOwn ? 'bg-[#1D2B2C]' : ''
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={`w-7 shrink-0 font-mono font-semibold tabular-nums ${rankColor(rank)}`}
                              >
                                #{rank}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[#F5ECE0]">
                                  {entry.displayName}
                                  {isOwn && (
                                    <span className="ml-1.5 text-[11px] text-[#62E2DA]">
                                      (You)
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-[#8F7B67] tabular-nums">
                                  Realms {entry.realmsConquered}/11 (C{entry.cycle}) · Stages{' '}
                                  {entry.stagesCleared}/12 · Quests {entry.questsClaimed} · Day{' '}
                                  {entry.kingdomDay}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-[#62E2DA]">
                              {entry.empireScore.toLocaleString()}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {feedback && (
          <p
            className={`mt-4 shrink-0 rounded-md border px-3 py-2 text-xs ${
              feedback.tone === 'error'
                ? 'border-[#8A4A3A] bg-[#2B1914] text-[#F2B8A2]'
                : 'border-[#2E8B8B]/70 bg-[#172829] text-[#A8EFEA]'
            }`}
          >
            <span>{feedback.message}</span>
            {feedback.linkUrl && feedback.linkLabel && (
              <>
                {' '}
                <a
                  href={feedback.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline underline-offset-2"
                >
                  {feedback.linkLabel}
                </a>
              </>
            )}
          </p>
        )}

        <div className="mt-5 flex shrink-0 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#47362A] bg-[#2E221B] px-4 py-2 text-xs font-medium text-[#F5ECE0] hover:border-[#D98A2B]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
