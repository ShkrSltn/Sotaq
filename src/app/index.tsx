import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { FadeIn as ContentFade, ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { useFocus } from '@/features/focus/focus-context';
import { formatClock, formatDurationCompact } from '@/features/focus/types';
import { toggleHabitLog } from '@/features/habits/habits-repository';
import {
  type HomeDashboardData,
  type HomePlanItem,
  loadHomeDashboard,
} from '@/features/home/home-repository';
import { hexWithAlpha } from '@/features/kanban/types';
import { createNotePage } from '@/features/notes/notes-repository';
import { resolveNotePageIcon } from '@/features/notes/types';
import { getActiveFeatures } from '@/features/registry';
import { createTodo, deleteTodo, toggleTodoDone } from '@/features/todos/todos-repository';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';
import { formatDateKeyRu, todayKey } from '@/utils/date-key';
import { t, tStored, useLocale } from '@/i18n';

const WEEKDAYS_FULL_RU = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
] as const;

function getGreetingByHour(hour: number): string {

  if (hour >= 5 && hour < 12) return t('Доброе утро');
  if (hour >= 12 && hour < 18) return t('Добрый день');
  if (hour >= 18 && hour < 23) return t('Добрый вечер');
  return t('Доброй ночи');
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (diffMin < 1) return t('только что');
  if (diffMin < 60) return t('{n} мин', { n: diffMin });
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return t('{n} ч', { n: diffH });
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return t('вчера');
  return t('{n} дн.', { n: diffD });
}

const EMPTY_DASHBOARD: HomeDashboardData = {
  planItems: [],
  completedTodayItems: [],
  overdueCount: 0,
  todayCompletedTasks: 0,
  todayTotalTasks: 0,
  defaultTodoListId: null,
  habits: [],
  recentNotes: [],
  languageSummary: null,
};

