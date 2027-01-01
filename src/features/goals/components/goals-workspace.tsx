import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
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
import { SortableHandle, SortableList, useSortableScroll } from '@/components/sortable-list';
import { useToast } from '@/components/toast-context';
import {
  buildCoachVerdict,
  pickSlipToast,
  pickStepToast,
} from '@/features/goals/coach-voice';
import { CheckinEditorModal } from '@/features/goals/components/checkin-editor-modal';
import { CheckinsArchiveModal } from '@/features/goals/components/checkins-archive-modal';
import { GoalEditorModal } from '@/features/goals/components/goal-editor-modal';
import {
  GoalsFeedbackOverlay,
  type SparkBurstSignal,
} from '@/features/goals/components/goals-atmosphere';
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
  reorderYearlyAntiGoals,
  reorderYearlyGoals,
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

  const { scroll: goalsScroll, scrollRef, scrollProps } = useSortableScroll();
  const reorderQueue = useRef<Promise<void>>(Promise.resolve());

  // Theme inline edit
  const [editingTheme, setEditingTheme] = useState(false);
  const [themeDraft, setThemeDraft] = useState('');

  // Goal editor modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<YearlyGoalRecord | null>(null);

  // Quick anti-goal input
  const [antiDraft, setAntiDraft] = useState('');

  // Current week check-in form
  const [draftRating, setDraftRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [draftWin, setDraftWin] = useState('');
  const [draftAdj, setDraftAdj] = useState('');
  const [savingCheckin, setSavingCheckin] = useState(false);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [editingCheckin, setEditingCheckin] = useState<YearlyCheckinRecord | null>(null);

  // Living atmosphere click reactions
  const screenRef = useRef<ComponentRef<typeof View>>(null);
  const [burstSignal, setBurstSignal] = useState<SparkBurstSignal | null>(null);
  const [slipSignal, setSlipSignal] = useState(0);

  const triggerSparkBurst = useCallback((event?: GestureResponderEvent) => {
    const pageX = event?.nativeEvent?.pageX;
    const pageY = event?.nativeEvent?.pageY;
    if (
      typeof pageX === 'number' &&
      typeof pageY === 'number' &&
      screenRef.current
    ) {
      screenRef.current.measureInWindow((sx, sy) => {
        setBurstSignal({
          id: Date.now() + Math.random(),
          x: Math.max(24, pageX - sx),
          y: Math.max(24, pageY - sy),
        });
      });
    } else {
      setBurstSignal({ id: Date.now() + Math.random(), x: 260, y: 260 });
    }
  }, []);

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
  const timeMetrics = useMemo(
    () => computeYearTimeMetrics(activeYear),
    [activeYear],
  );
  const currentWeek = useMemo(
    () => getCurrentWeekInfo(activeYear),
    [activeYear],
  );

  const goals = useMemo(() => overview?.goals ?? [], [overview?.goals]);
  const antiGoals = useMemo(
    () => overview?.antiGoals ?? [],
    [overview?.antiGoals],
  );
  const checkins = useMemo(
    () => overview?.checkins ?? [],
    [overview?.checkins],
  );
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

  const chronologicalCheckins = useMemo(
    () => [...checkins].sort((a, b) => a.weekNumber - b.weekNumber),
    [checkins],
  );
  const activeHistoryIndex = useMemo(() => {
    if (checkins.length === 0) return -1;
    if (selectedHistoryId) {
      const idx = checkins.findIndex((c) => c.id === selectedHistoryId);
      if (idx >= 0) return idx;
    }
    return 0;
  }, [checkins, selectedHistoryId]);
  const activeHistoryItem =
    activeHistoryIndex >= 0 ? checkins[activeHistoryIndex] : null;
  const avgWeekRating = useMemo(() => {
    if (checkins.length === 0) return null;
    const sum = checkins.reduce((acc, c) => acc + c.rating, 0);
    return (sum / checkins.length).toFixed(1);
  }, [checkins]);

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

  function patchActiveGoals(updater: (goals: YearlyGoalRecord[]) => YearlyGoalRecord[]) {
    setOverview((prev) => (prev ? { ...prev, goals: updater(prev.goals) } : prev));
  }

  function saveOrder(kind: 'goals' | 'antiGoals', orderedIds: string[]) {
    const year = activeYear;
    const save = kind === 'goals' ? reorderYearlyGoals : reorderYearlyAntiGoals;
    // One at a time, so quick successive moves cannot be saved out of order.
    reorderQueue.current = reorderQueue.current
      .then(() => save(year, orderedIds))
      .catch(async () => {
        toast.show({ title: t('Не удалось сохранить порядок'), tone: 'danger' });
        const fresh = await getYearlyOverview(year).catch(() => null);
        if (!fresh) return;
        setOverview((prev) =>
          prev?.plan.year === year ? { ...prev, [kind]: fresh[kind] } : prev,
        );
      });
  }

  function handleReorderGoals(orderedIds: string[]) {
    const byId = new Map(goals.map((g) => [g.id, g]));
    patchActiveGoals(() => orderedIds.flatMap((id) => byId.get(id) ?? []));
    saveOrder('goals', orderedIds);
  }

  function handleReorderAntiGoals(orderedIds: string[]) {
    const byId = new Map(antiGoals.map((a) => [a.id, a]));
    const next = orderedIds.flatMap((id) => byId.get(id) ?? []);
    setOverview((prev) => (prev ? { ...prev, antiGoals: next } : prev));
    saveOrder('antiGoals', orderedIds);
  }

  async function handleBumpGoal(
    goal: YearlyGoalRecord,
    delta: number,
    event?: GestureResponderEvent,
  ) {
    if (goal.linkedModule) return;
    if (goal.type === 'binary') {
      const nextDone = !goal.done;
      patchActiveGoals((list) =>
        list.map((g) => (g.id === goal.id ? { ...g, done: nextDone } : g)),
      );
      if (nextDone) {
        triggerSparkBurst(event);
        toast.show({ title: t(pickStepToast()) });
      }
      await updateYearlyGoal(goal.id, { done: nextDone });
      return;
    }
    const nextVal = Math.max(0, Math.min(goal.targetValue, goal.currentValue + delta));
    if (nextVal === goal.currentValue) return;
    patchActiveGoals((list) =>
      list.map((g) => (g.id === goal.id ? { ...g, currentValue: nextVal } : g)),
    );
    await updateYearlyGoal(goal.id, { currentValue: nextVal });
    if (delta > 0) {
      triggerSparkBurst(event);
      toast.show({
        title: t(pickStepToast()),
      });
    }
  }

  async function handleToggleMilestone(
    goal: YearlyGoalRecord,
    milestoneId: string,
    event?: GestureResponderEvent,
  ) {
    const target = goal.milestones.find((m) => m.id === milestoneId);
    const willBeDone = target ? !target.done : false;
    const nextMilestones = goal.milestones.map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m,
    );
    const doneCount = nextMilestones.filter((m) => m.done).length;
    patchActiveGoals((list) =>
      list.map((g) =>
        g.id === goal.id
          ? { ...g, milestones: nextMilestones, currentValue: doneCount }
          : g,
      ),
    );
    if (willBeDone) {
      triggerSparkBurst(event);
      toast.show({ title: t(pickStepToast()) });
    }
    await updateYearlyGoal(goal.id, { milestones: nextMilestones });
  }

  async function handleAddAntiGoal() {
    const rule = antiDraft.trim();
    if (!rule) return;
    setAntiDraft('');
    await createYearlyAntiGoal(activeYear, rule);
    await loadYearData(activeYear);
  }

  async function persistCheckin(payload: {
    weekNumber: number;
    dateRange: string;
    rating: 1 | 2 | 3 | 4 | 5;
    win: string;
    adjustment: string;
  }) {
    await saveYearlyCheckin(activeYear, payload);
    await loadYearData(activeYear);
    toast.show({ title: t('Итог недели сохранён') });
  }

  async function handleSaveCheckin() {
    if ((!draftWin.trim() && !draftAdj.trim()) || savingCheckin) return;
    setSavingCheckin(true);
    try {
      await persistCheckin({
        weekNumber: currentWeek.weekNumber,
        dateRange: currentWeek.dateRange,
        rating: draftRating,
        win: draftWin.trim(),
        adjustment: draftAdj.trim(),
      });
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
      setSlipSignal((n) => n + 1);
      toast.show({
        title: t(pickSlipToast()),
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
    <View ref={screenRef} style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        ref={scrollRef}
        {...scrollProps}
        contentContainerStyle={[
          styles.scrollContent,
          !isDesktop ? styles.scrollContentMobile : null,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={[styles.container, !isDesktop ? styles.containerMobile : null]}>
          {/* Top Bar: Year + Editable Theme + Year Switcher */}
          <View style={[styles.topHeader, !isDesktop ? styles.topHeaderMobile : null]}>
            <View style={[styles.titleBlock, !isDesktop ? styles.titleBlockMobile : null]}>
              <Text
                style={[
                  styles.pageTitle,
                  !isDesktop ? styles.pageTitleMobile : null,
                  { color: colors.text },
                ]}>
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

            <View style={styles.topControlsRight}>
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
              !isDesktop ? styles.coachStripMobile : null,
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
                    : 'transparent',
              },
            ]}>
            <View style={styles.coachTextCol}>
              <Text style={[styles.coachLabel, { color: coachToneColor }]}>
                {coachVerdict.label}
              </Text>
              <Text
                style={[
                  styles.coachHeadline,
                  !isDesktop ? styles.coachHeadlineMobile : null,
                  { color: colors.text },
                ]}>
                {coachVerdict.headline}
              </Text>
            </View>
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
                  <SortableList
                    items={goals}
                    scroll={goalsScroll}
                    onReorder={handleReorderGoals}
                    renderItem={(goal, idx) => {
                    const pct = computeGoalProgress(goal);
                    const pace = computeGoalPace(goal, timeMetrics.elapsedPercent);
                    const paceColor =
                      pace.status === 'ahead'
                        ? colors.success
                        : pace.status === 'behind'
                          ? colors.warning
                          : colors.muted;
                    const isLast = idx === goals.length - 1;
                    const typeBadgeLabel =
                      goal.type === 'binary'
                        ? t('Разовая')
                        : goal.type === 'milestones'
                          ? t('Этапы')
                          : t('Счётчик');
                    const stepperOrValue =
                      goal.type === 'counter' && !goal.linkedModule ? (
                        <View
                          style={[
                            styles.stepperPill,
                            !isDesktop ? styles.stepperPillMobile : null,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderColor: colors.line,
                            },
                          ]}>
                          <Pressable
                            accessibilityLabel={t('Уменьшить на 1')}
                            disabled={goal.currentValue <= 0}
                            onPress={() => void handleBumpGoal(goal, -1)}
                            style={({ hovered }: { hovered?: boolean }) => [
                              styles.stepperSideBtn,
                              !isDesktop ? styles.stepperSideBtnMobile : null,
                              {
                                borderRightWidth: StyleSheet.hairlineWidth,
                                borderRightColor: colors.line,
                                backgroundColor:
                                  hovered && goal.currentValue > 0
                                    ? colors.surfaceActive
                                    : 'transparent',
                                opacity: goal.currentValue <= 0 ? 0.3 : 1,
                              },
                            ]}>
                            <Text style={[styles.stepperSign, { color: colors.muted }]}>
                              −
                            </Text>
                          </Pressable>

                          <View style={styles.stepperValueWrap}>
                            <Text style={[styles.stepperValueMain, { color: colors.text }]}>
                              {goal.currentValue}
                            </Text>
                            <Text
                              style={[styles.stepperValueTarget, { color: colors.muted }]}>
                              /{goal.targetValue}
                              {goal.unit ? ` ${goal.unit}` : ''}
                            </Text>
                          </View>

                          <Pressable
                            accessibilityLabel={t('Увеличить на 1')}
                            disabled={goal.currentValue >= goal.targetValue}
                            onPress={(e) => void handleBumpGoal(goal, 1, e)}
                            style={({ hovered }: { hovered?: boolean }) => [
                              styles.stepperSideBtn,
                              !isDesktop ? styles.stepperSideBtnMobile : null,
                              {
                                borderLeftWidth: StyleSheet.hairlineWidth,
                                borderLeftColor: colors.line,
                                backgroundColor:
                                  hovered && goal.currentValue < goal.targetValue
                                    ? withAlpha(
                                        colors.success,
                                        0.2,
                                      )
                                    : 'transparent',
                                opacity: goal.currentValue >= goal.targetValue ? 0.3 : 1,
                              },
                            ]}>
                            <Text style={[styles.stepperSign, { color: colors.text }]}>
                              +
                            </Text>
                          </Pressable>
                        </View>
                      ) : goal.type !== 'binary' ? (
                        <Text style={[styles.goalVal, { color: colors.text }]}>
                          {goal.type === 'milestones'
                            ? `${goal.milestones.filter((m) => m.done).length} / ${goal.milestones.length}`
                            : `${goal.currentValue} / ${goal.targetValue}${goal.unit ? ` ${goal.unit}` : ''}`}
                        </Text>
                      ) : null;

                    const goalActionIcons = (
                      <View style={styles.goalActionIcons}>
                        <Pressable
                          accessibilityLabel={t('Редактировать цель')}
                          hitSlop={4}
                          onPress={() => {
                            setEditingGoal(goal);
                            setGoalModalOpen(true);
                          }}
                          style={({ hovered }: { hovered?: boolean }) => [
                            styles.iconBtn,
                            hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                          ]}>
                          <AppIcon name="edit" size={13} color={colors.muted} />
                        </Pressable>

                        <Pressable
                          accessibilityLabel={t('Удалить')}
                          hitSlop={4}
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
                    );

                    const metaBadges = (
                      <View style={styles.goalMetaRow}>
                        <Text style={[styles.typePillText, { color: colors.muted }]}>
                          {typeBadgeLabel}
                        </Text>
                        {goal.type === 'binary' ? (
                          goal.done ? (
                            <Text style={[styles.paceLabel, { color: colors.success }]}>
                              {t('Выполнено')}
                            </Text>
                          ) : null
                        ) : (
                          <Text style={[styles.paceLabel, { color: paceColor }]}>
                            {pace.text}
                          </Text>
                        )}
                        {goal.linkedLabel ? (
                          <Text style={[styles.linkHint, { color: colors.info }]}>
                            · {t('Авто')}: {goal.linkedLabel}
                          </Text>
                        ) : null}
                      </View>
                    );

                    return (
                      <View
                        style={[
                          styles.goalRow,
                          !isDesktop ? styles.goalRowMobile : null,
                          !isLast
                            ? {
                                borderBottomWidth: StyleSheet.hairlineWidth,
                                borderBottomColor: colors.line,
                              }
                            : null,
                        ]}>
                        {isDesktop ? (
                          <View style={styles.goalHeader}>
                            {goals.length > 1 ? <SortableHandle /> : null}
                            {goal.type === 'binary' ? (
                              <Pressable
                                accessibilityLabel={
                                  goal.done
                                    ? t('Снять отметку выполнения')
                                    : t('Отметить выполненной')
                                }
                                hitSlop={6}
                                onPress={(e) => void handleBumpGoal(goal, 1, e)}
                                style={[
                                  styles.binaryCheck,
                                  {
                                    backgroundColor: goal.done
                                      ? colors.success
                                      : 'transparent',
                                    borderColor: goal.done
                                      ? colors.success
                                      : colors.muted,
                                  },
                                ]}>
                                {goal.done ? (
                                  <AppIcon name="check" size={13} color="#FFFFFF" />
                                ) : null}
                              </Pressable>
                            ) : null}

                            <View style={styles.goalMain}>
                              <Text
                                style={[
                                  styles.goalTitle,
                                  {
                                    color:
                                      goal.type === 'binary' && goal.done
                                        ? colors.muted
                                        : colors.text,
                                    textDecorationLine:
                                      goal.type === 'binary' && goal.done
                                        ? 'line-through'
                                        : 'none',
                                  },
                                ]}>
                                {goal.title}
                              </Text>
                              {metaBadges}
                            </View>

                            <View style={styles.goalRight}>
                              {stepperOrValue}
                              {goalActionIcons}
                            </View>
                          </View>
                        ) : (
                          <View style={styles.goalMobileStack}>
                            <View style={styles.goalMobileTop}>
                              {goals.length > 1 ? <SortableHandle compact /> : null}
                              {goal.type === 'binary' ? (
                                <Pressable
                                  accessibilityLabel={
                                    goal.done
                                      ? t('Снять отметку выполнения')
                                      : t('Отметить выполненной')
                                  }
                                  hitSlop={8}
                                  onPress={(e) => void handleBumpGoal(goal, 1, e)}
                                  style={[
                                    styles.binaryCheck,
                                    styles.binaryCheckMobile,
                                    {
                                      backgroundColor: goal.done
                                        ? colors.success
                                        : 'transparent',
                                      borderColor: goal.done
                                        ? colors.success
                                        : colors.muted,
                                    },
                                  ]}>
                                  {goal.done ? (
                                    <AppIcon name="check" size={14} color="#FFFFFF" />
                                  ) : null}
                                </Pressable>
                              ) : null}
                              <Text
                                style={[
                                  styles.goalTitle,
                                  styles.goalTitleMobile,
                                  {
                                    color:
                                      goal.type === 'binary' && goal.done
                                        ? colors.muted
                                        : colors.text,
                                    textDecorationLine:
                                      goal.type === 'binary' && goal.done
                                        ? 'line-through'
                                        : 'none',
                                  },
                                ]}>
                                {goal.title}
                              </Text>
                              {goalActionIcons}
                            </View>

                            <View style={styles.goalMobileBottom}>
                              <View style={styles.goalMobileMetaWrap}>{metaBadges}</View>
                              {stepperOrValue}
                            </View>
                          </View>
                        )}

                        {/* Progress visual tailored by goal type */}
                        {goal.type === 'counter' ? (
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
                        ) : goal.type === 'milestones' && goal.milestones.length > 0 ? (
                          <View style={styles.segmentedTrack}>
                            {goal.milestones.map((m) => (
                              <View
                                key={`seg-${m.id}`}
                                style={[
                                  styles.segmentBar,
                                  {
                                    backgroundColor: m.done
                                      ? colors.success
                                      : colors.surfaceSubtle,
                                  },
                                ]}
                              />
                            ))}
                          </View>
                        ) : null}

                        {/* Clickable milestones if type === 'milestones' */}
                        {goal.type === 'milestones' && goal.milestones.length > 0 ? (
                          <View style={styles.milestonesWrap}>
                            {goal.milestones.map((m) => (
                              <Pressable
                                key={m.id}
                                onPress={(e) => void handleToggleMilestone(goal, m.id, e)}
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
                    }}
                  />
                )}
              </View>

              {/* Anti-Goals / Rules without slipping */}
              <View
                style={[
                  styles.panel,
                  { backgroundColor: colors.surface, borderColor: colors.line },
                ]}>
                <View
                  style={[
                    styles.panelHead,
                    !isDesktop ? styles.panelHeadWrap : null,
                  ]}>
                  <Text style={[styles.panelTitle, { color: colors.text }]}>
                    {t('Правила года (без срыва)')}
                  </Text>
                  <Text style={[styles.panelMeta, { color: colors.muted }]}>
                    {t('Счётчик идёт сам')}
                  </Text>
                </View>

                <SortableList
                  items={antiGoals}
                  scroll={goalsScroll}
                  onReorder={handleReorderAntiGoals}
                  renderItem={(item: YearlyAntiGoalRecord, idx) => {
                  const slipBtn = (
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
                        !isDesktop ? styles.slipBtnMobile : null,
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
                  );

                  const deleteBtn = (
                    <Pressable
                      accessibilityLabel={t('Удалить')}
                      hitSlop={4}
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
                  );

                  return (
                    <View
                      style={[
                        isDesktop ? styles.antiRow : styles.antiRowMobile,
                        idx < antiGoals.length - 1
                          ? {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: colors.line,
                            }
                          : null,
                      ]}>
                      {isDesktop ? (
                        <>
                          {antiGoals.length > 1 ? <SortableHandle /> : null}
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

                          {slipBtn}
                          {deleteBtn}
                        </>
                      ) : (
                        <>
                          <View style={styles.antiMobileTop}>
                            {antiGoals.length > 1 ? <SortableHandle compact /> : null}
                            <Text
                              style={[
                                styles.antiText,
                                styles.antiTextMobile,
                                { color: colors.text },
                              ]}>
                              {item.rule}
                            </Text>
                            <Text style={[styles.antiStreak, { color: colors.success }]}>
                              {item.cleanDays} {t('дн.')}
                            </Text>
                          </View>
                          <View style={styles.antiMobileBottom}>
                            <Text style={[styles.antiSub, { color: colors.muted }]}>
                              {t('Рекорд: {days} дн.', { days: item.bestStreakDays })}
                            </Text>
                            <View style={styles.antiMobileActions}>
                              {slipBtn}
                              {deleteBtn}
                            </View>
                          </View>
                        </>
                      )}
                    </View>
                  );
                  }}
                />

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
                              !isDesktop ? styles.ratingCellMobile : null,
                              {
                                backgroundColor: selected
                                  ? withAlpha(c, 0.22)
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

                {/* Past weeks browser (constant height for 1..52 weeks) */}
                {checkins.length > 0 && activeHistoryItem ? (
                  <>
                    <View
                      style={[styles.historyDivider, { backgroundColor: colors.line }]}
                    />
                    <View style={styles.historySection}>
                      <View style={styles.historySectionHead}>
                        <View style={styles.historyTitleGroup}>
                          <Text style={[styles.historySectionTitle, { color: colors.text }]}>
                            {t('История')} · {checkins.length}
                          </Text>
                          {avgWeekRating ? (
                            <Text style={[styles.historyAvgText, { color: colors.muted }]}>
                              {t('Среднее: {avg} / 5', { avg: avgWeekRating })}
                            </Text>
                          ) : null}
                        </View>
                        <Pressable
                          onPress={() => setArchiveModalOpen(true)}
                          style={({ hovered }: { hovered?: boolean }) => [
                            styles.archiveOpenBtn,
                            {
                              backgroundColor: hovered
                                ? colors.surfaceActive
                                : colors.surfaceSubtle,
                            },
                          ]}>
                          <Text style={[styles.archiveOpenText, { color: colors.text }]}>
                            {t('Весь архив')}
                          </Text>
                        </Pressable>
                      </View>

                      {/* Clickable rhythm timeline strip */}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.rhythmStripContent}>
                        {chronologicalCheckins.map((w) => {
                          const isSelected = w.id === activeHistoryItem.id;
                          const c = ratingColor(w.rating);
                          const barH = 8 + Math.min(5, Math.max(1, w.rating)) * 4;
                          return (
                            <Pressable
                              key={`bar-${w.id}`}
                              accessibilityLabel={t('Неделя {num}', { num: w.weekNumber })}
                              onPress={() => setSelectedHistoryId(w.id)}
                              style={({ hovered }: { hovered?: boolean }) => [
                                styles.rhythmBarBtn,
                                !isDesktop ? styles.rhythmBarBtnMobile : null,
                                {
                                  opacity: isSelected ? 1 : hovered ? 0.8 : 0.36,
                                },
                              ]}>
                              <View
                                style={[
                                  styles.rhythmBar,
                                  {
                                    height: barH,
                                    backgroundColor: c,
                                  },
                                ]}
                              />
                              <View
                                style={[
                                  styles.rhythmBarIndicator,
                                  {
                                    backgroundColor: isSelected ? c : 'transparent',
                                  },
                                ]}
                              />
                            </Pressable>
                          );
                        })}
                      </ScrollView>

                      {/* Single focused week reader */}
                      {(() => {
                        const r = Math.min(
                          5,
                          Math.max(1, activeHistoryItem.rating),
                        ) as 1 | 2 | 3 | 4 | 5;
                        const c = ratingColor(r);
                        const canGoOlder = activeHistoryIndex < checkins.length - 1;
                        const canGoNewer = activeHistoryIndex > 0;
                        return (
                          <View
                            style={[
                              styles.focusedWeekBox,
                              { backgroundColor: colors.surfaceSubtle },
                            ]}>
                            <View style={styles.focusedWeekNav}>
                              <Pressable
                                accessibilityLabel={t('Предыдущая неделя')}
                                disabled={!canGoOlder}
                                onPress={() => {
                                  if (canGoOlder) {
                                    setSelectedHistoryId(checkins[activeHistoryIndex + 1].id);
                                  }
                                }}
                                style={({ hovered }: { hovered?: boolean }) => [
                                  styles.weekNavArrow,
                                  {
                                    opacity: canGoOlder ? 1 : 0.28,
                                    backgroundColor:
                                      hovered && canGoOlder
                                        ? colors.surfaceActive
                                        : 'transparent',
                                  },
                                ]}>
                                <AppIcon name="chevronLeft" size={14} color={colors.text} />
                              </Pressable>

                              <View style={styles.focusedWeekMeta}>
                                <Text
                                  numberOfLines={1}
                                  style={[styles.historyWeek, { color: colors.text }]}>
                                  {t('Неделя {num}', { num: activeHistoryItem.weekNumber })}
                                  {activeHistoryItem.dateRange
                                    ? ` · ${activeHistoryItem.dateRange}`
                                    : ''}
                                </Text>
                                <Text style={[styles.historyScore, { color: c }]}>
                                  {r}/5 · {t(RATING_LABELS[r])}
                                </Text>
                              </View>

                              <Pressable
                                accessibilityLabel={t('Следующая неделя')}
                                disabled={!canGoNewer}
                                onPress={() => {
                                  if (canGoNewer) {
                                    setSelectedHistoryId(checkins[activeHistoryIndex - 1].id);
                                  }
                                }}
                                style={({ hovered }: { hovered?: boolean }) => [
                                  styles.weekNavArrow,
                                  {
                                    opacity: canGoNewer ? 1 : 0.28,
                                    backgroundColor:
                                      hovered && canGoNewer
                                        ? colors.surfaceActive
                                        : 'transparent',
                                  },
                                ]}>
                                <AppIcon name="chevronRight" size={14} color={colors.text} />
                              </Pressable>
                            </View>

                            {activeHistoryItem.win ? (
                              <Text style={[styles.historyBody, { color: colors.text }]}>
                                <Text style={{ color: colors.muted }}>{t('Победа')}: </Text>
                                {activeHistoryItem.win}
                              </Text>
                            ) : null}
                            {activeHistoryItem.adjustment ? (
                              <Text style={[styles.historyAdj, { color: colors.muted }]}>
                                <Text style={{ fontWeight: '500' }}>{t('Правка')}: </Text>
                                {activeHistoryItem.adjustment}
                              </Text>
                            ) : null}

                            <View style={styles.focusedWeekFooter}>
                              <Pressable
                                onPress={() => setEditingCheckin(activeHistoryItem)}
                                style={({ hovered }: { hovered?: boolean }) => [
                                  styles.focusedActionBtn,
                                  hovered
                                    ? { backgroundColor: colors.surfaceActive }
                                    : null,
                                ]}>
                                <AppIcon name="edit" size={12} color={colors.muted} />
                                <Text
                                  style={[
                                    styles.focusedActionText,
                                    { color: colors.muted },
                                  ]}>
                                  {t('Изменить')}
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() =>
                                  setConfirmAction({
                                    kind: 'deleteCheckin',
                                    id: activeHistoryItem.id,
                                    title: t('Удалить запись недели?'),
                                    message: t('Неделя {num}', {
                                      num: activeHistoryItem.weekNumber,
                                    }),
                                  })
                                }
                                style={({ hovered }: { hovered?: boolean }) => [
                                  styles.focusedActionBtn,
                                  hovered ? { backgroundColor: colors.dangerBg } : null,
                                ]}>
                                <AppIcon name="trash" size={12} color={colors.muted} />
                                <Text
                                  style={[
                                    styles.focusedActionText,
                                    { color: colors.muted },
                                  ]}>
                                  {t('Удалить')}
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        );
                      })()}
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <GoalsFeedbackOverlay burstSignal={burstSignal} slipSignal={slipSignal} />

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

      <CheckinsArchiveModal
        visible={archiveModalOpen}
        year={activeYear}
        checkins={checkins}
        colors={colors}
        onClose={() => setArchiveModalOpen(false)}
        onEdit={(item) => setEditingCheckin(item)}
        onDelete={(item) =>
          setConfirmAction({
            kind: 'deleteCheckin',
            id: item.id,
            title: t('Удалить запись недели?'),
            message: t('Неделя {num}', { num: item.weekNumber }),
          })
        }
      />

      <CheckinEditorModal
        visible={Boolean(editingCheckin)}
        checkin={editingCheckin}
        colors={colors}
        onClose={() => setEditingCheckin(null)}
        onSubmit={persistCheckin}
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
  scrollContentMobile: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 36,
  },
  container: {
    width: '100%',
    maxWidth: 1120,
    gap: 18,
  },
  containerMobile: {
    gap: 14,
  },
  topHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  topHeaderMobile: {
    alignItems: 'flex-start',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  titleBlockMobile: {
    minWidth: 160,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: -0.9,
    fontVariant: ['tabular-nums'],
  },
  pageTitleMobile: {
    fontSize: 24,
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
  topControlsRight: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  yearTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 8,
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
    fontWeight: '500',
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
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  coachStripMobile: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  coachTextCol: {
    flex: 1,
    gap: 3,
  },
  coachLabel: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  coachHeadline: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
  },
  coachHeadlineMobile: {
    fontSize: 14,
    lineHeight: 20,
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
  panelHeadWrap: {
    flexWrap: 'wrap',
    paddingHorizontal: 15,
    rowGap: 4,
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: '600',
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
    fontWeight: '500',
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
  goalRowMobile: {
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 10,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  goalMobileStack: {
    gap: 10,
  },
  goalMobileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  goalMobileBottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  goalMobileMetaWrap: {
    flexShrink: 1,
  },
  goalActionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  goalMain: {
    flex: 1,
    gap: 3,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 20,
  },
  goalTitleMobile: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  goalMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  typePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typePillText: {
    fontSize: 12,
    fontWeight: '500',
  },
  binaryCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.75,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  binaryCheckMobile: {
    width: 24,
    height: 24,
    marginTop: 1,
  },
  segmentedTrack: {
    flexDirection: 'row',
    gap: 4,
    height: 6,
  },
  segmentBar: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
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
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  stepperPillMobile: {
    height: 36,
  },
  stepperSideBtn: {
    width: 30,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  stepperSideBtnMobile: {
    width: 36,
    height: 36,
  },
  stepperSign: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 16,
  },
  stepperValueWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 10,
  },
  stepperValueMain: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  stepperValueTarget: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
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
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneText: {
    fontSize: 14,
    lineHeight: 19,
  },
  antiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  antiRowMobile: {
    paddingHorizontal: 15,
    paddingVertical: 13,
    gap: 8,
  },
  antiMobileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  antiMobileBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  antiMobileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  antiMain: {
    flex: 1,
    gap: 2,
  },
  antiText: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  antiTextMobile: {
    flex: 1,
  },
  antiSub: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  antiStreak: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  slipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  slipBtnMobile: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  slipBtnText: {
    fontSize: 13,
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
    fontSize: 14,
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
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  checkinStatus: {
    fontSize: 13,
    fontWeight: '500',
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
    fontWeight: '500',
  },
  ratingVerbal: {
    fontSize: 13,
    fontWeight: '600',
  },
  ratingBar: {
    flexDirection: 'row',
    gap: 6,
  },
  ratingCell: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  ratingCellMobile: {
    height: 42,
  },
  ratingText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  textarea: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 19,
    minHeight: 54,
    textAlignVertical: 'top',
  },
  saveBtn: {
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '500',
  },
  historyDivider: {
    height: StyleSheet.hairlineWidth,
  },
  historySection: {
    padding: 18,
    gap: 12,
  },
  historySectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyTitleGroup: {
    gap: 2,
  },
  historySectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  historyAvgText: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  archiveOpenBtn: {
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  archiveOpenText: {
    fontSize: 12,
    fontWeight: '500',
  },
  rhythmStripContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    paddingTop: 2,
    paddingBottom: 2,
  },
  rhythmBarBtn: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingHorizontal: 2,
    height: 36,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  rhythmBarBtnMobile: {
    minWidth: 20,
    height: 42,
    paddingHorizontal: 4,
  },
  rhythmBar: {
    width: 10,
    borderRadius: 4,
  },
  rhythmBarIndicator: {
    width: 6,
    height: 2.5,
    borderRadius: 999,
  },
  focusedWeekBox: {
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  focusedWeekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  weekNavArrow: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  focusedWeekMeta: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  focusedWeekFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 2,
  },
  focusedActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    height: 26,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  focusedActionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  historyWeek: {
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  historyScore: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  historyBody: {
    fontSize: 14,
    lineHeight: 19,
  },
  historyAdj: {
    fontSize: 13,
    lineHeight: 18,
  },
});
