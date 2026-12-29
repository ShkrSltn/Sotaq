import { type Href, router, useGlobalSearchParams, useLocalSearchParams, usePathname } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  DailyFocusBarChart,
  DisciplineDonutCard,
  FocusHeatmapCard,
  ProductivityBreakdownCard,
} from '@/features/focus/components/focus-charts';
import { FocusHeaderActions } from '@/features/focus/components/focus-header-actions';
import { FocusStudioStage } from '@/features/focus/components/focus-studio-stage';
import { TaskPickerModal } from '@/features/focus/components/focus-widget';
import { QuietFade } from '@/features/focus/components/quiet-fade';
import { useFocus } from '@/features/focus/focus-context';
import {
  type FocusSessionRecord,
  formatDurationCompact,
} from '@/features/focus/types';
import { type ThemeColors, useThemeColors, useViewport } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

const VIEWS = [
  { key: 'stats', label: 'Статистика' },
  { key: 'history', label: 'История' },
] as const;

type HistoryFilter = 'all' | 'completed' | 'abandoned';

function resolveStateColor(
  tone: 'success' | 'accent' | 'neutral' | 'warning' | 'danger',
  colors: ThemeColors,
): string {

  if (tone === 'success') return colors.success;
  if (tone === 'warning') return colors.warning;
  if (tone === 'danger') return colors.danger;
  if (tone === 'accent') return colors.text;
  return colors.muted;
}

function resolveStateBg(
  tone: 'success' | 'accent' | 'neutral' | 'warning' | 'danger',
  colors: ThemeColors,
): string {
  if (tone === 'success') return colors.successBg;
  if (tone === 'warning') return colors.warningBg;
  if (tone === 'danger') return colors.dangerBg;
  return colors.surfaceSubtle;
}

function formatSessionTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 16);
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}.${mm} · ${hh}:${min}`;
}

export function FocusWorkspace() {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const focus = useFocus();
  const { analytics } = focus;

  const params = useLocalSearchParams<{ view?: string }>();
  const view = VIEWS.find((item) => item.key === params.view)?.key ?? null;
  // Statistics open above the timer, which stays mounted underneath
  const pathname = usePathname();
  const { view: topView } = useGlobalSearchParams<{ view?: string }>();
  const isTimerOnTop = pathname === '/focus' && !topView;

  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [pickerOpen, setPickerOpen] = useState(false);

  const stateColor = resolveStateColor(analytics.stateMeta.tone, colors);
  const stateBg = resolveStateBg(analytics.stateMeta.tone, colors);

  // Discipline mini gauge math
  const gaugeSize = 78;
  const gaugeStroke = 7;
  const gaugeRadius = (gaugeSize - gaugeStroke) / 2;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeDashOffset = gaugeCircumference * (1 - analytics.disciplineScore / 100);

  const filteredHistory = analytics.recentSessions.filter((s) => {
    if (historyFilter === 'completed') return s.completed;
    if (historyFilter === 'abandoned') return !s.completed;
    return true;
  });

  const disciplineCard = (
    <View
      style={[
        styles.heroCard,
        isDesktop ? styles.heroCardDesktop : null,
        isDesktop ? styles.disciplineCardStretch : null,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}>
      {/* Top Score Gauge + State */}
      <View style={styles.disciplineTop}>
        <View style={[styles.gaugeBox, { width: gaugeSize, height: gaugeSize }]}>
          <Svg
            width={gaugeSize}
            height={gaugeSize}
            style={styles.svgRotateUp}>
            <Circle
              cx={gaugeSize / 2}
              cy={gaugeSize / 2}
              r={gaugeRadius}
              stroke={colors.surfaceSubtle}
              strokeWidth={gaugeStroke}
              fill="none"
            />
            <Circle
              cx={gaugeSize / 2}
              cy={gaugeSize / 2}
              r={gaugeRadius}
              stroke={stateColor}
              strokeWidth={gaugeStroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${gaugeCircumference} ${gaugeCircumference}`}
              strokeDashoffset={gaugeDashOffset}
            />
          </Svg>
          <View style={styles.gaugeCenter} pointerEvents="none">
            <Text style={[styles.gaugeValue, { color: colors.text }]}>
              {analytics.disciplineScore}
            </Text>
            <Text style={[styles.gaugeCaption, { color: colors.muted }]}>{t('индекс')}</Text>
          </View>
        </View>

        <View style={styles.disciplineInfo}>
          <View style={styles.disciplineBadgeRow}>
            <View style={[styles.stateBadge, { backgroundColor: stateBg }]}>
              <AppIcon name={analytics.stateMeta.icon} size={12} color={stateColor} />
              <Text style={[styles.stateBadgeText, { color: stateColor }]}>
                {t(analytics.stateMeta.label)}
              </Text>
            </View>
            <View
              style={[
                styles.multiplierPill,
                {
                  backgroundColor:
                    analytics.xpMultiplier > 1
                      ? colors.successBg
                      : analytics.xpMultiplier < 1
                        ? colors.dangerBg
                        : colors.surfaceSubtle,
                },
              ]}>
              <Text
                style={[
                  styles.multiplierText,
                  {
                    color:
                      analytics.xpMultiplier > 1
                        ? colors.success
                        : analytics.xpMultiplier < 1
                          ? colors.danger
                          : colors.muted,
                  },
                ]}>
                ×{analytics.xpMultiplier} XP
              </Text>
            </View>
          </View>

          <Text style={[styles.stateDescription, { color: colors.muted }]}>
            {t(analytics.stateMeta.description)}
          </Text>
        </View>
      </View>

      {/* Warning / Recovery Callout if drifting, broken, or idle decay */}
      {analytics.recoverySessionsNeeded > 0 || analytics.idleDecayDays > 0 ? (
        <View
          style={[
            styles.calloutBox,
            {
              backgroundColor:
                analytics.state === 'broken' ? colors.dangerBg : colors.warningBg,
              borderColor:
                analytics.state === 'broken' ? colors.danger : colors.warning,
            },
          ]}>
          <Text
            style={[
              styles.calloutTitle,
              {
                color: analytics.state === 'broken' ? colors.danger : colors.warning,
              },
            ]}>
            {analytics.state === 'broken'
              ? t('Сбой ритма из-за частых срывов')
              : analytics.idleDecayDays > 0
                ? t('Давно не было полных сессий')
                : t('Дисциплина просела')}
          </Text>
          <Text style={[styles.calloutText, { color: colors.text }]}>
            {analytics.recoverySessionsNeeded > 0
              ? t('Доведи до конца {n} {unit} подряд, чтобы вернуть нормальный ритм.', {
                  n: analytics.recoverySessionsNeeded,
                  unit:
                    analytics.recoverySessionsNeeded === 1
                      ? t('сессию')
                      : analytics.recoverySessionsNeeded <= 4
                        ? t('сессии')
                        : t('сессий'),
                })
              : t('Закрой сегодня хотя бы одну полную сессию, чтобы вернуть темп.')}
          </Text>
        </View>
      ) : null}

      {/* Key Metrics Row: Today Goal · Combo · Day Streak */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiTile}>
          <Text style={[styles.kpiVal, { color: colors.text }]}>
            {t('{done}/{goal}м', {
              done: analytics.todayCompletedMinutes,
              goal: analytics.dailyGoalMinutes,
            })}
          </Text>
          <Text style={[styles.kpiLbl, { color: colors.muted }]}>{t('Цель дня')}</Text>
          <View style={[styles.kpiBarTrack, { backgroundColor: colors.line }]}>
            <View
              style={[
                styles.kpiBarFill,
                {
                  width: `${analytics.todayGoalProgress}%`,
                  backgroundColor:
                    analytics.todayGoalProgress >= 100 ? colors.success : colors.accent,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.kpiTile}>
          <View style={styles.inlineIconVal}>
            {analytics.currentCombo > 0 ? (
              <AppIcon
                name="flame"
                size={15}
                color={
                  analytics.currentCombo >= 3
                    ? colors.success
                    : colors.warning
                }
              />
            ) : null}
            <Text
              style={[
                styles.kpiVal,
                {
                  color:
                    analytics.currentCombo >= 3
                      ? colors.success
                      : analytics.consecutiveAbandons > 0
                        ? colors.danger
                        : colors.text,
                },
              ]}>
              ×{analytics.currentCombo}
            </Text>
          </View>
          <Text style={[styles.kpiLbl, { color: colors.muted }]}>
            {t('Комбо (рек. {n})', { n: analytics.bestCombo })}
          </Text>
        </View>

        <View style={styles.kpiTile}>
          <Text style={[styles.kpiVal, { color: colors.text }]}>
            {t('{n} дн.', { n: analytics.currentDayStreak })}
          </Text>
          <Text style={[styles.kpiLbl, { color: colors.muted }]}>
            {t('Серия (рек. {n})', { n: analytics.bestDayStreak })}
          </Text>
        </View>
      </View>

      {/* Rank & XP Progress */}
      <View style={[styles.rankBox, { borderTopColor: colors.line }]}>
        <View style={styles.rankTopRow}>
          <Text style={[styles.rankTitle, { color: colors.text }]}>
            {t('Ур.')} {analytics.rank.level} · {t(analytics.rank.title)}
          </Text>
          <Text style={[styles.rankXp, { color: colors.muted }]}>
            {analytics.totalXp}
            {analytics.nextRank ? ` / ${analytics.nextRank.minXp} XP` : ' XP (MAX)'}
          </Text>
        </View>
        <View style={[styles.rankTrack, { backgroundColor: colors.line }]}>
          <View
            style={[
              styles.rankFill,
              { width: `${analytics.rankProgress}%`, backgroundColor: stateColor },
            ]}
          />
        </View>
        {analytics.nextRank ? (
          <Text style={[styles.rankNextHint, { color: colors.muted }]}>
            {t('До ранга')} «{t(analytics.nextRank.title)}»: {Math.max(0, analytics.nextRank.minXp - analytics.totalXp)} XP
          </Text>
        ) : null}
      </View>

      {/* Badges Strip */}
      <View style={styles.badgesWrap}>
        {analytics.badges.map((badge) => (
          <View
            key={badge.id}
            style={[
              styles.badgePill,
              { opacity: badge.unlocked ? 1 : 0.55 },
            ]}>
            <AppIcon
              name={badge.unlocked ? 'check' : 'circle'}
              size={11}
              color={badge.unlocked ? colors.success : colors.muted}
            />
            <Text style={[styles.badgeText, { color: colors.text }]}>{t(badge.title)}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const chartsBlock = (
    <View style={styles.chartsSection}>
      <View style={[styles.chartsGrid, isDesktop ? styles.chartsGridDesktop : null]}>
        <View style={isDesktop ? styles.chartCol : undefined}>
          <DailyFocusBarChart analytics={analytics} colors={colors} />
        </View>
        <View style={isDesktop ? styles.chartCol : undefined}>
          <DisciplineDonutCard analytics={analytics} colors={colors} />
        </View>
      </View>

      <View style={[styles.chartsGrid, isDesktop ? styles.chartsGridDesktop : null]}>
        <View style={isDesktop ? styles.chartCol : undefined}>
          <ProductivityBreakdownCard analytics={analytics} colors={colors} />
        </View>
        <View style={isDesktop ? styles.chartCol : undefined}>
          <FocusHeatmapCard analytics={analytics} colors={colors} />
        </View>
      </View>
    </View>
  );

  const historyBlock = (
    <View style={[styles.historyCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <View style={styles.historyHeader}>
        <View>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t('История сессий')}</Text>
          <Text style={[styles.cardSubtitle, { color: colors.muted }]}>
            {t('Всего: {time} · {done} зав. / {quit} срыв.', {
              time: formatDurationCompact(analytics.totalCompletedMinutes),
              done: analytics.totalCompletedSessions,
              quit: analytics.totalAbandonedSessions,
            })}
          </Text>
        </View>

        <View style={[styles.historyFilters, { backgroundColor: colors.surfaceSubtle }]}>
          {(
            [
              { key: 'all', label: t('Все') },
              { key: 'completed', label: t('Заверш.') },
              { key: 'abandoned', label: t('Срывы') },
            ] as const
          ).map((f) => {
            const active = historyFilter === f.key;
            return (
              <RipplePressable
                key={f.key}
                onPress={() => setHistoryFilter(f.key)}
                style={StyleSheet.flatten([
                  styles.historyFilterBtn,
                  active ? { backgroundColor: colors.surface } : null,
                ])}>
                <Text
                  style={[
                    styles.historyFilterText,
                    { color: active ? colors.text : colors.muted },
                  ]}>
                  {f.label}
                </Text>
              </RipplePressable>
            );
          })}
        </View>
      </View>

      {filteredHistory.length === 0 ? (
        <Text style={[styles.emptyHistory, { color: colors.muted }]}>
          {historyFilter === 'abandoned'
            ? t('Срывов нет — так держать!')
            : t('Записей пока нет. Запусти первую фокус-сессию.')}
        </Text>
      ) : (
        <View style={styles.historyList}>
          {filteredHistory.map((session: FocusSessionRecord) => {
            const elapsedMin = Math.max(1, Math.round(session.elapsedSeconds / 60));
            const targetMin = Math.max(1, Math.round(session.durationSeconds / 60));
            return (
              <View
                key={session.id}
                style={[styles.historyRow, { borderTopColor: colors.line }]}>
                <View
                  style={[
                    styles.historyStatusIcon,
                    {
                      backgroundColor: session.completed ? colors.successBg : colors.dangerBg,
                    },
                  ]}>
                  <AppIcon
                    name={session.completed ? 'check' : 'close'}
                    size={12}
                    color={session.completed ? colors.success : colors.danger}
                  />
                </View>

                <View style={styles.historyBody}>
                  <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
                    {session.linkedTitle.trim() || t('Свободный фокус')}
                  </Text>
                  <Text style={[styles.historyMeta, { color: colors.muted }]}>
                    {formatSessionTime(session.endedAt)} ·{' '}
                    {session.completed
                      ? t('{n} мин', { n: elapsedMin })
                      : t('брошено на {done} из {total} мин', { done: elapsedMin, total: targetMin })}
                  </Text>
                </View>

                {!session.completed ? (
                <View
                  style={[
                    styles.historyBadge,
                    {
                      backgroundColor: colors.dangerBg,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.historyBadgeText,
                      { color: colors.danger },
                    ]}>
                    {t('Срыв')}
                  </Text>
                </View>
                ) : null}

                <RipplePressable
                  accessibilityLabel={t('Удалить запись')}
                  onPress={() => focus.removeSession(session.id)}
                  style={styles.deleteSessionBtn}>
                  <AppIcon name="trash" size={13} color={colors.muted} />
                </RipplePressable>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  if (!view) {
    return (
      <View style={[styles.screen, isDesktop ? styles.timerDesktop : styles.timerMobile]}>
        {isDesktop ? (
          <QuietFade style={styles.header}>
            <Text style={[styles.pageTitle, { color: colors.text }]}>{t('Фокус')}</Text>
            <FocusHeaderActions />
          </QuietFade>
        ) : null}
        <FocusStudioStage
          colors={colors}
          isDesktop={isDesktop}
          allowQuiet={isTimerOnTop && !pickerOpen}
          onOpenTaskPicker={() => setPickerOpen(true)}
        />
        <TaskPickerModal
          visible={pickerOpen}
          selectedId={focus.linkedTarget?.id ?? null}
          onSelect={focus.linkTarget}
          onClose={() => setPickerOpen(false)}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={isDesktop ? styles.contentDesktop : styles.contentMobile}>
      <View style={styles.inner}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <RipplePressable
              accessibilityRole="button"
              accessibilityLabel={t('Назад к таймеру')}
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace('/focus' as Href)
              }
              style={styles.backBtn}>
              <AppIcon name="arrowLeft" size={19} color={colors.muted} />
            </RipplePressable>
            <View role="tablist" style={styles.tabs}>
              {VIEWS.map((item) => {
                const active = item.key === view;
                return (
                  <RipplePressable
                    key={item.key}
                    role="tab"
                    aria-selected={active}
                    onPress={() => router.setParams({ view: item.key })}
                    style={[styles.tab, active ? { backgroundColor: colors.surfaceActive } : null]}>
                    <Text style={[styles.tabText, { color: active ? colors.text : colors.muted }]}>
                      {t(item.label)}
                    </Text>
                  </RipplePressable>
                );
              })}
            </View>
          </View>
          {isDesktop ? <FocusHeaderActions /> : null}
        </View>

        {view === 'stats' ? (
          <View style={styles.statsStack}>
            {disciplineCard}
            {chartsBlock}
          </View>
        ) : (
          <View style={isDesktop ? styles.historyDesktopWrap : undefined}>{historyBlock}</View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  statsStack: {
    gap: 16,
  },
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: { flexDirection: 'row', gap: 4 },
  tab: { height: 38, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
  tabText: { fontSize: 14, fontWeight: '500' },
  timerDesktop: { paddingHorizontal: 28, paddingTop: 16, paddingBottom: 16 },
  timerMobile: { paddingHorizontal: 14, overflow: 'hidden' },
  contentDesktop: {
    paddingHorizontal: 28,
    paddingTop: 16,
    paddingBottom: 36,
  },
  contentMobile: {
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 28,
  },
  inner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    gap: 16,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  heroCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 14,
  },
  heroCardDesktop: {
    flex: 1,
  },
  disciplineCardStretch: {
    justifyContent: 'space-between',
  },
  historyDesktopWrap: {
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
  },
  svgRotateUp: {
    transform: [{ rotate: '-90deg' }],
  },
  disciplineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  gaugeBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  gaugeCenter: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeValue: {
    fontSize: 22,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  gaugeCaption: {
    fontSize: 11,
    fontWeight: '600',
  },
  disciplineInfo: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  disciplineBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  stateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  inlineIconVal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stateBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  multiplierPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  multiplierText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  stateDescription: {
    fontSize: 12,
    lineHeight: 17,
  },
  calloutBox: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 11,
    gap: 3,
  },
  calloutTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  calloutText: {
    fontSize: 12,
    lineHeight: 17,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 20,
  },
  kpiTile: {
    flex: 1,
    gap: 3,
  },
  kpiVal: {
    fontSize: 22,
    letterSpacing: -0.4,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  kpiLbl: {
    fontSize: 13,
  },
  kpiBarTrack: {
    height: 4,
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  kpiBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  rankBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    gap: 6,
  },
  rankTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rankTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  rankXp: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  rankTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  rankFill: {
    height: '100%',
    borderRadius: 3,
  },
  rankNextHint: {
    fontSize: 11,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 6,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  chartsSection: {
    gap: 16,
  },
  chartsGrid: {
    gap: 16,
  },
  chartsGridDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  chartCol: {
    flex: 1,
    minWidth: 0,
  },
  historyCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 12,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  historyFilters: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    gap: 2,
  },
  historyFilterBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  historyFilterText: {
    fontSize: 11,
    fontWeight: '500',
  },
  emptyHistory: {
    fontSize: 13,
    paddingVertical: 12,
  },
  historyList: {
    gap: 2,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  historyStatusIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  historyTitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  historyMeta: {
    fontSize: 11,
  },
  historyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  historyBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  deleteSessionBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
