import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import {
  buildCoachVerdict,
  SLIP_TOASTS,
  STEP_TOASTS,
} from '@/features/goals/coach-voice';
import { GoalEditorModal } from '@/features/goals/components/goal-editor-modal';
import { YearChronometer } from '@/features/goals/components/year-chronometer';
import {
  createYearlyAntiGoal,
  createYearlyGoal,
  createYearlyPlan,
  deleteYearlyAntiGoal,
  deleteYearlyCheckin,
  deleteYearlyGoal,
  deleteYearlyPlan,
  getYearlyOverview,
  listYearlyPlans,
  saveYearlyCheckin,
  slipYearlyAntiGoal,
  updateYearlyGoal,
  updateYearlyPlanTheme,
} from '@/features/goals/goals-repository';
import {
  computeGoalPace,
  computeGoalProgress,
  computeYearTimeMetrics,
  getCurrentWeekInfo,
  RATING_LABELS,
  type YearlyAntiGoalRecord,
  type YearlyCheckinRecord,
  type YearlyGoalRecord,
  type YearlyOverviewPayload,
  type YearlyPlanRecord,
} from '@/features/goals/types';
import { t, useLocale } from '@/i18n';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

export function GoalsWorkspace() {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState<YearlyPlanRecord[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [overview, setOverview] = useState<YearlyOverviewPayload | null>(null);

  // Theme inline edit
  const [editingTheme, setEditingTheme] = useState(false);
  const [themeDraft, setThemeDraft] = useState('');

  // Goal editor modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<YearlyGoalRecord | null>(null);

  // Quick anti-goal input
  const [antiDraft, setAntiDraft] = useState('');

  // Weekly check-in form
  const [draftRating, setDraftRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [draftWin, setDraftWin] = useState('');
  const [draftAdj, setDraftAdj] = useState('');
  const [savingCheckin, setSavingCheckin] = useState(false);

  // Unified confirmation dialog for deletions and slips
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'deleteGoal' | 'deleteAnti' | 'slipAnti' | 'deleteCheckin' | 'deleteYear';
    id: string;
    title: string;
    message?: string;
    confirmLabel?: string;
  } | null>(null);

  const loadYearData = useCallback(async (year: number) => {
    const data = await getYearlyOverview(year);
    setOverview(data);
    setThemeDraft(data.plan.theme);

    // Pre-fill current week check-in if already recorded
    const week = getCurrentWeekInfo(year);
    const currentCheckin = data.checkins.find((c) => c.weekNumber === week.weekNumber);
    if (currentCheckin) {
      setDraftRating(
        (Math.min(5, Math.max(1, currentCheckin.rating)) as 1 | 2 | 3 | 4 | 5) ?? 4,
      );
      setDraftWin(currentCheckin.win);
      setDraftAdj(currentCheckin.adjustment);
    } else {
      setDraftRating(4);
      setDraftWin('');
      setDraftAdj('');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await listYearlyPlans();
        if (!active) return;
        setPlans(list);
        const initialYear = list[0]?.year ?? new Date().getFullYear();
        setSelectedYear(initialYear);
        await loadYearData(initialYear);
      } catch {
        toast.show({ title: t('Не удалось загрузить планы года'), tone: 'danger' });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadYearData, toast]);

  const activeYear = selectedYear ?? new Date().getFullYear();
  const timeMetrics = useMemo(() => computeYearTimeMetrics(activeYear), [activeYear]);
  const currentWeek = useMemo(() => getCurrentWeekInfo(activeYear), [activeYear]);

  const goals = useMemo(() => overview?.goals ?? [], [overview?.goals]);
  const antiGoals = useMemo(() => overview?.antiGoals ?? [], [overview?.antiGoals]);
  const checkins = useMemo(() => overview?.checkins ?? [], [overview?.checkins]);
  const linkOptions = overview?.linkOptions ?? { habits: [], languages: [] };

  const currentWeekRecord = useMemo(
    () => checkins.find((c) => c.weekNumber === currentWeek.weekNumber) ?? null,
    [checkins, currentWeek.weekNumber],
  );

  const avgProgress = useMemo(() => {
    if (goals.length === 0) return 0;
    return Math.round(
      goals.reduce((sum, g) => sum + computeGoalProgress(g), 0) / goals.length,
    );
  }, [goals]);

  const coachVerdict = useMemo(
    () =>
      buildCoachVerdict({
        year: activeYear,
        elapsedPercent: timeMetrics.elapsedPercent,
        goals,
        antiGoals,
        checkins,
      }),
    [activeYear, timeMetrics.elapsedPercent, goals, antiGoals, checkins],
  );

  const coachToneColor =
    coachVerdict.tone === 'ahead'
      ? colors.success
      : coachVerdict.tone === 'critical'
        ? colors.danger
        : coachVerdict.tone === 'behind'
          ? colors.warning
          : coachVerdict.tone === 'prep'
            ? colors.modules.goals
            : colors.text;

  function ratingColor(r: number): string {
    if (r >= 4) return colors.success;
    if (r === 3) return colors.warning;
    return colors.danger;
  }

  async function handleSelectYear(year: number) {
    setSelectedYear(year);
    setEditingTheme(false);
    await loadYearData(year);
  }

  async function handleAddNextYear() {
    const maxYear = plans.reduce((acc, p) => Math.max(acc, p.year), new Date().getFullYear());
    const nextYear = maxYear + 1;
    const created = await createYearlyPlan(nextYear);
    setPlans((prev) =>
      [created, ...prev.filter((p) => p.year !== created.year)].sort((a, b) => b.year - a.year),
    );
    setSelectedYear(created.year);
    await loadYearData(created.year);
    toast.show({ title: t('Добавлен {year} год', { year: created.year }) });
  }

  async function handleSaveTheme() {
    setEditingTheme(false);
    const trimmed = themeDraft.trim();
    if (!overview || trimmed === overview.plan.theme) return;
    await updateYearlyPlanTheme(activeYear, trimmed);
    setOverview((prev) =>
      prev ? { ...prev, plan: { ...prev.plan, theme: trimmed } } : prev,
    );
  }

  async function handleBumpGoal(goal: YearlyGoalRecord, delta: number) {
    if (goal.linkedModule) return;
    if (goal.type === 'binary') {
      const nextDone = !goal.done;
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              goals: prev.goals.map((g) => (g.id === goal.id ? { ...g, done: nextDone } : g)),
            }
          : prev,
      );
      await updateYearlyGoal(goal.id, { done: nextDone });
      return;
    }
    const nextVal = Math.max(0, Math.min(goal.targetValue, goal.currentValue + delta));
    if (nextVal === goal.currentValue) return;
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            goals: prev.goals.map((g) =>
              g.id === goal.id ? { ...g, currentValue: nextVal } : g,
            ),
          }
        : prev,
    );
    await updateYearlyGoal(goal.id, { currentValue: nextVal });
    if (delta > 0) {
      toast.show({
        title: STEP_TOASTS[nextVal % STEP_TOASTS.length],
      });
    }
  }

  async function handleToggleMilestone(goal: YearlyGoalRecord, milestoneId: string) {
    const nextMilestones = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m,
    );
    const doneCount = nextMilestones.filter((m) => m.done).length;
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            goals: prev.goals.map((g) =>
              g.id === goal.id
                ? { ...g, milestones: nextMilestones, currentValue: doneCount }
                : g,
            ),
          }
        : prev,
    );
    await updateYearlyGoal(goal.id, { milestones: nextMilestones });
  }

  async function handleAddAntiGoal() {
    const rule = antiDraft.trim();
    if (!rule) return;
    setAntiDraft('');
    await createYearlyAntiGoal(activeYear, rule);
    await loadYearData(activeYear);
  }

  async function handleSaveCheckin() {
    if ((!draftWin.trim() && !draftAdj.trim()) || savingCheckin) return;
    setSavingCheckin(true);
    try {
      await saveYearlyCheckin(activeYear, {
        weekNumber: currentWeek.weekNumber,
        dateRange: currentWeek.dateRange,
        rating: draftRating,
        win: draftWin.trim(),
        adjustment: draftAdj.trim(),
      });
      await loadYearData(activeYear);
      toast.show({ title: t('Итог недели сохранён') });
    } finally {
      setSavingCheckin(false);
    }
  }

  async function executeConfirmedAction() {
    const action = confirmAction;
    setConfirmAction(null);
    if (!action) return;

    if (action.kind === 'deleteGoal') {
      await deleteYearlyGoal(action.id);
      await loadYearData(activeYear);
    } else if (action.kind === 'deleteAnti') {
      await deleteYearlyAntiGoal(action.id);
      await loadYearData(activeYear);
    } else if (action.kind === 'slipAnti') {
      await slipYearlyAntiGoal(action.id);
      await loadYearData(activeYear);
      toast.show({
        title: SLIP_TOASTS[Math.floor(Date.now() / 1000) % SLIP_TOASTS.length],
      });
    } else if (action.kind === 'deleteCheckin') {
      await deleteYearlyCheckin(action.id);
      await loadYearData(activeYear);
    } else if (action.kind === 'deleteYear') {
      const yearToDelete = Number(action.id);
      await deleteYearlyPlan(yearToDelete);
      const nextPlans = await listYearlyPlans();
      setPlans(nextPlans);
      const fallbackYear = nextPlans[0]?.year ?? new Date().getFullYear();
      setSelectedYear(fallbackYear);
      await loadYearData(fallbackYear);
      toast.show({ title: t('Удалён {year} год', { year: yearToDelete }) });
    }
  }

  if (loading) {
    return <ScreenLoader />;
  }

  const sortedPlans = [...plans].sort((a, b) => a.year - b.year);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          {/* Top Bar: Year + Editable Theme + Year Switcher */}
          <View style={styles.topHeader}>
            <View style={styles.titleBlock}>
              <Text style={[styles.pageTitle, { color: colors.text }]}>
                {activeYear}
              </Text>
              {editingTheme ? (
                <TextInput
                  value={themeDraft}
                  onChangeText={setThemeDraft}
                  autoFocus
                  onBlur={() => void handleSaveTheme()}
                  onSubmitEditing={() => void handleSaveTheme()}
                  placeholder={t('Девиз года в 1 строку...')}
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.themeInput,
                    { color: colors.text, borderBottomColor: colors.line },
                    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                  ]}
                />
              ) : (
                <Pressable onPress={() => setEditingTheme(true)}>
                  <Text style={[styles.pageSub, { color: colors.muted }]}>
                    {overview?.plan.theme || t('Нажмите, чтобы задать тему года…')}
                  </Text>
                </Pressable>
              )}
            </View>

            <View
              style={[
                styles.yearTrack,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}>
              {sortedPlans.map((p) => {
                const active = p.year === activeYear;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => void handleSelectYear(p.year)}
                    style={[
                      styles.yearBtn,
                      active ? { backgroundColor: colors.surfaceActive } : null,
                    ]}>
                    <Text
                      style={[
                        styles.yearText,
                        { color: active ? colors.text : colors.muted },
                      ]}>
                      {p.year}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                accessibilityLabel={t('Добавить следующий год')}
                onPress={() => void handleAddNextYear()}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.addYearBtn,
                  hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                ]}>
                <AppIcon name="plus" size={14} color={colors.muted} />
              </Pressable>
              {plans.length > 1 ? (
                <Pressable
                  accessibilityLabel={t('Удалить текущий год')}
                  onPress={() =>
                    setConfirmAction({
                      kind: 'deleteYear',
                      id: String(activeYear),
                      title: t('Удалить {year} год?', { year: activeYear }),
                      message: t(
                        'Все цели, правила и недельные итоги за {year} год будут удалены.',
                        { year: activeYear },
                      ),
                    })
                  }
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.addYearBtn,
                    hovered ? { backgroundColor: withAlpha(colors.danger, 0.14) } : null,
                  ]}>
                  <AppIcon name="trash" size={13} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Celestial Horizon Chronometer */}
          <YearChronometer
            year={activeYear}
            themeLine={overview?.plan.theme ?? ''}
            elapsedPercent={timeMetrics.elapsedPercent}
            daysPassed={timeMetrics.daysPassed}
            daysLeft={timeMetrics.daysLeft}
            goalsProgressPercent={avgProgress}
            colors={colors}
          />

          {/* Honest Reality Coach Strip */}
          <View
            style={[
              styles.coachStrip,
              {
                backgroundColor:
                  coachVerdict.tone === 'critical'
                    ? colors.dangerBg
                    : coachVerdict.tone === 'behind'
                      ? colors.warningBg
                      : coachVerdict.tone === 'ahead'
                        ? colors.successBg
                        : colors.surface,
                borderColor:
                  coachVerdict.tone === 'steady' || coachVerdict.tone === 'prep'
                    ? colors.line
                    : withAlpha(coachToneColor, 0.28),
              },
            ]}>
            <View style={styles.coachTopRow}>
              <View style={[styles.coachDot, { backgroundColor: coachToneColor }]} />
              <Text style={[styles.coachLabel, { color: coachToneColor }]}>
                {coachVerdict.label}
              </Text>
            </View>
            <Text style={[styles.coachHeadline, { color: colors.text }]}>
              {coachVerdict.headline}
            </Text>
            <Text style={[styles.coachDetail, { color: colors.muted }]}>
              {coachVerdict.detail}
            </Text>
          </View>

          {/* Main 2-Column Cockpit */}
          <View
            style={[
              styles.columns,
              isDesktop ? styles.columnsDesktop : styles.columnsMobile,
            ]}>
            {/* LEFT: Goals + Rules without slipping */}
            <View style={styles.leftCol}>
              {/* Goals Panel */}
              <View
                style={[
                  styles.panel,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <View style={styles.panelHead}>
                  <Text style={[styles.panelTitle, { color: colors.text }]}>
                    {t('Цели и темп')}
                  </Text>
                  <Pressable
                    onPress={() => {
                      setEditingGoal(null);
                      setGoalModalOpen(true);
                    }}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.addBtn,
                      {
                        backgroundColor: hovered
                          ? colors.surfaceActive
                          : colors.surfaceSubtle,
                      },
                    ]}>
                    <AppIcon name="plus" size={13} color={colors.text} />
                    <Text style={[styles.addBtnText, { color: colors.text }]}>
                      {t('Цель')}
                    </Text>
                  </Pressable>
                </View>

                {goals.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={[styles.emptyText, { color: colors.muted }]}>
                      {t(
                        'Добавьте 5–7 главных целей на {year} год — зал, книги, языки или время для себя.',
                        { year: activeYear },
                      )}
                    </Text>
                  </View>
                ) : (
                  goals.map((goal, idx) => {
                    const pct = computeGoalProgress(goal);
                    const pace = computeGoalPace(goal, timeMetrics.elapsedPercent);
                    const paceColor =
                      pace.status === 'ahead'
                        ? colors.success
                        : pace.status === 'behind'
                          ? colors.warning
                          : colors.muted;
                    const isLast = idx === goals.length - 1;

                    return (
                      <View
                        key={goal.id}
                        style={[
                          styles.goalRow,
                          !isLast
                            ? {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: colors.line,
                              }
                            : null,
                        ]}>
                        <View style={styles.goalHeader}>
                          <Pressable
                            onPress={() => {
                              setEditingGoal(goal);
                              setGoalModalOpen(true);
                            }}
                            style={styles.goalMain}>
                            <Text style={[styles.goalTitle, { color: colors.text }]}>
                              {goal.title}
                            </Text>
                            <View style={styles.goalMetaRow}>
                              <Text style={[styles.paceLabel, { color: paceColor }]}>
                                {pace.text}
                              </Text>
                              {goal.linkedLabel ? (
                                <Text style={[styles.linkHint, { color: colors.info }]}>
                                  · {t('Авто')}: {goal.linkedLabel}
                                </Text>
                              ) : null}
                            </View>
                          </Pressable>

                          <View style={styles.goalRight}>
                            <Text style={[styles.goalVal, { color: colors.text }]}>
                              {goal.type === 'binary'
                                ? goal.done
                                  ? t('Готово')
                                  : '0 / 1'
                                : `${goal.currentValue} / ${goal.targetValue}`}
                            </Text>

                            {!goal.linkedModule && goal.type !== 'milestones' ? (
                              <Pressable
                                onPress={() => void handleBumpGoal(goal, 1)}
                                style={({ hovered }: { hovered?: boolean }) => [
                                  styles.stepBtn,
                                  {
                                    backgroundColor: hovered
                                      ? colors.surfaceActive
                                      : colors.surfaceSubtle,
                                  },
                                ]}>
                                <Text style={[styles.stepBtnText, { color: colors.text }]}>
                                  {goal.type === 'binary'
                                    ? goal.done
                                      ? '✓'
                                      : t('Отм.')
                                    : '+1'}
                                </Text>
                              </Pressable>
                            ) : null}

                            <Pressable
                              accessibilityLabel={t('Удалить')}
                              onPress={() =>
                                setConfirmAction({
                                  kind: 'deleteGoal',
                                  id: goal.id,
                                  title: t('Удалить цель?'),
                                  message: goal.title,
                                })
                              }
                              style={({ hovered }: { hovered?: boolean }) => [
                                styles.iconBtn,
                                hovered
                                  ? { backgroundColor: withAlpha(colors.danger, 0.14) }
                                  : null,
                              ]}>
                              <AppIcon name="trash" size={13} color={colors.muted} />
                            </Pressable>
                          </View>
                        </View>

                        {/* Progress bar with year time marker */}
                        <View
                          style={[
                            styles.trackWrap,
                            { backgroundColor: colors.surfaceSubtle },
                          ]}>
                          <View
                            style={[
                              styles.trackFill,
                              {
                                width: `${pct}%`,
                                backgroundColor:
                                  pace.status === 'behind' ? colors.warning : colors.success,
                              },
                            ]}
                          />
                          {timeMetrics.elapsedPercent > 0 && timeMetrics.elapsedPercent < 100 ? (
                            <View
                              style={[
                                styles.yearMarker,
                                {
                                  left: `${timeMetrics.elapsedPercent}%`,
                                  backgroundColor: colors.text,
                                },
                              ]}
                            />
                          ) : null}
                        </View>

                        {/* Clickable milestones if type === 'milestones' */}
                        {goal.type === 'milestones' && goal.milestones.length > 0 ? (
                          <View style={styles.milestonesWrap}>
                            {goal.milestones.map((m) => (
                              <Pressable
                                key={m.id}
                                onPress={() => void handleToggleMilestone(goal, m.id)}
                                style={styles.milestoneRow}>
                                <View
                                  style={[
                                    styles.milestoneDot,
                                    {
                                      backgroundColor: m.done ? colors.success : 'transparent',
                                      borderColor: m.done ? colors.success : colors.muted,
                                    },
                                  ]}>
                                  {m.done ? (
                                    <AppIcon name="check" size={10} color="#FFFFFF" />
                                  ) : null}
                                </View>
                                <Text
                                  style={[
                                    styles.milestoneText,
                                    {
                                      color: m.done ? colors.muted : colors.text,
                                      textDecorationLine: m.done ? 'line-through' : 'none',
                                    },
                                  ]}>
                                  {m.label}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </View>

              {/* Anti-Goals / Rules without slipping */}
              <View
                style={[
                  styles.panel,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <View style={styles.panelHead}>
                  <Text style={[styles.panelTitle, { color: colors.text }]}>
                    {t('Правила года (без срыва)')}
                  </Text>
                  <Text style={[styles.panelMeta, { color: colors.muted }]}>
                    {t('Счётчик идёт сам')}
                  </Text>
                </View>

                {antiGoals.map((item: YearlyAntiGoalRecord, idx) => (
                  <View
                    key={item.id}
                    style={[
                      styles.antiRow,
                      idx < antiGoals.length - 1
                        ? {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.line,
                          }
                        : null,
                    ]}>
                    <View style={styles.antiMain}>
                      <Text style={[styles.antiText, { color: colors.text }]}>
                        {item.rule}
                      </Text>
                      <Text style={[styles.antiSub, { color: colors.muted }]}>
                        {t('Рекорд: {days} дн.', { days: item.bestStreakDays })}
                      </Text>
                    </View>

                    <Text style={[styles.antiStreak, { color: colors.success }]}>
                      {item.cleanDays} {t('дн.')}
                    </Text>

                    <Pressable
                      onPress={() =>
                        setConfirmAction({
                          kind: 'slipAnti',
                          id: item.id,
                          title: t('Зафиксировать срыв?'),
                          message: t(
                            'Серия «{rule}» обнулится, но рекорд ({best} дн.) сохранится.',
                            { rule: item.rule, best: item.bestStreakDays },
                          ),
                          confirmLabel: t('Обнулить'),
                        })
                      }
                      style={({ hovered }: { hovered?: boolean }) => [
                        styles.slipBtn,
                        {
                          backgroundColor: hovered
                            ? colors.dangerBg
                            : colors.surfaceSubtle,
                        },
                      ]}>
                      <Text style={[styles.slipBtnText, { color: colors.muted }]}>
                        {t('Сорвался')}
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityLabel={t('Удалить')}
                      onPress={() =>
                        setConfirmAction({
                          kind: 'deleteAnti',
                          id: item.id,
                          title: t('Удалить правило?'),
                          message: item.rule,
                        })
                      }
                      style={({ hovered }: { hovered?: boolean }) => [
                        styles.iconBtn,
                        hovered
                          ? { backgroundColor: withAlpha(colors.danger, 0.14) }
                          : null,
                      ]}>
                      <AppIcon name="trash" size={13} color={colors.muted} />
                    </Pressable>
                  </View>
                ))}

                {/* Quick inline add rule */}
                <View
                  style={[
                    styles.antiInputRow,
                    antiGoals.length > 0
                      ? {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: colors.line,
                        }
                      : null,
                  ]}>
                  <TextInput
                    value={antiDraft}
                    onChangeText={setAntiDraft}
                    onSubmitEditing={() => void handleAddAntiGoal()}
                    placeholder={t('Добавить правило (например: Без Reels до 19:00)…')}
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.antiInput,
                      { color: colors.text },
                      Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                    ]}
                  />
                  <Pressable
                    onPress={() => void handleAddAntiGoal()}
                    disabled={!antiDraft.trim()}
                    style={[
                      styles.antiAddBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        opacity: antiDraft.trim() ? 1 : 0.4,
                      },
                    ]}>
                    <AppIcon name="plus" size={14} color={colors.text} />
                  </Pressable>
                </View>
              </View>
            </View>

            {/* RIGHT: Weekly Check-in */}
            <View style={[styles.rightCol, isDesktop ? styles.rightColDesktop : null]}>
              <View
                style={[
                  styles.panel,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <View style={styles.panelHead}>
                  <View style={styles.checkinTitleWrap}>
                    <Text style={[styles.panelTitle, { color: colors.text }]}>
                      {t('Итог недели')}
                    </Text>
                    <Text style={[styles.checkinSubtitle, { color: colors.muted }]}>
                      {t('Неделя {num}', { num: currentWeek.weekNumber })} · {currentWeek.dateRange}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.checkinStatus,
                      { color: currentWeekRecord ? colors.success : colors.warning },
                    ]}>
                    {currentWeekRecord ? t('Записано ✓') : t('Не заполнено')}
                  </Text>
                </View>

                <View style={styles.checkinForm}>
                  {/* Question 1 */}
                  <View style={styles.questionBlock}>
                    <View style={styles.questionHeader}>
                      <Text style={[styles.questionLabel, { color: colors.text }]}>
                        {t('1. Как прошла неделя?')}
                      </Text>
                      <Text
                        style={[
                          styles.ratingVerbal,
                          { color: ratingColor(draftRating) },
                        ]}>
                        {t(RATING_LABELS[draftRating])}
                      </Text>
                    </View>
                    <View style={styles.ratingBar}>
                      {([1, 2, 3, 4, 5] as const).map((r) => {
                        const selected = draftRating === r;
                        const c = ratingColor(r);
                        return (
                          <Pressable
                            key={r}
                            onPress={() => setDraftRating(r)}
                            style={[
                              styles.ratingCell,
                              {
                                backgroundColor: selected
                                  ? withAlpha(c, colors.isDark ? 0.22 : 0.14)
                                  : colors.surfaceSubtle,
                                borderColor: selected ? c : 'transparent',
                              },
                            ]}>
                            <Text
                              style={[
                                styles.ratingText,
                                { color: selected ? c : colors.muted },
                              ]}>
                              {r}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {/* Question 2 */}
                  <View style={styles.questionBlock}>
                    <Text style={[styles.questionLabel, { color: colors.text }]}>
                      {t('2. Что получилось лучше всего?')}
                    </Text>
                    <TextInput
                      value={draftWin}
                      onChangeText={setDraftWin}
                      multiline
                      placeholder={t('Например: 4 тренировки, не залипал в Reels по вечерам…')}
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.textarea,
                        { backgroundColor: colors.surfaceSubtle, color: colors.text },
                        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                      ]}
                    />
                  </View>

                  {/* Question 3 */}
                  <View style={styles.questionBlock}>
                    <Text style={[styles.questionLabel, { color: colors.text }]}>
                      {t('3. Что поправить на следующей неделе?')}
                    </Text>
                    <TextInput
                      value={draftAdj}
                      onChangeText={setDraftAdj}
                      multiline
                      placeholder={t('Например: ложиться до 23:30 и убрать телефон из спальни…')}
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.textarea,
                        { backgroundColor: colors.surfaceSubtle, color: colors.text },
                        Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                      ]}
                    />
                  </View>

                  <Pressable
                    onPress={() => void handleSaveCheckin()}
                    disabled={(!draftWin.trim() && !draftAdj.trim()) || savingCheckin}
                    style={[
                      styles.saveBtn,
                      {
                        backgroundColor: colors.accent,
                        opacity:
                          (!draftWin.trim() && !draftAdj.trim()) || savingCheckin ? 0.45 : 1,
                      },
                    ]}>
                    <Text style={[styles.saveBtnText, { color: colors.accentText }]}>
                      {currentWeekRecord
                        ? t('Обновить итог недели')
                        : t('Сохранить итог недели')}
                    </Text>
                  </Pressable>
                </View>

                {/* Past weeks log */}
                {checkins.length > 0 ? (
                  <>
                    <View
                      style={[styles.historyDivider, { backgroundColor: colors.line }]}
                    />
                    <View style={styles.historySection}>
                      <View style={styles.historySectionHead}>
                        <Text style={[styles.historySectionTitle, { color: colors.text }]}>
                          {t('Прошлые недели')}
                        </Text>
                        <View style={styles.rhythmDots}>
                          {[...checkins].reverse().slice(-12).map((w) => (
                            <View
                              key={`dot-${w.id}`}
                              style={[
                                styles.rhythmBar,
                                {
                                  height: 6 + Math.min(5, Math.max(1, w.rating)) * 3,
                                  backgroundColor: ratingColor(w.rating),
                                },
                              ]}
                            />
                          ))}
                        </View>
                      </View>

                      {checkins.map((item: YearlyCheckinRecord, idx) => {
                        const r = Math.min(5, Math.max(1, item.rating)) as 1 | 2 | 3 | 4 | 5;
                        const c = ratingColor(r);
                        return (
                          <View
                            key={item.id}
                            style={[
                              styles.historyItem,
                              idx < checkins.length - 1
                                ? {
                                    borderBottomWidth: StyleSheet.hairlineWidth,
                                    borderBottomColor: colors.line,
                                    paddingBottom: 14,
                                  }
                                : null,
                            ]}>
                            <View style={styles.historyHead}>
                              <Text style={[styles.historyWeek, { color: colors.text }]}>
                                {t('Неделя {num}', { num: item.weekNumber })}
                                {item.dateRange ? ` · ${item.dateRange}` : ''}
                              </Text>
                              <View style={styles.historyHeadRight}>
                                <Text style={[styles.historyScore, { color: c }]}>
                                  {r}/5 · {t(RATING_LABELS[r])}
                                </Text>
                                <Pressable
                                  accessibilityLabel={t('Удалить')}
                                  onPress={() =>
                                    setConfirmAction({
                                      kind: 'deleteCheckin',
                                      id: item.id,
                                      title: t('Удалить запись недели?'),
                                      message: t('Неделя {num}', { num: item.weekNumber }),
                                    })
                                  }
                                  hitSlop={6}>
                                  <AppIcon name="trash" size={12} color={colors.muted} />
                                </Pressable>
                              </View>
                            </View>
                            {item.win ? (
                              <Text style={[styles.historyBody, { color: colors.text }]}>
                                <Text style={{ color: colors.muted }}>{t('Победа')}: </Text>
                                {item.win}
                              </Text>
                            ) : null}
                            {item.adjustment ? (
                              <Text style={[styles.historyAdj, { color: colors.muted }]}>
                                <Text style={{ fontWeight: '600' }}>{t('Правка')}: </Text>
                                {item.adjustment}
                              </Text>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <GoalEditorModal
        visible={goalModalOpen}
        editingGoal={editingGoal}
        linkOptions={linkOptions}
        colors={colors}
        onClose={() => setGoalModalOpen(false)}
        onSubmit={async (payload) => {
          if (editingGoal) {
            await updateYearlyGoal(editingGoal.id, payload);
          } else {
            await createYearlyGoal(activeYear, payload);
          }
          await loadYearData(activeYear);
        }}
      />

      <ConfirmDialog
        visible={Boolean(confirmAction)}
        title={confirmAction?.title ?? ''}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void executeConfirmedAction()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingVertical: 24,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 1120,
    gap: 18,
  },
  topHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  titleBlock: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  pageTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.9,
    fontVariant: ['tabular-nums'],
  },
  pageSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  themeInput: {
    fontSize: 14,
    paddingVertical: 4,
    borderBottomWidth: 1,
  },
  yearTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  yearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  yearText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  addYearBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  coachStrip: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 5,
  },
  coachTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  coachDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  coachLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  coachHeadline: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  coachDetail: {
    fontSize: 13,
    lineHeight: 19,
  },
  columns: {
    gap: 16,
  },
  columnsDesktop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  columnsMobile: {
    flexDirection: 'column',
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
    gap: 16,
  },
  rightCol: {
    width: '100%',
  },
  rightColDesktop: {
    width: 360,
    flexGrow: 0,
    flexShrink: 0,
  },
  panel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 10,
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  panelMeta: {
    fontSize: 13,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyBox: {
    paddingHorizontal: 18,
    paddingBottom: 22,
    paddingTop: 4,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 20,
  },
  goalRow: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 10,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  goalMain: {
    flex: 1,
    gap: 3,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
  goalMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  paceLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  linkHint: {
    fontSize: 13,
    fontWeight: '500',
  },
  goalRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalVal: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  stepBtn: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  stepBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  trackWrap: {
    height: 6,
    borderRadius: 999,
    position: 'relative',
    overflow: 'visible',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
  },
  yearMarker: {
    position: 'absolute',
    top: -3,
    width: 2,
    height: 12,
    borderRadius: 2,
    opacity: 0.65,
  },
  milestonesWrap: {
    marginTop: 2,
    gap: 7,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  milestoneDot: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  antiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  antiMain: {
    flex: 1,
    gap: 2,
  },
  antiText: {
    fontSize: 14.5,
    fontWeight: '500',
    lineHeight: 20,
  },
  antiSub: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  antiStreak: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  slipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  slipBtnText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  antiInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  antiInput: {
    flex: 1,
    height: 36,
    fontSize: 13.5,
  },
  antiAddBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  checkinTitleWrap: {
    gap: 2,
  },
  checkinSubtitle: {
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  checkinStatus: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  checkinForm: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    gap: 14,
  },
  questionBlock: {
    gap: 6,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  questionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  ratingVerbal: {
    fontSize: 13,
    fontWeight: '700',
  },
  ratingBar: {
    flexDirection: 'row',
    gap: 6,
  },
  ratingCell: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  ratingText: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  textarea: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    lineHeight: 19,
    minHeight: 54,
    textAlignVertical: 'top',
  },
  saveBtn: {
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  historyDivider: {
    height: StyleSheet.hairlineWidth,
  },
  historySection: {
    padding: 18,
    gap: 14,
  },
  historySectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  historySectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rhythmDots: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    height: 22,
  },
  rhythmBar: {
    width: 6,
    borderRadius: 3,
  },
  historyItem: {
    gap: 5,
  },
  historyHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  historyHeadRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyWeek: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  historyScore: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  historyBody: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  historyAdj: {
    fontSize: 13,
    lineHeight: 18,
  },
});
