import { t } from '@/i18n';

export type YearlyGoalType = 'counter' | 'milestones' | 'binary';
export type GoalLinkedModule = 'habits' | 'language' | 'focus' | null;

export type GoalMilestone = {
  id: string;
  label: string;
  done: boolean;
};

export type YearlyPlanRecord = {
  id: string;
  userId: string;
  year: number;
  theme: string;
  createdAt: string;
  updatedAt: string;
};

export type YearlyGoalRecord = {
  id: string;
  year: number;
  title: string;
  type: YearlyGoalType;
  currentValue: number;
  targetValue: number;
  unit: string;
  milestones: GoalMilestone[];
  done: boolean;
  linkedModule: GoalLinkedModule;
  linkedRefId: string | null;
  linkedLabel: string;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type YearlyAntiGoalRecord = {
  id: string;
  year: number;
  rule: string;
  startedAt: string;
  cleanDays: number;
  bestStreakDays: number;
  slipCount: number;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type YearlyCheckinRecord = {
  id: string;
  year: number;
  weekNumber: number;
  dateRange: string;
  rating: number;
  win: string;
  adjustment: string;
  createdAt: string;
  updatedAt: string;
};

export type GoalLinkOptions = {
  habits: { id: string; title: string }[];
  languages: { id: string; name: string; code: string }[];
};

export type YearlyOverviewPayload = {
  plan: YearlyPlanRecord;
  goals: YearlyGoalRecord[];
  antiGoals: YearlyAntiGoalRecord[];
  checkins: YearlyCheckinRecord[];
  linkOptions: GoalLinkOptions;
};

export const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Слил',
  2: 'Слабо',
  3: 'Нормально',
  4: 'Сильно',
  5: 'Топ',
};

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function computeYearTimeMetrics(year: number, now = new Date()) {
  const totalDays = isLeapYear(year) ? 366 : 365;
  const currentYear = now.getFullYear();

  if (year > currentYear) {
    return { totalDays, daysPassed: 0, daysLeft: totalDays, elapsedPercent: 0 };
  }
  if (year < currentYear) {
    return { totalDays, daysPassed: totalDays, daysLeft: 0, elapsedPercent: 100 };
  }

  const startOfYear = new Date(year, 0, 1).getTime();
  const todayStart = new Date(year, now.getMonth(), now.getDate()).getTime();
  const daysPassed = Math.min(totalDays, Math.max(0, Math.floor((todayStart - startOfYear) / 86_400_000)));
  const daysLeft = Math.max(0, totalDays - daysPassed);
  const elapsedPercent = Math.min(100, Math.max(0, Math.round((daysPassed / totalDays) * 100)));

  return { totalDays, daysPassed, daysLeft, elapsedPercent };
}

export function getCurrentWeekInfo(year: number, now = new Date()): {
  weekNumber: number;
  dateRange: string;
} {
  const refDate = year === now.getFullYear() ? now : new Date(year, 0, 4);
  const startOfYear = new Date(refDate.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((refDate.getTime() - startOfYear.getTime()) / 86_400_000) + 1;
  const weekNumber = Math.min(53, Math.max(1, Math.ceil(dayOfYear / 7)));

  const dayOfWeek = (refDate.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const mon = new Date(refDate);
  mon.setDate(refDate.getDate() - dayOfWeek);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);

  const months = [
    t('янв'),
    t('фев'),
    t('мар'),
    t('апр'),
    t('май'),
    t('июн'),
    t('июл'),
    t('авг'),
    t('сен'),
    t('окт'),
    t('ноя'),
    t('дек'),
  ];
  const monStr = `${mon.getDate()} ${months[mon.getMonth()]}`;
  const sunStr = `${sun.getDate()} ${months[sun.getMonth()]}`;
  return { weekNumber, dateRange: `${monStr} – ${sunStr}` };
}

export function computeGoalProgress(goal: YearlyGoalRecord): number {
  if (goal.type === 'binary') return goal.done ? 100 : 0;
  if (goal.type === 'milestones' && goal.milestones.length > 0) {
    const doneCount = goal.milestones.filter((m) => m.done).length;
    return Math.round((doneCount / goal.milestones.length) * 100);
  }
  if (goal.targetValue <= 0) return 0;
  return Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100));
}

export function computeGoalPace(
  goal: YearlyGoalRecord,
  elapsedPercent: number,
): { status: 'ahead' | 'ontrack' | 'behind'; text: string } {
  const pct = computeGoalProgress(goal);
  if (goal.type === 'binary') {
    return goal.done
      ? { status: 'ahead', text: t('Выполнено') }
      : { status: 'ontrack', text: t('В работе') };
  }
  if (elapsedPercent === 0) {
    return pct > 0
      ? { status: 'ahead', text: t('Старт дан') }
      : { status: 'ontrack', text: t('Готово к старту') };
  }
  const diff = pct - elapsedPercent;
  if (diff >= 3) {
    return { status: 'ahead', text: t('С запасом') };
  }
  if (diff >= -6) {
    return { status: 'ontrack', text: t('В графике') };
  }
  if (goal.type === 'counter') {
    const expected = Math.round((goal.targetValue * elapsedPercent) / 100);
    const gap = Math.max(1, expected - goal.currentValue);
    return {
      status: 'behind',
      text: goal.unit
        ? t('Отстаёшь на {gap} {unit}', { gap, unit: goal.unit })
        : t('Отстаёшь на {gap}', { gap }),
    };
  }
  return { status: 'behind', text: t('Нужно ускориться') };
}
