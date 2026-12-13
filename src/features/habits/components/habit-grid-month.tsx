import { t, useLocale } from '@/i18n';
import { memo, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { GRID_WEEKDAYS_RU } from '@/features/habits/habit-map-styles';
import { type HabitWithStats, MONTH_NAMES_RU } from '@/features/habits/types';
import { type ThemeColors, withAlpha } from '@/theme/colors';
import { daysInMonth } from '@/utils/date-key';

type Props = {
  year: number;
  monthIndex: number;
  size: number;
  todayKey: string;
  currentMonthIndex: number;
  currentYear: number;
  habits: HabitWithStats[];
  selectedHabit: HabitWithStats | null;
  colors: ThemeColors;
  zoomMode?: boolean;
  large?: boolean;
  onPressDay: (dateKey: string) => void;
  onOpenZoom?: (monthIndex: number) => void;
  onHoverDayChange?: (
    info: { dateKey: string; doneCount: number; totalCount: number } | null,
  ) => void;
};

type GridSlot = {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
  isWeekend: boolean;
  isMarked: boolean;
  isPartial: boolean;
  fillRatio: number;
  level: 0 | 1 | 2 | 3 | 4;
  doneCount: number;
  totalCount: number;
  baseColor: string;
  completedColors: string[];
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getGitHubTilePalette(
  level: 0 | 1 | 2 | 3 | 4,
  baseColor: string,
  isDark: boolean,
  isFuture: boolean,
): { bg: string; border: string; text: string; glow?: string } {
  if (level === 0) {
    if (isFuture) {
      return isDark
        ? { bg: '#16171B', border: 'rgba(255, 255, 255, 0.035)', text: 'rgba(154, 160, 168, 0.34)' }
        : { bg: '#F6F7F9', border: 'rgba(22, 24, 29, 0.04)', text: 'rgba(123, 129, 140, 0.4)' };
    }
    return isDark
      ? { bg: '#212329', border: 'rgba(255, 255, 255, 0.065)', text: '#9AA0A8' }
      : { bg: '#ECEEF2', border: 'rgba(22, 24, 29, 0.07)', text: '#68707C' };
  }

  if (level === 1) {
    return {
      bg: withAlpha(baseColor, isDark ? 0.28 : 0.22),
      border: withAlpha(baseColor, isDark ? 0.44 : 0.36),
      text: isDark ? '#F3F4F6' : '#16181D',
    };
  }
  if (level === 2) {
    return {
      bg: withAlpha(baseColor, isDark ? 0.5 : 0.45),
      border: withAlpha(baseColor, isDark ? 0.66 : 0.58),
      text: isDark ? '#FFFFFF' : '#16181D',
    };
  }
  if (level === 3) {
    return {
      bg: withAlpha(baseColor, isDark ? 0.76 : 0.74),
      border: withAlpha(baseColor, isDark ? 0.9 : 0.86),
      text: '#FFFFFF',
      glow: withAlpha(baseColor, isDark ? 0.22 : 0.16),
    };
  }

  return {
    bg: baseColor,
    border: isDark ? 'rgba(255, 255, 255, 0.24)' : withAlpha(baseColor, 0.92),
    text: '#FFFFFF',
    glow: withAlpha(baseColor, isDark ? 0.34 : 0.24),
  };
}

export function computeLevel(doneCount: number, totalCount: number): 0 | 1 | 2 | 3 | 4 {
  if (doneCount <= 0 || totalCount <= 0) {
    return 0;
  }
  if (totalCount === 1 || doneCount >= totalCount) {
    return 4;
  }
  const ratio = doneCount / totalCount;
  if (ratio >= 0.75) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
}

export const HabitGridMonth = memo(function HabitGridMonth({
  year,
  monthIndex,
  size,
  todayKey,
  currentMonthIndex,
  currentYear,
  habits,
  selectedHabit,
  colors,
  zoomMode = false,
  large = false,
  onPressDay,
  onOpenZoom,
  onHoverDayChange,
}: Props) {
  useLocale();

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const isDark = colors.isDark;
  const isExpanded = large || zoomMode;
  const dayCount = daysInMonth(year, monthIndex);
  const monthPrefix = `${year}-${pad2(monthIndex + 1)}-`;
  const isCurrentMonth = year === currentYear && monthIndex === currentMonthIndex;
  const totalHabits = habits.length;
  const accentBaseColor = selectedHabit
    ? selectedHabit.color
    : totalHabits === 1
      ? habits[0].color
      : colors.success;

  const { weeks, activeCount } = useMemo(() => {
    const firstJsDay = new Date(year, monthIndex, 1).getDay();
    const leading = firstJsDay === 0 ? 6 : firstJsDay - 1; // Monday = 0
    const prevMonthYear = monthIndex === 0 ? year - 1 : year;
    const prevMonthIdx = monthIndex === 0 ? 11 : monthIndex - 1;
    const prevMonthDays = daysInMonth(prevMonthYear, prevMonthIdx);

    const totalCells = isExpanded ? Math.ceil((leading + dayCount) / 7) * 7 : 42;
    const flat: GridSlot[] = [];
    let markedDays = 0;

    for (let idx = 0; idx < totalCells; idx += 1) {
      const col = idx % 7;
      const isWeekend = col >= 5;

      if (idx < leading) {
        const prevDay = prevMonthDays - (leading - 1 - idx);
        flat.push({
          key: `ghost-prev-${idx}`,
          day: prevDay,
          inMonth: false,
          isToday: false,
          isFuture: false,
          isWeekend,
          isMarked: false,
          isPartial: false,
          fillRatio: 0,
          level: 0,
          doneCount: 0,
          totalCount: 0,
          baseColor: accentBaseColor,
          completedColors: [],
        });
        continue;
      }

      const day = idx - leading + 1;
      if (day > dayCount) {
        const nextDay = day - dayCount;
        flat.push({
          key: `ghost-next-${idx}`,
          day: nextDay,
          inMonth: false,
          isToday: false,
          isFuture: true,
          isWeekend,
          isMarked: false,
          isPartial: false,
          fillRatio: 0,
          level: 0,
          doneCount: 0,
          totalCount: 0,
          baseColor: accentBaseColor,
          completedColors: [],
        });
        continue;
      }

      const dateKey = `${monthPrefix}${pad2(day)}`;
      const isToday = dateKey === todayKey;
      const isFuture = dateKey > todayKey;

      let doneCount = 0;
      const totalCount = selectedHabit
        ? Math.max(1, selectedHabit.targetPerDay ?? 1)
        : totalHabits;
      const completedColors: string[] = [];
      let fillRatio = 0;
      let isPartial = false;

      if (selectedHabit) {
        const target = Math.max(1, selectedHabit.targetPerDay ?? 1);
        const cnt =
          selectedHabit.dateCounts?.get(dateKey) ??
          (selectedHabit.completedDates.has(dateKey) ? target : 0);
        doneCount = cnt;
        if (cnt > 0) {
          fillRatio = Math.min(1, cnt / target);
          completedColors.push(selectedHabit.color);
          isPartial = cnt < target;
        }
      } else {
        let ratioSum = 0;
        for (let h = 0; h < totalHabits; h += 1) {
          const habit = habits[h];
          const target = Math.max(1, habit.targetPerDay ?? 1);
          const cnt =
            habit.dateCounts?.get(dateKey) ??
            (habit.completedDates.has(dateKey) ? target : 0);
          if (cnt > 0) {
            ratioSum += Math.min(1, cnt / target);
            completedColors.push(habit.color);
            if (cnt >= target) {
              doneCount += 1;
            }
          }
        }
        if (totalHabits > 0 && ratioSum > 0) {
          fillRatio = Math.min(1, ratioSum / totalHabits);
          if (totalHabits === 1 && doneCount === 0) {
            isPartial = true;
          }
        }
      }

      const isMarked = selectedHabit
        ? doneCount >= totalCount
        : doneCount > 0;
      if (isMarked) {
        markedDays += 1;
      }

      const level = isPartial
        ? 0
        : computeLevel(doneCount, totalCount);
      const baseColor =
        !selectedHabit && completedColors.length === 1
          ? completedColors[0]
          : accentBaseColor;

      flat.push({
        key: dateKey,
        day,
        inMonth: true,
        isToday,
        isFuture,
        isWeekend,
        isMarked,
        isPartial,
        fillRatio,
        level,
        doneCount,
        totalCount,
        baseColor,
        completedColors,
      });
    }

    const rows: GridSlot[][] = [];
    for (let i = 0; i < flat.length; i += 7) {
      rows.push(flat.slice(i, i + 7));
    }

    return { weeks: rows, activeCount: markedDays };
  }, [year, monthIndex, dayCount, monthPrefix, todayKey, selectedHabit, totalHabits, habits, accentBaseColor, isExpanded]);

  const progressPct = Math.min(100, Math.round((activeCount / dayCount) * 100));
  const innerPadding = zoomMode ? 14 : isExpanded ? 16 : 10;
  const tileGap = isExpanded ? 7 : 4;
  const tileRadius = isExpanded ? 10 : 5;
  const legendLevels: (0 | 1 | 2 | 3 | 4)[] = [0, 1, 2, 3, 4];

  return (
    <View
      style={[
        styles.card,
        zoomMode ? styles.cardZoom : null,
        {
          width: size,
          backgroundColor: colors.surface,
          borderColor: colors.line,
          padding: innerPadding,
        },
      ]}>
      {!zoomMode ? (
        <View style={styles.headerBlock}>
          <RipplePressable
            disabled={!onOpenZoom}
            onPress={() => onOpenZoom?.(monthIndex)}
            style={styles.headerRow}>
            <View style={styles.monthTitleWrap}>
              {isCurrentMonth ? (
                <View style={[styles.currentDot, { backgroundColor: accentBaseColor }]} />
              ) : null}
              <Text
                style={[
                  styles.monthTitle,
                  isExpanded ? styles.monthTitleLarge : null,
                  { color: isCurrentMonth ? colors.text : colors.muted },
                ]}
                numberOfLines={1}>
                {t(MONTH_NAMES_RU[monthIndex])}
              </Text>
            </View>

            <View style={styles.headerRight}>
              <Text
                style={[
                  styles.monthCount,
                  { color: activeCount > 0 ? colors.text : colors.muted },
                ]}>
                {activeCount}/{dayCount}
              </Text>
              {onOpenZoom ? <AppIcon name="maximize" size={10} color={colors.muted} /> : null}
            </View>
          </RipplePressable>

          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
            {progressPct > 0 ? (
              <View
                style={[
                  styles.progressFill,
                  { width: `${progressPct}%`, backgroundColor: accentBaseColor },
                ]}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Matrix Container */}
      <View
        style={[
          styles.matrixBox,
          {
            backgroundColor: colors.background,
            borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22,24,29,0.05)',
            padding: isExpanded ? 14 : 7,
            borderRadius: isExpanded ? 14 : 11,
            gap: isExpanded ? 8 : 5,
          },
        ]}>
        {/* Weekday Header Row */}
        <View style={[styles.row, { gap: tileGap }]}>
          {GRID_WEEKDAYS_RU.map((wd, idx) => (
            <View key={wd} style={styles.weekdayCell}>
              <Text
                style={[
                  styles.weekdayText,
                  isExpanded ? styles.weekdayTextLarge : styles.weekdayTextCompact,
                  {
                    color: colors.muted,
                    opacity: idx >= 5 ? 0.52 : 0.85,
                  },
                ]}>
                {t(wd)}
              </Text>
            </View>
          ))}
        </View>

        {/* Week Rows */}
        <View style={{ gap: tileGap }}>
          {weeks.map((week, wIdx) => (
            <View key={`w-${wIdx}`} style={[styles.row, { gap: tileGap }]}>
              {week.map((slot) => {
                if (!slot.inMonth) {
                  return (
                    <View
                      key={slot.key}
                      style={[
                        styles.tile,
                        {
                          borderRadius: tileRadius,
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.018)'
                            : 'rgba(22, 24, 29, 0.02)',
                          borderColor: isDark
                            ? 'rgba(255, 255, 255, 0.025)'
                            : 'rgba(22, 24, 29, 0.03)',
                        },
                      ]}>
                      {isExpanded ? (
                        <Text
                          style={[
                            styles.ghostDayText,
                            { color: colors.muted },
                          ]}>
                          {slot.day}
                        </Text>
                      ) : null}
                    </View>
                  );
                }

                const isHovered = hoveredKey === slot.key && !slot.isFuture;
                const palette = getGitHubTilePalette(
                  slot.level,
                  slot.baseColor,
                  isDark,
                  slot.isFuture,
                );
                const showMultiDots =
                  isExpanded && !selectedHabit && slot.completedColors.length > 1;
                const visibleDots = showMultiDots ? slot.completedColors.slice(0, 4) : [];

                const webInteractiveStyle =
                  Platform.OS === 'web'
                    ? ({
                        cursor: slot.isFuture ? 'default' : 'pointer',
                        transition:
                          'transform 120ms ease, border-color 120ms ease, box-shadow 140ms ease, background-color 140ms ease',
                        transform: isHovered ? [{ scale: 1.07 }] : [{ scale: 1 }],
                        zIndex: isHovered ? 4 : slot.isToday ? 2 : 1,
                        boxShadow: isHovered
                          ? `0 4px 12px ${palette.glow ?? 'rgba(0,0,0,0.28)'}`
                          : slot.isToday
                            ? `0 0 0 1px ${isDark ? 'rgba(255,255,255,0.22)' : 'rgba(22,24,29,0.14)'}`
                            : palette.glow
                              ? `0 2px 10px ${palette.glow}`
                              : 'none',
                      } as object)
                    : null;

                return (
                  <Pressable
                    key={slot.key}
                    disabled={slot.isFuture}
                    onPress={() => onPressDay(slot.key)}
                    onHoverIn={
                      Platform.OS === 'web' && !slot.isFuture
                        ? () => {
                            setHoveredKey(slot.key);
                            onHoverDayChange?.({
                              dateKey: slot.key,
                              doneCount: slot.doneCount,
                              totalCount: slot.totalCount,
                            });
                          }
                        : undefined
                    }
                    onHoverOut={
                      Platform.OS === 'web'
                        ? () => {
                            setHoveredKey((curr) => (curr === slot.key ? null : curr));
                            onHoverDayChange?.(null);
                          }
                        : undefined
                    }
                    style={[
                      styles.tile,
                      {
                        borderRadius: tileRadius,
                        overflow: 'hidden',
                        backgroundColor: palette.bg,
                        borderColor: slot.isToday
                          ? slot.isMarked
                            ? '#FFFFFF'
                            : colors.text
                          : isHovered
                            ? colors.text
                            : slot.isPartial
                              ? withAlpha(slot.baseColor, isDark ? 0.65 : 0.55)
                              : palette.border,
                        borderWidth: slot.isToday ? (isExpanded ? 2 : 1.5) : 1,
                      },
                      webInteractiveStyle,
                    ]}>
                    {slot.isPartial ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: `${Math.round(slot.fillRatio * 100)}%`,
                          backgroundColor: withAlpha(
                            slot.baseColor,
                            isDark ? 0.8 : 0.72,
                          ),
                        }}
                      />
                    ) : null}
                    {/* Top-right subtle Today beacon */}
                    {slot.isToday && isExpanded ? (
                      <View
                        style={[
                          styles.todayDot,
                          {
                            backgroundColor: slot.isMarked ? '#FFFFFF' : accentBaseColor,
                          },
                        ]}
                      />
                    ) : null}

                    {/* Crisp Day Number */}
                    <Text
                      style={[
                        isExpanded ? styles.dayTextLarge : styles.dayTextCompact,
                        {
                          color: slot.isToday && !slot.isMarked ? colors.text : palette.text,
                          fontWeight: slot.isToday || slot.isMarked ? '700' : '500',
                        },
                      ]}>
                      {slot.day}
                    </Text>

                    {/* Multi-habit color pills on expanded tiles */}
                    {showMultiDots ? (
                      <View style={styles.multiDotsRow}>
                        {visibleDots.map((dotColor, dIdx) => (
                          <View
                            key={`${slot.key}-d-${dIdx}`}
                            style={[
                              styles.multiDot,
                              {
                                backgroundColor: dotColor,
                                borderColor: isDark
                                  ? 'rgba(255,255,255,0.65)'
                                  : 'rgba(255,255,255,0.9)',
                              },
                            ]}
                          />
                        ))}
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {/* GitHub-style Intensity Legend Footer (expanded mode only) */}
        {isExpanded ? (
          <View style={styles.legendRow}>
            <Text style={[styles.legendMeta, { color: colors.muted }]}>
              {t('{n}% выполнено', { n: progressPct })}
            </Text>

            <View style={styles.legendScale}>
              <Text style={[styles.legendLabel, { color: colors.muted }]}>{t('Меньше')}</Text>
              <View style={styles.legendSwatches}>
                {legendLevels.map((lvl) => {
                  const p = getGitHubTilePalette(lvl, accentBaseColor, isDark, false);
                  return (
                    <View
                      key={lvl}
                      style={[
                        styles.legendSwatch,
                        {
                          backgroundColor: p.bg,
                          borderColor: p.border,
                        },
                      ]}
                    />
                  );
                })}
              </View>
              <Text style={[styles.legendLabel, { color: colors.muted }]}>{t('Больше')}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  cardZoom: {
    borderWidth: 0,
    padding: 0,
  },
  headerBlock: {
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    borderRadius: 6,
  },
  monthTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  currentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  monthTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  monthTitleLarge: {
    fontSize: 12,
    letterSpacing: 0.7,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  monthCount: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 2.5,
    borderRadius: 1.5,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 1.5,
  },
  matrixBox: {
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayText: {
    fontWeight: '700',
  },
  weekdayTextLarge: {
    fontSize: 10,
  },
  weekdayTextCompact: {
    fontSize: 8,
  },
  tile: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    position: 'relative',
  },
  todayDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  dayTextLarge: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  dayTextCompact: {
    fontSize: 9,
    fontVariant: ['tabular-nums'],
  },
  ghostDayText: {
    fontSize: 11,
    opacity: 0.16,
    fontVariant: ['tabular-nums'],
  },
  multiDotsRow: {
    position: 'absolute',
    bottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2.5,
  },
  multiDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.5,
    borderWidth: 0.75,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    paddingHorizontal: 2,
  },
  legendMeta: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  legendScale: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  legendSwatches: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  legendSwatch: {
    width: 11,
    height: 11,
    borderRadius: 3,
    borderWidth: 1,
  },
});
