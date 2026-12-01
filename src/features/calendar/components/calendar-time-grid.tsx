import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import { AppIcon } from '@/components/app-icon';
import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import { CalendarItemChip } from '@/features/calendar/components/calendar-item-chip';
import {
  type CalendarDayCell,
  type CalendarEventRecord,
  type CalendarItem,
  formatMinutesToClock,
} from '@/features/calendar/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 60; // 1 px per minute
const TIME_COL_WIDTH = 54;
const TOTAL_GRID_HEIGHT = HOURS.length * HOUR_HEIGHT;
const SNAP_MINUTES = 15;
const HOVER_STEP_MINUTES = 30;

function clampMinute(m: number, min = 0, max = 1440): number {
  return Math.max(min, Math.min(max, m));
}

function snapFloor(m: number, step: number): number {
  return Math.floor(m / step) * step;
}

function snapRound(m: number, step: number): number {
  return Math.round(m / step) * step;
}

function formatDurationBadge(minutes: number): string {
  const safe = Math.max(15, minutes);
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h > 0 && m > 0) return t('{h}ч {m}м', { h, m });
  if (h > 0) return t('{h}ч', { h });
  return t('{m}м', { m });
}

type DragSelection = {
  dateKey: string;
  anchorMinute: number;
  currentMinute: number;
  moved: boolean;
};

type HoverSlot = {
  dateKey: string;
  startMinute: number;
};

type PositionedEvent = {
  event: CalendarEventRecord;
  colIndex: number;
  colCount: number;
};

/**
 * Splits overlapping events in a day into side-by-side columns (Google Calendar style).
 */
