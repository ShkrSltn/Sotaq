import { router } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { MenuList, MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { FlipClock } from '@/features/focus/components/flip-clock';
import { FOCUS_STATS_HREF } from '@/features/focus/components/focus-header-actions';
import { FocusModeSwitch } from '@/features/focus/components/focus-mode-switch';
import { QuietFade } from '@/features/focus/components/quiet-fade';
import {
  AMBIENT_SOUNDS,
  AMBIENT_SUPPORTED,
  setAmbientSound,
  useAmbientSound,
} from '@/features/focus/focus-ambient';
import { useFocus } from '@/features/focus/focus-context';
import {
  FOCUS_DURATION_PRESETS,
  formatClock,
} from '@/features/focus/types';
import { useFocusQuietBlock, useFocusQuietMode } from '@/features/focus/focus-quiet';
import { createTodo, toggleTodoDone } from '@/features/todos/todos-repository';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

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
            backgroundColor: withAlpha(accentColor, 0.14),
            borderColor: withAlpha(accentColor, 0.45),
          },
        ]}>
        <View
          style={[
            styles.breathRingInner,
            compact ? styles.breathRingInnerCompact : null,
            { backgroundColor: withAlpha(accentColor, 0.24) },
          ]}
        />
      </Animated.View>
      <Text style={[styles.breathPhaseText, compact ? styles.breathPhaseTextCompact : null, { color: accentColor }]}>
        {active ? t(currentPhase.label) : t('Время перевести дыхание')}
      </Text>
    </View>
  );
}

