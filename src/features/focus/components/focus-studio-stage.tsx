import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { FlipClock } from '@/features/focus/components/flip-clock';
import { useFocus } from '@/features/focus/focus-context';
import {
  FOCUS_DURATION_PRESETS,
  FOCUS_MODE_META,
  type FocusMode,
  formatClock,
} from '@/features/focus/types';
import { createTodo, toggleTodoDone } from '@/features/todos/todos-repository';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

const MODES: readonly FocusMode[] = ['focus', 'short_break', 'long_break'];

type BreathPhase = 'inhale' | 'hold_in' | 'exhale' | 'hold_out';

const BREATH_PHASES: readonly { key: BreathPhase; label: string; scale: number }[] = [
  { key: 'inhale', label: 'Вдох…', scale: 1.28 },
  { key: 'hold_in', label: 'Пауза', scale: 1.28 },
  { key: 'exhale', label: 'Выдох…', scale: 0.84 },
  { key: 'hold_out', label: 'Пауза', scale: 0.84 },
];

function BreathingHalo({
  active,
  compact,
  accentColor,
  colors,
}: {
  active: boolean;
  compact?: boolean;
  accentColor: string;
  colors: ThemeColors;
}) {
  useLocale();
  const [phaseIdx, setPhaseIdx] = useState(0);
  const scale = useSharedValue(0.88);

  useEffect(() => {
    if (!active) {
      scale.value = withTiming(0.92, { duration: 400 });
      return;
    }

    let idx = 0;
    const applyPhase = (i: number) => {
      setPhaseIdx(i);
      const target = BREATH_PHASES[i].scale;
      scale.value = withTiming(target, {
        duration: 3800,
        easing: Easing.inOut(Easing.sin),
      });
    };

    applyPhase(0);
    const interval = setInterval(() => {
      idx = (idx + 1) % BREATH_PHASES.length;
      applyPhase(idx);
    }, 4000);

    return () => clearInterval(interval);
  }, [active, scale]);

  const outerAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const currentPhase = BREATH_PHASES[phaseIdx];

  return (
    <View style={[styles.breathWrap, compact ? styles.breathWrapCompact : null]}>
      <Animated.View
        style={[
          styles.breathRingOuter,
          compact ? styles.breathRingOuterCompact : null,
          outerAnimStyle,
          {
            backgroundColor: withAlpha(accentColor, colors.isDark ? 0.14 : 0.1),
            borderColor: withAlpha(accentColor, 0.45),
          },
        ]}>
        <View
          style={[
            styles.breathRingInner,
            compact ? styles.breathRingInnerCompact : null,
            { backgroundColor: withAlpha(accentColor, colors.isDark ? 0.24 : 0.16) },
          ]}
        />
      </Animated.View>
      <Text style={[styles.breathPhaseText, compact ? styles.breathPhaseTextCompact : null, { color: accentColor }]}>
        {active ? t(currentPhase.label) : t('Время перевести дыхание')}
      </Text>
    </View>
  );
}

type Props = {
  colors: ThemeColors;
  isDesktop: boolean;
  onOpenTaskPicker: () => void;
};

