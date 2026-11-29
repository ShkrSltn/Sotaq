import type { IconName } from '@/components/app-icon';
import { t, tStored } from '@/i18n';

export type KanbanPriority = 'low' | 'medium' | 'high';

export const KANBAN_BOARD_ICONS: readonly IconName[] = [
  'kanban',
  'rocket',
  'target',
  'code',
  'home',
  'bookOpen',
  'coffee',
  'flame',
  'star',
  'leaf',
  'brain',
  'compass',
  'wrench',
  'zap',
  'folder',
  'bookmark',
] as const;

const KANBAN_BOARD_ICON_SET = new Set<string>(KANBAN_BOARD_ICONS);

export function resolveBoardIcon(value?: string | null): IconName {
  if (value && KANBAN_BOARD_ICON_SET.has(value)) {
    return value as IconName;
  }
  return 'kanban';
}

export type KanbanBoardRecord = {
  id: string;
  userId: string | null;
  title: string;
  icon: IconName;
  accentColor?: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

/** Warm, cozy ambient tint presets for distinguishing Kanban boards at a glance. */
export const KANBAN_BOARD_WARM_ACCENTS: readonly { label: string; color: string | null }[] = [
  { label: 'Без оттенка', color: null },
  { label: 'Янтарь', color: '#E59A3C' },
  { label: 'Терракота', color: '#D96B4F' },
  { label: 'Мёд', color: '#D4A359' },
  { label: 'Коралл', color: '#E07A7A' },
  { label: 'Олива', color: '#84A96A' },
  { label: 'Корица', color: '#B07D62' },
  { label: 'Слива', color: '#B288C0' },
  { label: 'Шалфей', color: '#4EA8A2' },
] as const;

export type KanbanColumnRecord = {
  id: string;
  boardId: string;
  title: string;
  accent: string;
  position: number;
  isDoneColumn: boolean;
  createdAt: string;
};

export type KanbanSubtaskRecord = {
  id: string;
  cardId: string;
  title: string;
  isDone: boolean;
  position: number;
};

export type KanbanBoardColorRecord = {
  id: string;
  boardId: string;
  name: string;
  color: string;
  position: number;
  createdAt: string;
};

export type KanbanBoardColorDraft = {
  id?: string;
  name: string;
  color: string;
};

export type KanbanCardRecord = {
  id: string;
  boardId: string;
  columnId: string;
  title: string;
  description: string;
  priority: KanbanPriority;
  dueDate: string | null;
  completedAt: string | null;
  colorId: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  subtasks: KanbanSubtaskRecord[];
};

export type KanbanBoardData = {
  board: KanbanBoardRecord;
  columns: KanbanColumnRecord[];
  cards: KanbanCardRecord[];
  colors: KanbanBoardColorRecord[];
};

export const PRIORITY_META: Record<
  KanbanPriority,
  { label: string; shortLabel: string; dotColor: string }
> = {
  high: { label: 'Высокий', shortLabel: 'Высокий', dotColor: '#D9483B' },
  medium: { label: 'Обычный', shortLabel: 'Обычный', dotColor: '#8B909A' },
  low: { label: 'Низкий', shortLabel: 'Низкий', dotColor: '#2E8B57' },
};

export const COLUMN_ACCENTS = [
  '#6B7280',
  '#3B82F6',
  '#E69F00',
  '#1E8E5A',
  '#8B5CF6',
  '#D9483B',
] as const;

export const BOARD_COLOR_PALETTE = [
  '#4ADE80', // Green
  '#60A5FA', // Sky Blue
  '#2DD4BF', // Teal
  '#FBBF24', // Amber / Peach
  '#A78BFA', // Violet
  '#F472B6', // Pink
  '#F87171', // Coral Red
  '#A3E635', // Lime
  '#818CF8', // Indigo
  '#94A3B8', // Slate
] as const;

export const DEFAULT_BOARD_COLOR_PRESETS: readonly { name: string; color: string }[] = [
  { name: 'Проект 1', color: '#4ADE80' },
  { name: 'Проект 2', color: '#60A5FA' },
  { name: 'Проект 3', color: '#2DD4BF' },
  { name: 'Другое', color: '#FBBF24' },
];

export function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  if (full.length !== 6) {
    return `rgba(128, 128, 128, ${alpha})`;
  }
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(128, 128, 128, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getBoardColorDisplayName(item: Pick<KanbanBoardColorRecord, 'name'>): string {
  const trimmed = item.name.trim();
  return trimmed.length > 0 ? tStored(trimmed) : t('Без названия');
}

export function formatCompletedTimeOnly(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getCompletedDateKey(iso: string | null, fallbackIso: string): string {
  const raw = iso ?? fallbackIso;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return addDaysDateKey(0);
  }
  return toDateKey(date);
}

export function formatDoneGroupHeading(dateKey: string): string {
  const today = addDaysDateKey(0);
  const yesterday = addDaysDateKey(-1);
  if (dateKey === today) {
    return t('Сегодня');
  }
  if (dateKey === yesterday) {
    return t('Вчера');
  }
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return dateKey;
  }
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekdays = [
    t('Воскресенье'),
    t('Понедельник'),
    t('Вторник'),
    t('Среда'),
    t('Четверг'),
    t('Пятница'),
    t('Суббота'),
  ];
  const months = [
    t('января'),
    t('февраля'),
    t('марта'),
    t('апреля'),
    t('мая'),
    t('июня'),
    t('июля'),
    t('августа'),
    t('сентября'),
    t('октября'),
    t('ноября'),
    t('декабря'),
  ];
  const currentYear = new Date().getFullYear();
  const base = `${weekdays[date.getDay()]}, ${date.getDate()} ${months[date.getMonth()]}`;
  return date.getFullYear() !== currentYear ? `${base} ${date.getFullYear()}` : base;
}

export function formatCompletedAtLabel(iso: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const timePart = `${hh}:${mm}`;

  const dateKey = toDateKey(date);
  const today = addDaysDateKey(0);
  const yesterday = addDaysDateKey(-1);

  if (dateKey === today) {
    return t('Сегодня, {time}', { time: timePart });
  }
  if (dateKey === yesterday) {
    return t('Вчера, {time}', { time: timePart });
  }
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
  return `${date.getDate()} ${months[date.getMonth()]}, ${timePart}`;
}

export function formatDueDateLabel(dueDate: string | null): {
  text: string;
  isOverdue: boolean;
  isToday: boolean;
} | null {
  if (!dueDate) {
    return null;
  }

  const today = new Date();
  const todayKey = toDateKey(today);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowKey = toDateKey(tomorrow);

  if (dueDate === todayKey) {
    return { text: t('Сегодня'), isOverdue: false, isToday: true };
  }
  if (dueDate === tomorrowKey) {
    return { text: t('Завтра'), isOverdue: false, isToday: false };
  }

  const parts = dueDate.split('-');
  if (parts.length !== 3) {
    return { text: dueDate, isOverdue: false, isToday: false };
  }

  const monthNames = [
    'янв',
    'фев',
    'мар',
    'апр',
    'май',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
  ];
  const monthIdx = Number(parts[1]) - 1;
  const dayNum = Number(parts[2]);
  const text =
    monthIdx >= 0 && monthIdx < 12 && !Number.isNaN(dayNum)
      ? `${dayNum} ${t(monthNames[monthIdx])}`
      : dueDate;

  return {
    text,
    isOverdue: dueDate < todayKey,
    isToday: false,
  };
}

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysDateKey(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}
