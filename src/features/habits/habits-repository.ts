import type { DbHandle } from '@/db/client';
import type {
  HabitRecord,
  HabitsSnapshot,
  HabitWithStats,
  HabitYearStats,
} from '@/features/habits/types';
import { apiClient } from '@/services/api-client';
import { daysInMonth, toDateKey } from '@/utils/date-key';

function shiftDateKey(base: Date, deltaDays: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays);
  return toDateKey(d);
}

type ApiHabitRow = HabitRecord & {
  completedDates: string[];
  dateCounts?: Record<string, number>;
};

export function computeHabitStreaks(
  completedDates: Set<string>,
  today: Date = new Date(),
): { currentStreak: number; bestStreak: number } {
  const todayKeyStr = toDateKey(today);
  const yesterdayKey = shiftDateKey(today, -1);

  let currentStreak = 0;
  let cursorOffset = completedDates.has(todayKeyStr)
    ? 0
    : completedDates.has(yesterdayKey)
      ? -1
      : null;

  if (cursorOffset !== null) {
    while (completedDates.has(shiftDateKey(today, cursorOffset))) {
      currentStreak += 1;
      cursorOffset -= 1;
    }
  }

  const sorted = Array.from(completedDates).sort();
  let bestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;

  for (const key of sorted) {
    const parts = key.split('-').map(Number);
    if (parts.length !== 3) continue;
    const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    if (prevTime !== null && utcMs - prevTime === 86400000) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevTime = utcMs;
  }

  return { currentStreak, bestStreak };
}

export function computeYearStats(
  habits: HabitWithStats[],
  year: number,
  selectedHabitId: string | 'all',
  today: Date = new Date(),
): HabitYearStats {
  let totalDaysInYear = 0;
  for (let m = 0; m < 12; m += 1) {
    totalDaysInYear += daysInMonth(year, m);
  }

  const yearPrefix = `${year}-`;

  if (selectedHabitId !== 'all') {
    const habit = habits.find((h) => h.id === selectedHabitId);
    if (!habit) {
      return {
        markedDays: 0,
        totalDaysInYear,
        yearPercent: 0,
        currentStreak: 0,
        bestStreak: 0,
      };
    }
    let markedDays = 0;
    habit.completedDates.forEach((key) => {
      if (key.startsWith(yearPrefix)) markedDays += 1;
    });
    return {
      markedDays,
      totalDaysInYear,
      yearPercent: Math.round((markedDays / totalDaysInYear) * 100),
      currentStreak: habit.currentStreak,
      bestStreak: habit.bestStreak,
    };
  }

  const anyDoneDates = new Set<string>();
  let markedDays = 0;
  for (const h of habits) {
    h.completedDates.forEach((key) => {
      if (!anyDoneDates.has(key)) {
        anyDoneDates.add(key);
        if (key.startsWith(yearPrefix)) markedDays += 1;
      }
    });
  }

  const { currentStreak, bestStreak } = computeHabitStreaks(anyDoneDates, today);
  return {
    markedDays,
    totalDaysInYear,
    yearPercent: Math.round((markedDays / totalDaysInYear) * 100),
    currentStreak,
    bestStreak,
  };
}

export async function listHabitsWithStats(
  _db: DbHandle,
  _userId: string,
): Promise<HabitWithStats[]> {
  const res = await apiClient.get<{ habits: ApiHabitRow[] }>('/habits');
  const today = new Date();
  const todayStr = toDateKey(today);

  return res.habits.map((row) => {
    const targetPerDay = Math.max(1, row.targetPerDay ?? 1);
    const dateCounts = new Map<string, number>();
    if (row.dateCounts) {
      for (const [k, v] of Object.entries(row.dateCounts)) {
        if (v > 0) dateCounts.set(k, v);
      }
    } else {
      for (const k of row.completedDates) {
        dateCounts.set(k, targetPerDay);
      }
    }
    const completedDates = new Set<string>();
    dateCounts.forEach((cnt, key) => {
      if (cnt >= targetPerDay) completedDates.add(key);
    });
    const { currentStreak, bestStreak } = computeHabitStreaks(completedDates, today);
    const todayCount = dateCounts.get(todayStr) ?? 0;
    return {
      ...row,
      targetPerDay,
      completedDates,
      dateCounts,
      currentStreak,
      bestStreak,
      totalCompletions: completedDates.size,
      todayCount,
      completedToday: todayCount >= targetPerDay,
    };
  });
}

export async function createHabit(
  _db: DbHandle,
  _userId: string,
  input: {
    title: string;
    description?: string;
    color?: string;
    icon?: string;
    targetPerWeek?: number;
    targetPerDay?: number;
  },
): Promise<HabitRecord> {
  const res = await apiClient.post<{ habit: HabitRecord }>('/habits', {
    title: input.title.trim(),
    description: (input.description ?? '').trim(),
    color: input.color ?? '#3B82F6',
    icon: input.icon ?? 'checkCircle',
    targetPerWeek: input.targetPerWeek ?? 7,
    targetPerDay: input.targetPerDay ?? 1,
  });
  return res.habit;
}

export async function updateHabit(
  _db: DbHandle,
  habitId: string,
  patch: {
    title?: string;
    description?: string;
    color?: string;
    icon?: string;
    targetPerWeek?: number;
    targetPerDay?: number;
    archived?: boolean;
  },
): Promise<void> {
  await apiClient.patch(`/habits/${encodeURIComponent(habitId)}`, patch);
}

export async function deleteHabit(_db: DbHandle, habitId: string): Promise<void> {
  await apiClient.delete(`/habits/${encodeURIComponent(habitId)}`);
}

export async function reorderHabits(
  _db: DbHandle,
  _userId: string,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put('/habits/reorder', { orderedIds });
}

export async function toggleHabitLog(
  _db: DbHandle,
  _userId: string,
  habitId: string,
  dateKey: string,
  options?: { delta?: number; count?: number },
): Promise<{ completed: boolean; count: number; targetPerDay: number }> {
  return apiClient.post<{ completed: boolean; count: number; targetPerDay: number }>(
    `/habits/${encodeURIComponent(habitId)}/toggle-log`,
    { dateKey, ...(options ?? {}) },
  );
}

export async function setAllHabitsForDate(
  _db: DbHandle,
  _userId: string,
  _habitIds: string[],
  dateKey: string,
  completed: boolean,
): Promise<void> {
  await apiClient.post('/habits/set-all-for-date', { dateKey, completed });
}

export async function captureHabitsSnapshot(
  _db: DbHandle,
  _userId: string,
): Promise<HabitsSnapshot> {
  const res = await apiClient.get<{ habits: ApiHabitRow[] }>('/habits');
  const habitsList: HabitRecord[] = res.habits.map(
    ({ completedDates: _c, dateCounts: _dc, ...rest }) => ({
      ...rest,
      targetPerDay: Math.max(1, rest.targetPerDay ?? 1),
    }),
  );
  const logs = res.habits.flatMap((h) => {
    const entries = h.dateCounts
      ? Object.entries(h.dateCounts)
      : h.completedDates.map((dk) => [dk, Math.max(1, h.targetPerDay ?? 1)] as const);
    return entries.map(([dateKey, count]) => ({
      id: `${h.id}:${dateKey}`,
      habitId: h.id,
      userId: h.userId,
      dateKey,
      count,
      createdAt: h.updatedAt,
    }));
  });
  return { habits: habitsList, logs };
}

export async function restoreHabitsSnapshot(
  _db: DbHandle,
  _userId: string,
  snapshot: HabitsSnapshot,
): Promise<void> {
  await apiClient.post('/habits/restore-snapshot', snapshot);
}
