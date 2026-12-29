import { type Href, router, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { PageIcon } from '@/components/look/page-icon';
import { ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { listCalendarEvents } from '@/features/calendar/calendar-repository';
import { type CalendarEventRecord, formatMinutesToClock } from '@/features/calendar/types';
import {
  type ActiveCinemaBannerState,
  fetchCinemaRoomPreview,
  readActiveCinemaBanner,
  saveActiveCinemaBanner,
} from '@/features/cinema/cinema-api';
import { useFocus } from '@/features/focus/focus-context';
import { formatClock, formatDurationCompact } from '@/features/focus/types';
import { listHabitsWithStats, toggleHabitLog } from '@/features/habits/habits-repository';
import type { HabitWithStats } from '@/features/habits/types';
import { type HomeDashboardData, loadHomeDashboard } from '@/features/home/home-repository';
import { createTodo } from '@/features/todos/todos-repository';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';
import { formatDateKeyRu, todayKey } from '@/utils/date-key';

const WEEKDAYS = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
] as const;

const TWO_COLUMN_WIDTH = 820;

type HomeData = {
  dashboard: HomeDashboardData;
  events: CalendarEventRecord[];
  habits: HabitWithStats[];
};

function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return t('Доброе утро');
  if (hour >= 12 && hour < 18) return t('Добрый день');
  if (hour >= 18 && hour < 23) return t('Добрый вечер');
  return t('Доброй ночи');
}

type Hover = { hovered?: boolean; pressed: boolean };

/** Every line that does something lights up under the pointer. */
function Row({ style, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const colors = useThemeColors();
  return (
    <Pressable
      {...props}
      style={({ hovered, pressed }: Hover) => [
        styles.listRow,
        style,
        hovered || pressed ? { backgroundColor: colors.surfaceActive } : null,
      ]}
    />
  );
}

function Section({
  icon,
  title,
  meta,
  href,
  children,
}: {
  icon: IconName;
  title: string;
  meta?: string;
  href: Href;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.navigate(href)}
        style={({ hovered, pressed }: Hover) => [
          styles.sectionHeader,
          hovered || pressed ? { backgroundColor: colors.surfaceActive } : null,
        ]}>
        <AppIcon name={icon} size={16} color={colors.accent} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
        {meta ? <Text style={[styles.sectionMeta, { color: colors.muted }]}>{meta}</Text> : null}
        <View style={styles.spacer} />
        <AppIcon name="chevronRight" size={16} color={colors.muted} />
      </Pressable>
      {children}
    </View>
  );
}