function layoutDayEvents(dayEvents: CalendarEventRecord[]): PositionedEvent[] {
  const sorted = [...dayEvents].sort(
    (a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute,
  );
  const clusters: CalendarEventRecord[][] = [];

  for (const ev of sorted) {
    const lastCluster = clusters[clusters.length - 1];
    if (!lastCluster) {
      clusters.push([ev]);
      continue;
    }
    const clusterMaxEnd = Math.max(...lastCluster.map((item) => item.endMinute));
    if (ev.startMinute < clusterMaxEnd) {
      lastCluster.push(ev);
    } else {
      clusters.push([ev]);
    }
  }

  const result: PositionedEvent[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: { event: CalendarEventRecord; colIndex: number }[] = [];

    for (const ev of cluster) {
      let placed = -1;
      for (let c = 0; c < colEnds.length; c += 1) {
        if (colEnds[c] <= ev.startMinute) {
          placed = c;
          break;
        }
      }
      if (placed === -1) {
        placed = colEnds.length;
        colEnds.push(ev.endMinute);
      } else {
        colEnds[placed] = ev.endMinute;
      }
      assigned.push({ event: ev, colIndex: placed });
    }

    const colCount = Math.max(1, colEnds.length);
    for (const item of assigned) {
      result.push({ event: item.event, colIndex: item.colIndex, colCount });
    }
  }

  return result;
}

type Props = {
  days: CalendarDayCell[];
  itemsByDate: Map<string, CalendarItem[]>;
  eventsByDate: Map<string, CalendarEventRecord[]>;
  colors: ThemeColors;
  isDesktop: boolean;
  draggingKey: string | null;
  dropHoverDate: string | null;
  onSetDropHoverDate: (dateKey: string | null) => void;
  onDropOnDate: (event: WebDomDragEvent, dateKey: string) => void;
  onPressSlot: (dateKey: string, startMinute: number, endMinute?: number) => void;
  onPressEvent: (ev: CalendarEventRecord) => void;
  draftSelection?: {
    dateKey: string;
    startMinute: number;
    endMinute: number;
  } | null;
  onOpenItem: (item: CalendarItem) => void;
  onToggleTodo: (item: CalendarItem) => void;
  onRescheduleItem: (item: CalendarItem, nextDate: string | null) => void;
  onSendToFocus: (item: CalendarItem) => void;
  onDeleteItem: (item: CalendarItem) => void;
  onDragStartItem: (item: CalendarItem) => void;
  onDragEndItem: () => void;
};

export function CalendarTimeGrid({
  days,
  itemsByDate,
  eventsByDate,
  colors,
  isDesktop,
  draggingKey,
  dropHoverDate,
  onSetDropHoverDate,
  onDropOnDate,
  onPressSlot,
  onPressEvent,
  draftSelection = null,
  onOpenItem,
  onToggleTodo,
  onRescheduleItem,
  onSendToFocus,
  onDeleteItem,
  onDragStartItem,
  onDragEndItem,
}: Props) {
  useLocale();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const colDomRefs = useRef<Record<string, HTMLElement | null>>({});
  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [hoverSlot, setHoverSlot] = useState<HoverSlot | null>(null);
  const [dragSelect, setDragSelect] = useState<DragSelection | null>(null);
  const dragSelectRef = useRef<DragSelection | null>(null);
  const draggingKeyRef = useRef<string | null>(draggingKey);
  const onPressSlotRef = useRef(onPressSlot);

  useEffect(() => {
    dragSelectRef.current = dragSelect;
  }, [dragSelect]);

  useEffect(() => {
    draggingKeyRef.current = draggingKey;
  }, [draggingKey]);

  useEffect(() => {
    onPressSlotRef.current = onPressSlot;
  }, [onPressSlot]);

  // Bind native DOM mouse listeners on each day column on Web
  // (react-native-web <View> / <WebDragBox> strip onMouseDown/onMouseMove props).
  const daysKey = useMemo(() => days.map((d) => d.dateKey).join(','), [days]);
  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    const cleanups: (() => void)[] = [];
    for (const day of days) {
      const dateKey = day.dateKey;
      const el = colDomRefs.current[dateKey];
      if (!el || typeof el.addEventListener !== 'function') {
        continue;
      }

      const handleMouseDown = (e: MouseEvent) => {
        if (e.button !== 0 || draggingKeyRef.current) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest?.('[data-calendar-event="1"]')) return;
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        const anchor = clampMinute(snapFloor(relY, SNAP_MINUTES), 0, 1425);
        const initial: DragSelection = {
          dateKey,
          anchorMinute: anchor,
          currentMinute: clampMinute(anchor + SNAP_MINUTES, 15, 1440),
          moved: false,
        };
        dragSelectRef.current = initial;
        setHoverSlot(null);
        setDragSelect(initial);
      };

      const handleMouseMove = (e: MouseEvent) => {
        if (dragSelectRef.current || draggingKeyRef.current) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest?.('[data-calendar-event="1"]')) {
          setHoverSlot((prev) => (prev?.dateKey === dateKey ? null : prev));
          return;
        }
        const rect = el.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        const start = clampMinute(snapFloor(relY, HOVER_STEP_MINUTES), 0, 1380);
        setHoverSlot((prev) =>
          prev && prev.dateKey === dateKey && prev.startMinute === start
            ? prev
            : { dateKey, startMinute: start },
        );
      };

      const handleMouseLeave = () => {
        setHoverSlot((prev) => (prev?.dateKey === dateKey ? null : prev));
      };

      el.addEventListener('mousedown', handleMouseDown);
      el.addEventListener('mousemove', handleMouseMove);
      el.addEventListener('mouseleave', handleMouseLeave);

      cleanups.push(() => {
        el.removeEventListener('mousedown', handleMouseDown);
        el.removeEventListener('mousemove', handleMouseMove);
        el.removeEventListener('mouseleave', handleMouseLeave);
      });
    }

    return () => {
      for (const fn of cleanups) {
        fn();
      }
    };
  }, [daysKey, days]);

  // Update current time indicator every minute
  useEffect(() => {
    const interval = setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll to 08:00 on initial mount
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 8 * HOUR_HEIGHT - 12, animated: false });
    }, 40);
    return () => clearTimeout(timer);
  }, []);

  // Global mousemove / mouseup / Escape listeners while drag-selecting a time range on Web
  const isDragSelecting = dragSelect !== null;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !isDragSelecting) {
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const cur = dragSelectRef.current;
      if (!cur) return;
      const el = colDomRefs.current[cur.dateKey];
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const relY = e.clientY - rect.top;
      const rawMinute = clampMinute(snapRound(relY, SNAP_MINUTES), 0, 1440);
      const moved = cur.moved || Math.abs(rawMinute - cur.anchorMinute) >= SNAP_MINUTES;
      const next: DragSelection = {
        ...cur,
        currentMinute: rawMinute,
        moved,
      };
      dragSelectRef.current = next;
      setDragSelect(next);
    };

    const handleMouseUp = () => {
      const cur = dragSelectRef.current;
      dragSelectRef.current = null;
      setDragSelect(null);
      if (!cur) return;

      if (cur.moved) {
        const startMin =
          cur.currentMinute >= cur.anchorMinute
            ? cur.anchorMinute
            : clampMinute(cur.currentMinute, 0, 1425);
        const endMin =
          cur.currentMinute >= cur.anchorMinute
            ? clampMinute(Math.max(cur.anchorMinute + SNAP_MINUTES, cur.currentMinute), 15, 1440)
            : clampMinute(cur.anchorMinute + SNAP_MINUTES, 15, 1440);
        onPressSlotRef.current(cur.dateKey, startMin, endMin);
      } else {
        const startMin = clampMinute(cur.anchorMinute, 0, 1380);
        const endMin = clampMinute(startMin + 60, 15, 1440);
        onPressSlotRef.current(cur.dateKey, startMin, endMin);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dragSelectRef.current = null;
        setDragSelect(null);
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDragSelecting]);

  const activeRange = useMemo(() => {
    if (!dragSelect) return null;
    if (dragSelect.moved) {
      const start =
        dragSelect.currentMinute >= dragSelect.anchorMinute
          ? dragSelect.anchorMinute
          : clampMinute(dragSelect.currentMinute, 0, 1425);
      const end =
        dragSelect.currentMinute >= dragSelect.anchorMinute
          ? clampMinute(
              Math.max(dragSelect.anchorMinute + SNAP_MINUTES, dragSelect.currentMinute),
              15,
              1440,
            )
          : clampMinute(dragSelect.anchorMinute + SNAP_MINUTES, 15, 1440);
      return { dateKey: dragSelect.dateKey, start, end };
    }
    const start = clampMinute(dragSelect.anchorMinute, 0, 1380);
    return {
      dateKey: dragSelect.dateKey,
      start,
      end: clampMinute(start + 60, 15, 1440),
    };
  }, [dragSelect]);

  const hasAnyAllDay = useMemo(() => {
    for (const day of days) {
      const items = itemsByDate.get(day.dateKey) ?? [];
      const allDayEvts = (eventsByDate.get(day.dateKey) ?? []).filter((e) => e.isAllDay);
      if (items.length > 0 || allDayEvts.length > 0) return true;
    }
    return false;
  }, [days, itemsByDate, eventsByDate]);

  return (
    <View
      style={[
        styles.shell,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}>
      {/* Sticky Day Column Headers */}
      <View style={[styles.headerRow, { borderBottomColor: colors.line }]}>
        <View style={[styles.timeHeaderCell, { borderRightColor: colors.line }]} />
        {days.map((day) => {
          const isTargetDay =
            activeRange?.dateKey === day.dateKey ||
            draftSelection?.dateKey === day.dateKey ||
            dropHoverDate === day.dateKey;
          const isHoveredDay =
            !activeRange && !draftSelection && hoverSlot?.dateKey === day.dateKey;

          return (
            <View
              key={day.dateKey}
              style={[
                styles.dayHeaderCell,
                { borderRightColor: colors.line },
                isTargetDay
                  ? { backgroundColor: withAlpha(colors.info, colors.isDark ? 0.2 : 0.12) }
                  : isHoveredDay
                    ? { backgroundColor: withAlpha(colors.info, colors.isDark ? 0.09 : 0.05) }
                    : day.isToday
                      ? { backgroundColor: withAlpha(colors.info, colors.isDark ? 0.08 : 0.05) }
                      : null,
              ]}>
              <Text
                style={[
                  styles.weekdayText,
                  { color: isTargetDay || day.isToday ? colors.info : colors.muted },
                ]}>
                {t(day.weekdayShort)}
              </Text>
              <View
                style={[
                  styles.dayNumBadge,
                  day.isToday
                    ? { backgroundColor: colors.info }
                    : isTargetDay
                      ? { backgroundColor: withAlpha(colors.info, 0.2) }
                      : null,
                ]}>
                <Text
                  style={[
                    styles.dayNumText,
                    { color: day.isToday ? '#FFFFFF' : isTargetDay ? colors.info : colors.text },
                  ]}>
                  {day.dayNum}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Sticky All-Day Row (Todos, Kanban Cards, All-day Events) */}
      {hasAnyAllDay || draggingKey ? (
        <View
          style={[
            styles.allDayRow,
            { backgroundColor: colors.surfaceSubtle, borderBottomColor: colors.line },
          ]}>
          <View style={[styles.allDayLabelCell, { borderRightColor: colors.line }]}>
            <Text style={[styles.allDayLabelText, { color: colors.muted }]}>
              {t('Весь день')}
            </Text>
          </View>
          {days.map((day) => {
            const items = itemsByDate.get(day.dateKey) ?? [];
            const allDayEvts = (eventsByDate.get(day.dateKey) ?? []).filter((e) => e.isAllDay);
            const isDropOver = dropHoverDate === day.dateKey;

            return (
              <WebDragBox
                key={`allday-${day.dateKey}`}
                onDragOver={(e) => {
                  if (!draggingKey) return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                  if (dropHoverDate !== day.dateKey) onSetDropHoverDate(day.dateKey);
                }}
                onDragLeave={() => {
                  if (dropHoverDate === day.dateKey) onSetDropHoverDate(null);
                }}
                onDrop={(e) => onDropOnDate(e, day.dateKey)}
                style={[
                  styles.allDayCol,
                  {
                    borderRightColor: colors.line,
                    backgroundColor: isDropOver
                      ? withAlpha(colors.info, colors.isDark ? 0.22 : 0.14)
                      : 'transparent',
                  },
                ]}>
                {isDropOver ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.dropTargetBanner,
                      {
                        borderColor: colors.info,
                        backgroundColor: withAlpha(colors.info, colors.isDark ? 0.24 : 0.15),
                      },
                    ]}>
                    <AppIcon name="plus" size={11} color={colors.info} />
                    <Text style={[styles.dropTargetBannerText, { color: colors.info }]}>
                      {t('Перенести сюда')}
                    </Text>
                  </View>
                ) : null}
                {allDayEvts.map((ev) => (
                  <Pressable
                    key={ev.id}
                    onPress={() => onPressEvent(ev)}
                    style={[
                      styles.allDayEventPill,
                      {
                        backgroundColor: withAlpha(ev.color, colors.isDark ? 0.22 : 0.15),
                        borderColor: withAlpha(ev.color, 0.55),
                      },
                    ]}>
                    <Text style={[styles.allDayEventText, { color: colors.text }]} numberOfLines={1}>
                      {ev.title}
                    </Text>
                  </Pressable>
                ))}
                {items.slice(0, 4).map((item) => (
                  <CalendarItemChip
                    key={item.key}
                    item={item}
                    colors={colors}
                    compact
                    isDragging={draggingKey === item.key}
                    onOpen={onOpenItem}
                    onToggleDone={onToggleTodo}
                    onReschedule={onRescheduleItem}
                    onSendToFocus={onSendToFocus}
                    onDelete={onDeleteItem}
                    onDragStart={() => onDragStartItem(item)}
                    onDragEnd={onDragEndItem}
                  />
                ))}
                {items.length > 4 ? (
                  <Text style={[styles.moreAllDay, { color: colors.muted }]}>
                    +{items.length - 4}
                  </Text>
                ) : null}
              </WebDragBox>
            );
          })}
        </View>
      ) : null}

      {/* Scrollable 24-Hour Time Grid */}
      <ScrollView
        ref={scrollRef}
        style={styles.gridScroll}
        contentContainerStyle={{ height: TOTAL_GRID_HEIGHT }}
        showsVerticalScrollIndicator>
        <View style={[styles.gridBody, { height: TOTAL_GRID_HEIGHT }]}>
          {/* Left Time Labels Column */}
          <View style={[styles.timeAxisCol, { borderRightColor: colors.line }]}>
            {HOURS.map((hour) => (
              <View key={hour} style={styles.timeAxisSlot}>
                {hour > 0 ? (
                  <Text style={[styles.timeAxisText, { color: colors.muted }]}>
                    {`${String(hour).padStart(2, '0')}:00`}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>

          {/* Day Columns with Hour Slots, Drag-to-Select Marquee & Positioned Events/Blockers */}
          {days.map((day) => {
            const timedEvents = (eventsByDate.get(day.dateKey) ?? []).filter((e) => !e.isAllDay);
            const positioned = layoutDayEvents(timedEvents);
            const isDropOver = dropHoverDate === day.dateKey;
            const colActiveRange =
              activeRange && activeRange.dateKey === day.dateKey ? activeRange : null;
            const colDraftRange =
              !colActiveRange && draftSelection && draftSelection.dateKey === day.dateKey
                ? draftSelection
                : null;
            const colHoverSlot =
              !activeRange &&
              !draftSelection &&
              !draggingKey &&
              hoverSlot &&
              hoverSlot.dateKey === day.dateKey
                ? hoverSlot
                : null;

            return (
              <WebDragBox
                key={`col-${day.dateKey}`}
                ref={(node) => {
                  colDomRefs.current[day.dateKey] = node as unknown as HTMLElement | null;
                }}
                onDragOver={(e) => {
                  if (!draggingKey) return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                  if (dropHoverDate !== day.dateKey) onSetDropHoverDate(day.dateKey);
                }}
                onDragLeave={() => {
                  if (dropHoverDate === day.dateKey) onSetDropHoverDate(null);
                }}
                onDrop={(e) => onDropOnDate(e, day.dateKey)}
                style={[
                  styles.dayCol,
                  { borderRightColor: colors.line },
                  isDropOver
                    ? { backgroundColor: withAlpha(colors.info, colors.isDark ? 0.14 : 0.08) }
                    : day.isToday
                      ? { backgroundColor: withAlpha(colors.info, colors.isDark ? 0.03 : 0.02) }
                      : null,
                  isDragSelecting && Platform.OS === 'web'
                    ? ({ cursor: 'ns-resize', userSelect: 'none' } as object)
                    : null,
                ]}>
                {/* Hour Grid Lines (Native tap to create; Web handled by drag-to-select) */}
                {HOURS.map((hour) => (
                  <Pressable
                    key={hour}
                    onPress={
                      Platform.OS === 'web'
                        ? undefined
                        : () => onPressSlot(day.dateKey, hour * 60, Math.min(1440, hour * 60 + 60))
                    }
                    style={[
                      styles.hourSlot,
                      { borderBottomColor: withAlpha(colors.line, 0.7) },
                    ]}>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.halfHourLine,
                        { borderBottomColor: withAlpha(colors.line, 0.3) },
                      ]}
                    />
                  </Pressable>
                ))}

                {/* Hover Placement Preview (shows clearly where a click/drag will land) */}
                {colHoverSlot ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.hoverPreviewBox,
                      {
                        top: colHoverSlot.startMinute + 1,
                        height: HOUR_HEIGHT - 2,
                        borderColor: withAlpha(colors.info, 0.7),
                        backgroundColor: withAlpha(colors.info, colors.isDark ? 0.14 : 0.09),
                      },
                    ]}>
                    <View style={styles.hoverPreviewRow}>
                      <View
                        style={[
                          styles.previewTimePill,
                          { backgroundColor: withAlpha(colors.info, colors.isDark ? 0.32 : 0.18) },
                        ]}>
                        <AppIcon name="plus" size={10} color={colors.info} />
                        <Text style={[styles.previewTimePillText, { color: colors.info }]}>
                          {formatMinutesToClock(colHoverSlot.startMinute)}–
                          {formatMinutesToClock(Math.min(1440, colHoverSlot.startMinute + 60))}
                        </Text>
                      </View>
                      {days.length <= 5 ? (
                        <Text
                          style={[styles.hoverPreviewHint, { color: colors.info }]}
                          numberOfLines={1}>
                          {t('Нажмите или потяните')}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {/* Active Drag-to-Select Marquee (Windows / Teams style rubber-band selection) */}
                {colActiveRange ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.selectionMarquee,
                      {
                        top: colActiveRange.start,
                        height: Math.max(18, colActiveRange.end - colActiveRange.start),
                        borderColor: colors.info,
                        backgroundColor: withAlpha(colors.info, colors.isDark ? 0.28 : 0.18),
                      },
                    ]}>
                    {/* Top & bottom selection handles */}
                    <View
                      style={[
                        styles.selectionHandle,
                        styles.selectionHandleTop,
                        { backgroundColor: colors.surface, borderColor: colors.info },
                      ]}
                    />
                    <View
                      style={[
                        styles.selectionHandle,
                        styles.selectionHandleBottom,
                        { backgroundColor: colors.surface, borderColor: colors.info },
                      ]}
                    />

                    <View style={styles.selectionContent}>
                      <View style={[styles.selectionBadge, { backgroundColor: colors.info }]}>
                        <Text style={styles.selectionBadgeText} numberOfLines={1}>
                          {formatMinutesToClock(colActiveRange.start)}–
                          {formatMinutesToClock(colActiveRange.end)} ·{' '}
                          {formatDurationBadge(colActiveRange.end - colActiveRange.start)}
                        </Text>
                      </View>
                      {colActiveRange.end - colActiveRange.start >= 42 ? (
                        <Text
                          style={[styles.selectionLabel, { color: colors.text }]}
                          numberOfLines={1}>
                          + {t('Новое событие')}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {/* Pending Draft Selection Preview (stays visible with dashed border while modal is open) */}
                {colDraftRange ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.draftSelectionBox,
                      {
                        top: colDraftRange.startMinute,
                        height: Math.max(24, colDraftRange.endMinute - colDraftRange.startMinute),
                        borderColor: colors.info,
                        backgroundColor: withAlpha(colors.info, colors.isDark ? 0.2 : 0.12),
                      },
                    ]}>
                    <View style={styles.selectionContent}>
                      <View
                        style={[
                          styles.draftTimePill,
                          {
                            backgroundColor: withAlpha(colors.info, colors.isDark ? 0.34 : 0.18),
                            borderColor: withAlpha(colors.info, 0.55),
                          },
                        ]}>
                        <Text style={[styles.draftTimePillText, { color: colors.info }]} numberOfLines={1}>
                          {formatMinutesToClock(colDraftRange.startMinute)}–
                          {formatMinutesToClock(colDraftRange.endMinute)} ·{' '}
                          {formatDurationBadge(colDraftRange.endMinute - colDraftRange.startMinute)}
                        </Text>
                      </View>
                      {colDraftRange.endMinute - colDraftRange.startMinute >= 42 ? (
                        <Text
                          style={[styles.selectionLabel, { color: colors.text }]}
                          numberOfLines={1}>
                          + {t('Новое событие')}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {/* Current Time Indicator Line */}
                {day.isToday ? (
                  <View
                    pointerEvents="none"
                    style={[styles.nowLineWrap, { top: nowMinutes }]}>
                    <View style={[styles.nowDot, { backgroundColor: colors.danger }]} />
                    <View style={[styles.nowLine, { backgroundColor: colors.danger }]} />
                  </View>
                ) : null}

                {/* Positioned Timed Events & Blockers */}
                {positioned.map(({ event, colIndex, colCount }) => {
                  const top = event.startMinute;
                  const height = Math.max(24, event.endMinute - event.startMinute);
                  const widthPct = 100 / colCount;
                  const leftPct = colIndex * widthPct;
                  const isBlocker = event.eventType === 'blocker';
                  const isShort = height < 42;
                  const patternId = `hatch-${event.id}`;

                  return (
                    <Pressable
                      key={event.id}
                      ref={(node) => {
                        if (Platform.OS === 'web' && node) {
                          const dom = node as unknown as HTMLElement;
                          if (dom.dataset) {
                            dom.dataset.calendarEvent = '1';
                          }
                        }
                      }}
                      onPress={() => onPressEvent(event)}
                      style={[
                        styles.eventBlock,
                        {
                          top,
                          height: height - 2,
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          paddingRight: colCount > 1 ? 3 : 4,
                        },
                      ]}>
                      <View
                        style={[
                          styles.eventInner,
                          {
                            backgroundColor: withAlpha(
                              event.color,
                              isBlocker
                                ? colors.isDark
                                  ? 0.14
                                  : 0.1
                                : colors.isDark
                                  ? 0.22
                                  : 0.14,
                            ),
                            borderColor: withAlpha(
                              event.color,
                              isBlocker ? 0.65 : 0.45,
                            ),
                            borderStyle: isBlocker ? 'dashed' : 'solid',
                          },
                        ]}>
                        {/* Diagonal hatch SVG overlay for Blockers */}
                        {isBlocker ? (
                          <Svg
                            width="100%"
                            height="100%"
                            style={StyleSheet.absoluteFill}
                            pointerEvents="none">
                            <Defs>
                              <Pattern
                                id={patternId}
                                width="8"
                                height="8"
                                patternUnits="userSpaceOnUse"
                                patternTransform="rotate(45)">
                                <Line
                                  x1="0"
                                  y1="0"
                                  x2="0"
                                  y2="8"
                                  stroke={withAlpha(event.color, colors.isDark ? 0.22 : 0.18)}
                                  strokeWidth="2"
                                />
                              </Pattern>
                            </Defs>
                            <Rect width="100%" height="100%" fill={`url(#${patternId})`} />
                          </Svg>
                        ) : null}

                        <View style={styles.eventContent}>
                          <View style={styles.eventTitleRow}>
                            {isBlocker ? (
                              <AppIcon name="clock" size={10} color={event.color} />
                            ) : null}
                            <Text
                              style={[
                                styles.eventTitle,
                                !isDesktop ? styles.eventTitleMobile : null,
                                { color: colors.text },
                              ]}
                              numberOfLines={1}>
                              {event.title}
                            </Text>
                          </View>

                          {!isShort ? (
                            <Text
                              style={[styles.eventTime, { color: colors.muted }]}
                              numberOfLines={1}>
                              {formatMinutesToClock(event.startMinute)}–
                              {formatMinutesToClock(event.endMinute)}
                              {isBlocker ? ` · ${t('Блокер')}` : ''}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </WebDragBox>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    minHeight: 0,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  timeHeaderCell: {
    width: TIME_COL_WIDTH,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  dayHeaderCell: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 3,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  weekdayText: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  dayNumBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  allDayRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  allDayLabelCell: {
    width: TIME_COL_WIDTH,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'flex-start',
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  allDayLabelText: {
    fontSize: 9.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  allDayCol: {
    flex: 1,
    minWidth: 0,
    padding: 4,
    gap: 4,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  allDayEventPill: {
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  allDayEventText: {
    fontSize: 11,
    fontWeight: '600',
  },
  moreAllDay: {
    fontSize: 10.5,
    fontWeight: '600',
    paddingLeft: 4,
  },
  gridScroll: {
    flex: 1,
  },
  gridBody: {
    flexDirection: 'row',
    position: 'relative',
  },
  timeAxisCol: {
    width: TIME_COL_WIDTH,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  timeAxisSlot: {
    height: HOUR_HEIGHT,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  timeAxisText: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: -7,
    fontVariant: ['tabular-nums'],
  },
  dayCol: {
    flex: 1,
    minWidth: 0,
    position: 'relative',
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  hourSlot: {
    height: HOUR_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
    position: 'relative',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  halfHourLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: HOUR_HEIGHT / 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
  },
  nowLineWrap: {
    position: 'absolute',
    left: -4,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 15,
  },
  nowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nowLine: {
    flex: 1,
    height: 1.5,
  },
  eventBlock: {
    position: 'absolute',
    paddingLeft: 3,
    zIndex: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  eventInner: {
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  eventContent: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    gap: 2,
  },
  eventTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  eventTitleMobile: {
    fontSize: 11,
  },
  eventTime: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dropTargetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  dropTargetBannerText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  hoverPreviewBox: {
    position: 'absolute',
    left: 3,
    right: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingHorizontal: 6,
    paddingVertical: 4,
    zIndex: 4,
  },
  hoverPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  previewTimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  previewTimePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  hoverPreviewHint: {
    fontSize: 10.5,
    fontWeight: '600',
    opacity: 0.85,
  },
  selectionMarquee: {
    position: 'absolute',
    left: 3,
    right: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    zIndex: 20,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow: '0 6px 20px rgba(37, 99, 235, 0.22)',
        } as object)
      : null),
  },
  selectionHandle: {
    position: 'absolute',
    left: '50%',
    marginLeft: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  selectionHandleTop: {
    top: -5,
  },
  selectionHandleBottom: {
    bottom: -5,
  },
  selectionContent: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    gap: 3,
  },
  selectionBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  selectionBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  selectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    paddingLeft: 1,
  },
  draftSelectionBox: {
    position: 'absolute',
    left: 3,
    right: 4,
    borderRadius: 9,
    borderWidth: 2,
    borderStyle: 'dashed',
    zIndex: 18,
  },
  draftTimePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  draftTimePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
