import type { IconName } from '@/components/app-icon';
import { t, useLocale } from '@/i18n';

export type HabitRecord = {
  id: string;
  userId: string;
  title: string;
  description: string;
  color: string;
  icon: IconName;
  targetPerWeek: number;
  targetPerDay: number;
  position: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type HabitWithStats = HabitRecord & {
  completedDates: Set<string>;
  dateCounts: Map<string, number>;
  currentStreak: number;
  bestStreak: number;
  todayCount: number;
  completedToday: boolean;
};

export type HabitLogEntry = {
  id: string;
  habitId: string;
  dateKey: string;
  count?: number;
  createdAt: string;
};

export type HabitsSnapshot = {
  habits: HabitRecord[];
  logs: HabitLogEntry[];
};

export type HabitYearStats = {
  markedDays: number;
  totalDaysInYear: number;
  yearPercent: number;
  currentStreak: number;
  bestStreak: number;
};

export const HABIT_COLORS = [
  '#3B82F6',
  '#34C759',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
] as const;

export const HABIT_ICONS: readonly IconName[] = [
  'flame',
  'checkCircle',
  'star',
  'sun',
  'study',
  'language',
  'timer',
  'sparkles',
];

export type HabitMapStyle = 'voronoi' | 'crystal' | 'grid';

export const HABIT_MAP_STYLES: readonly {
  key: HabitMapStyle;
  label: string;
  subtitle: string;
  icon: IconName;
}[] = [
  { key: 'voronoi', label: 'Вороной', subtitle: 'Органическая мозаика', icon: 'sparkles' },
  { key: 'crystal', label: 'Кристалл', subtitle: 'Острые грани-самоцветы', icon: 'zap' },
  { key: 'grid', label: 'Сетка', subtitle: 'Календарная тепловая сетка', icon: 'calendarDays' },
] as const;

export const MONTH_NAMES_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;
