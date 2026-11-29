import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  addDaysDateKey,
  formatDueDateLabel,
  toDateKey,
} from '@/features/kanban/types';
import { useThemeColors } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;
const MONTHS_RU = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

type CalendarCell = {

  dateKey: string;
  dayNum: number;
  isCurrentMonth: boolean;
  isToday: boolean;
};

function parseYearMonth(dateKey: string | null): { year: number; month: number } {
  if (dateKey) {
    const parts = dateKey.split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN)) {
      return { year: parts[0], month: parts[1] - 1 };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function buildMonthCells(year: number, month: number): CalendarCell[] {
  const todayKey = toDateKey(new Date());
  const first = new Date(year, month, 1);
  const firstJsDay = first.getDay();
  const leading = firstJsDay === 0 ? 6 : firstJsDay - 1;
  const start = new Date(year, month, 1 - leading);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = leading + daysInMonth > 35 ? 42 : 35;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = toDateKey(d);
    cells.push({
      dateKey: key,
      dayNum: d.getDate(),
      isCurrentMonth: d.getMonth() === month,
      isToday: key === todayKey,
    });
  }
  return cells;
}

type Props = {
  value: string | null;
  onChange: (nextDate: string | null) => void;
  label?: string;
};

export function DatePickerField({ value, onChange, label = t('Дата') }: Props) {
  useLocale();

  const colors = useThemeColors();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [viewYm, setViewYm] = useState(() => parseYearMonth(value));

  const dateInfo = formatDueDateLabel(value);
  const cells = useMemo(() => buildMonthCells(viewYm.year, viewYm.month), [viewYm.year, viewYm.month]);

  const presets = [
    { label: t('Сегодня'), value: addDaysDateKey(0) },
    { label: t('Завтра'), value: addDaysDateKey(1) },
    { label: t('+3 дня'), value: addDaysDateKey(3) },
    { label: t('Неделя'), value: addDaysDateKey(7) },
  ];

  const isCustomDate = Boolean(value) && !presets.some((p) => p.value === value);

  function shiftMonth(delta: -1 | 1) {
    setViewYm((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  function handleSelectDate(nextDate: string | null) {
    onChange(nextDate);
    if (nextDate) {
      setViewYm(parseYearMonth(nextDate));
    }
  }

  return (
    <View style={styles.fieldGroup}>
      <View style={styles.headerRow}>
        <Text style={[styles.fieldLabel, { color: colors.muted }]}>{label}</Text>
        {dateInfo ? (
          <Text
            style={[
              styles.datePreview,
              { color: dateInfo.isOverdue ? colors.danger : colors.text },
            ]}>
            {dateInfo.text}
          </Text>
        ) : null}
      </View>

      <View style={styles.pillRow}>
        {presets.map((preset) => {
          const selected = value === preset.value;
          return (
            <RipplePressable
              key={t(preset.label)}
              onPress={() => handleSelectDate(selected ? null : preset.value)}
              style={StyleSheet.flatten([
                styles.pill,
                {
                  backgroundColor: selected ? colors.accent : colors.surfaceSubtle,
                  borderColor: selected ? colors.accent : colors.line,
                },
              ])}>
              <Text
                style={[
                  styles.pillText,
                  { color: selected ? colors.accentText : colors.text },
                ]}>
                {t(preset.label)}
              </Text>
            </RipplePressable>
          );
        })}

        <RipplePressable
          onPress={() => {
            if (!calendarOpen) {
              setViewYm(parseYearMonth(value));
            }
            setCalendarOpen((prev) => !prev);
          }}
          style={StyleSheet.flatten([
            styles.pill,
            {
              backgroundColor:
                calendarOpen || isCustomDate ? colors.accent : colors.surfaceSubtle,
              borderColor: calendarOpen || isCustomDate ? colors.accent : colors.line,
            },
          ])}>
          <AppIcon
            name="calendar"
            size={12}
            color={calendarOpen || isCustomDate ? colors.accentText : colors.muted}
          />
          <Text
            style={[
              styles.pillText,
              { color: calendarOpen || isCustomDate ? colors.accentText : colors.text },
            ]}>
            {isCustomDate && dateInfo ? dateInfo.text : t('Календарь')}
          </Text>
        </RipplePressable>

        {value ? (
          <RipplePressable
            onPress={() => handleSelectDate(null)}
            style={StyleSheet.flatten([
              styles.pill,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ])}>
            <Text style={[styles.pillText, { color: colors.muted }]}>{t('Убрать')}</Text>
          </RipplePressable>
        ) : null}
      </View>

      {calendarOpen ? (
        <View
          style={[
            styles.calendarCard,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
          ]}>
          <View style={styles.calendarNav}>
            <RipplePressable
              accessibilityLabel={t('Предыдущий месяц')}
              onPress={() => shiftMonth(-1)}
              style={StyleSheet.flatten([
                styles.navBtn,
                { backgroundColor: colors.surface },
              ])}>
              <AppIcon name="chevronLeft" size="xs" color={colors.text} />
            </RipplePressable>

            <Text style={[styles.monthTitle, { color: colors.text }]}>
              {t(MONTHS_RU[viewYm.month])} {viewYm.year}
            </Text>

            <RipplePressable
              accessibilityLabel={t('Следующий месяц')}
              onPress={() => shiftMonth(1)}
              style={StyleSheet.flatten([
                styles.navBtn,
                { backgroundColor: colors.surface },
              ])}>
              <AppIcon name="chevronRight" size="xs" color={colors.text} />
            </RipplePressable>
          </View>

          <View style={styles.weekdaysRow}>
            {WEEKDAYS_RU.map((day) => (
              <Text key={day} style={[styles.weekdayText, { color: colors.muted }]}>
                {t(day)}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {cells.map((cell) => {
              const selected = value === cell.dateKey;
              return (
                <Pressable
                  key={cell.dateKey}
                  onPress={() => {
                    handleSelectDate(cell.dateKey);
                    setCalendarOpen(false);
                  }}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.dayCell,
                    selected
                      ? { backgroundColor: colors.accent }
                      : cell.isToday
                        ? { borderWidth: 1, borderColor: colors.accent }
                        : hovered
                          ? { backgroundColor: colors.surfaceActive }
                          : null,
                  ]}>
                  <Text
                    style={[
                      styles.dayText,
                      {
                        color: selected
                          ? colors.accentText
                          : cell.isCurrentMonth
                            ? colors.text
                            : colors.muted,
                        opacity: selected || cell.isCurrentMonth ? 1 : 0.42,
                      },
                    ]}>
                    {cell.dayNum}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldGroup: {
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  datePreview: {
    fontSize: 12,
    fontWeight: '600',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  calendarCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    gap: 8,
  },
  calendarNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  weekdaysRow: {
    flexDirection: 'row',
  },
  weekdayText: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 10.5,
    fontWeight: '600',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
