import { useState } from 'react';
import {
  ActivityIndicator,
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
import { ConfirmDialog } from '@/components/confirm-dialog';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  CALENDAR_EVENT_COLORS,
  type CalendarEventRecord,
  type CalendarEventType,
  formatMinutesToClock,
  parseClockToMinutes,
} from '@/features/calendar/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';
import { AppSwitch } from '@/components/app-switch';
import { getDisplayTone } from '@/theme/tones';

type Props = {
  visible: boolean;
  colors: ThemeColors;
  editingEvent: CalendarEventRecord | null;
  initialDateKey: string;
  initialStartMinute: number;
  initialEndMinute: number;
  onClose: () => void;
  onSave: (input: {
    id?: string;
    title: string;
    description: string;
    eventType: CalendarEventType;
    dateKey: string;
    startMinute: number;
    endMinute: number;
    isAllDay: boolean;
    color: string;
  }) => Promise<void>;
  onDelete?: (eventId: string) => Promise<void>;
};

const QUICK_DURATIONS = [
  { label: '30м', minutes: 30 },
  { label: '1ч', minutes: 60 },
  { label: '1.5ч', minutes: 90 },
  { label: '2ч', minutes: 120 },
] as const;

const BLOCKER_PRESETS = ['Фокус-блок', 'Занято', 'Обед'] as const;

