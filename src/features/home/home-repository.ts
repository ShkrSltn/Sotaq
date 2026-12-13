import type { IconName } from '@/components/app-icon';
import type { DbHandle } from '@/db/client';
import { computeHabitStreaks } from '@/features/habits/habits-repository';
import type { HabitWithStats } from '@/features/habits/types';
import type { KanbanPriority } from '@/features/kanban/types';
import { apiClient } from '@/services/api-client';
import { todayKey } from '@/utils/date-key';

export type HomePlanItem = {
  key: string;
  kind: 'todo' | 'kanban_card';
  id: string;
  title: string;
  dueDate: string | null;
  priority: KanbanPriority;
  isDone: boolean;
  isOverdue: boolean;
  subtitle: string;
  projectColor?: string | null;
  projectName?: string | null;
};

export type HomeRecentNote = {
  id: string;
  title: string;
  icon: string;
  isFavorite: boolean;
  updatedAt: string;
};

export type HomeLanguageSummary = {
  languageId: string;
  languageName: string;
  languageCode: string;
  totalWords: number;
  dueReviewCount: number;
  knownCount: number;
  sentenceCount: number;
};

export type HomeKanbanSummary = {
  boardCount: number;
  activeBoardName: string | null;
  activeCardsCount: number;
  dueTodayCount: number;
};

export type HomeCalendarSummary = {
  todayCount: number;
  upcomingWeekCount: number;
  nextTitle: string | null;
};

export type HomeRoadmapSummary = {
  roadmapCount: number;
  activeTitle: string | null;
  metricLabel: string;
  progressPct: number;
  totalNodes: number;
  doneNodes: number;
  nextStepTitle: string | null;
};

export type HomeDashboardData = {
  planItems: HomePlanItem[];
  completedTodayItems: HomePlanItem[];
  overdueCount: number;
  todayCompletedTasks: number;
  todayTotalTasks: number;
  defaultTodoListId: string | null;
  totalActiveTodos: number;
  pinnedQuickNotes?: number;
  nextTodoItem: { id: string; title: string } | null;
  kanbanSummary: HomeKanbanSummary | null;
  calendarSummary: HomeCalendarSummary | null;
  habits: HabitWithStats[];
  recentNotes: HomeRecentNote[];
  totalNotesCount: number;
  languageSummary: HomeLanguageSummary | null;
  roadmapSummary: HomeRoadmapSummary | null;
};

export type HomePermissions = {
  todos: boolean;
  kanban: boolean;
  habits: boolean;
  notes: boolean;
  language: boolean;
  calendar: boolean;
  roadmap: boolean;
};

type RawHomePlanItem = {
  key: string;
  id: string;
  kind: 'todo' | 'kanban';
  title: string;
  isDone: boolean;
  dueDate: string | null;
  isOverdue: boolean;
  metaLabel: string | null;
  accentColor: string | null;
};

type RawHomeResponse = {
  planItems: RawHomePlanItem[];
  completedTodayItems: RawHomePlanItem[];
  overdueCount: number;
  todayCompletedTasks: number;
  todayTotalTasks: number;
  defaultTodoListId: string | null;
  totalActiveTodos?: number;
  nextTodoItem?: { id: string; title: string } | null;
  kanbanSummary?: HomeKanbanSummary | null;
  calendarSummary?: HomeCalendarSummary | null;
  habits: {
    id: string;
    title: string;
    color: string;
    icon: string;
    doneToday: boolean;
    completedDates: string[];
  }[];
  recentNotes: HomeRecentNote[];
  totalNotesCount?: number;
  languageSummary: {
    languageId: string;
    languageName: string;
    languageCode?: string;
    totalWords: number;
    knownCount: number;
    dueReviewCount: number;
    sentenceCount?: number;
  } | null;
  roadmapSummary?: HomeRoadmapSummary | null;
};

function mapPlanItem(raw: RawHomePlanItem): HomePlanItem {
  return {
    key: raw.key,
    kind: raw.kind === 'kanban' ? 'kanban_card' : 'todo',
    id: raw.id,
    title: raw.title,
    dueDate: raw.dueDate,
    priority: 'medium',
    isDone: raw.isDone,
    isOverdue: raw.isOverdue,
    subtitle: raw.metaLabel ?? (raw.kind === 'kanban' ? 'Доска' : 'Задача'),
    projectColor: raw.accentColor,
    projectName: raw.kind === 'kanban' ? raw.metaLabel : null,
  };
}

export async function loadHomeDashboard(
  _db: DbHandle,
  userId: string,
  perms: HomePermissions,
): Promise<HomeDashboardData> {
  const today = todayKey();
  const qs = new URLSearchParams({
    todayKey: today,
    todos: perms.todos ? '1' : '0',
    kanban: perms.kanban ? '1' : '0',
    habits: perms.habits ? '1' : '0',
    notes: perms.notes ? '1' : '0',
    language: perms.language ? '1' : '0',
    calendar: perms.calendar ? '1' : '0',
    roadmap: perms.roadmap ? '1' : '0',
  });

  const raw = await apiClient.get<RawHomeResponse>(`/home?${qs.toString()}`);

  const habits: HabitWithStats[] = raw.habits.map((h, idx) => {
    const completedSet = new Set(h.completedDates);
    const { currentStreak, bestStreak } = computeHabitStreaks(completedSet);
    return {
      id: h.id,
      userId,
      title: h.title,
      description: '',
      color: h.color,
      icon: h.icon as IconName,
      targetPerWeek: 7,
      targetPerDay: 1,
      position: idx,
      archived: false,
      createdAt: '',
      updatedAt: '',
      completedDates: completedSet,
      dateCounts: new Map(h.completedDates.map((dk) => [dk, 1])),
      currentStreak,
      bestStreak,
      totalCompletions: completedSet.size,
      todayCount: h.doneToday ? 1 : 0,
      completedToday: h.doneToday,
    };
  });

  return {
    planItems: raw.planItems.map(mapPlanItem),
    completedTodayItems: raw.completedTodayItems.map(mapPlanItem),
    overdueCount: raw.overdueCount,
    todayCompletedTasks: raw.todayCompletedTasks,
    todayTotalTasks: raw.todayTotalTasks,
    defaultTodoListId: raw.defaultTodoListId,
    totalActiveTodos: raw.totalActiveTodos ?? raw.planItems.length,
    nextTodoItem: raw.nextTodoItem ?? null,
    kanbanSummary: raw.kanbanSummary ?? null,
    calendarSummary: raw.calendarSummary ?? null,
    habits,
    recentNotes: raw.recentNotes,
    totalNotesCount: raw.totalNotesCount ?? raw.recentNotes.length,
    languageSummary: raw.languageSummary
      ? {
          ...raw.languageSummary,
          languageCode: raw.languageSummary.languageCode ?? '',
          sentenceCount: raw.languageSummary.sentenceCount ?? 0,
        }
      : null,
    roadmapSummary: raw.roadmapSummary ?? null,
  };
}