export function FocusStudioStage({ colors, isDesktop, onOpenTaskPicker }: Props) {
  useLocale();
  const db = useDatabase();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const focus = useFocus();

  const [thoughtDraft, setThoughtDraft] = useState('');
  const [thoughtSaved, setThoughtSaved] = useState(false);
  const [mobileThoughtOpen, setMobileThoughtOpen] = useState(false);
  const [completingTask, setCompletingTask] = useState(false);

  const isFlowFocus = focus.mode === 'focus' && focus.timerStyle === 'flowtime';
  const isBreak = focus.mode !== 'focus';

  const accentColor =
    focus.mode === 'short_break'
      ? colors.info
      : focus.mode === 'long_break'
        ? colors.modules.kanban
        : colors.modules.focus;

  const progressFraction = isFlowFocus
    ? Math.min(1, (focus.flowElapsedSeconds % 3600) / 3600)
    : focus.totalSeconds > 0
      ? Math.max(0, Math.min(1, (focus.totalSeconds - focus.secondsLeft) / focus.totalSeconds))
      : 0;

  const displayedClock = isFlowFocus
    ? formatClock(focus.flowElapsedSeconds)
    : formatClock(focus.secondsLeft);

  const flowSuggestedBreak = Math.max(3, Math.min(30, Math.round(focus.flowElapsedSeconds / 60 / 5)));

  async function handleParkThought() {
    const clean = thoughtDraft.trim();
    if (!clean || !userId) return;
    setThoughtDraft('');
    setMobileThoughtOpen(false);
    await createTodo(db, userId, {
      title: '',
      notes: clean,
      listId: null,
      color: 'amber',
    });
    setThoughtSaved(true);
    setTimeout(() => setThoughtSaved(false), 2400);
  }

  async function handleCompleteLinkedTodo() {
    const target = focus.completedRitual?.linkedTarget;
    if (!target || target.type !== 'todo' || completingTask) return;
    setCompletingTask(true);
    try {
      await toggleTodoDone(db, target.id, true);
      focus.linkTarget(null);
      focus.dismissRitual();
    } finally {
      setCompletingTask(false);
    }
  }

  return (
    <View style={[styles.stageRoot, isDesktop ? styles.stageRootDesktop : null]}>
      {/* Full-width ultra-thin progress hairline */}
      <View style={[styles.progressTrack, { backgroundColor: withAlpha(colors.line, 0.65) }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(progressFraction * 1000) / 10}%`,
              backgroundColor: accentColor,
            },
          ]}
        />
      </View>

      {/* Top minimal mode & style switchers (fixed height so Focus / Break / Rest never jump) */}
      <View
        style={[
          styles.topControls,
          !isDesktop ? styles.topControlsMobile : null,
          focus.isRunning ? styles.dimmedControls : null,
        ]}>
        <View style={styles.modeRow}>
          {MODES.map((m) => {
            const active = focus.mode === m;
            return (
              <View key={m} style={styles.modeItem}>
                <Pressable
                  onPress={() => focus.setMode(m)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.modeLink,
                    hovered && !active ? { backgroundColor: colors.surfaceSubtle } : null,
                  ]}>
                  {({ hovered }: { hovered?: boolean }) => (
                    <Text
                      style={[
                        styles.modeLinkText,
                        { color: active || hovered ? colors.text : colors.muted },
                      ]}>
                      {t(FOCUS_MODE_META[m].shortLabel)}
                    </Text>
                  )}
                </Pressable>
                <View
                  style={[
                    styles.modeUnderline,
                    { backgroundColor: active ? accentColor : 'transparent' },
                  ]}
                />
              </View>
            );
          })}
        </View>

        <View
          pointerEvents={
            focus.mode === 'focus' && !focus.sessionStarted && !focus.completedRitual
              ? 'auto'
              : 'none'
          }
          style={[
            styles.styleToggleSlot,
            focus.mode !== 'focus' || focus.sessionStarted || focus.completedRitual
              ? styles.hiddenSlot
              : null,
          ]}>
          <View style={styles.styleToggle}>
            <Pressable
              onPress={() => focus.setTimerStyle('countdown')}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.styleToggleBtn,
                hovered && focus.timerStyle !== 'countdown'
                  ? { backgroundColor: withAlpha(colors.text, 0.05) }
                  : null,
              ]}>
              {({ hovered }: { hovered?: boolean }) => (
                <>
                  <View
                    style={[
                      styles.styleDot,
                      {
                        backgroundColor:
                          focus.timerStyle === 'countdown' ? accentColor : 'transparent',
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.styleToggleText,
                      {
                        color:
                          focus.timerStyle === 'countdown' || hovered
                            ? colors.text
                            : colors.muted,
                      },
                    ]}>
                    {t('Таймер')}
                  </Text>
                </>
              )}
            </Pressable>

            <View style={[styles.styleDivider, { backgroundColor: colors.line }]} />

            <Pressable
              onPress={() => focus.setTimerStyle('flowtime')}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.styleToggleBtn,
                hovered && focus.timerStyle !== 'flowtime'
                  ? { backgroundColor: withAlpha(colors.text, 0.05) }
                  : null,
              ]}>
              {({ hovered }: { hovered?: boolean }) => (
                <>
                  <View
                    style={[
                      styles.styleDot,
                      {
                        backgroundColor:
                          focus.timerStyle === 'flowtime' ? accentColor : 'transparent',
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.styleToggleText,
                      {
                        color:
                          focus.timerStyle === 'flowtime' || hovered
                            ? colors.text
                            : colors.muted,
                      },
                    ]}>
                    {t('Поток')}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      {/* Center Stage: Finish Ritual OR Studio Clock */}
      {focus.completedRitual ? (
        <View style={styles.ritualWrap}>
          <View
            style={[
              styles.ritualIconBadge,
              { backgroundColor: withAlpha(colors.success, 0.14) },
            ]}>
            <AppIcon name="checkCircle" size={28} color={colors.success} />
          </View>

          <Text style={[styles.ritualTitle, { color: colors.text }]}>
            {focus.completedRitual.wasFlowtime
              ? t('Поток завершён')
              : t('Фокус-сессия завершена')}
          </Text>

          <Text style={[styles.ritualStats, { color: colors.muted }]}>
            +{focus.completedRitual.workedMinutes} {t('мин')}
            {focus.completedRitual.loggedToCalendar
              ? ` · ${t('Записано в календарь')}`
              : ''}
          </Text>

          {focus.completedRitual.linkedTarget ? (
            <View
              style={[
                styles.ritualTaskPill,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ]}>
              <AppIcon
                name={focus.completedRitual.linkedTarget.type === 'todo' ? 'todos' : 'kanban'}
                size={13}
                color={colors.muted}
              />
              <Text style={[styles.ritualTaskText, { color: colors.text }]} numberOfLines={1}>
                {focus.completedRitual.linkedTarget.title}
              </Text>
            </View>
          ) : null}

          <View style={styles.ritualActions}>
            {focus.completedRitual.linkedTarget?.type === 'todo' ? (
              <RipplePressable
                disabled={completingTask}
                onPress={handleCompleteLinkedTodo}
                style={StyleSheet.flatten([
                  styles.ritualBtn,
                  { backgroundColor: colors.success },
                ])}>
                <AppIcon name="check" size="xs" color="#FFFFFF" />
                <Text style={[styles.ritualBtnText, { color: '#FFFFFF' }]}>
                  {t('Задача готова')}
                </Text>
              </RipplePressable>
            ) : null}

            <RipplePressable
              onPress={focus.startBreakFromRitual}
              style={StyleSheet.flatten([
                styles.ritualBtn,
                { backgroundColor: colors.accent },
              ])}>
              <AppIcon name="play" size="xs" color={colors.accentText} />
              <Text style={[styles.ritualBtnText, { color: colors.accentText }]}>
                {t('Перерыв · {n}м', { n: focus.completedRitual.suggestedBreakMinutes })}
              </Text>
            </RipplePressable>

            <RipplePressable
              onPress={() => focus.startExtraMinutes(10)}
              style={StyleSheet.flatten([
                styles.ritualBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth },
              ])}>
              <Text style={[styles.ritualBtnText, { color: colors.text }]}>
                {t('+10 мин')}
              </Text>
            </RipplePressable>

            <Pressable
              onPress={focus.dismissRitual}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.ritualGhostBtn,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              {({ hovered }: { hovered?: boolean }) => (
                <Text style={[styles.ritualGhostText, { color: hovered ? colors.text : colors.muted }]}>
                  {t('Новый фокус')}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={[styles.clockCenter, !isDesktop ? styles.clockCenterMobile : null]}>
          {/* Fixed-height upper slot (Linked Task on Focus / Breathing Halo on Break) */}
          <View style={[styles.upperSlot, !isDesktop ? styles.upperSlotMobile : null]}>
            {!isBreak ? (
              focus.linkedTarget ? (
                <View style={styles.goalActiveRow}>
                  <Pressable
                    onPress={onOpenTaskPicker}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.goalTitleBtn,
                      hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                    ]}>
                    <View style={[styles.goalDot, { backgroundColor: accentColor }]} />
                    <Text style={[styles.goalTitleText, { color: colors.text }]} numberOfLines={1}>
                      {focus.linkedTarget.title}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={t('Отвязать задачу')}
                    onPress={() => focus.linkTarget(null)}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.goalClearBtn,
                      hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                    ]}>
                    <AppIcon name="close" size={12} color={colors.muted} />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={onOpenTaskPicker}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.goalAddBtn,
                    hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                  ]}>
                  {({ hovered }: { hovered?: boolean }) => (
                    <>
                      <AppIcon name="target" size={13} color={hovered ? colors.text : colors.muted} />
                      <Text
                        style={[
                          styles.goalAddText,
                          { color: hovered ? colors.text : colors.muted },
                        ]}>
                        {t('Выбрать задачу на эту сессию')}
                      </Text>
                    </>
                  )}
                </Pressable>
              )
            ) : (
              <BreathingHalo
                active={focus.isRunning}
                compact={!isDesktop}
                accentColor={accentColor}
                colors={colors}
              />
            )}
          </View>

          {/* Modern Precision Halo Clock */}
          <FlipClock
            clockText={displayedClock}
            progress={progressFraction}
            modeLabel={
              isFlowFocus
                ? t('Поток')
                : t(FOCUS_MODE_META[focus.mode].shortLabel)
            }
            isRunning={focus.isRunning}
            isDesktop={isDesktop}
            colors={colors}
            accentColor={accentColor}
          />

          {/* Fixed-height contextual line under digits */}
          <View style={styles.subMetaSlot}>
            {isFlowFocus ? (
              <Text style={[styles.subMetaText, { color: colors.muted }]}>
                {focus.sessionStarted
                  ? t('Свободный поток · перерыв ~{n}м', { n: flowSuggestedBreak })
                  : t('Свободный поток — работай, пока идёт ритм')}
              </Text>
            ) : focus.mode === 'focus' && !focus.sessionStarted ? (
              <View style={styles.presetRow}>
                {FOCUS_DURATION_PRESETS.map((mins) => {
                  const active = focus.focusMinutes === mins;
                  return (
                    <Pressable
                      key={mins}
                      onPress={() => focus.setFocusMinutes(mins)}
                      style={({ hovered }: { hovered?: boolean }) => [
                        styles.presetTextBtn,
                        active
                          ? { backgroundColor: withAlpha(accentColor, colors.isDark ? 0.2 : 0.12) }
                          : hovered
                            ? { backgroundColor: colors.surfaceSubtle }
                            : null,
                      ]}>
                      {({ hovered }: { hovered?: boolean }) => (
                        <Text
                          style={[
                            styles.presetText,
                            { color: active ? accentColor : hovered ? colors.text : colors.muted },
                          ]}>
                          {t('{n}м', { n: mins })}
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={[styles.subMetaText, { color: colors.muted }]}>
                {isBreak
                  ? t(FOCUS_MODE_META[focus.mode].label)
                  : `${t(focus.analytics.stateMeta.shortLabel)} · ${t('Цель {n}м', {
                      n: focus.settings.dailyGoalMinutes,
                    })}`}
              </Text>
            )}
          </View>

          {/* Clean Transport Controls */}
          <View style={styles.transportRow}>
            {!isFlowFocus && (focus.sessionStarted || focus.isRunning) ? (
              <RipplePressable
                accessibilityLabel={t('Сбросить')}
                onPress={focus.reset}
                style={StyleSheet.flatten([
                  styles.transportIconBtn,
                  { backgroundColor: colors.surfaceSubtle },
                ])}>
                <AppIcon name="reset" size="sm" color={colors.muted} />
              </RipplePressable>
            ) : null}

            <RipplePressable
              onPress={focus.toggle}
              style={StyleSheet.flatten([
                styles.primaryPlayBtn,
                { backgroundColor: focus.isRunning ? colors.surfaceSubtle : colors.accent },
                focus.isRunning ? { borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth } : null,
              ])}>
              <AppIcon
                name={focus.isRunning ? 'pause' : 'play'}
                size="sm"
                color={focus.isRunning ? colors.text : colors.accentText}
              />
              <Text
                style={[
                  styles.primaryPlayText,
                  { color: focus.isRunning ? colors.text : colors.accentText },
                ]}>
                {focus.isRunning
                  ? t('Пауза')
                  : focus.sessionStarted
                    ? t('Продолжить')
                    : t('Начать')}
              </Text>
            </RipplePressable>

            {isFlowFocus && focus.sessionStarted ? (
              <RipplePressable
                onPress={focus.finishFlowSession}
                style={StyleSheet.flatten([
                  styles.finishFlowBtn,
                  { backgroundColor: withAlpha(colors.success, colors.isDark ? 0.22 : 0.14), borderColor: withAlpha(colors.success, 0.5) },
                ])}>
                <AppIcon name="check" size="xs" color={colors.success} />
                <Text style={[styles.finishFlowText, { color: colors.success }]}>
                  {t('Завершить')}
                </Text>
              </RipplePressable>
            ) : null}

            {!isFlowFocus ? (
              <RipplePressable
                accessibilityLabel={t('Пропустить')}
                onPress={focus.skip}
                style={StyleSheet.flatten([
                  styles.transportIconBtn,
                  { backgroundColor: colors.surfaceSubtle },
                ])}>
                <AppIcon name="skip" size="sm" color={colors.muted} />
              </RipplePressable>
            ) : null}
          </View>

          {/* 4-session cycle dots */}
          <View style={styles.cycleDotsRow}>
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < focus.completedInCycle;
              return (
                <View
                  key={idx}
                  style={[
                    styles.cycleDot,
                    {
                      backgroundColor: filled ? accentColor : withAlpha(colors.muted, 0.25),
                    },
                  ]}
                />
              );
            })}
          </View>

          {/* Abandon confirmation (only if trying to quit mid-session) */}
          {focus.pendingAbandon ? (
            <View
              style={[
                styles.abandonBar,
                { backgroundColor: colors.dangerBg, borderColor: withAlpha(colors.danger, 0.35) },
              ]}>
              <Text style={[styles.abandonText, { color: colors.text }]}>
                {t('Прошло {n} мин. Если выйти сейчас, сессия запишется как срыв', {
                  n: Math.max(1, Math.floor(focus.pendingAbandon.elapsedSeconds / 60)),
                })}
              </Text>
              <View style={styles.abandonActions}>
                <Pressable onPress={focus.cancelAbandon} style={styles.abandonCancelBtn}>
                  <Text style={[styles.abandonCancelText, { color: colors.text }]}>
                    {t('Остаться')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={focus.confirmAbandon}
                  style={[styles.abandonConfirmBtn, { backgroundColor: colors.danger }]}>
                  <Text style={styles.abandonConfirmText}>{t('Прервать')}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {/* Bottom Distraction Scratchpad ("Парковка мыслей" → Быстрые заметки) */}
      <View style={[styles.scratchpadWrap, !isDesktop ? styles.scratchpadWrapMobile : null]}>
        {isDesktop ? (
          <View style={[styles.scratchpadRow, { borderBottomColor: withAlpha(colors.line, 0.8) }]}>
            <AppIcon
              name="bookmark"
              size={14}
              color={thoughtSaved ? colors.success : colors.muted}
            />
            <TextInput
              value={thoughtDraft}
              onChangeText={setThoughtDraft}
              onSubmitEditing={handleParkThought}
              placeholder={t('Пришла мысль? Запиши и нажми Enter — улетит в Быстрые заметки…')}
              placeholderTextColor={withAlpha(colors.muted, 0.75)}
              returnKeyType="done"
              style={[
                styles.scratchpadInput,
                { color: colors.text },
                Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
              ]}
            />
            {thoughtSaved ? (
              <Text style={[styles.scratchpadSaved, { color: colors.success }]}>
                ✓ {t('Заметки')}
              </Text>
            ) : thoughtDraft.trim().length > 0 ? (
              <Pressable onPress={handleParkThought} style={styles.scratchpadEnterBtn}>
                <Text style={[styles.scratchpadEnterText, { color: colors.muted }]}>↵</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <Pressable
            onPress={() => setMobileThoughtOpen(true)}
            style={[
              styles.mobileThoughtTrigger,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ]}>
            <AppIcon
              name="bookmark"
              size={13}
              color={thoughtSaved ? colors.success : colors.muted}
            />
            <Text
              style={[
                styles.mobileThoughtTriggerText,
                { color: thoughtSaved ? colors.success : colors.muted },
              ]}
              numberOfLines={1}>
              {thoughtSaved ? `✓ ${t('Заметка сохранена')}` : t('Записать мысль…')}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Mobile Keyboard-Safe Bottom Sheet for Distraction Scratchpad */}
      <Modal
        visible={mobileThoughtOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMobileThoughtOpen(false)}>
        <KeyboardAvoidingModalView style={styles.thoughtModalRoot}>
          <Pressable
            style={styles.thoughtModalBackdrop}
            onPress={() => setMobileThoughtOpen(false)}
          />
          <View
            style={[
              styles.thoughtModalSheet,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}>
            <View style={styles.thoughtModalHeader}>
              <AppIcon name="bookmark" size={14} color={accentColor} />
              <Text style={[styles.thoughtModalTitle, { color: colors.text }]}>
                {t('Быстрые заметки')}
              </Text>
            </View>
            <View style={styles.thoughtModalRow}>
              <TextInput
                value={thoughtDraft}
                onChangeText={setThoughtDraft}
                onSubmitEditing={handleParkThought}
                autoFocus
                placeholder={t('Записать мысль…')}
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                style={[
                  styles.thoughtModalInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                  },
                ]}
              />
              <RipplePressable
                disabled={thoughtDraft.trim().length === 0}
                onPress={handleParkThought}
                style={StyleSheet.flatten([
                  styles.thoughtModalSaveBtn,
                  { backgroundColor: colors.accent },
                  thoughtDraft.trim().length === 0 ? styles.thoughtModalDisabled : null,
                ])}>
                <AppIcon name="check" size="xs" color={colors.accentText} />
              </RipplePressable>
            </View>
          </View>
        </KeyboardAvoidingModalView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  stageRoot: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: 6,
    overflow: 'hidden',
  },
  stageRootDesktop: {
    flex: 1,
    paddingBottom: 18,
  },
  progressTrack: {
    height: 3,
    width: '100%',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  topControls: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 18,
  },
  topControlsMobile: {
    gap: 4,
    paddingTop: 6,
  },
  dimmedControls: {
    opacity: 0.45,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  modeItem: {
    alignItems: 'center',
  },
  modeLink: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  modeUnderline: {
    height: 2,
    width: '72%',
    marginTop: 2,
  },
  modeLinkText: {
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  styleToggleSlot: {
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenSlot: {
    opacity: 0,
  },
  styleToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  styleToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  styleDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  styleDivider: {
    width: 1,
    height: 11,
  },
  styleToggleText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  clockCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 16,
  },
  clockCenterMobile: {
    paddingVertical: 2,
    gap: 6,
  },
  upperSlot: {
    height: 106,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upperSlotMobile: {
    height: 48,
  },
  subMetaSlot: {
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalActiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 420,
  },
  goalTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexShrink: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goalDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  goalTitleText: {
    fontSize: 15,
    fontWeight: '600',
  },
  goalClearBtn: {
    padding: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goalAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goalAddText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  breathWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  breathWrapCompact: {
    gap: 5,
  },
  breathRingOuter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breathRingOuterCompact: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  breathRingInner: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  breathRingInnerCompact: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  breathPhaseText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  breathPhaseTextCompact: {
    fontSize: 11.5,
  },
  subMetaText: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presetTextBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  presetText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 12,
  },
  primaryPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 30,
    borderRadius: 23,
  },
  primaryPlayText: {
    fontSize: 15,
    fontWeight: '700',
  },
  finishFlowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 46,
    paddingHorizontal: 20,
    borderRadius: 23,
    borderWidth: 1,
  },
  finishFlowText: {
    fontSize: 14,
    fontWeight: '700',
  },
  transportIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  cycleDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  abandonBar: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 440,
    gap: 10,
    alignItems: 'center',
  },
  abandonText: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  abandonActions: {
    flexDirection: 'row',
    gap: 10,
  },
  abandonCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  abandonCancelText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  abandonConfirmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  abandonConfirmText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  ritualWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 14,
    maxWidth: 480,
    alignSelf: 'center',
    width: '100%',
  },
  ritualIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ritualTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  ritualStats: {
    fontSize: 14,
    fontWeight: '500',
  },
  ritualTaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '90%',
  },
  ritualTaskText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  ritualActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  ritualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 21,
  },
  ritualBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  ritualGhostBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  ritualGhostText: {
    fontSize: 13,
    fontWeight: '600',
  },
  scratchpadWrap: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingTop: 12,
  },
  scratchpadWrapMobile: {
    paddingTop: 4,
    paddingBottom: 6,
  },
  mobileThoughtTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  mobileThoughtTriggerText: {
    fontSize: 13,
    fontWeight: '500',
  },
  thoughtModalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  thoughtModalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  thoughtModalSheet: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 10,
  },
  thoughtModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  thoughtModalTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  thoughtModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  thoughtModalInput: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  thoughtModalSaveBtn: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thoughtModalDisabled: {
    opacity: 0.4,
  },
  scratchpadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scratchpadInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 2,
  },
  scratchpadSaved: {
    fontSize: 12,
    fontWeight: '600',
  },
  scratchpadEnterBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  scratchpadEnterText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
