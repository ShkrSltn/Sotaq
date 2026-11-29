import type { DbHandle } from '@/db/client';
import { computeFocusAnalytics } from '@/features/focus/focus-analytics';
import {
  type FocusAnalytics,
  type FocusLinkTarget,
  type FocusMode,
  type FocusSessionRecord,
  type FocusSettings,
  type FocusStats,
} from '@/features/focus/types';
import { apiClient } from '@/services/api-client';

export async function getFocusSettings(
  _db: DbHandle,
  _userId: string,
): Promise<FocusSettings> {
  const res = await apiClient.get<{ settings: FocusSettings }>('/focus/settings');
  return res.settings;
}

export async function upsertFocusSettings(
  _db: DbHandle,
  _userId: string,
  patch: Partial<FocusSettings>,
): Promise<FocusSettings> {
  const res = await apiClient.put<{ settings: FocusSettings }>('/focus/settings', patch);
  return res.settings;
}

export async function saveFocusSession(
  _db: DbHandle,
  _userId: string,
  input: {
    mode: FocusMode;
    durationSeconds: number;
    elapsedSeconds: number;
    completed: boolean;
    linkedTarget: FocusLinkTarget | null;
    startedAt: string;
    endedAt?: string;
  },
): Promise<void> {
  await apiClient.post('/focus/sessions', {
    mode: input.mode,
    durationSeconds: input.durationSeconds,
    elapsedSeconds: input.elapsedSeconds,
    completed: input.completed,
    linkedType: input.linkedTarget?.type ?? null,
    linkedId: input.linkedTarget?.id ?? null,
    linkedTitle: input.linkedTarget?.title ?? '',
    startedAt: input.startedAt,
    endedAt: input.endedAt,
  });
}

export async function deleteFocusSession(
  _db: DbHandle,
  _userId: string,
  sessionId: string,
): Promise<void> {
  await apiClient.delete(`/focus/sessions/${encodeURIComponent(sessionId)}`);
}

export async function getFocusAnalytics(
  _db: DbHandle,
  _userId: string,
  dailyGoalMinutes: number,
): Promise<FocusAnalytics> {
  const res = await apiClient.get<{ sessions: FocusSessionRecord[] }>('/focus/sessions');
  const focusOnly = res.sessions.filter((s) => s.mode === 'focus');
  return computeFocusAnalytics(focusOnly, dailyGoalMinutes);
}

export function deriveFocusStats(analytics: FocusAnalytics): FocusStats {
  return {
    todayMinutes: analytics.todayCompletedMinutes,
    todaySessions: analytics.todayCompletedSessions,
    todayAbandoned: analytics.todayAbandonedSessions,
    weekMinutes: analytics.weekCompletedMinutes,
    weekSessions: analytics.weekCompletedSessions,
    recentSessions: analytics.recentSessions.slice(0, 10),
  };
}

export async function listLinkableFocusTargets(
  _db: DbHandle,
  _userId: string,
): Promise<FocusLinkTarget[]> {
  const res = await apiClient.get<{ targets: FocusLinkTarget[] }>('/focus/linkable-targets');
  return res.targets;
}
