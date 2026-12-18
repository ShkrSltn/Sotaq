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
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  getBoardColorDisplayName,
  hexWithAlpha,
  type KanbanBoardColorRecord,
  type KanbanColumnRecord,
} from '@/features/kanban/types';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type Props = {
  visible: boolean;
  columns: KanbanColumnRecord[];
  boardColors: KanbanBoardColorRecord[];
  initialColumnId: string | null;
  initialColorId: string | null;
  onClose: () => void;
  onCreate: (input: {
    columnId: string;
    title: string;
    description: string;
    colorId: string | null;
    subtasks: string[];
  }) => Promise<void>;
};

export function CreateCardModal(props: Props) {

  if (!props.visible || props.columns.length === 0) {
    return null;
  }
  const fallbackColId = props.initialColumnId ?? props.columns[0].id;
  return (
    <CreateCardModalContent
      key={`${fallbackColId}-${props.initialColorId ?? 'none'}`}
      {...props}
      resolvedColumnId={fallbackColId}
    />
  );
}

function CreateCardModalContent({
  columns,
  boardColors,
  resolvedColumnId,
  initialColorId,
  onClose,
  onCreate,
}: Props & { resolvedColumnId: string }) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState(resolvedColumnId);
  const [colorId, setColorId] = useState<string | null>(initialColorId);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [focusedField, setFocusedField] = useState<'title' | 'description' | 'subtask' | null>(
    'title',
  );

  const canSubmit = title.trim().length > 0 && !submitting;

  function handleAddDraftSubtask() {
    const clean = subtaskDraft.trim();
    if (!clean) {
      return;
    }
    setSubtasks((prev) => [...prev, clean]);
    setSubtaskDraft('');
  }

  async function handleSubmit() {
    const cleanTitle = title.trim();
    if (!cleanTitle || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const pendingSubtask = subtaskDraft.trim();
      const finalSubtasks = pendingSubtask ? [...subtasks, pendingSubtask] : subtasks;
      await onCreate({
        columnId,
        title: cleanTitle,
        description: description.trim(),
        colorId,
        subtasks: finalSubtasks,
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
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t('Новая карточка')}</Text>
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
            {/* Primary Title Field — unmistakable bordered input with active focus ring */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.primaryFieldLabel, { color: colors.text }]}>
                {t('Название задачи')}
              </Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                onFocus={() => setFocusedField('title')}
                onBlur={() => setFocusedField((curr) => (curr === 'title' ? null : curr))}
                onSubmitEditing={handleSubmit}
                autoFocus
                placeholder={t('Что нужно сделать?')}
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                style={[
                  styles.titleInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor:
                      focusedField === 'title'
                        ? colors.accent
                        : withAlpha(colors.text, colors.isDark ? 0.22 : 0.18),
                  },
                ]}
              />
            </View>

            {/* Secondary Optional Description Field */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>
                {t('Описание')} · {t('необязательно')}
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                onFocus={() => setFocusedField('description')}
                onBlur={() =>
                  setFocusedField((curr) => (curr === 'description' ? null : curr))
                }
                placeholder={t('Детали, заметки или ссылки…')}
                placeholderTextColor={withAlpha(colors.muted, 0.72)}
                multiline
                textAlignVertical="top"
                style={[
                  styles.descriptionInput,
                  {
                    color: colors.text,
                    backgroundColor: withAlpha(colors.surfaceSubtle, 0.55),
                    borderColor:
                      focusedField === 'description' ? colors.accent : colors.line,
                  },
                ]}
              />
            </View>

            {/* Column Picker */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Колонка')}</Text>
              <View style={styles.pillRow}>
                {columns.map((col) => {
                  const selected = col.id === columnId;
                  return (
                    <RipplePressable
                      key={col.id}
                      onPress={() => setColumnId(col.id)}
                      style={StyleSheet.flatten([
                        styles.pill,
                        {
                          backgroundColor: selected ? colors.accent : colors.surfaceSubtle,
                          borderColor: selected ? colors.accent : colors.line,
                        },
                      ])}>
                      <View style={[styles.dot, { backgroundColor: col.accent }]} />
                      <Text
                        style={[
                          styles.pillText,
                          { color: selected ? colors.accentText : colors.text },
                        ]}>
                        {col.title}
                      </Text>
                    </RipplePressable>
                  );
                })}
              </View>
            </View>

            {/* Board Color / Project Picker */}
            {boardColors.length > 0 ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Цвет / Проект')}</Text>
                <View style={styles.pillRow}>
                  <RipplePressable
                    onPress={() => setColorId(null)}
                    style={StyleSheet.flatten([
                      styles.pill,
                      {
                        backgroundColor:
                          colorId === null ? colors.accent : colors.surfaceSubtle,
                        borderColor: colorId === null ? colors.accent : colors.line,
                      },
                    ])}>
                    <Text
                      style={[
                        styles.pillText,
                        { color: colorId === null ? colors.accentText : colors.muted },
                      ]}>{t('Без цвета')}</Text>
                  </RipplePressable>
                  {boardColors.map((item) => {
                    const selected = colorId === item.id;
                    return (
                      <RipplePressable
                        key={item.id}
                        onPress={() => setColorId(item.id)}
                        style={StyleSheet.flatten([
                          styles.pill,
                          {
                            backgroundColor: selected
                              ? hexWithAlpha(item.color, 0.24)
                              : colors.surfaceSubtle,
                            borderColor: selected ? item.color : colors.line,
                          },
                        ])}>
                        <View style={[styles.dot, { backgroundColor: item.color }]} />
                        <Text style={[styles.pillText, { color: colors.text }]}>
                          {getBoardColorDisplayName(item)}
                        </Text>
                      </RipplePressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Initial Subtasks */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>
                {t('Подзадачи')} {subtasks.length > 0 ? `(${subtasks.length})` : ''}
              </Text>

              {subtasks.length > 0 ? (
                <View style={styles.subtaskList}>
                  {subtasks.map((item, idx) => (
                    <View
                      key={`${idx}-${item}`}
                      style={[styles.subtaskRow, { backgroundColor: colors.surfaceSubtle }]}>
                      <AppIcon name="circle" size="xs" color={colors.muted} />
                      <Text style={[styles.subtaskText, { color: colors.text }]}>{item}</Text>
                      <RipplePressable
                        accessibilityLabel={t('Убрать подзадачу')}
                        onPress={() =>
                          setSubtasks((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                        }
                        style={styles.subtaskRemoveBtn}>
                        <AppIcon name="close" size="xs" color={colors.muted} />
                      </RipplePressable>
                    </View>
                  ))}
                </View>
              ) : null}

              <View
                style={[
                  styles.subtaskComposer,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                ]}>
                <TextInput
                  value={subtaskDraft}
                  onChangeText={setSubtaskDraft}
                  onSubmitEditing={handleAddDraftSubtask}
                  placeholder={t('Добавить шаг…')}
                  placeholderTextColor={colors.muted}
                  returnKeyType="done"
                  style={[styles.subtaskInput, { color: colors.text }]}
                />
                <RipplePressable
                  accessibilityLabel={t('Добавить шаг')}
                  disabled={subtaskDraft.trim().length === 0}
                  onPress={handleAddDraftSubtask}
                  style={StyleSheet.flatten([
                    styles.subtaskAddBtn,
                    { backgroundColor: colors.surface },
                    subtaskDraft.trim().length === 0 ? styles.disabled : null,
                  ])}>
                  <AppIcon name="plus" size="xs" color={colors.text} />
                </RipplePressable>
              </View>
            </View>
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
              <Text style={[styles.footerBtnText, { color: colors.accentText }]}>{t('Создать карточку')}</Text>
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
    maxHeight: '90%',
  },
  sheetDesktop: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    marginVertical: 'auto',
    borderRadius: 18,
    maxHeight: '86%',
  },
  sheetMobile: {
    width: '100%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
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
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  iconCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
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
  primaryFieldLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  titleInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  descriptionInput: {
    minHeight: 68,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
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
    fontWeight: '700',
  },
  duePreview: {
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
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  subtaskList: {
    gap: 6,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
  },
  subtaskText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  subtaskRemoveBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtaskComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  subtaskInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  subtaskAddBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 10,
  },
  footerPrimaryBtn: {
    paddingHorizontal: 18,
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.35,
  },
});
