import { memo, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  computeLevel,
  getGitHubTilePalette,
} from '@/features/habits/components/habit-grid-month';
import type { HabitWithStats } from '@/features/habits/types';
import type { ThemeColors } from '@/theme/colors';
import { formatDateKeyRu } from '@/utils/date-key';
import { t, useLocale } from '@/i18n';

const SHORT_MONTHS_RU = [
  'Янв',
  'Фев',
  'Мар',
  'Апр',
  'Май',
  'Июн',
  'Июл',
  'Авг',
  'Сен',
  'Окт',
  'Ноя',
  'Дек',
] as const;

const AXIS_WEEKDAYS = ['Пн', '', 'Ср', '', 'Пт', '', ''] as const;
const LEGEND_LEVELS: (0 | 1 | 2 | 3 | 4)[] = [0, 1, 2, 3, 4];

type YearDayCell = {

  key: string;
  inYear: boolean;
  isToday: boolean;
  isFuture: boolean;
  isMarked: boolean;
  level: 0 | 1 | 2 | 3 | 4;
  doneCount: number;
  totalCount: number;
  baseColor: string;
};

type HoverInfo = {
  dateKey: string;
  doneCount: number;
  totalCount: number;
};

type Props = {
  year: number;
  todayKey: string;
  isDesktop: boolean;
  habits: HabitWithStats[];
  selectedHabit: HabitWithStats | null;
  colors: ThemeColors;
  onPressDay: (dateKey: string) => void;
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const HabitGridYear = memo(function HabitGridYear({
  year,
  todayKey,
  isDesktop,
  habits,
  selectedHabit,
  colors,
  onPressDay,
}: Props) {
  useLocale();

  const [innerWidth, setInnerWidth] = useState(isDesktop ? 820 : 320);
  const [hovered, setHovered] = useState<HoverInfo | null>(null);

  const isDark = colors.isDark;
  const totalHabits = habits.length;
  const accentBaseColor = selectedHabit
    ? selectedHabit.color
    : totalHabits === 1
      ? habits[0].color
      : colors.success;

  const { columns, monthLabels, activeDays, totalCheckIns } = useMemo(() => {
    const jan1 = new Date(year, 0, 1);
    const dec31 = new Date(year, 11, 31);
    const startOffset = jan1.getDay() === 0 ? 6 : jan1.getDay() - 1; // Monday = 0
    const endOffset = dec31.getDay() === 0 ? 0 : 7 - dec31.getDay();

    const startDate = new Date(year, 0, 1 - startOffset);
    const endDate = new Date(year, 11, 31 + endOffset);

    const cols: YearDayCell[][] = [];
    const labels: { colIndex: number; label: string }[] = [];
    const seenMonths = new Set<number>();

    let markedDaysCount = 0;
    let checkInsCount = 0;

    const cursor = new Date(startDate);
    let colIdx = 0;

    while (cursor <= endDate) {
      const col: YearDayCell[] = [];
      for (let row = 0; row < 7; row += 1) {
        const y = cursor.getFullYear();
        const m = cursor.getMonth();
        const d = cursor.getDate();
        const inYear = y === year;
        const dateKey = `${y}-${pad2(m + 1)}-${pad2(d)}`;

        if (inYear && !seenMonths.has(m)) {
          seenMonths.add(m);
          const prevLabel = labels[labels.length - 1];
          if (!prevLabel || colIdx - prevLabel.colIndex >= 2) {
            labels.push({ colIndex: colIdx, label: t(SHORT_MONTHS_RU[m]) });
          } else {
            labels.push({ colIndex: colIdx + 1, label: t(SHORT_MONTHS_RU[m]) });
          }
        }

        if (!inYear) {
          col.push({
            key: `pad-${colIdx}-${row}`,
            inYear: false,
            isToday: false,
            isFuture: false,
            isMarked: false,
            level: 0,
            doneCount: 0,
            totalCount: 0,
            baseColor: accentBaseColor,
          });
        } else {
          const isToday = dateKey === todayKey;
          const isFuture = dateKey > todayKey;
          let doneCount = 0;
          const totalCount = selectedHabit ? 1 : totalHabits;
          let firstColor = accentBaseColor;

          if (selectedHabit) {
            if (selectedHabit.completedDates.has(dateKey)) {
              doneCount = 1;
              firstColor = selectedHabit.color;
            }
          } else {
            for (let i = 0; i < totalHabits; i += 1) {
              if (habits[i].completedDates.has(dateKey)) {
                if (doneCount === 0) {
                  firstColor = habits[i].color;
                }
                doneCount += 1;
              }
            }
          }

          const isMarked = doneCount > 0;
          if (isMarked) {
            markedDaysCount += 1;
            checkInsCount += doneCount;
          }

          col.push({
            key: dateKey,
            inYear: true,
            isToday,
            isFuture,
            isMarked,
            level: computeLevel(doneCount, totalCount),
            doneCount,
            totalCount,
            baseColor: !selectedHabit && doneCount === 1 ? firstColor : accentBaseColor,
          });
        }

        cursor.setDate(cursor.getDate() + 1);
      }
      cols.push(col);
      colIdx += 1;
    }

    return {
      columns: cols,
      monthLabels: labels,
      activeDays: markedDaysCount,
      totalCheckIns: checkInsCount,
    };
  }, [year, todayKey, selectedHabit, totalHabits, habits, accentBaseColor]);

  const axisWidth = 26;
  const colCount = columns.length;
  const gap = isDesktop ? 3 : 3;

  // Compute tile size so desktop fits all 53 weeks cleanly without horizontal scroll
  const fittedTileSize = Math.floor((innerWidth - axisWidth - 6 - gap * (colCount - 1)) / colCount);
  const tileSize = isDesktop ? Math.max(10, Math.min(14, fittedTileSize)) : 12;
  const tileRadius = tileSize >= 12 ? 3 : 2.5;
  const colStep = tileSize + gap;
  const gridTotalWidth = colCount * tileSize + (colCount - 1) * gap;

  const gridContent = (
    <View style={styles.graphBody}>
      {/* Month Labels Row */}
      <View style={[styles.monthLabelsRow, { marginLeft: axisWidth + 6, width: gridTotalWidth }]}>
        {monthLabels.map((item) => (
          <Text
            key={`${t(item.label)}-${item.colIndex}`}
            style={[
              styles.monthLabel,
              {
                color: colors.muted,
                left: item.colIndex * colStep,
              },
            ]}>
            {t(item.label)}
          </Text>
        ))}
      </View>

      {/* Weekday Axis + 53x7 Tile Matrix */}
      <View style={styles.matrixRow}>
        <View style={[styles.axisCol, { width: axisWidth, gap }]}>
          {AXIS_WEEKDAYS.map((wd, idx) => (
            <View key={`wd-${idx}`} style={[styles.axisCell, { height: tileSize }]}>
              {wd ? (
                <Text style={[styles.axisText, { color: colors.muted }]}>{t(wd)}</Text>
              ) : null}
            </View>
          ))}
        </View>

        <View style={[styles.columnsRow, { gap }]}>
          {columns.map((col, cIdx) => (
            <View key={`col-${cIdx}`} style={{ gap }}>
              {col.map((cell) => {
                if (!cell.inYear) {
                  return (
                    <View
                      key={cell.key}
                      style={{
                        width: tileSize,
                        height: tileSize,
                      }}
                    />
                  );
                }

                const isHovered = hovered?.dateKey === cell.key;
                const palette = getGitHubTilePalette(
                  cell.level,
                  cell.baseColor,
                  isDark,
                  cell.isFuture,
                );

                const webStyle =
                  Platform.OS === 'web'
                    ? ({
                        cursor: cell.isFuture ? 'default' : 'pointer',
                        transition: 'transform 100ms ease, border-color 100ms ease',
                        transform: isHovered ? [{ scale: 1.25 }] : [{ scale: 1 }],
                        zIndex: isHovered ? 5 : cell.isToday ? 2 : 1,
                        boxShadow: palette.glow
                          ? `0 0 6px ${palette.glow}`
                          : 'none',
                      } as object)
                    : null;

                return (
                  <Pressable
                    key={cell.key}
                    disabled={cell.isFuture}
                    onPress={() => onPressDay(cell.key)}
                    onHoverIn={
                      Platform.OS === 'web' && !cell.isFuture
                        ? () =>
                            setHovered({
                              dateKey: cell.key,
                              doneCount: cell.doneCount,
                              totalCount: cell.totalCount,
                            })
                        : undefined
                    }
                    onHoverOut={
                      Platform.OS === 'web'
                        ? () =>
                            setHovered((curr) => (curr?.dateKey === cell.key ? null : curr))
                        : undefined
                    }
                    style={[
                      {
                        width: tileSize,
                        height: tileSize,
                        borderRadius: tileRadius,
                        backgroundColor: palette.bg,
                        borderWidth: cell.isToday ? 1.5 : 1,
                        borderColor: cell.isToday
                          ? cell.isMarked
                            ? '#FFFFFF'
                            : colors.text
                          : isHovered
                            ? colors.text
                            : palette.border,
                      },
                      webStyle,
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.line,
        },
      ]}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.accentDot, { backgroundColor: accentBaseColor }]} />
          <Text style={[styles.title, { color: colors.text }]}>
            {selectedHabit ? selectedHabit.title : `${t('Активность за {year}', { year })}`}
          </Text>
          <View style={[styles.statPill, { backgroundColor: colors.surfaceSubtle }]}>
            <Text style={[styles.statPillText, { color: colors.text }]}>
              {t('{n} дн.', { n: activeDays })}
            </Text>
            {!selectedHabit && totalCheckIns > activeDays ? (
              <Text style={[styles.statPillMuted, { color: colors.muted }]}>
                {t('· {n} отм.', { n: totalCheckIns })}
              </Text>
            ) : null}
          </View>
        </View>

        {isDesktop ? (
          <View
            style={[
              styles.hoverPill,
              {
                backgroundColor: hovered ? colors.surfaceSubtle : 'transparent',
                borderColor: hovered ? colors.line : 'transparent',
              },
            ]}>
            <Text
              style={[
                styles.hoverText,
                { color: hovered ? colors.text : colors.muted },
              ]}>
              {hovered
                ? `${formatDateKeyRu(hovered.dateKey)} · ${
                    selectedHabit
                      ? hovered.doneCount > 0
                        ? t('Выполнено ✓')
                        : t('Не отмечено')
                      : `${t('{done} из {total}', { done: hovered.doneCount, total: hovered.totalCount })}`
                  }`
                : t('Наведи или нажми на день')}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Recessed Heatmap Surface */}
      <View
        onLayout={(e) => {
          const w = Math.floor(e.nativeEvent.layout.width) - 24;
          if (w > 180 && Math.abs(w - innerWidth) > 4) {
            setInnerWidth(w);
          }
        }}
        style={[
          styles.graphSurface,
          {
            backgroundColor: colors.background,
            borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22,24,29,0.05)',
          },
        ]}>
        {isDesktop && gridTotalWidth + axisWidth + 6 <= innerWidth + 8 ? (
          gridContent
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
            {gridContent}
          </ScrollView>
        )}
      </View>

      {/* Footer Legend */}
      <View style={styles.footer}>
        <Text style={[styles.footerHint, { color: colors.muted }]}>
          {isDesktop ? t('Клик по ячейке открывает или отмечает день') : t('Свайпай вправо для всего года')}
        </Text>

        <View style={styles.legendScale}>
          <Text style={[styles.legendLabel, { color: colors.muted }]}>{t('Меньше')}</Text>
          <View style={styles.legendSwatches}>
            {LEGEND_LEVELS.map((lvl) => {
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
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  accentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 4,
  },
  statPillText: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statPillMuted: {
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  hoverPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hoverText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  graphSurface: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  scrollContent: {
    paddingRight: 8,
  },
  graphBody: {
    gap: 6,
  },
  monthLabelsRow: {
    height: 14,
    position: 'relative',
  },
  monthLabel: {
    position: 'absolute',
    top: 0,
    fontSize: 10,
    fontWeight: '600',
  },
  matrixRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  axisCol: {
    alignItems: 'flex-end',
    paddingRight: 2,
  },
  axisCell: {
    justifyContent: 'center',
  },
  axisText: {
    fontSize: 9,
    fontWeight: '600',
  },
  columnsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 2,
  },
  footerHint: {
    fontSize: 11,
    fontWeight: '500',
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