export default function HomeScreen() {
  useLocale();

  const db = useDatabase();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const { user, canAccess, orderedControllableKeys } = useAuth();
  const focus = useFocus();
  const toast = useToast();

  const userId = user?.id ?? '';
  const [data, setData] = useState<HomeDashboardData>(EMPTY_DASHBOARD);
  const [homeReady, setHomeReady] = useState(false);
  const [quickTask, setQuickTask] = useState('');
  const [submittingTask, setSubmittingTask] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const canTodos = canAccess('todos');
  const canKanban = canAccess('kanban');
  const canHabits = canAccess('habits');
  const canFocus = canAccess('focus');
  const canNotes = canAccess('notes');
  const canLanguage = canAccess('language');
  const canCalendar = canAccess('calendar');

  const refreshHome = useCallback(async () => {
    if (!userId) {
      setData(EMPTY_DASHBOARD);
      setHomeReady(true);
      return;
    }
    const next = await loadHomeDashboard(db, userId, {
      todos: canTodos,
      kanban: canKanban,
      habits: canHabits,
      notes: canNotes,
      language: canLanguage,
    });
    setData(next);
    setHomeReady(true);
  }, [db, userId, canTodos, canKanban, canHabits, canNotes, canLanguage]);

  useFocusEffect(
    useCallback(() => {
      refreshHome();
      focus.refreshStats();
    }, [refreshHome, focus]),
  );

  async function handleQuickAddTask() {
    const trimmed = quickTask.trim();
    if (!trimmed || !userId || !canTodos || submittingTask) {
      return;
    }
    setSubmittingTask(true);
    try {
      setQuickTask('');
      const createdId = await createTodo(db, userId, {
        title: trimmed,
        listId: data.defaultTodoListId,
        dueDate: todayKey(),
        priority: 'medium',
      });
      await refreshHome();
      toast.show({
        title: t('Добавлено в план на сегодня'),
        description: trimmed,
        tone: 'success',
        action: {
          label: t('Отменить'),
          onPress: async () => {
            await deleteTodo(db, createdId);
            await refreshHome();
          },
        },
      });
    } finally {
      setSubmittingTask(false);
    }
  }

  async function handleQuickCreateNote() {
    if (!userId || !canNotes) {
      return;
    }
    await createNotePage(db, userId, { title: '', icon: 'notes' });
    toast.show({
      title: t('Создана новая заметка'),
      tone: 'info',
      icon: 'notes',
    });
    router.navigate('/notes' as never);
  }

  async function handleTogglePlanItem(item: HomePlanItem) {
    if (item.kind !== 'todo') {
      router.navigate('/board' as never);
      return;
    }
    const nextDone = !item.isDone;
    await toggleTodoDone(db, item.id, nextDone);
    await refreshHome();

    toast.show({
      title: nextDone ? t('Задача выполнена') : t('Возвращена в план'),
      description: nextDone
        ? t('«{title}» — в «Выполнено сегодня»', { title: item.title })
        : t('«{title}» снова активна', { title: item.title }),
      tone: nextDone ? 'success' : 'undo',
      action: {
        label: t('Отменить'),
        onPress: async () => {
          await toggleTodoDone(db, item.id, !nextDone);
          await refreshHome();
        },
      },
    });
  }

  function handleFocusPlanItem(item: HomePlanItem) {
    const isSameTask = focus.linkedTarget?.id === item.id;
    if (isSameTask && focus.isRunning) {
      focus.pause();
      toast.show({
        title: t('Фокус на паузе'),
        description: item.title,
        tone: 'info',
        icon: 'pause',
        durationMs: 2200,
      });
      return;
    }

    if (!isSameTask) {
      focus.linkTarget({
        type: item.kind === 'kanban_card' ? 'kanban_card' : 'todo',
        id: item.id,
        title: item.title,
        subtitle: item.subtitle,
      });
    }
    if (focus.mode !== 'focus') {
      focus.setMode('focus');
    }
    if (!focus.isRunning) {
      focus.start();
    }
    toast.show({
      title: t('Фокус запущен'),
      description: item.title,
      tone: 'info',
      icon: 'timer',
      action: {
        label: t('Открыть'),
        onPress: () => router.navigate('/focus' as never),
      },
    });
  }

  async function handleToggleHabitToday(habitId: string) {
    if (!userId) {
      return;
    }
    const target = data.habits.find((h) => h.id === habitId);
    const wasDone = target?.completedToday ?? false;
    await toggleHabitLog(db, userId, habitId, todayKey());
    await refreshHome();

    if (target) {
      toast.show({
        title: wasDone ? t('Отметка привычки снята') : t('Привычка выполнена'),
        description: target.title,
        tone: wasDone ? 'undo' : 'success',
        icon: wasDone ? 'undo' : 'flame',
        action: {
          label: t('Отменить'),
          onPress: async () => {
            await toggleHabitLog(db, userId, habitId, todayKey());
            await refreshHome();
          },
        },
      });
    }
  }

  const now = new Date();
  const greeting = getGreetingByHour(now.getHours());
  const dateLabel = `${t(WEEKDAYS_FULL_RU[now.getDay()])}, ${formatDateKeyRu(todayKey())}`;

  const habitsDoneCount = data.habits.filter((h) => h.completedToday).length;
  const habitsTotal = data.habits.length;
  const overdueItems = data.planItems.filter((item) => item.isOverdue);
  const activeTodayItems = data.planItems.filter((item) => !item.isOverdue);

  const taskProgressPct =
    data.todayTotalTasks > 0
      ? Math.round((data.todayCompletedTasks / data.todayTotalTasks) * 100)
      : 0;
  const habitsProgressPct =
    habitsTotal > 0 ? Math.round((habitsDoneCount / habitsTotal) * 100) : 0;

  // Overall Day Pulse % across active signals (tasks, habits, focus)
  const dayScores: number[] = [];
  if (data.todayTotalTasks > 0) {
    dayScores.push(data.todayCompletedTasks / data.todayTotalTasks);
  }
  if (habitsTotal > 0) {
    dayScores.push(habitsDoneCount / habitsTotal);
  }
  if (canFocus && focus.analytics.dailyGoalMinutes > 0) {
    dayScores.push(Math.min(1, focus.analytics.todayGoalProgress / 100));
  }
  const dayPulsePct =
    dayScores.length > 0
      ? Math.round((dayScores.reduce((acc, s) => acc + s, 0) / dayScores.length) * 100)
      : 0;

  // Day Pulse ring geometry
  const pulseSize = 44;
  const pulseStroke = 4;
  const pulseRadius = (pulseSize - pulseStroke) / 2;
  const pulseCirc = 2 * Math.PI * pulseRadius;
  const pulseOffset = pulseCirc * (1 - dayPulsePct / 100);

  // Focus mini ring geometry
  const focusRingSize = 54;
  const focusRingStroke = 5;
  const focusRingRadius = (focusRingSize - focusRingStroke) / 2;
  const focusRingCirc = 2 * Math.PI * focusRingRadius;
  const focusProgress =
    focus.totalSeconds > 0
      ? Math.max(0, Math.min(1, (focus.totalSeconds - focus.secondsLeft) / focus.totalSeconds))
      : 0;
  const focusDashOffset = focusRingCirc * (1 - focusProgress);
  const focusRingColor =
    focus.mode === 'short_break'
      ? colors.info
      : focus.mode === 'long_break'
        ? colors.modules.kanban
        : focus.analytics.state === 'broken'
          ? colors.danger
          : focus.analytics.state === 'drifting'
            ? colors.warning
            : colors.modules.focus;

  const quickNavOrder = new Map<string, number>();
  orderedControllableKeys.forEach((k, i) => quickNavOrder.set(k, i));
  quickNavOrder.set('admin', 999);

  const quickNavModules = getActiveFeatures()
    .filter((item) => item.key !== 'home' && canAccess(item.key))
    .sort((a, b) => (quickNavOrder.get(a.key) ?? 500) - (quickNavOrder.get(b.key) ?? 500));

  function renderPlanRow(item: HomePlanItem, idx: number, isCompletedRow = false) {
    const isLinkedToFocus = focus.linkedTarget?.id === item.id;
    return (
      <View
        key={item.key}
        style={[
          styles.planRow,
          idx > 0
            ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }
            : null,
        ]}>
        <RipplePressable
          onPress={() => handleTogglePlanItem(item)}
          style={styles.planRowMain}>
          {item.kind === 'todo' ? (
            <View
              style={[
                styles.todoCheckbox,
                isCompletedRow
                  ? { backgroundColor: colors.success, borderColor: colors.success }
                  : { borderColor: item.isOverdue ? colors.danger : colors.muted },
              ]}>
              {isCompletedRow ? (
                <AppIcon name="check" size={11} color="#FFFFFF" strokeWidth={2.6} />
              ) : null}
            </View>
          ) : (
            <View
              style={[
                styles.kanbanTagIcon,
                {
                  backgroundColor: item.projectColor
                    ? hexWithAlpha(item.projectColor, 0.2)
                    : colors.surfaceSubtle,
                },
              ]}>
              <AppIcon
                name="kanban"
                size={12}
                color={item.projectColor ?? colors.muted}
              />
            </View>
          )}

          <View style={styles.planRowTexts}>
            <Text
              style={[
                styles.planRowTitle,
                { color: isCompletedRow ? colors.muted : colors.text },
                isCompletedRow ? styles.planRowTitleDone : null,
              ]}
              numberOfLines={1}>
              {item.title}
            </Text>
            <View style={styles.planRowMeta}>
              {item.projectColor && item.projectName ? (
                <View
                  style={[
                    styles.projectBadge,
                    { backgroundColor: hexWithAlpha(item.projectColor, 0.18) },
                  ]}>
                  <View
                    style={[styles.priorityDot, { backgroundColor: item.projectColor }]}
                  />
                  <Text style={[styles.projectBadgeText, { color: colors.text }]}>
                    {item.projectName ? tStored(item.projectName) : null}
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.planRowSub, { color: colors.muted }]} numberOfLines={1}>
                {t(item.subtitle)}
              </Text>
              {item.isOverdue && item.dueDate ? (
                <Text style={[styles.overdueDateTag, { color: colors.danger }]}>
                  · {formatDateKeyRu(item.dueDate)}
                </Text>
              ) : null}
            </View>
          </View>
        </RipplePressable>

        {!isCompletedRow && canFocus ? (
          <RipplePressable
            accessibilityLabel={t('Запустить фокус на «{title}»', { title: item.title })}
            onPress={() => handleFocusPlanItem(item)}
            style={StyleSheet.flatten([
              styles.rowFocusBtn,
              {
                backgroundColor: isLinkedToFocus ? colors.accent : colors.surfaceSubtle,
              },
            ])}>
            <AppIcon
              name={isLinkedToFocus && focus.isRunning ? 'pause' : 'play'}
              size={11}
              color={isLinkedToFocus ? colors.accentText : colors.muted}
            />
          </RipplePressable>
        ) : null}
      </View>
    );
  }

  // --- Primary Cards ---
  const todayPlanCard =
    canTodos || canKanban ? (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
        <View style={[styles.cardHeader, { borderBottomColor: colors.line }]}>
          <RipplePressable
            onPress={() => router.navigate((canCalendar ? '/calendar' : '/todos') as never)}
            style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.cardHeaderIcon,
                { backgroundColor: withAlpha(colors.modules.todos, colors.isDark ? 0.16 : 0.12) },
              ]}>
              <AppIcon name="todos" size="xs" color={colors.modules.todos} />
            </View>
            <View style={styles.cardHeaderTitles}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t('План на сегодня')}</Text>
              <Text style={[styles.cardCaption, { color: colors.muted }]}>
                {data.todayTotalTasks > 0
                  ? t('{done} из {total} выполнено', {
                      done: data.todayCompletedTasks,
                      total: data.todayTotalTasks,
                    })
                  : t('Список пуст')}
              </Text>
            </View>
          </RipplePressable>

          <View style={styles.cardHeaderRight}>
            {data.overdueCount > 0 ? (
              <View style={[styles.overduePill, { backgroundColor: colors.dangerBg }]}>
                <Text style={[styles.overduePillText, { color: colors.danger }]}>
                  {t('Просрочено: {n}', { n: data.overdueCount })}
                </Text>
              </View>
            ) : null}

            <RipplePressable
              onPress={() => router.navigate((canTodos ? '/todos' : '/board') as never)}
              style={styles.cardActionLink}>
              <Text style={[styles.cardActionText, { color: colors.muted }]}>{t('Все')}</Text>
              <AppIcon name="arrowRight" size="xs" color={colors.muted} />
            </RipplePressable>
          </View>
        </View>

        {data.todayTotalTasks > 0 ? (
          <View style={[styles.cardProgressTrack, { backgroundColor: colors.surfaceSubtle }]}>
            <View
              style={[
                styles.cardProgressFill,
                {
                  width: `${taskProgressPct}%`,
                  backgroundColor: taskProgressPct === 100 ? colors.success : colors.accent,
                },
              ]}
            />
          </View>
        ) : null}

        <View style={styles.cardBody}>
          {data.planItems.length === 0 ? (
            <View style={[styles.emptyBox, { backgroundColor: colors.surfaceSubtle }]}>
              <AppIcon name="checkCircle" size="md" color={colors.success} />
              <Text style={[styles.emptyBoxTitle, { color: colors.text }]}>
                {data.completedTodayItems.length > 0
                  ? t('Все задачи на сегодня выполнены')
                  : t('На сегодня всё чисто')}
              </Text>
              <Text style={[styles.emptyBoxSub, { color: colors.muted }]}>
                {data.completedTodayItems.length > 0
                  ? t('Можно развернуть список выполненных ниже или добавить новую задачу')
                  : t('Добавь задачу в поле выше или запланируй дела в календаре')}
              </Text>
            </View>
          ) : (
            <View style={styles.planSections}>
              {overdueItems.length > 0 ? (
                <View style={styles.planSubgroup}>
                  <Text style={[styles.subgroupLabel, { color: colors.danger }]}>
                    {t('ПРОСРОЧЕНО ({n})', { n: overdueItems.length })}
                  </Text>
                  <View
                    style={[
                      styles.planListBox,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    {overdueItems.map((item, idx) => renderPlanRow(item, idx, false))}
                  </View>
                </View>
              ) : null}

              {activeTodayItems.length > 0 ? (
                <View style={styles.planSubgroup}>
                  {overdueItems.length > 0 ? (
                    <Text style={[styles.subgroupLabel, { color: colors.muted }]}>
                      {t('СЕГОДНЯ ({n})', { n: activeTodayItems.length })}
                    </Text>
                  ) : null}
                  <View
                    style={[
                      styles.planListBox,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    {activeTodayItems.map((item, idx) => renderPlanRow(item, idx, false))}
                  </View>
                </View>
              ) : null}
            </View>
          )}

          {/* Collapsible Completed Today Section */}
          {data.completedTodayItems.length > 0 ? (
            <View style={[styles.completedSection, { borderTopColor: colors.line }]}>
              <RipplePressable
                onPress={() => setShowCompleted((prev) => !prev)}
                style={styles.completedToggleRow}>
                <View style={styles.completedToggleLeft}>
                  <AppIcon name="checkCircle" size="xs" color={colors.success} />
                  <Text style={[styles.completedToggleText, { color: colors.muted }]}>
                    {t('Выполнено сегодня ({n})', { n: data.completedTodayItems.length })}
                  </Text>
                </View>
                <AppIcon
                  name={showCompleted ? 'chevronUp' : 'chevronDown'}
                  size="xs"
                  color={colors.muted}
                />
              </RipplePressable>

              {showCompleted ? (
                <View
                  style={[
                    styles.planListBox,
                    styles.completedListBox,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                  ]}>
                  {data.completedTodayItems.map((item, idx) => renderPlanRow(item, idx, true))}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    ) : null;

  const habitsCard = canHabits ? (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}>
      <View style={[styles.cardHeader, { borderBottomColor: colors.line }]}>
        <RipplePressable
          onPress={() => router.navigate('/habits' as never)}
          style={styles.cardHeaderLeft}>
          <View
            style={[
              styles.cardHeaderIcon,
              { backgroundColor: withAlpha(colors.modules.habits, colors.isDark ? 0.16 : 0.12) },
            ]}>
            <AppIcon name="flame" size="xs" color={colors.modules.habits} />
          </View>
          <View style={styles.cardHeaderTitles}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{t('Привычки на сегодня')}</Text>
            <Text style={[styles.cardCaption, { color: colors.muted }]}>
              {habitsTotal > 0
                ? t('{done} из {total} отмечено', { done: habitsDoneCount, total: habitsTotal })
                : t('Не настроены')}
            </Text>
          </View>
        </RipplePressable>

        <RipplePressable
          onPress={() => router.navigate('/habits' as never)}
          style={styles.cardActionLink}>
          <Text style={[styles.cardActionText, { color: colors.muted }]}>{t('Карта')}</Text>
          <AppIcon name="arrowRight" size="xs" color={colors.muted} />
        </RipplePressable>
      </View>

      {habitsTotal > 0 ? (
        <View style={[styles.cardProgressTrack, { backgroundColor: colors.surfaceSubtle }]}>
          <View
            style={[
              styles.cardProgressFill,
              {
                width: `${habitsProgressPct}%`,
                backgroundColor: habitsProgressPct === 100 ? colors.success : colors.warning,
              },
            ]}
          />
        </View>
      ) : null}

      <View style={styles.cardBody}>
        {habitsTotal === 0 ? (
          <RipplePressable
            onPress={() => router.navigate('/habits' as never)}
            style={StyleSheet.flatten([
              styles.emptyInlineBtn,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ])}>
            <AppIcon name="plus" size="xs" color={colors.text} />
            <Text style={[styles.emptyInlineText, { color: colors.text }]}>{t('Добавить первую привычку')}</Text>
          </RipplePressable>
        ) : (
          <View style={styles.habitsWrap}>
            {data.habits.map((habit) => {
              const done = habit.completedToday;
              return (
                <RipplePressable
                  key={habit.id}
                  onPress={() => handleToggleHabitToday(habit.id)}
                  style={StyleSheet.flatten([
                    styles.habitChip,
                    {
                      backgroundColor: done ? `${habit.color}1F` : colors.surfaceSubtle,
                      borderColor: done ? `${habit.color}70` : colors.line,
                    },
                  ])}>
                  <View
                    style={[
                      styles.habitCheck,
                      {
                        backgroundColor: done ? habit.color : 'transparent',
                        borderColor: done ? habit.color : colors.muted,
                      },
                    ]}>
                    {done ? (
                      <AppIcon name="check" size={10} color="#FFFFFF" strokeWidth={2.6} />
                    ) : null}
                  </View>
                  <Text
                    style={[styles.habitChipTitle, { color: colors.text }]}
                    numberOfLines={1}>
                    {habit.title}
                  </Text>
                  {habit.currentStreak > 0 ? (
                    <Text style={[styles.habitStreakNum, { color: colors.muted }]}>
                      {t('{n}д', { n: habit.currentStreak })}
                    </Text>
                  ) : null}
                </RipplePressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  ) : null;

  const focusCard = canFocus ? (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}>
      <View style={[styles.cardHeader, { borderBottomColor: colors.line }]}>
        <RipplePressable
          onPress={() => router.navigate('/focus' as never)}
          style={styles.cardHeaderLeft}>
          <View
            style={[
              styles.cardHeaderIcon,
              { backgroundColor: withAlpha(colors.modules.focus, colors.isDark ? 0.16 : 0.12) },
            ]}>
            <AppIcon name="timer" size="xs" color={colors.modules.focus} />
          </View>
          <View style={styles.cardHeaderTitles}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{t('Фокус')}</Text>
            <Text style={[styles.cardCaption, { color: colors.muted }]}>
              {t('{done} из {total}', {
                done: formatDurationCompact(focus.analytics.todayCompletedMinutes),
                total: formatDurationCompact(focus.analytics.dailyGoalMinutes),
              })}
            </Text>
          </View>
        </RipplePressable>

        <RipplePressable
          onPress={() => router.navigate('/focus' as never)}
          style={styles.cardActionLink}>
          <Text style={[styles.cardActionText, { color: colors.muted }]}>{t('Таймер')}</Text>
          <AppIcon name="arrowRight" size="xs" color={colors.muted} />
        </RipplePressable>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.focusBody}>
          <View style={{ width: focusRingSize, height: focusRingSize, position: 'relative' }}>
            <Svg
              width={focusRingSize}
              height={focusRingSize}
              style={{ transform: [{ rotate: '-90deg' }] }}>
              <Circle
                cx={focusRingSize / 2}
                cy={focusRingSize / 2}
                r={focusRingRadius}
                stroke={colors.surfaceSubtle}
                strokeWidth={focusRingStroke}
                fill="none"
              />
              <Circle
                cx={focusRingSize / 2}
                cy={focusRingSize / 2}
                r={focusRingRadius}
                stroke={focusRingColor}
                strokeWidth={focusRingStroke}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${focusRingCirc} ${focusRingCirc}`}
                strokeDashoffset={focusDashOffset}
              />
            </Svg>
            <View style={styles.focusRingCenter} pointerEvents="none">
              <Text style={[styles.focusRingPct, { color: colors.text }]}>
                {focus.analytics.disciplineScore}
              </Text>
            </View>
          </View>

          <View style={styles.focusClockCol}>
            <Text style={[styles.focusClockText, { color: colors.text }]}>
              {formatClock(focus.secondsLeft)}
            </Text>
            {focus.linkedTarget ? (
              <Text style={[styles.focusSubMeta, { color: colors.muted }]} numberOfLines={1}>
                {focus.linkedTarget.title}
              </Text>
            ) : (
              <View style={styles.inlineIconMeta}>
                <AppIcon name={focus.analytics.stateMeta.icon} size={12} color={colors.muted} />
                <Text style={[styles.focusSubMeta, { color: colors.muted }]} numberOfLines={1}>
                  {t(focus.analytics.stateMeta.label)}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.focusControlsRow}>
            {focus.isRunning || focus.secondsLeft < focus.totalSeconds ? (
              <RipplePressable
                accessibilityLabel={t('Остановить и сбросить таймер')}
                onPress={() => focus.reset()}
                style={StyleSheet.flatten([
                  styles.focusResetCircle,
                  { backgroundColor: colors.surfaceSubtle },
                ])}>
                <AppIcon name="reset" size="xs" color={colors.muted} />
              </RipplePressable>
            ) : null}
            <RipplePressable
              accessibilityLabel={focus.isRunning ? t('Пауза') : t('Старт')}
              onPress={() => {
                const starting = !focus.isRunning;
                focus.toggle();
                toast.show({
                  title: starting ? t('Таймер запущен') : t('Таймер на паузе'),
                  description: focus.linkedTarget?.title,
                  tone: 'info',
                  icon: 'timer',
                  durationMs: 2200,
                });
              }}
              style={StyleSheet.flatten([
                styles.focusPlayCircle,
                { backgroundColor: colors.accent },
              ])}>
              <AppIcon
                name={focus.isRunning ? 'pause' : 'play'}
                size="sm"
                color={colors.accentText}
              />
            </RipplePressable>
          </View>
        </View>
      </View>
    </View>
  ) : null;

  const languageCard =
    canLanguage && data.languageSummary ? (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
        <View style={[styles.cardHeader, { borderBottomColor: colors.line }]}>
          <RipplePressable
            onPress={() => router.navigate('/language' as never)}
            style={styles.cardHeaderLeft}>
            <View
              style={[
                styles.cardHeaderIcon,
                { backgroundColor: withAlpha(colors.modules.language, colors.isDark ? 0.16 : 0.12) },
              ]}>
              <AppIcon name="language" size="xs" color={colors.modules.language} />
            </View>
            <View style={styles.cardHeaderTitles}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {tStored(data.languageSummary.languageName)}
              </Text>
              <Text style={[styles.cardCaption, { color: colors.muted }]}>
                {t('{n} слов в словаре', { n: data.languageSummary.totalWords })}
              </Text>
            </View>
          </RipplePressable>

          <RipplePressable
            onPress={() => router.navigate('/language' as never)}
            style={styles.cardActionLink}>
            <Text style={[styles.cardActionText, { color: colors.muted }]}>{t('Словарь')}</Text>
            <AppIcon name="arrowRight" size="xs" color={colors.muted} />
          </RipplePressable>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.langRow}>
            <View style={styles.langStats}>
              <Text style={[styles.langBigNum, { color: colors.text }]}>
                {data.languageSummary.dueReviewCount > 0
                  ? t('{n} к повторению', { n: data.languageSummary.dueReviewCount })
                  : t('Всё повторено')}
              </Text>
              <Text style={[styles.langSub, { color: colors.muted }]}>
                {t('Выучено: {known} из {total}', {
                  known: data.languageSummary.knownCount,
                  total: data.languageSummary.totalWords,
                })}
              </Text>
            </View>

            <RipplePressable
              onPress={() => router.navigate('/language' as never)}
              style={StyleSheet.flatten([
                styles.langCtaBtn,
                {
                  backgroundColor:
                    data.languageSummary.dueReviewCount > 0
                      ? colors.accent
                      : colors.surfaceSubtle,
                },
              ])}>
              <AppIcon
                name="study"
                size="xs"
                color={
                  data.languageSummary.dueReviewCount > 0 ? colors.accentText : colors.text
                }
              />
              <Text
                style={[
                  styles.langCtaText,
                  {
                    color:
                      data.languageSummary.dueReviewCount > 0
                        ? colors.accentText
                        : colors.text,
                  },
                ]}>
                {data.languageSummary.dueReviewCount > 0 ? t('Учить') : t('Открыть')}
              </Text>
            </RipplePressable>
          </View>
        </View>
      </View>
    ) : null;

  const notesCard = canNotes ? (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}>
      <View style={[styles.cardHeader, { borderBottomColor: colors.line }]}>
        <RipplePressable
          onPress={() => router.navigate('/notes' as never)}
          style={styles.cardHeaderLeft}>
          <View
            style={[
              styles.cardHeaderIcon,
              { backgroundColor: withAlpha(colors.modules.notes, colors.isDark ? 0.16 : 0.12) },
            ]}>
            <AppIcon name="notes" size="xs" color={colors.modules.notes} />
          </View>
          <View style={styles.cardHeaderTitles}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{t('Заметки')}</Text>
            <Text style={[styles.cardCaption, { color: colors.muted }]}>{t('Недавние страницы')}</Text>
          </View>
        </RipplePressable>

        <RipplePressable
          accessibilityLabel={t('Новая заметка')}
          onPress={handleQuickCreateNote}
          style={StyleSheet.flatten([
            styles.newNoteMiniBtn,
            { backgroundColor: colors.surfaceSubtle },
          ])}>
          <AppIcon name="plus" size={12} color={colors.text} />
          <Text style={[styles.newNoteMiniText, { color: colors.text }]}>{t('Новая')}</Text>
        </RipplePressable>
      </View>

      <View style={styles.cardBody}>
        {data.recentNotes.length === 0 ? (
          <RipplePressable
            onPress={handleQuickCreateNote}
            style={StyleSheet.flatten([
              styles.emptyInlineBtn,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ])}>
            <AppIcon name="plus" size="xs" color={colors.text} />
            <Text style={[styles.emptyInlineText, { color: colors.text }]}>{t('Создать первую заметку')}</Text>
          </RipplePressable>
        ) : (
          <View
            style={[
              styles.planListBox,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ]}>
            {data.recentNotes.map((note, idx) => (
              <RipplePressable
                key={note.id}
                onPress={() => router.navigate('/notes' as never)}
                style={StyleSheet.flatten([
                  styles.noteRow,
                  idx > 0
                    ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }
                    : null,
                ])}>
                <AppIcon name={resolveNotePageIcon(note.icon)} size="xs" color={colors.muted} />
                <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={1}>
                  {tStored(note.title.trim()) || t('Без названия')}
                </Text>
                {note.isFavorite ? (
                  <AppIcon name="star" size={11} color={colors.warning} fill={colors.warning} />
                ) : null}
                <Text style={[styles.noteTime, { color: colors.muted }]}>
                  {formatRelativeDate(note.updatedAt)}
                </Text>
              </RipplePressable>
            ))}
          </View>
        )}
      </View>
    </View>
  ) : null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {!homeReady ? (
        <ScreenLoader />
      ) : (
        <ContentFade>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollOuter}
            keyboardShouldPersistTaps="handled">
            {/* Architectural Day Header Band */}
            <View
              style={[
                styles.heroBand,
                isDesktop ? styles.heroBandDesktop : styles.heroBandMobile,
                { backgroundColor: colors.surface, borderBottomColor: colors.line },
              ]}>
              <View style={styles.heroInner}>
                <View style={styles.heroTopRow}>
                  <View style={styles.heroTexts}>
                    <Text style={[styles.dateOverline, { color: colors.muted }]}>
                      {dateLabel}
                    </Text>
                    <Text
                      style={[
                        styles.greetingTitle,
                        isDesktop ? styles.greetingDesktop : styles.greetingMobile,
                        { color: colors.text },
                      ]}
                      numberOfLines={1}>
                      {greeting}, {user?.displayName || t('друг')}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.pulseCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <View style={{ width: pulseSize, height: pulseSize, position: 'relative' }}>
                      <Svg
                        width={pulseSize}
                        height={pulseSize}
                        style={{ transform: [{ rotate: '-90deg' }] }}>
                        <Circle
                          cx={pulseSize / 2}
                          cy={pulseSize / 2}
                          r={pulseRadius}
                          stroke={colors.line}
                          strokeWidth={pulseStroke}
                          fill="none"
                        />
                        <Circle
                          cx={pulseSize / 2}
                          cy={pulseSize / 2}
                          r={pulseRadius}
                          stroke={dayPulsePct >= 80 ? colors.success : colors.accent}
                          strokeWidth={pulseStroke}
                          strokeLinecap="round"
                          fill="none"
                          strokeDasharray={`${pulseCirc} ${pulseCirc}`}
                          strokeDashoffset={pulseOffset}
                        />
                      </Svg>
                      <View style={styles.pulseCenter} pointerEvents="none">
                        <Text style={[styles.pulsePctText, { color: colors.text }]}>
                          {dayPulsePct}%
                        </Text>
                      </View>
                    </View>
                    {isDesktop ? (
                      <View style={styles.pulseMeta}>
                        <Text style={[styles.pulseLabel, { color: colors.text }]}>{t('Пульс дня')}</Text>
                        <Text style={[styles.pulseSub, { color: colors.muted }]}>
                          {dayPulsePct >= 80
                            ? t('Отличный темп')
                            : dayPulsePct >= 40
                              ? t('В процессе')
                              : t('Начало дня')}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* Compact Live KPI Chips */}
                <View style={styles.kpiStrip}>
                  {canTodos || canKanban ? (
                    <View style={[styles.kpiChip, { backgroundColor: colors.surfaceSubtle }]}>
                      <AppIcon name="todos" size={12} color={colors.muted} />
                      <Text style={[styles.kpiChipText, { color: colors.text }]}>
                        {t('Задачи: {done}/{total}', {
                          done: data.todayCompletedTasks,
                          total: data.todayTotalTasks,
                        })}
                      </Text>
                    </View>
                  ) : null}
                  {canHabits ? (
                    <View style={[styles.kpiChip, { backgroundColor: colors.surfaceSubtle }]}>
                      <AppIcon name="flame" size={12} color={colors.warning} />
                      <Text style={[styles.kpiChipText, { color: colors.text }]}>
                        {t('Привычки: {done}/{total}', {
                          done: habitsDoneCount,
                          total: habitsTotal,
                        })}
                      </Text>
                    </View>
                  ) : null}
                  {canFocus ? (
                    <View style={[styles.kpiChip, { backgroundColor: colors.surfaceSubtle }]}>
                      <AppIcon name="timer" size={12} color={colors.muted} />
                      <Text style={[styles.kpiChipText, { color: colors.text }]}>
                        {t('Фокус: {time}', {
                          time: formatDurationCompact(focus.analytics.todayCompletedMinutes),
                        })}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Main Workspace Canvas */}
            <View
              style={[
                styles.mainContent,
                isDesktop ? styles.mainContentDesktop : styles.mainContentMobile,
              ]}>
              {/* Quick Capture Bar */}
              {canTodos ? (
                <View
                  style={[
                    styles.captureBar,
                    { backgroundColor: colors.surface, borderColor: colors.line },
                  ]}>
                  <AppIcon name="plus" size="sm" color={colors.muted} />
                  <TextInput
                    value={quickTask}
                    onChangeText={setQuickTask}
                    onSubmitEditing={handleQuickAddTask}
                    placeholder={t('Быстро добавить задачу на сегодня…')}
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    style={[styles.captureInput, { color: colors.text }]}
                  />
                  {quickTask.trim().length > 0 ? (
                    <RipplePressable
                      disabled={submittingTask}
                      onPress={handleQuickAddTask}
                      style={StyleSheet.flatten([
                        styles.captureSubmitBtn,
                        { backgroundColor: colors.accent },
                      ])}>
                      <Text style={[styles.captureSubmitText, { color: colors.accentText }]}>{t('Добавить')}</Text>
                    </RipplePressable>
                  ) : null}
                </View>
              ) : null}

              {/* Mobile 1-row Quick Access Strip */}
              {!isDesktop && quickNavModules.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.quickNavScroll}
                  contentContainerStyle={styles.quickNavRow}>
                  {quickNavModules.map((mod) => (
                    <RipplePressable
                      key={mod.key}
                      onPress={() => {
                        if (mod.route) router.navigate(mod.route);
                      }}
                      style={StyleSheet.flatten([
                        styles.quickNavChip,
                        { backgroundColor: colors.surface, borderColor: colors.line },
                      ])}>
                      <AppIcon name={mod.icon} size="xs" color={colors.modules[mod.key]} />
                      <Text style={[styles.quickNavLabel, { color: colors.text }]}>
                        {t(mod.shortTitle)}
                      </Text>
                    </RipplePressable>
                  ))}
                </ScrollView>
              ) : null}

              {/* Two-Zone Split on Desktop (Primary 62% | Context 38%) */}
              {isDesktop ? (
                <View style={styles.bentoDesktopRow}>
                  <View style={styles.bentoLeftCol}>
                    {todayPlanCard}
                    {habitsCard}
                  </View>
                  <View style={styles.bentoRightCol}>
                    {focusCard}
                    {languageCard}
                    {notesCard}
                  </View>
                </View>
              ) : (
                <View style={styles.bentoMobileCol}>
                  {todayPlanCard}
                  {habitsCard}
                  {focusCard}
                  {languageCard}
                  {notesCard}
                </View>
              )}
            </View>
          </ScrollView>
        </ContentFade>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollOuter: {
    paddingBottom: 40,
  },
  heroBand: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  heroBandDesktop: {
    paddingHorizontal: 32,
    paddingVertical: 18,
  },
  heroBandMobile: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  heroInner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTexts: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  dateOverline: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  greetingTitle: {
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  greetingDesktop: {
    fontSize: 24,
  },
  greetingMobile: {
    fontSize: 20,
  },
  pulseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pulseCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulsePctText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pulseMeta: {
    gap: 1,
  },
  pulseLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  pulseSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  kpiStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  kpiChipText: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  mainContent: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    gap: 16,
  },
  mainContentDesktop: {
    paddingHorizontal: 32,
    paddingTop: 20,
  },
  mainContentMobile: {
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 12,
  },
  captureBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 14,
    paddingRight: 8,
    height: 44,
  },
  captureInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  captureSubmitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  captureSubmitText: {
    fontSize: 12,
    fontWeight: '700',
  },
  quickNavScroll: {
    flexGrow: 0,
  },
  quickNavRow: {
    flexDirection: 'row',
    gap: 7,
  },
  quickNavChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickNavLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  bentoDesktopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  bentoLeftCol: {
    flex: 1.55,
    minWidth: 0,
    gap: 16,
  },
  bentoRightCol: {
    flex: 1,
    minWidth: 0,
    gap: 16,
  },
  bentoMobileCol: {
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  cardHeaderIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderTitles: {
    gap: 1,
    flexShrink: 1,
  },
  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  cardCaption: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  cardActionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  cardActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardProgressTrack: {
    height: 2.5,
    width: '100%',
  },
  cardProgressFill: {
    height: '100%',
  },
  cardBody: {
    padding: 14,
    gap: 12,
  },
  overduePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  overduePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyBox: {
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 5,
  },
  emptyBoxTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyBoxSub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  planSections: {
    gap: 12,
  },
  planSubgroup: {
    gap: 6,
  },
  subgroupLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingHorizontal: 4,
  },
  planListBox: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  planRowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  todoCheckbox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  kanbanTagIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  planRowTexts: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  planRowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  planRowTitleDone: {
    textDecorationLine: 'line-through',
  },
  planRowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  projectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  projectBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  planRowSub: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  overdueDateTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  rowFocusBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedSection: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  completedToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  completedToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  completedToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  completedListBox: {
    opacity: 0.85,
  },
  habitsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  habitChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '100%',
  },
  habitCheck: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  habitChipTitle: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  habitStreakNum: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  emptyInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  emptyInlineText: {
    fontSize: 13,
    fontWeight: '600',
  },
  focusBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  focusRingCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusRingPct: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  focusClockCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  focusClockText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  inlineIconMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  focusSubMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  focusControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  focusResetCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusPlayCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  langStats: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  langBigNum: {
    fontSize: 15,
    fontWeight: '700',
  },
  langSub: {
    fontSize: 12,
    fontWeight: '500',
  },
  langCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  langCtaText: {
    fontSize: 12,
    fontWeight: '700',
  },
  newNoteMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  newNoteMiniText: {
    fontSize: 11,
    fontWeight: '700',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  noteTime: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
});
