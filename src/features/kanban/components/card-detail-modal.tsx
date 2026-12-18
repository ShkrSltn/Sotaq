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
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { DragTrashZone } from '@/components/drag-trash-zone';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import { WebDragBox } from '@/components/web-drag-box';
import {
  getBoardColorDisplayName,
  hexWithAlpha,
  type KanbanBoardColorRecord,
  type KanbanCardRecord,
  type KanbanColumnRecord,
} from '@/features/kanban/types';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type Props = {
  card: KanbanCardRecord | null;
  columns: KanbanColumnRecord[];
  boardColors?: KanbanBoardColorRecord[];
  cardIndex: number;
  columnCardCount: number;
  onClose: () => void;
  onSave: (
    cardId: string,
    patch: {
      title: string;
      description: string;
      colorId?: string | null;
    },
  ) => Promise<void>;
  onMoveColumn: (cardId: string, targetColumnId: string) => Promise<void>;
  onReorder: (cardId: string, direction: -1 | 1) => Promise<void>;
  onDelete: (cardId: string) => Promise<void>;
  onAddSubtask: (cardId: string, title: string) => Promise<void>;
  onToggleSubtask: (cardId: string, subtaskId: string, isDone: boolean) => Promise<void>;
  onDeleteSubtask: (cardId: string, subtaskId: string) => Promise<void>;
  onReorderSubtasks?: (cardId: string, orderedSubtaskIds: string[]) => Promise<void>;
};

export function CardDetailModal(props: Props) {

  if (!props.card) {
    return null;
  }
  return <CardDetailModalContent key={props.card.id} {...props} card={props.card} />;
}

