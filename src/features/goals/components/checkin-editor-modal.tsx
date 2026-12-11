import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

type Props = {
  visible: boolean;
  checkin: YearlyCheckinRecord | null;
  colors: ThemeColors;
  onClose: () => void;
  onSubmit: (payload: {
    weekNumber: number;
    dateRange: string;
    rating: 1 | 2 | 3 | 4 | 5;
    win: string;
    adjustment: string;
  }) => Promise<void>;
};

export function CheckinEditorModal({
  visible,
  checkin,
  colors,
  onClose,
  onSubmit,
}: Props) {
  useLocale();
  const { isDesktop } = useViewport();

  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [win, setWin] = useState('');
  const [adjustment, setAdjustment] = useState('');
  const [saving, setSaving] = useState(false);

  const syncKey = visible && checkin ? `${checkin.id}:${checkin.updatedAt}` : null;
  const [prevSyncKey, setPrevSyncKey] = useState<string | null>(null);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (visible && checkin) {
      setRating(
        (Math.min(5, Math.max(1, checkin.rating)) as 1 | 2 | 3 | 4 | 5) ?? 4,
      );
      setWin(checkin.win);
      setAdjustment(checkin.adjustment);
    }
  }

  function ratingColor(r: number): string {
    if (r >= 4) return colors.success;
    if (r === 3) return colors.warning;
    return colors.danger;
  }

  async function handleSave() {
    if (!checkin || (!win.trim() && !adjustment.trim()) || saving) return;
    setSaving(true);
    try {
      await onSubmit({
        weekNumber: checkin.weekNumber,
        dateRange: checkin.dateRange,
        rating,
        win: win.trim(),
        adjustment: adjustment.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible && Boolean(checkin)}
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
          <View
            style={[
              styles.header,
              {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.line,
              },
            ]}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.text }]}>
                {checkin
                  ? t('Неделя {num}', { num: checkin.weekNumber })
                  : t('Итог недели')}
              </Text>
              {checkin?.dateRange ? (
                <Text style={[styles.subtitle, { color: colors.muted }]}>
                  {checkin.dateRange}
                </Text>
              ) : null}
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

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled">
            <View style={styles.field}>
              <View style={styles.questionHeader}>
                <Text style={[styles.label, { color: colors.text }]}>
                  {t('1. Как прошла неделя?')}
                </Text>
                <Text
                  style={[styles.ratingVerbal, { color: ratingColor(rating) }]}>
                  {t(RATING_LABELS[rating])}
                </Text>
              </View>
              <View style={styles.ratingBar}>
                {([1, 2, 3, 4, 5] as const).map((r) => {
                  const selected = rating === r;
                  const c = ratingColor(r);
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setRating(r)}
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

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t('2. Что получилось лучше всего?')}
              </Text>
              <TextInput
                value={win}
                onChangeText={setWin}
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

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.text }]}>
                {t('3. Что поправить на следующей неделе?')}
              </Text>
              <TextInput
                value={adjustment}
                onChangeText={setAdjustment}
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
          </ScrollView>

          <View
            style={[
              styles.footer,
              !isDesktop ? styles.footerMobile : null,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.line,
              },
            ]}>
            <Pressable
              onPress={onClose}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.cancelBtn,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <Text style={[styles.cancelText, { color: colors.muted }]}>
                {t('Отмена')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSave()}
              disabled={(!win.trim() && !adjustment.trim()) || saving}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: colors.accent,
                  opacity:
                    (!win.trim() && !adjustment.trim()) || saving ? 0.45 : 1,
                },
              ]}>
              <Text style={[styles.saveText, { color: colors.accentText }]}>
                {t('Сохранить')}
              </Text>
            </Pressable>
          </View>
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
    maxWidth: 480,
    maxHeight: '86%',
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
    paddingVertical: 15,
    gap: 12,
  },
  headerText: {
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12.5,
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
  body: {
    padding: 20,
    gap: 16,
  },
  field: {
    gap: 7,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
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
    height: 38,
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
    minHeight: 72,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  footerMobile: {
    paddingBottom: 24,
  },
  cancelBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  saveBtn: {
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  saveText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
