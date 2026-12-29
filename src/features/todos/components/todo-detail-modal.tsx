import { useState } from 'react';
import {
  Modal,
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
import type { TodoItemRecord, TodoListRecord } from '@/features/todos/types';
import { useThemeColors, useViewport } from '@/theme/colors';
import { t, tStored, useLocale } from '@/i18n';

type Props = {
  todo: TodoItemRecord | null;
  lists: TodoListRecord[];
  onClose: () => void;
  onSave: (
    todoId: string,
    patch: {
      title: string;
      notes: string;
      listId: string | null;
      dueDate: string | null;
    },
  ) => Promise<void>;
  onToggleDone: (todoId: string, isDone: boolean) => Promise<void>;
  onDelete: (todoId: string) => Promise<void>;
};

export function TodoDetailModal(props: Props) {

  if (!props.todo) {
    return null;
  }
  return <TodoDetailModalContent key={props.todo.id} {...props} todo={props.todo} />;
}

function TodoDetailModalContent({
  todo,
  lists,
  onClose,
  onSave,
  onToggleDone,
  onDelete,
}: Omit<Props, 'todo'> & { todo: TodoItemRecord }) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState(todo.title);
  const [notes, setNotes] = useState(todo.notes);
  const [listId, setListId] = useState<string | null>(todo.listId);
  const [dueDate, setDueDate] = useState<string | null>(todo.dueDate);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function savePatch(
    override: Partial<{
      title: string;
      notes: string;
      listId: string | null;
      dueDate: string | null;
    }>,
  ) {
    const nextTitle = (override.title ?? title).trim() || todo.title;
    await onSave(todo.id, {
      title: nextTitle,
      notes: override.notes ?? notes,
      listId: override.listId !== undefined ? override.listId : listId,
      dueDate: override.dueDate !== undefined ? override.dueDate : dueDate,
    });
  }

  async function persistAndClose() {
    const cleanTitle = title.trim() || todo.title;
    if (
      cleanTitle !== todo.title ||
      notes !== todo.notes ||
      listId !== todo.listId ||
      dueDate !== todo.dueDate
    ) {
      await savePatch({ title: cleanTitle });
    }
    onClose();
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await onDelete(todo.id);
    onClose();
  }

  return (
    <Modal visible transparent animationType="none" onRequestClose={persistAndClose}>
      <KeyboardAvoidingModalView style={[styles.root, !isDesktop ? styles.rootMobile : null]}>
        <Pressable style={styles.backdrop} onPress={persistAndClose} />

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
            <RipplePressable
              onPress={() => onToggleDone(todo.id, !todo.isDone)}
              style={StyleSheet.flatten([
                styles.statusBtn,
                {
                  backgroundColor: todo.isDone ? colors.successBg : colors.surfaceSubtle,
                },
              ])}>
              <View style={styles.inlineIconRow}>
                <AppIcon
                  name={todo.isDone ? 'checkCircle' : 'circle'}
                  size="sm"
                  color={todo.isDone ? colors.success : colors.muted}
                />
                <Text
                  style={[
                    styles.statusBtnLabel,
                    { color: todo.isDone ? colors.success : colors.text },
                  ]}>
                  {todo.isDone ? t('Выполнено') : t('Отметить готовой')}
                </Text>
              </View>
            </RipplePressable>

            <RipplePressable
              onPress={persistAndClose}
              style={StyleSheet.flatten([
                styles.closeBtn,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
              <Text style={[styles.closeLabel, { color: colors.text }]}>{t('Готово')}</Text>
            </RipplePressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled">
            <TextInput
              value={title}
              onChangeText={setTitle}
              onBlur={() => savePatch({ title })}
              placeholder={t('Название задачи')}
              placeholderTextColor={colors.muted}
              style={[styles.titleInput, { color: colors.text }]}
            />

            <TextInput
              value={notes}
              onChangeText={setNotes}
              onBlur={() => savePatch({ notes })}
              placeholder={t('Заметка или детали…')}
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

            {/* Lists */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Список')}</Text>
              <View style={styles.pillRow}>
                {lists.map((list) => {
                  const selected = listId === list.id;
                  return (
                    <RipplePressable
                      key={list.id}
                      onPress={() => {
                        setListId(list.id);
                        savePatch({ listId: list.id });
                      }}
                      style={StyleSheet.flatten([
                        styles.pill,
                        {
                          backgroundColor: selected ? colors.accent : colors.surfaceSubtle,
                          borderColor: selected ? colors.accent : colors.line,
                        },
                      ])}>
                      <PageIcon
                        icon={list.icon}
                        fallback="folder"
                        size={14}
                        color={selected ? colors.accentText : colors.muted}
                      />
                      <Text
                        style={[
                          styles.pillText,
                          { color: selected ? colors.accentText : colors.text },
                        ]}>
                        {tStored(list.title)}
                      </Text>
                    </RipplePressable>
                  );
                })}
                {listId !== null ? (
                  <RipplePressable
                    onPress={() => {
                      setListId(null);
                      savePatch({ listId: null });
                    }}
                    style={StyleSheet.flatten([
                      styles.pill,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ])}>
                    <Text style={[styles.pillText, { color: colors.muted }]}>{t('Без списка')}</Text>
                  </RipplePressable>
                ) : null}
              </View>
            </View>

            {/* Date Picker */}
            <DatePickerField
              value={dueDate}
              onChange={(nextDate) => {
                setDueDate(nextDate);
                savePatch({ dueDate: nextDate });
              }}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            <RipplePressable
              onPress={handleDelete}
              style={StyleSheet.flatten([
                styles.deleteBtn,
                { backgroundColor: confirmDelete ? colors.danger : colors.dangerBg },
              ])}>
              <Text
                style={[
                  styles.deleteLabel,
                  { color: confirmDelete ? colors.accentText : colors.danger },
                ]}>
                {confirmDelete ? t('Точно удалить?') : t('Удалить задачу')}
              </Text>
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  rootMobile: {
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 12, 16, 0.48)',
  },
  sheet: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sheetDesktop: {
    maxWidth: 540,
    maxHeight: '86%',
    borderRadius: 16,
  },
  sheetMobile: {
    maxHeight: '90%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomWidth: 0,
  },
  grabberRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  statusBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  inlineIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusBtnLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  closeLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: 18,
    gap: 16,
  },
  titleInput: {
    fontSize: 20,
    fontWeight: '600',
    paddingVertical: 4,
  },
  notesInput: {
    minHeight: 78,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    fontSize: 14,
    lineHeight: 20,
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
    fontSize: 12,
    fontWeight: '500',
  },
  duePreview: {
    fontSize: 12,
    fontWeight: '500',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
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
    fontSize: 13,
    fontWeight: '500',
  },
  kanbanBox: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 10,
  },
  kanbanInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kanbanText: {
    fontSize: 14,
    fontWeight: '500',
  },
  kanbanActions: {
    flexDirection: 'row',
    gap: 8,
  },
  smallActionBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  linkSection: {
    gap: 8,
  },
  sendBoardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sendBoardText: {
    fontSize: 14,
    fontWeight: '500',
  },
  sendBoardChevron: {
    fontSize: 13,
  },
  kanbanPicker: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 12,
  },
  pickerBlock: {
    gap: 6,
  },
  pickerCaption: {
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  deleteBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  deleteLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
});