function formatTimeOfDay(timestamp: number): string {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Background sound: only a button until it is needed. */
function AmbientButton({ colors }: { colors: ThemeColors }) {
  const sound = useAmbientSound();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<AnchorRect | null>(null);
  useFocusQuietBlock(anchor !== null);

  return (
    <View ref={ref} collapsable={false}>
      <RipplePressable
        accessibilityRole="button"
        accessibilityLabel={t('Фоновый звук')}
        onPress={() => measureAnchor(ref.current, setAnchor)}
        style={[styles.transportIconBtn, { backgroundColor: colors.surfaceSubtle }]}>
        <AppIcon
          name={AMBIENT_SOUNDS.find((item) => item.key === sound)?.icon ?? 'volumeOff'}
          size="sm"
          color={sound === 'off' ? colors.muted : colors.accent}
        />
      </RipplePressable>
      {anchor ? (
        <MenuSurface anchor={anchor} width={200} height={110} onClose={() => setAnchor(null)}>
          <MenuList
            items={AMBIENT_SOUNDS.map((item) => ({
              key: item.key,
              label: t(item.label),
              icon: item.icon,
              checked: item.key === sound,
              onPress: () => {
                setAmbientSound(item.key);
                setAnchor(null);
              },
            }))}
          />
        </MenuSurface>
      ) : null}
    </View>
  );
}

/** Below this height the roomy desktop spacing does not fit around the dial. */
const ROOMY_HEIGHT = 880;

type Props = {
  colors: ThemeColors;
  isDesktop: boolean;
  /** False while something covers the timer. */
  allowQuiet: boolean;
  onOpenTaskPicker: () => void;
};

export function FocusStudioStage({ colors, isDesktop, allowQuiet, onOpenTaskPicker }: Props) {
  useLocale();
  const db = useDatabase();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const focus = useFocus();

  const [thoughtDraft, setThoughtDraft] = useState('');
  const [thoughtSaved, setThoughtSaved] = useState(false);
  const [mobileThoughtOpen, setMobileThoughtOpen] = useState(false);
  const [completingTask, setCompletingTask] = useState(false);

  const isFlowFocus = focus.stage === 'flow';
  const isBreak = focus.stage === 'break';
  const { height: windowHeight } = useWindowDimensions();
  const compact = !isDesktop || windowHeight < ROOMY_HEIGHT;
  const isPaused = focus.sessionStarted && !focus.isRunning;
  const accentColor = isBreak ? colors.info : colors.modules.focus;

  useFocusQuietMode(
    allowQuiet &&
      focus.isRunning &&
      !focus.completedRitual &&
      !focus.pendingAbandon &&
      !mobileThoughtOpen &&
      thoughtDraft.length === 0,
  );

  // Lengths offered before the start, for a focus session or a break
  const lengths = isBreak
    ? ([
        { mode: 'short_break', label: 'Короткий {n}м', minutes: focus.settings.shortBreakMinutes },
        { mode: 'long_break', label: 'Длинный {n}м', minutes: focus.settings.longBreakMinutes },
      ] as const).map((item) => ({
        key: item.mode,
        label: t(item.label, { n: item.minutes }),
        active: focus.mode === item.mode,
        onPress: () => focus.setMode(item.mode),
      }))
    : FOCUS_DURATION_PRESETS.map((minutes) => ({
        key: String(minutes),
        label: t('{n}м', { n: minutes }),
        active: focus.focusMinutes === minutes,
        onPress: () => focus.setFocusMinutes(minutes),
      }));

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
      <QuietFade style={[styles.topControls, isDesktop ? styles.topControlsDesktop : null]}>
        <FocusModeSwitch />
      </QuietFade>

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
                <AppIcon name="check" size="xs" color={colors.accentText} />
                <Text style={[styles.ritualBtnText, { color: colors.accentText }]}>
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
        <View style={[styles.clockCenter, compact ? styles.clockCenterCompact : null]}>
          {/* Fixed-height upper slot (Linked Task on Focus / Breathing Halo on Break) */}
          <View style={[styles.upperSlot, compact ? styles.upperSlotCompact : null]}>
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
                compact={compact}
                accentColor={accentColor}
                colors={colors}
              />
            )}
          </View>

          {/* Modern Precision Halo Clock */}
          <FlipClock
            clockText={formatClock(focus.displaySeconds)}
            progress={focus.progress}
            isDesktop={isDesktop}
            colors={colors}
            accentColor={accentColor}
          />

          {/* One line under the dial: lengths before the start, end time while running */}
          <View style={styles.subMetaSlot}>
            {isFlowFocus ? (
              <Text style={[styles.subMetaText, { color: colors.muted }]}>
                {focus.sessionStarted
                  ? t('Свободный поток · перерыв ~{n}м', { n: flowSuggestedBreak })
                  : t('Свободный поток — работай, пока идёт ритм')}
              </Text>
            ) : !focus.sessionStarted ? (
              <View style={styles.presetRow}>
                {lengths.map((item) => (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: item.active }}
                    onPress={item.onPress}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.presetTextBtn,
                      item.active
                        ? { backgroundColor: withAlpha(accentColor, 0.2) }
                        : hovered
                          ? { backgroundColor: colors.surfaceSubtle }
                          : null,
                    ]}>
                    <Text
                      style={[
                        styles.presetText,
                        { color: item.active ? accentColor : colors.muted },
                      ]}>
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : focus.endsAt ? (
              <Text style={[styles.subMetaText, { color: colors.muted }]}>
                {t('до {time}', { time: formatTimeOfDay(focus.endsAt) })}
              </Text>
            ) : null}
          </View>

          {/* Clean Transport Controls */}
          <View style={styles.transportRow}>
            {/* While running, one button on each side keeps the main one centred */}
            {(AMBIENT_SUPPORTED && !isBreak) || focus.sessionStarted ? (
            <QuietFade style={styles.transportSide}>
              {AMBIENT_SUPPORTED && !isBreak ? (
                <AmbientButton colors={colors} />
              ) : focus.isRunning ? (
                <View style={styles.transportIconBtn} />
              ) : null}
              {isPaused && !isFlowFocus ? (
                <RipplePressable
                  accessibilityLabel={t('Сбросить')}
                  onPress={focus.reset}
                  style={[styles.transportIconBtn, { backgroundColor: colors.surfaceSubtle }]}>
                  <AppIcon name="reset" size="sm" color={colors.muted} />
                </RipplePressable>
              ) : null}
            </QuietFade>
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

            {focus.sessionStarted ? (
              <QuietFade style={styles.transportSide}>
                {isFlowFocus ? (
                  <RipplePressable
                    accessibilityLabel={t('Завершить')}
                    onPress={focus.finishFlowSession}
                    style={[
                      isPaused ? styles.finishFlowBtn : styles.finishFlowIcon,
                      {
                        backgroundColor: withAlpha(colors.success, 0.22),
                        borderColor: withAlpha(colors.success, 0.5),
                      },
                    ]}>
                    <AppIcon name="check" size="xs" color={colors.success} />
                    {isPaused ? (
                      <Text style={[styles.finishFlowText, { color: colors.success }]}>
                        {t('Завершить')}
                      </Text>
                    ) : null}
                  </RipplePressable>
                ) : (
                  <RipplePressable
                    accessibilityLabel={t('Пропустить')}
                    onPress={focus.skip}
                    style={[styles.transportIconBtn, { backgroundColor: colors.surfaceSubtle }]}>
                    <AppIcon name="skip" size="sm" color={colors.muted} />
                  </RipplePressable>
                )}
              </QuietFade>
            ) : AMBIENT_SUPPORTED && !isBreak ? (
              <View style={styles.transportIconBtn} />
            ) : null}
          </View>

          <QuietFade>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push(FOCUS_STATS_HREF)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.goalLine,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <Text style={[styles.goalLineText, { color: colors.muted }]}>
                {t('Сегодня {done} из {goal} мин', {
                  done: focus.analytics.todayCompletedMinutes,
                  goal: focus.settings.dailyGoalMinutes,
                })}
              </Text>
              <View style={[styles.goalTrack, { backgroundColor: colors.surfaceActive }]}>
                <View
                  style={[
                    styles.goalFill,
                    {
                      width: `${Math.min(100, focus.analytics.todayGoalProgress)}%`,
                      backgroundColor: colors.accent,
                    },
                  ]}
                />
              </View>
            </Pressable>
          </QuietFade>
        </View>
      )}

      {/* Bottom Distraction Scratchpad ("Парковка мыслей" → Быстрые заметки) */}
      <QuietFade style={[styles.scratchpadWrap, !isDesktop ? styles.scratchpadWrapMobile : null]}>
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
      </QuietFade>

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
  topControls: {
    alignItems: 'center',
    paddingTop: 2,
  },
  topControlsDesktop: {
    paddingTop: 8,
  },
  clockCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 16,
  },
  clockCenterCompact: {
    paddingVertical: 2,
    gap: 6,
  },
  upperSlot: {
    height: 106,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upperSlotCompact: {
    height: 52,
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
    borderRadius: 8,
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
    fontWeight: '500',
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
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goalAddText: {
    fontSize: 14,
    fontWeight: '500',
  },
  breathWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  breathWrapCompact: {
    gap: 4,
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
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  breathRingInner: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  breathRingInnerCompact: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  breathPhaseText: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.4,
  },
  breathPhaseTextCompact: {
    fontSize: 12,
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
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  primaryPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    paddingHorizontal: 24,
    borderRadius: 23,
  },
  primaryPlayText: {
    fontSize: 15,
    fontWeight: '600',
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
  finishFlowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishFlowText: {
    fontSize: 14,
    fontWeight: '600',
  },
  transportIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transportSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  goalLine: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goalLineText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  goalTrack: {
    width: 72,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 2,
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
    fontWeight: '600',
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
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '90%',
  },
  ritualTaskText: {
    fontSize: 14,
    fontWeight: '500',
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
    fontSize: 14,
    fontWeight: '600',
  },
  ritualGhostBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  ritualGhostText: {
    fontSize: 13,
    fontWeight: '500',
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
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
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
    fontSize: 14,
    fontWeight: '600',
  },
  thoughtModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  thoughtModalInput: {
    flex: 1,
    height: 42,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  thoughtModalSaveBtn: {
    width: 42,
    height: 42,
    borderRadius: 8,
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
    fontSize: 14,
    paddingVertical: 2,
  },
  scratchpadSaved: {
    fontSize: 12,
    fontWeight: '500',
  },
  scratchpadEnterBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  scratchpadEnterText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