function CardDetailModalContent({
  card,
  columns,
  boardColors = [],
  cardIndex,
  columnCardCount,
  onClose,
  onSave,
  onMoveColumn,
  onReorder,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onReorderSubtasks,
}: Omit<Props, 'card'> & { card: KanbanCardRecord }) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState(card.title);
  const [description, setDescription] = useState(card.description);
  const [colorId, setColorId] = useState<string | null>(card.colorId);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [focusedField, setFocusedField] = useState<'title' | 'description' | null>(null);
  const [draggingSubtaskId, setDraggingSubtaskId] = useState<string | null>(null);
  const [subtaskDrop, setSubtaskDrop] = useState<{
    subtaskId: string;
    position: 'before' | 'after';
  } | null>(null);

  const activeCard = card;
  const doneSubtasks = activeCard.subtasks.filter((item) => item.isDone).length;
  const totalSubtasks = activeCard.subtasks.length;
  const progressRatio = totalSubtasks > 0 ? doneSubtasks / totalSubtasks : 0;

  async function persistAndClose() {
    const cleanTitle = title.trim() || activeCard.title;
    if (
      cleanTitle !== activeCard.title ||
      description !== activeCard.description ||
      colorId !== activeCard.colorId
    ) {
      await onSave(activeCard.id, {
        title: cleanTitle,
        description,
        colorId,
      });
    }
    onClose();
  }

  async function savePatch(
    override: Partial<{
      title: string;
      description: string;
      colorId: string | null;
    }>,
  ) {
    const nextTitle = (override.title ?? title).trim() || activeCard.title;
    const nextDescription = override.description ?? description;
    const nextColorId = override.colorId !== undefined ? override.colorId : colorId;
    await onSave(activeCard.id, {
      title: nextTitle,
      description: nextDescription,
      colorId: nextColorId,
    });
  }

  async function handleAddSubtask() {
    const text = subtaskDraft.trim();
    if (!text) {
      return;
    }
    setSubtaskDraft('');
    await onAddSubtask(activeCard.id, text);
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await onDelete(activeCard.id);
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
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t('Карточка')}</Text>
            <View style={styles.headerActions}>
              {columns.length > 1 ? (
                <View style={styles.reorderGroup}>
                  {(() => {
                    const colIdx = columns.findIndex((c) => c.id === activeCard.columnId);
                    const prevCol = colIdx > 0 ? columns[colIdx - 1] : null;
                    const nextCol =
                      colIdx >= 0 && colIdx < columns.length - 1 ? columns[colIdx + 1] : null;
                    return (
                      <>
                        <RipplePressable
                          accessibilityLabel={t('В левую колонку')}
                          disabled={!prevCol}
                          onPress={() => {
                            if (prevCol) onMoveColumn(activeCard.id, prevCol.id);
                          }}
                          style={StyleSheet.flatten([
                            styles.smallIconBtn,
                            { backgroundColor: colors.surfaceSubtle },
                            !prevCol ? styles.disabledBtn : null,
                          ])}>
                          <AppIcon name="chevronLeft" size="sm" color={colors.text} />
                        </RipplePressable>
                        <RipplePressable
                          accessibilityLabel={t('В правую колонку')}
                          disabled={!nextCol}
                          onPress={() => {
                            if (nextCol) onMoveColumn(activeCard.id, nextCol.id);
                          }}
                          style={StyleSheet.flatten([
                            styles.smallIconBtn,
                            { backgroundColor: colors.surfaceSubtle },
                            !nextCol ? styles.disabledBtn : null,
                          ])}>
                          <AppIcon name="chevronRight" size="sm" color={colors.text} />
                        </RipplePressable>
                      </>
                    );
                  })()}
                </View>
              ) : null}
              {columnCardCount > 1 ? (
                <View style={styles.reorderGroup}>
                  <RipplePressable
                    accessibilityLabel={t('Поднять выше')}
                    disabled={cardIndex <= 0}
                    onPress={() => onReorder(activeCard.id, -1)}
                    style={StyleSheet.flatten([
                      styles.smallIconBtn,
                      { backgroundColor: colors.surfaceSubtle },
                      cardIndex <= 0 ? styles.disabledBtn : null,
                    ])}>
                    <AppIcon name="arrowUp" size="sm" color={colors.text} />
                  </RipplePressable>
                  <RipplePressable
                    accessibilityLabel={t('Опустить ниже')}
                    disabled={cardIndex >= columnCardCount - 1}
                    onPress={() => onReorder(activeCard.id, 1)}
                    style={StyleSheet.flatten([
                      styles.smallIconBtn,
                      { backgroundColor: colors.surfaceSubtle },
                      cardIndex >= columnCardCount - 1 ? styles.disabledBtn : null,
                    ])}>
                    <AppIcon name="arrowDown" size="sm" color={colors.text} />
                  </RipplePressable>
                </View>
              ) : null}
              <RipplePressable
                accessibilityLabel={t('Закрыть')}
                onPress={persistAndClose}
                style={StyleSheet.flatten([
                  styles.closeBtn,
                  { backgroundColor: colors.surfaceSubtle },
                ])}>
                <Text style={[styles.closeLabel, { color: colors.text }]}>{t('Готово')}</Text>
              </RipplePressable>
            </View>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled">
            {/* Primary Title Field — identical to CreateCardModal */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.primaryFieldLabel, { color: colors.text }]}>
                {t('Название задачи')}
              </Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                onFocus={() => setFocusedField('title')}
                onBlur={() => {
                  setFocusedField((curr) => (curr === 'title' ? null : curr));
                  void savePatch({ title });
                }}
                placeholder={t('Что нужно сделать?')}
                placeholderTextColor={colors.muted}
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

            {/* Secondary Optional Description Field — identical to CreateCardModal */}
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>
                {t('Описание')} · {t('необязательно')}
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                onFocus={() => setFocusedField('description')}
                onBlur={() => {
                  setFocusedField((curr) => (curr === 'description' ? null : curr));
                  void savePatch({ description });
                }}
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

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Колонка')}</Text>
              <View style={styles.pillRow}>
                {columns.map((col) => {
                  const selected = col.id === activeCard.columnId;
                  return (
                    <RipplePressable
                      key={col.id}
                      onPress={() => {
                        if (!selected) {
                          onMoveColumn(activeCard.id, col.id);
                        }
                      }}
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

            {boardColors.length > 0 ? (
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Цвет / Проект')}</Text>
                <View style={styles.pillRow}>
                  <RipplePressable
                    onPress={() => {
                      setColorId(null);
                      savePatch({ colorId: null });
                    }}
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
                        onPress={() => {
                          setColorId(item.id);
                          savePatch({ colorId: item.id });
                        }}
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

            <View style={styles.fieldGroup}>
              <View style={styles.fieldHeaderRow}>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>{t('Подзадачи')}</Text>
                {totalSubtasks > 0 ? (
                  <Text style={[styles.subtaskCount, { color: colors.muted }]}>
                    {doneSubtasks}/{totalSubtasks}
                  </Text>
                ) : null}
              </View>

              {totalSubtasks > 0 ? (
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.round(progressRatio * 100)}%`,
                        backgroundColor:
                          progressRatio === 1 ? colors.success : colors.accent,
                      },
                    ]}
                  />
                </View>
              ) : null}

              <View style={styles.subtaskList}>
                {activeCard.subtasks.map((item) => {
                  const dropPos =
                    subtaskDrop?.subtaskId === item.id ? subtaskDrop.position : null;
                  return (
                    <Animated.View
                      key={item.id}
                      entering={FadeInDown.duration(140)}
                      exiting={FadeOut.duration(120)}
                      layout={LinearTransition.springify().damping(24).stiffness(260)}
                      style={[
                        styles.subtaskWrap,
                        draggingSubtaskId === item.id ? styles.subtaskDragging : null,
                      ]}>
                      {dropPos === 'before' ? (
                        <View style={styles.subtaskDropLine} />
                      ) : null}
                      <WebDragBox
                        draggable={Platform.OS === 'web' && Boolean(onReorderSubtasks)}
                        onDragStart={(event) => {
                          event.stopPropagation();
                          if (event.dataTransfer) {
                            event.dataTransfer.setData('text/sotaq-subtask', item.id);
                            event.dataTransfer.effectAllowed = 'move';
                          }
                          setDraggingSubtaskId(item.id);
                        }}
                        onDragEnd={() => {
                          setDraggingSubtaskId(null);
                          setSubtaskDrop(null);
                        }}
                        onDragOver={(event) => {
                          if (!draggingSubtaskId || draggingSubtaskId === item.id) return;
                          event.preventDefault();
                          if (event.dataTransfer) {
                            event.dataTransfer.dropEffect = 'move';
                          }
                          const target = event.currentTarget as HTMLElement | null;
                          const rect = target?.getBoundingClientRect?.();
                          const pos: 'before' | 'after' =
                            rect && event.clientY - rect.top < rect.height * 0.5
                              ? 'before'
                              : 'after';
                          setSubtaskDrop((prev) =>
                            prev?.subtaskId === item.id && prev.position === pos
                              ? prev
                              : { subtaskId: item.id, position: pos },
                          );
                        }}
                        onDragLeave={() => {
                          setSubtaskDrop((prev) => (prev?.subtaskId === item.id ? null : prev));
                        }}
                        onDrop={(event) => {
                          if (!draggingSubtaskId || !onReorderSubtasks) return;
                          event.preventDefault();
                          const draggedId =
                            event.dataTransfer?.getData('text/sotaq-subtask') ||
                            draggingSubtaskId;
                          const pos = dropPos ?? 'after';
                          setDraggingSubtaskId(null);
                          setSubtaskDrop(null);
                          if (!draggedId || draggedId === item.id) return;
                          const remaining = activeCard.subtasks.filter(
                            (s) => s.id !== draggedId,
                          );
                          const targetIdx = remaining.findIndex((s) => s.id === item.id);
                          if (targetIdx === -1) return;
                          const ordered = remaining.map((s) => s.id);
                          ordered.splice(pos === 'before' ? targetIdx : targetIdx + 1, 0, draggedId);
                          onReorderSubtasks(activeCard.id, ordered);
                        }}
                        style={[styles.subtaskRow, { backgroundColor: colors.surfaceSubtle }]}>
                        {Platform.OS === 'web' && onReorderSubtasks ? (
                          <View style={styles.subtaskGrip}>
                            <AppIcon name="grip" size="xs" color={colors.muted} />
                          </View>
                        ) : null}
                        <RipplePressable
                          onPress={() => onToggleSubtask(activeCard.id, item.id, !item.isDone)}
                          style={styles.subtaskMain}>
                          <View
                            style={[
                              styles.checkbox,
                              { borderColor: item.isDone ? colors.success : colors.muted },
                              item.isDone ? { backgroundColor: colors.success } : null,
                            ]}>
                            {item.isDone ? (
                              <AppIcon name="check" size={12} color="#FFFFFF" strokeWidth={2.5} />
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.subtaskTitle,
                              { color: item.isDone ? colors.muted : colors.text },
                              item.isDone ? styles.subtaskDone : null,
                            ]}>
                            {item.title}
                          </Text>
                        </RipplePressable>
                        <RipplePressable
                          accessibilityLabel={t('Удалить подзадачу')}
                          onPress={() => onDeleteSubtask(activeCard.id, item.id)}
                          style={styles.subtaskDelete}>
                          <AppIcon name="close" size="xs" color={colors.muted} />
                        </RipplePressable>
                      </WebDragBox>
                      {dropPos === 'after' ? (
                        <View style={styles.subtaskDropLine} />
                      ) : null}
                    </Animated.View>
                  );
                })}
              </View>

              <View
                style={[
                  styles.subtaskComposer,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                ]}>
                <TextInput
                  value={subtaskDraft}
                  onChangeText={setSubtaskDraft}
                  onSubmitEditing={handleAddSubtask}
                  placeholder={t('Добавить шаг…')}
                  placeholderTextColor={colors.muted}
                  returnKeyType="done"
                  style={[styles.subtaskInput, { color: colors.text }]}
                />
                <RipplePressable
                  disabled={subtaskDraft.trim().length === 0}
                  onPress={handleAddSubtask}
                  style={StyleSheet.flatten([
                    styles.subtaskAddBtn,
                    { backgroundColor: colors.surface },
                    subtaskDraft.trim().length === 0 ? styles.disabledBtn : null,
                  ])}>
                  <AppIcon name="plus" size="sm" color={colors.text} />
                </RipplePressable>
              </View>
            </View>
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
                  { color: confirmDelete ? '#FFFFFF' : colors.danger },
                ]}>
                {confirmDelete ? t('Точно удалить?') : t('Удалить карточку')}
              </Text>
            </RipplePressable>
          </View>
        </Animated.View>

        <DragTrashZone
          visible={draggingSubtaskId !== null}
          label={t('Удалить подзадачу')}
          colors={colors}
          onDropDelete={(event) => {
            const subId =
              event.dataTransfer?.getData('text/sotaq-subtask') || draggingSubtaskId;
            setDraggingSubtaskId(null);
            setSubtaskDrop(null);
            if (subId) {
              onDeleteSubtask(activeCard.id, subId);
            }
          }}
        />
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
    maxWidth: 560,
    maxHeight: '86%',
    borderRadius: 18,
  },
  sheetMobile: {
    maxHeight: '90%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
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
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reorderGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  smallIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallIconText: {
    fontSize: 14,
    fontWeight: '600',
  },
  closeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  closeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabledBtn: {
    opacity: 0.35,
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
    fontSize: 12,
    fontWeight: '600',
  },
  duePreview: {
    fontSize: 12,
    fontWeight: '600',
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
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  subtaskCount: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  subtaskList: {
    gap: 6,
  },
  subtaskWrap: {
    gap: 3,
  },
  subtaskDragging: {
    opacity: 0.35,
  },
  subtaskDropLine: {
    height: 2,
    borderRadius: 2,
    backgroundColor: '#2383E2',
    marginHorizontal: 4,
  },
  subtaskGrip: {
    paddingLeft: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'grab' } as object) : null),
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingRight: 6,
  },
  subtaskMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 13,
  },
  subtaskTitle: {
    flex: 1,
    fontSize: 14,
  },
  subtaskDone: {
    textDecorationLine: 'line-through',
  },
  subtaskDelete: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtaskDeleteText: {
    fontSize: 16,
  },
  subtaskComposer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 4,
  },
  subtaskInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  subtaskAddBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtaskAddLabel: {
    fontSize: 18,
    lineHeight: 20,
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
    borderRadius: 10,
  },
  deleteLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
});