export function EventEditorModal({
  visible,
  colors,
  editingEvent,
  initialDateKey,
  initialStartMinute,
  initialEndMinute,
  onClose,
  onSave,
  onDelete,
}: Props) {
  useLocale();

  const [eventType, setEventType] = useState<CalendarEventType>(
    editingEvent?.eventType ?? 'event',
  );
  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [description, setDescription] = useState(editingEvent?.description ?? '');
  const [dateKey, setDateKey] = useState(editingEvent?.dateKey ?? initialDateKey);
  const [isAllDay, setIsAllDay] = useState(editingEvent?.isAllDay ?? false);
  const [startText, setStartText] = useState(
    formatMinutesToClock(editingEvent?.startMinute ?? initialStartMinute),
  );
  const [endText, setEndText] = useState(
    formatMinutesToClock(editingEvent?.endMinute ?? initialEndMinute),
  );
  const [color, setColor] = useState(
    editingEvent?.color ?? (eventType === 'blocker' ? '#F59E0B' : '#38BDF8'),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  function switchType(next: CalendarEventType) {
    setEventType(next);
    if (!editingEvent) {
      setColor(next === 'blocker' ? '#F59E0B' : '#38BDF8');
    }
  }

  function applyDuration(durMin: number) {
    const startMin = parseClockToMinutes(startText) ?? 540;
    const nextEnd = Math.min(1440, startMin + durMin);
    setEndText(formatMinutesToClock(nextEnd));
  }

  async function handleSave() {
    if (submitting) return;
    setError(null);

    const cleanTitle = title.trim() || (eventType === 'blocker' ? t('Занято') : '');
    if (!cleanTitle) {
      setError(t('Укажите название'));
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey.trim())) {
      setError(t('Укажите дату в формате ГГГГ-ММ-ДД'));
      return;
    }

    let startMin = 0;
    let endMin = 1440;
    if (!isAllDay) {
      const parsedStart = parseClockToMinutes(startText);
      const parsedEnd = parseClockToMinutes(endText);
      if (parsedStart === null || parsedEnd === null) {
        setError(t('Укажите время в формате ЧЧ:ММ'));
        return;
      }
      if (parsedEnd <= parsedStart) {
        setError(t('Время окончания должно быть позже начала'));
        return;
      }
      startMin = parsedStart;
      endMin = parsedEnd;
    }

    setSubmitting(true);
    try {
      await onSave({
        id: editingEvent?.id,
        title: cleanTitle,
        description: description.trim(),
        eventType,
        dateKey: dateKey.trim(),
        startMinute: startMin,
        endMinute: endMin,
        isAllDay,
        color,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Не удалось сохранить'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!editingEvent || !onDelete || submitting) return;
    setSubmitting(true);
    try {
      await onDelete(editingEvent.id);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {editingEvent
                ? eventType === 'blocker'
                  ? t('Редактировать блокер')
                  : t('Редактировать событие')
                : eventType === 'blocker'
                  ? t('Новый блокер')
                  : t('Новое событие')}
            </Text>
            <RipplePressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size="xs" color={colors.muted} />
            </RipplePressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {/* Event vs Blocker toggle */}
            <View
              style={[
                styles.typeBar,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ]}>
              {(
                [
                  { key: 'event', label: t('Событие'), icon: 'calendar' },
                  { key: 'blocker', label: t('Блокер'), icon: 'clock' },
                ] as const
              ).map((item) => {
                const active = eventType === item.key;
                return (
                  <RipplePressable
                    key={item.key}
                    onPress={() => switchType(item.key)}
                    style={StyleSheet.flatten([
                      styles.typeBtn,
                      active ? { backgroundColor: colors.surface } : null,
                    ])}>
                    <AppIcon
                      name={item.icon}
                      size={13}
                      color={active ? colors.text : colors.muted}
                    />
                    <Text style={[styles.typeText, { color: active ? colors.text : colors.muted }]}>
                      {item.label}
                    </Text>
                  </RipplePressable>
                );
              })}
            </View>

            {/* Quick blocker presets */}
            {eventType === 'blocker' && !editingEvent ? (
              <View style={styles.presetsRow}>
                {BLOCKER_PRESETS.map((preset) => (
                  <RipplePressable
                    key={preset}
                    onPress={() => setTitle(t(preset))}
                    style={StyleSheet.flatten([
                      styles.presetChip,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.line,
                      },
                    ])}>
                    <Text style={[styles.presetText, { color: colors.text }]}>{t(preset)}</Text>
                  </RipplePressable>
                ))}
              </View>
            ) : null}

            {/* Title */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>{t('Название')}</Text>
              <TextInput
                autoFocus
                value={title}
                onChangeText={setTitle}
                placeholder={
                  eventType === 'blocker'
                    ? t('Например: Фокус-блок / Занято')
                    : t('Например: Созвон, встреча, тренировка…')
                }
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {/* Date + All-day toggle */}
            <View style={styles.row}>
              <View style={styles.flex1}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Дата')}</Text>
                <TextInput
                  value={dateKey}
                  onChangeText={setDateKey}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.line,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
              <View style={styles.allDayWrap}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Весь день')}</Text>
                <AppSwitch value={isAllDay} onValueChange={setIsAllDay} />
              </View>
            </View>

            {/* Start / End Time + Quick Durations */}
            {!isAllDay ? (
              <View style={styles.field}>
                <View style={styles.row}>
                  <View style={styles.flex1}>
                    <Text style={[styles.label, { color: colors.muted }]}>{t('Начало')}</Text>
                    <TextInput
                      value={startText}
                      onChangeText={setStartText}
                      placeholder="09:00"
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.line,
                          color: colors.text,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.label, { color: colors.muted }]}>{t('Конец')}</Text>
                    <TextInput
                      value={endText}
                      onChangeText={setEndText}
                      placeholder="10:00"
                      placeholderTextColor={colors.muted}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.line,
                          color: colors.text,
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={styles.presetsRow}>
                  {QUICK_DURATIONS.map((dur) => (
                    <RipplePressable
                      key={dur.minutes}
                      onPress={() => applyDuration(dur.minutes)}
                      style={StyleSheet.flatten([
                        styles.presetChip,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                      ])}>
                      <Text style={[styles.presetText, { color: colors.muted }]}>
                        +{t(dur.label)}
                      </Text>
                    </RipplePressable>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Color picker */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>{t('Цвет')}</Text>
              <View style={styles.colorRow}>
                {CALENDAR_EVENT_COLORS.map((hex) => {
                  const active = color === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => setColor(hex)}
                      style={[
                        styles.colorDot,
                        { backgroundColor: getDisplayTone(hex) },
                        active ? { borderColor: colors.text, borderWidth: 2 } : null,
                      ]}
                    />
                  );
                })}
              </View>
            </View>

            {/* Description / Link */}
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>{t('Заметка / ссылка')}</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                multiline
                placeholder={t('Детали встречи, ссылка на звонок…')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.textarea,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            {error ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.dangerBg,
                    borderColor: withAlpha(colors.danger, 0.3),
                  },
                ]}>
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            {editingEvent && onDelete ? (
              <RipplePressable
                disabled={submitting}
                onPress={() => setConfirmDeleteOpen(true)}
                style={StyleSheet.flatten([
                  styles.deleteBtn,
                  { backgroundColor: colors.dangerBg },
                ])}>
                <AppIcon name="trash" size="xs" color={colors.danger} />
                <Text style={[styles.deleteText, { color: colors.danger }]}>{t('Удалить')}</Text>
              </RipplePressable>
            ) : (
              <View />
            )}

            <View style={styles.footerRight}>
              <RipplePressable onPress={onClose} style={styles.cancelBtn}>
                <Text style={[styles.cancelText, { color: colors.muted }]}>{t('Отмена')}</Text>
              </RipplePressable>
              <RipplePressable
                disabled={submitting}
                onPress={() => void handleSave()}
                style={StyleSheet.flatten([
                  styles.saveBtn,
                  { backgroundColor: colors.accent },
                  submitting ? styles.disabled : null,
                ])}>
                {submitting ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <Text style={[styles.saveText, { color: colors.accentText }]}>
                    {t('Сохранить')}
                  </Text>
                )}
              </RipplePressable>
            </View>
          </View>
        </Pressable>
      </Pressable>

      <ConfirmDialog
        visible={confirmDeleteOpen}
        title={t('Удалить событие?')}
        message={editingEvent?.title}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await handleDelete();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 18,
    gap: 13,
  },
  typeBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    borderRadius: 8,
  },
  typeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '500',
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
  },
  input: {
    height: 38,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    fontSize: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  textarea: {
    minHeight: 68,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },
  flex1: {
    flex: 1,
    gap: 6,
  },
  allDayWrap: {
    alignItems: 'center',
    gap: 6,
    paddingBottom: 2,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 9,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  errorBox: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 8,
  },
  deleteText: {
    fontSize: 13,
    fontWeight: '500',
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '500',
  },
  saveBtn: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.45,
  },
});
