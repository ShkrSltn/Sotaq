import type { IconName } from '@/components/app-icon';
import type { KanbanPriority } from '@/features/kanban/types';

export type TodoPriority = KanbanPriority;

export const TODO_LIST_ICONS: readonly IconName[] = [
  'list',
  'home',
  'target',
  'rocket',
  'code',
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

const TODO_LIST_ICON_SET = new Set<string>(TODO_LIST_ICONS);

export function resolveTodoListIcon(value?: string | null): IconName {
  if (value && TODO_LIST_ICON_SET.has(value)) {
    return value as IconName;
  }
  return 'list';
}

export type TodoListRecord = {
  id: string;
  userId: string | null;
  title: string;
  icon: IconName;
  position: number;
  createdAt: string;
};

export type QuickNoteColorKey =
  | 'default'
  | 'amber'
  | 'sage'
  | 'sky'
  | 'violet'
  | 'rose'
  | 'peach'
  | 'slate';

export type QuickNoteColorSpec = {
  key: QuickNoteColorKey;
  label: string;
  swatch: string;
  lightBg: string;
  lightBorder: string;
  darkBg: string;
  darkBorder: string;
};

export const QUICK_NOTE_COLORS: readonly QuickNoteColorSpec[] = [
  {
    key: 'default',
    label: 'Обычный',
    swatch: '#71717A',
    lightBg: '#FFFFFF',
    lightBorder: '#E4E4E7',
    darkBg: '#18181B',
    darkBorder: '#27272A',
  },
  {
    key: 'amber',
    label: 'Янтарь',
    swatch: '#F59E0B',
    lightBg: '#FFFBEB',
    lightBorder: '#FDE68A',
    darkBg: '#261E10',
    darkBorder: '#4A3818',
  },
  {
    key: 'sage',
    label: 'Шалфей',
    swatch: '#10B981',
    lightBg: '#ECFDF5',
    lightBorder: '#A7F3D0',
    darkBg: '#10241D',
    darkBorder: '#1E4638',
  },
  {
    key: 'sky',
    label: 'Небо',
    swatch: '#38BDF8',
    lightBg: '#F0F9FF',
    lightBorder: '#BAE6FD',
    darkBg: '#10202B',
    darkBorder: '#1E3C52',
  },
  {
    key: 'violet',
    label: 'Фиолет',
    swatch: '#8B5CF6',
    lightBg: '#F5F3FF',
    lightBorder: '#DDD6FE',
    darkBg: '#1E1630',
    darkBorder: '#3A2B5E',
  },
  {
    key: 'rose',
    label: 'Роза',
    swatch: '#F43F5E',
    lightBg: '#FFF1F2',
    lightBorder: '#FECDD3',
    darkBg: '#2A141A',
    darkBorder: '#4F2230',
  },
  {
    key: 'peach',
    label: 'Персик',
    swatch: '#FB923C',
    lightBg: '#FFF7ED',
    lightBorder: '#FED7AA',
    darkBg: '#281A10',
    darkBorder: '#4D311C',
  },
  {
    key: 'slate',
    label: 'Графит',
    swatch: '#64748B',
    lightBg: '#F8FAFC',
    lightBorder: '#CBD5E1',
    darkBg: '#181E27',
    darkBorder: '#2F3B4D',
  },
] as const;

export function resolveQuickNoteColor(key?: string | null): QuickNoteColorSpec {
  const found = QUICK_NOTE_COLORS.find((c) => c.key === key);
  return found ?? QUICK_NOTE_COLORS[0];
}

export type TodoItemRecord = {
  id: string;
  userId: string | null;
  listId: string | null;
  title: string;
  notes: string;
  isDone: boolean;
  isPinned: boolean;
  isArchived: boolean;
  color: QuickNoteColorKey;
  priority: TodoPriority;
  dueDate: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type QuickNoteRecord = TodoItemRecord;
export type QuickNoteFolderRecord = TodoListRecord;

export type TodoSmartFilter = 'all' | 'today' | 'upcoming' | 'done';
export type QuickNoteFilter = 'all' | 'pinned' | 'archive';

export type TodoListScope = 'all' | string;