export default function HomeScreen() {
  useLocale();

  const colors = useThemeColors();
  const db = useDatabase();
  const toast = useToast();
  const focus = useFocus();
  const { user, canAccess } = useAuth();
  const userId = user?.id ?? '';

  const [containerWidth, setContainerWidth] = useState(0);
  const [data, setData] = useState<HomeData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [draft, setDraft] = useState('');
  const [draftFocused, setDraftFocused] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [activeCinema, setActiveCinema] = useState<ActiveCinemaBannerState | null>(null);

  const canTodos = canAccess('todos');
  const canKanban = canAccess('kanban');
  const canHabits = canAccess('habits');
  const canFocus = canAccess('focus');
  const canNotes = canAccess('notes');
  const canCalendar = canAccess('calendar');
  const canCinema = canAccess('cinema');

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [dashboard, events, habits] = await Promise.all([
        loadHomeDashboard(db, userId, {
          todos: false,
          kanban: canKanban,
          habits: false,
          notes: canNotes,
          language: false,
          calendar: false,
          roadmap: false,
        }),
        canCalendar ? listCalendarEvents() : Promise.resolve([]),
        canHabits ? listHabitsWithStats(db, userId) : Promise.resolve([]),
      ]);
      setData({ dashboard, events, habits: habits.filter((habit) => !habit.archived) });
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [canCalendar, canHabits, canKanban, canNotes, db, userId]);

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
      void load();
      const timer = setInterval(() => setNow(new Date()), 60_000);
      return () => clearInterval(timer);
    }, [load]),
  );

  useFocusEffect(
    useCallback(() => {
      const stored = readActiveCinemaBanner();
      setActiveCinema(stored);
      if (!stored) return;
      let cancelled = false;
      const clear = () => {
        if (cancelled) return;
        saveActiveCinemaBanner(null);
        setActiveCinema(null);
      };
      fetchCinemaRoomPreview(stored.code, stored.inviteKey)
        .then((preview) => {
          if (cancelled) return;
          if (preview.onlineCount > 0) {
            setActiveCinema({
              code: preview.code,
              inviteKey: stored.inviteKey,
              title: preview.title,
            });
          } else {
            clear();
          }
        })
        .catch(clear);
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const today = todayKey();
  const nowMinute = now.getHours() * 60 + now.getMinutes();

  const { allDayEvents, timedEvents } = useMemo(() => {
    const todays = (data?.events ?? []).filter((event) => event.dateKey === today);
    return {
      allDayEvents: todays.filter((event) => event.isAllDay),
      timedEvents: todays
        .filter((event) => !event.isAllDay)
        .sort((a, b) => a.startMinute - b.startMinute),
    };
  }, [data?.events, today]);

  const firstUpcoming = timedEvents.findIndex((event) => event.startMinute > nowMinute);
  const nowMarkerIndex = firstUpcoming === -1 ? timedEvents.length : firstUpcoming;

  const habits = data?.habits ?? [];
  const habitsDone = habits.filter((habit) => habit.completedToday).length;
  const planItems = [...(data?.dashboard.planItems ?? [])].sort((a, b) =>
    (a.dueDate ?? '').localeCompare(b.dueDate ?? ''),
  );
  const recentNotes = data?.dashboard.recentNotes ?? [];

  async function bumpHabit(habit: HabitWithStats) {
    const nextCount = habit.completedToday ? 0 : habit.todayCount + 1;
    const patch = (count: number) =>
      setData((prev) =>
        prev
          ? {
              ...prev,
              habits: prev.habits.map((item) =>
                item.id === habit.id
                  ? { ...item, todayCount: count, completedToday: count >= item.targetPerDay }
                  : item,
              ),
            }
          : prev,
      );
    patch(nextCount);
    try {
      await toggleHabitLog(db, userId, habit.id, today, { count: nextCount });
    } catch {
      patch(habit.todayCount);
      toast.show({ title: t('Не удалось сохранить'), tone: 'danger', icon: 'close' });
    }
  }

  async function saveDraft() {
    const title = draft.trim();
    if (!title || savingDraft) return;
    setSavingDraft(true);
    try {
      await createTodo(db, userId, { title });
      setDraft('');
      toast.show({ title: t('Заметка сохранена'), tone: 'success' });
    } catch {
      toast.show({ title: t('Не удалось сохранить'), tone: 'danger', icon: 'close' });
    } finally {
      setSavingDraft(false);
    }
  }

  const twoColumns = containerWidth >= TWO_COLUMN_WIDTH;
  const compact = containerWidth < 560;

  const nowMarker = (
    <View key="now" style={styles.nowRow}>
      <Text style={[styles.eventTime, styles.nowTime, { color: colors.accent }]}>
        {formatMinutesToClock(nowMinute)}
      </Text>
      <View style={[styles.nowLine, { backgroundColor: colors.accent }]} />
    </View>
  );

  const agenda = canCalendar ? (
    <Section icon="calendarDays" title={t('Расписание на сегодня')} href={'/calendar' as Href}>
      {allDayEvents.map((event) => (
        <View key={event.id} style={[styles.listRow, styles.eventRow]}>
          <Text style={[styles.eventTime, { color: colors.muted }]}>{t('Весь день')}</Text>
          <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={2}>
            {event.title}
          </Text>
        </View>
      ))}
      {timedEvents.length === 0 ? (
        allDayEvents.length === 0 ? (
          <Text style={[styles.empty, { color: colors.muted }]}>{t('На сегодня встреч нет.')}</Text>
        ) : null
      ) : (
        <View>
          {timedEvents.map((event, index) => {
            const past = event.endMinute <= nowMinute;
            return (
              <View key={event.id}>
                {index === nowMarkerIndex ? nowMarker : null}
                <Row
                  onPress={() => router.navigate('/calendar' as Href)}
                  style={styles.eventRow}>
                  <Text style={[styles.eventTime, past ? styles.past : null, { color: colors.muted }]}>
                    {formatMinutesToClock(event.startMinute)}
                  </Text>
                  <Text style={[styles.rowTitle, { color: past ? colors.muted : colors.text }]} numberOfLines={2}>
                    {event.title}
                  </Text>
                  <Text style={[styles.rowMeta, past ? styles.past : null, { color: colors.muted }]}>
                    {t('до {time}', { time: formatMinutesToClock(event.endMinute) })}
                  </Text>
                </Row>
              </View>
            );
          })}
          {nowMarkerIndex === timedEvents.length ? nowMarker : null}
        </View>
      )}
    </Section>
  ) : null;

  const due = canKanban ? (
    <Section
      icon="kanban"
      title={t('Задачи с доски')}
      meta={planItems.length > 0 ? String(planItems.length) : undefined}
      href="/board">
      {planItems.length === 0 ? (
        <Text style={[styles.empty, { color: colors.muted }]}>
          {t('Карточек со сроком на сегодня нет.')}
        </Text>
      ) : (
        planItems.map((item) => (
          <Row key={item.key} onPress={() => router.navigate('/board')}>
            <View
              style={[styles.projectMark, { backgroundColor: item.projectColor ?? colors.line }]}
            />
            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={[styles.rowMeta, { color: item.isOverdue ? colors.danger : colors.muted }]}>
              {item.isOverdue && item.dueDate
                ? t('просрочено с {date}', { date: formatDateKeyRu(item.dueDate) })
                : t('срок сегодня')}
            </Text>
          </Row>
        ))
      )}
    </Section>
  ) : null;

  const habitList = canHabits ? (
    <Section
      icon="flame"
      title={t('Привычки')}
      meta={
        habits.length > 0
          ? t('{done} из {total}', { done: habitsDone, total: habits.length })
          : undefined
      }
      href={'/habits' as Href}>
      {habits.length === 0 ? (
        <Text style={[styles.empty, { color: colors.muted }]}>
          {t('Добавьте первую привычку в разделе «Привычки».')}
        </Text>
      ) : (
        habits.map((habit) => (
          <Row
            key={habit.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: habit.completedToday }}
            accessibilityLabel={habit.title}
            onPress={() => void bumpHabit(habit)}>
            <View
              style={[
                styles.check,
                habit.completedToday
                  ? { backgroundColor: habit.color, borderColor: habit.color }
                  : { borderColor: colors.muted },
              ]}>
              {habit.completedToday ? (
                <AppIcon name="check" size={13} strokeWidth={3} color="#FFFFFF" />
              ) : null}
            </View>
            <PageIcon icon={habit.icon} fallback="flame" size={16} color={habit.color} />
            <Text
              style={[styles.rowTitle, { color: habit.completedToday ? colors.muted : colors.text }]}
              numberOfLines={1}>
              {habit.title}
            </Text>
            {habit.targetPerDay > 1 ? (
              <Text style={[styles.rowMeta, { color: colors.muted }]}>
                {t('{done} из {total}', { done: habit.todayCount, total: habit.targetPerDay })}
              </Text>
            ) : null}
          </Row>
        ))
      )}
    </Section>
  ) : null;

  const goalMinutes = Math.max(1, focus.settings.dailyGoalMinutes);
  const focusPct = Math.min(100, Math.round((focus.stats.todayMinutes / goalMinutes) * 100));
  const focusBlock = canFocus ? (
    <Section icon="timer" title={t('Фокус')} href={'/focus' as Href}>
      <View style={styles.focusRow}>
        <View style={styles.focusText}>
          <Text style={[styles.focusValue, { color: colors.text }]}>
            {focus.sessionStarted
              ? formatClock(focus.secondsLeft)
              : formatDurationCompact(focus.stats.todayMinutes)}
          </Text>
          <Text style={[styles.rowMeta, { color: colors.muted }]}>
            {focus.sessionStarted
              ? t('до конца сессии')
              : t('сегодня, цель {goal}', { goal: formatDurationCompact(goalMinutes) })}
          </Text>
        </View>
        <RipplePressable
          onPress={focus.toggle}
          style={StyleSheet.flatten([styles.focusBtn, { backgroundColor: colors.surfaceActive }])}>
          <AppIcon name={focus.isRunning ? 'pause' : 'play'} size={15} color={colors.text} />
          <Text style={[styles.focusBtnText, { color: colors.text }]}>
            {focus.isRunning ? t('Пауза') : t('Начать')}
          </Text>
        </RipplePressable>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceActive }]}>
        <View
          style={[styles.trackFill, { width: `${focusPct}%`, backgroundColor: colors.accent }]}
        />
      </View>
    </Section>
  ) : null;

  const notesBlock =
    canNotes && recentNotes.length > 0 ? (
      <Section icon="notes" title={t('Недавние страницы тетради')} href={'/notes' as Href}>
        {recentNotes.slice(0, 4).map((note) => (
          <Row
            key={note.id}
            onPress={() => router.navigate(`/notes?page=${note.id}` as Href)}>
            <PageIcon icon={note.icon} size={18} />
            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
              {note.title.trim() || t('Без названия')}
            </Text>
          </Row>
        ))}
      </Section>
    ) : null;

  return (
    <View
      style={[styles.screen, { backgroundColor: colors.background }]}
      onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, compact ? styles.contentCompact : null]}>
        <View style={styles.header}>
          <Text
            style={[
              styles.greeting,
              compact ? styles.greetingCompact : null,
              { color: colors.text },
            ]}>
            {getGreetingByHour(now.getHours())}
            {user?.displayName ? `, ${user.displayName}` : ''}
          </Text>
          <Text style={[styles.date, { color: colors.muted }]}>
            {t(WEEKDAYS[now.getDay()])}, {formatDateKeyRu(today)}
          </Text>
        </View>

        {activeCinema && canCinema ? (
          <RipplePressable
            onPress={() => {
              const qs = activeCinema.inviteKey
                ? `?k=${encodeURIComponent(activeCinema.inviteKey)}`
                : '';
              router.push(`/watch/${encodeURIComponent(activeCinema.code)}${qs}` as Href);
            }}
            style={StyleSheet.flatten([styles.cinema, { backgroundColor: colors.surfaceActive }])}>
            <AppIcon name="cinema" size={17} color={colors.accent} />
            <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>
              {t('Кинозал активен: «{title}» → Вернуться', { title: activeCinema.title })}
            </Text>
          </RipplePressable>
        ) : null}

        {canTodos ? (
          <View
            style={[
              styles.capture,
              {
                backgroundColor: colors.surface,
                borderColor: draftFocused ? colors.accent : colors.line,
              },
            ]}>
            <AppIcon name="bookmark" size={17} color={colors.muted} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onFocus={() => setDraftFocused(true)}
              onBlur={() => setDraftFocused(false)}
              onSubmitEditing={() => void saveDraft()}
              submitBehavior="submit"
              returnKeyType="done"
              maxLength={300}
              accessibilityLabel={t('Быстрая заметка')}
              placeholder={compact ? t('Быстрая заметка') : t('Записать мысль в быстрые заметки')}
              placeholderTextColor={colors.muted}
              style={[styles.captureInput, { color: colors.text }]}
            />
            <RipplePressable
              accessibilityLabel={t('Добавить')}
              disabled={!draft.trim() || savingDraft}
              onPress={() => void saveDraft()}
              style={StyleSheet.flatten([
                styles.captureBtn,
                { backgroundColor: draft.trim() ? colors.accent : 'transparent' },
              ])}>
              <AppIcon
                name="plus"
                size={18}
                color={draft.trim() ? colors.accentText : colors.muted}
              />
            </RipplePressable>
          </View>
        ) : null}

        {data ? (
          <View style={twoColumns ? styles.columns : styles.stack}>
            <View style={twoColumns ? styles.mainColumn : styles.stack}>
              {agenda}
              {due}
            </View>
            <View style={twoColumns ? styles.sideColumn : styles.stack}>
              {habitList}
              {focusBlock}
              {notesBlock}
            </View>
          </View>
        ) : loadFailed ? (
          <View style={styles.failed}>
            <Text style={[styles.empty, { color: colors.muted }]}>
              {t('Не получилось загрузить день. Проверьте соединение.')}
            </Text>
            <RipplePressable
              onPress={() => void load()}
              style={StyleSheet.flatten([
                styles.focusBtn,
                { backgroundColor: colors.surfaceActive },
              ])}>
              <Text style={[styles.focusBtnText, { color: colors.text }]}>{t('Повторить')}</Text>
            </RipplePressable>
          </View>
        ) : (
          <View style={styles.loading}>
            <ScreenLoader />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
    paddingHorizontal: 40,
    paddingTop: 48,
    paddingBottom: 64,
    gap: 28,
  },
  contentCompact: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 24,
  },
  header: {
    gap: 4,
  },
  greeting: {
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  greetingCompact: {
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.5,
  },
  date: {
    fontSize: 15,
    lineHeight: 22,
  },
  cinema: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  capture: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingLeft: 16,
    paddingRight: 6,
    borderWidth: 1,
    borderRadius: 12,
  },
  captureInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 16,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  captureBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  mainColumn: {
    flex: 3,
    minWidth: 0,
    gap: 20,
  },
  sideColumn: {
    flex: 2,
    minWidth: 0,
    gap: 20,
  },
  stack: {
    gap: 16,
  },
  section: {
    gap: 2,
    padding: 8,
    borderWidth: 1,
    borderRadius: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  sectionMeta: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  spacer: {
    flex: 1,
  },
  empty: {
    fontSize: 14,
    lineHeight: 21,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
    paddingVertical: 9,
  },
  past: {
    opacity: 0.7,
  },
  eventTime: {
    width: 68,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  nowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 22,
    paddingHorizontal: 10,
  },
  nowTime: {
    fontWeight: '600',
  },
  nowLine: {
    flex: 1,
    height: 1.5,
    borderRadius: 1,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
  },
  rowMeta: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  projectMark: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  focusText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 8,
  },
  focusValue: {
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  focusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  focusBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  track: {
    height: 4,
    marginHorizontal: 10,
    marginBottom: 8,
    borderRadius: 2,
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 2,
  },
  loading: {
    height: 160,
  },
  failed: {
    alignItems: 'flex-start',
    gap: 8,
  },
});
