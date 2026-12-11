import { useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import {
  RATING_LABELS,
  type YearlyCheckinRecord,
} from '@/features/goals/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, useViewport, withAlpha } from '@/theme/colors';

type RatingFilter = 'all' | 'strong' | 'mid' | 'weak';

type Props = {
  visible: boolean;
  year: number;
  checkins: YearlyCheckinRecord[];
  colors: ThemeColors;
  onClose: () => void;
  onEdit: (item: YearlyCheckinRecord) => void;
  onDelete: (item: YearlyCheckinRecord) => void;
};

export function CheckinsArchiveModal({
  visible,
  year,
  checkins,
  colors,
  onClose,
  onEdit,
  onDelete,
}: Props) {
  useLocale();
  const { isDesktop } = useViewport();
  const [filter, setFilter] = useState<RatingFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const avgRating = useMemo(() => {
    if (checkins.length === 0) return null;
    const sum = checkins.reduce((acc, c) => acc + c.rating, 0);
    return (sum / checkins.length).toFixed(1);
  }, [checkins]);

  const filtered = useMemo(() => {
    if (filter === 'strong') return checkins.filter((c) => c.rating >= 4);
    if (filter === 'mid') return checkins.filter((c) => c.rating === 3);
    if (filter === 'weak') return checkins.filter((c) => c.rating <= 2);
    return checkins;
  }, [checkins, filter]);

  function ratingColor(r: number): string {
    if (r >= 4) return colors.success;
    if (r === 3) return colors.warning;
    return colors.danger;
  }

  const filters: { id: RatingFilter; label: string }[] = [
    { id: 'all', label: t('Все') },
    { id: 'strong', label: t('Сильные (4–5)') },
    { id: 'mid', label: t('Средние (3)') },
    { id: 'weak', label: t('Слабые (1–2)') },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <KeyboardAvoidingModalView
        style={[styles.modalRoot, !isDesktop ? styles.modalRootSheet : null]}>
        <Pressable
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.isDark
                ? 'rgba(0, 0, 0, 0.68)'
                : 'rgba(15, 23, 42, 0.42)',
            },
          ]}
          onPress={onClose}
        />

        <View
          style={[
            styles.card,
            !isDesktop ? styles.cardSheet : null,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          {!isDesktop ? (
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.line }]} />
            </View>
          ) : null}
          {/* Header */}
          <View
            style={[
              styles.header,
              {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.line,
              },
            ]}>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.title, { color: colors.text }]}>
                {t('Итоги {year} года', { year })}
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {t('{count} нед.', { count: checkins.length })}
                {avgRating ? ` · ${t('Среднее: {avg} / 5', { avg: avgRating })}` : ''}
              </Text>
            </View>
            <Pressable
              accessibilityLabel={t('Закрыть')}
              onPress={onClose}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.closeBtn,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon name="close" size={16} color={colors.muted} />
            </Pressable>
          </View>

          {/* Filter pills (horizontal scroll on mobile so always 1 clean line) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[
              styles.filterScroll,
              {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.line,
              },
            ]}
            contentContainerStyle={[
              styles.filterRow,
              !isDesktop ? styles.filterRowMobile : null,
            ]}>
            {filters.map((f) => {
              const active = filter === f.id;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => setFilter(f.id)}
                  style={[
                    styles.filterPill,
                    {
                      backgroundColor: active
                        ? colors.surfaceActive
                        : 'transparent',
                      borderColor: active ? colors.line : 'transparent',
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterPillText,
                      { color: active ? colors.text : colors.muted },
                    ]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Compact expandable list */}
          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}>
            {filtered.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  {t('Нет недель с такой оценкой')}
                </Text>
              </View>
            ) : (
              filtered.map((item, idx) => {
                const r = Math.min(5, Math.max(1, item.rating)) as 1 | 2 | 3 | 4 | 5;
                const c = ratingColor(r);
                const expanded = expandedId === item.id;
                const preview = item.win || item.adjustment;

                return (
                  <View
                    key={item.id}
                    style={[
                      idx < filtered.length - 1
                        ? {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: colors.line,
                          }
                        : null,
                    ]}>
                    <Pressable
                      onPress={() => setExpandedId(expanded ? null : item.id)}
                      style={({ hovered }: { hovered?: boolean }) => [
                        styles.row,
                        !isDesktop ? styles.rowMobile : null,
                        hovered || expanded
                          ? { backgroundColor: colors.surfaceSubtle }
                          : null,
                      ]}>
                      <View
                        style={[
                          styles.weekBadge,
                          { backgroundColor: withAlpha(c, colors.isDark ? 0.16 : 0.12) },
                        ]}>
                        <Text style={[styles.weekBadgeText, { color: c }]}>
                          W{item.weekNumber}
                        </Text>
                      </View>

                      <View style={styles.rowMain}>
                        <View style={styles.rowTopLine}>
                          <Text style={[styles.rowDate, { color: colors.text }]}>
                            {item.dateRange || t('Неделя {num}', { num: item.weekNumber })}
                          </Text>
                          <Text style={[styles.rowRating, { color: c }]}>
                            {r}/5 · {t(RATING_LABELS[r])}
                          </Text>
                        </View>
                        {!expanded && preview ? (
                          <Text
                            numberOfLines={1}
                            style={[styles.rowPreview, { color: colors.muted }]}>
                            {preview}
                          </Text>
                        ) : null}
                      </View>

                      <AppIcon
                        name={expanded ? 'chevronUp' : 'chevronDown'}
                        size={14}
                        color={colors.muted}
                      />
                    </Pressable>

                    {expanded ? (
                      <View
                        style={[
                          styles.expandedBody,
                          !isDesktop ? styles.expandedBodyMobile : null,
                          { backgroundColor: colors.surfaceSubtle },
                        ]}>
                        {item.win ? (
                          <Text style={[styles.expandedWin, { color: colors.text }]}>
                            <Text style={{ color: colors.muted }}>{t('Победа')}: </Text>
                            {item.win}
                          </Text>
                        ) : null}
                        {item.adjustment ? (
                          <Text style={[styles.expandedAdj, { color: colors.muted }]}>
                            <Text style={{ fontWeight: '600' }}>{t('Правка')}: </Text>
                            {item.adjustment}
                          </Text>
                        ) : null}
                        <View style={styles.expandedActions}>
                          <Pressable
                            onPress={() => {
                              onClose();
                              onEdit(item);
                            }}
                            style={({ hovered }: { hovered?: boolean }) => [
                              styles.actionBtn,
                              {
                                backgroundColor: hovered
                                  ? colors.surfaceActive
                                  : colors.surface,
                              },
                            ]}>
                            <AppIcon name="edit" size={12} color={colors.text} />
                            <Text style={[styles.actionBtnText, { color: colors.text }]}>
                              {t('Изменить')}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => onDelete(item)}
                            style={({ hovered }: { hovered?: boolean }) => [
                              styles.actionBtn,
                              {
                                backgroundColor: hovered
                                  ? colors.dangerBg
                                  : colors.surface,
                              },
                            ]}>
                            <AppIcon name="trash" size={12} color={colors.muted} />
                            <Text style={[styles.actionBtnText, { color: colors.muted }]}>
                              {t('Удалить')}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingModalView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalRootSheet: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  card: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '84%',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardSheet: {
    maxWidth: '100%',
    maxHeight: '90%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  headerTextWrap: {
    gap: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  filterRowMobile: {
    paddingHorizontal: 14,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  listScroll: {
    maxHeight: 500,
  },
  listContent: {
    paddingBottom: 6,
  },
  emptyWrap: {
    padding: 32,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  rowMobile: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  weekBadge: {
    width: 38,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rowMain: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowDate: {
    fontSize: 13.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rowRating: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rowPreview: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  expandedBody: {
    paddingLeft: 70,
    paddingRight: 20,
    paddingBottom: 14,
    paddingTop: 2,
    gap: 6,
  },
  expandedBodyMobile: {
    paddingLeft: 16,
    paddingRight: 16,
    paddingBottom: 16,
  },
  expandedWin: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  expandedAdj: {
    fontSize: 13,
    lineHeight: 18,
  },
  expandedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
