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
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { PageIcon } from '@/components/look/page-icon';
import { DatePickerField } from '@/components/date-picker-field';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import { formatShortDateRu } from '@/features/calendar/types';
import type { TodoListRecord } from '@/features/todos/types';
import { useThemeColors, useViewport } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type Props = {
  visible: boolean;
  lists: TodoListRecord[];
  initialListId: string | null;
  initialDueDate: string | null;
  lockDate?: boolean;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    notes: string;
    listId: string | null;
    dueDate: string | null;
  }) => Promise<void>;
};

export function CreateTodoModal(props: Props) {
  if (!props.visible) {
    return null;
  }
  const resolvedListId = props.initialListId ?? props.lists[0]?.id ?? null;
  return (
    <CreateTodoModalContent
      key={`${resolvedListId ?? 'none'}-${props.initialDueDate ?? 'nodate'}`}
      {...props}
      resolvedListId={resolvedListId}
    />
  );
}

function CreateTodoModalContent({
  lists,
  resolvedListId,
  initialDueDate,
  lockDate = false,
  onClose,
  onCreate,
}: Props & { resolvedListId: string | null }) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [listId, setListId] = useState<string | null>(resolvedListId);
  const [dueDate, setDueDate] = useState<string | null>(initialDueDate);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = title.trim().length > 0 && !submitting;

  async function handleSubmit() {
    const cleanTitle = title.trim();
    if (!cleanTitle || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onCreate({
        title: cleanTitle,
        notes: notes.trim(),
        listId,
        dueDate,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingModalView style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <Animated.View
          entering={FadeIn.duration(110)}
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: isDesktop ? 16 : Math.max(insets.bottom, 16),
            },
          ]}>
          {!isDesktop ? (
            <View style={styles.grabberRow}>
              <View style={[styles.grabber, { backgroundColor: colors.line }]} />
            </View>
          ) : null}

          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerLeft}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>{t('Новая задача')}</Text>
              {lockDate && dueDate ? (
                <View
                  style={[
                    styles.lockedDateBadge,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                  ]}>
                  <AppIcon name="calendar" size={11} color={colors.muted} />
                  <Text style={[styles.lockedDateText, { color: colors.text }]}>
                    {formatShortDateRu(dueDate)}
                  </Text>
                </View>
              ) : null}
            </View>
            <RipplePressable
              accessibilityLabel={t('Закрыть')}
              onPress={onClose}
              style={StyleSheet.flatten([
                styles.iconCloseBtn,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
              <AppIcon name="close" size="sm" color={colors.muted} />
            </RipplePressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled">
            <TextInput
              value={title}
              onChangeText={setTitle}
              onSubmitEditing={handleSubmit}
              autoFocus
              placeholder={t('Что нужно сделать?')}
              placeholderTextColor={colors.muted}
              returnKeyType="done"
              style={[styles.titleInput, { color: colors.text }]}
            />

            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={t('Заметка, контекст или детали (необязательно)…')}
              placeholderTextColor={colors.muted}
              multiline
              textAlignVertical="top"
              style={[
                styles.notesInput,
                {
                  color: colors.text,
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.line,
                },
              ]}
            />

            {/* List Picker */}
            {lists.length > 0 ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Список')}</Text>
                <View style={styles.pillRow}>
                  {lists.map((item) => {
                    const selected = listId === item.id;
                    return (
                      <RipplePressable
                        key={item.id}
                        onPress={() => setListId(item.id)}
                        style={StyleSheet.flatten([
                          styles.pill,
                          {
                            backgroundColor: selected ? colors.accent : colors.surfaceSubtle,
                            borderColor: selected ? colors.accent : colors.line,
                          },
                        ])}>
                        <PageIcon
                          icon={item.icon}
                          fallback="folder"
                          size={14}
                          color={selected ? colors.accentText : colors.muted}
                        />
                        <Text
                          style={[
                            styles.pillText,
                            { color: selected ? colors.accentText : colors.text },
                          ]}>
                          {item.title}
                        </Text>
                      </RipplePressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Date Picker (hidden when adding directly to a specific day) */}
            {!lockDate ? <DatePickerField value={dueDate} onChange={setDueDate} /> : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            <RipplePressable
              onPress={onClose}
              style={StyleSheet.flatten([
                styles.footerBtn,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
              <Text style={[styles.footerBtnText, { color: colors.text }]}>{t('Отмена')}</Text>
            </RipplePressable>

            <RipplePressable
              disabled={!canSubmit}
              onPress={handleSubmit}
              style={StyleSheet.flatten([
                styles.footerBtn,
                styles.footerPrimaryBtn,
                { backgroundColor: colors.accent },
                !canSubmit ? styles.disabled : null,
              ])}>
              <AppIcon name="plus" size="xs" color={colors.accentText} />
              <Text style={[styles.footerBtnText, { color: colors.accentText }]}>{t('Создать задачу')}</Text>
            </RipplePressable>
          </View>
        </Animated.View>
      </KeyboardAvoidingModalView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheet: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    maxHeight: '88%',
  },
  sheetDesktop: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    marginVertical: 'auto',
    borderRadius: 16,
    maxHeight: '84%',
  },
  sheetMobile: {
    width: '100%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  grabber: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  lockedDateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
  },
  lockedDateText: {
    fontSize: 12,
    fontWeight: '500',
  },
  iconCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  notesInput: {
    minHeight: 74,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 20,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  fieldGroup: {
    gap: 8,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  duePreview: {
    fontSize: 12,
    fontWeight: '500',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  footerPrimaryBtn: {
    paddingHorizontal: 18,
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.35,
  },
});
