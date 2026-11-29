import { type ComponentRef, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import {
  formatCompletedTimeOnly,
  getBoardColorDisplayName,
  hexWithAlpha,
  type KanbanBoardColorRecord,
  type KanbanCardRecord,
  type KanbanColumnRecord,
} from '@/features/kanban/types';
import { type ThemeColors } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

export type CardDropPosition = 'before' | 'after';

const DROP_BLUE = '#3B82F6';

type Props = {

  card: KanbanCardRecord;
  columns: KanbanColumnRecord[];
  boardColors: KanbanBoardColorRecord[];
  colors: ThemeColors;
  isDesktop: boolean;
  isDoneColumn?: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isDragging: boolean;
  isCardDragActive: boolean;
  dropIndicator: CardDropPosition | null;
  onPress: () => void;
  onMoveColumnStep: (direction: -1 | 1) => void;
  onMoveToColumn: (columnId: string) => void;
  onReorderStep: (direction: -1 | 1) => void;
  onQuickUpdate: (patch: { colorId?: string | null }) => void;
  onDelete: () => void;
  onDragStart?: (cardId: string) => void;
  onDragEnd?: () => void;
  onDragOverCard?: (cardId: string, position: CardDropPosition) => void;
  onDropOnCard?: (draggedCardId: string, targetCardId: string, position: CardDropPosition) => void;
};

export function KanbanCardItem({
  card,
  columns,
  boardColors,
  colors,
  isDesktop,
  isDoneColumn = false,
  canMoveLeft,
  canMoveRight,
  canMoveUp,
  canMoveDown,
  isDragging,
  isCardDragActive,
  dropIndicator,
  onPress,
  onMoveColumnStep,
  onMoveToColumn,
  onReorderStep,
  onQuickUpdate,
  onDelete,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropOnCard,
}: Props) {
  useLocale();

  const [hovered, setHovered] = useState(false);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [actionsAnchor, setActionsAnchor] = useState<AnchorRect | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const actionsBtnRef = useRef<ComponentRef<typeof View>>(null);

  const totalSubtasks = card.subtasks.length;
  const doneSubtasks = card.subtasks.filter((item) => item.isDone).length;
  const hasDescription = card.description.trim().length > 0;
  const completedTime = isDoneColumn ? formatCompletedTimeOnly(card.completedAt) : null;
  const cardColor = card.colorId
    ? (boardColors.find((item) => item.id === card.colorId) ?? null)
    : null;
  const showDesktopHoverBar = isDesktop && (hovered || actionsMenuOpen) && !isDragging;
  const showFooter = totalSubtasks > 0 || hasDescription || !isDesktop;

  function resolveVerticalPosition(event: WebDomDragEvent): CardDropPosition {
    const target = event.currentTarget as HTMLElement | null;
    const rect = target?.getBoundingClientRect?.();
    if (!rect || rect.height <= 0) {
      return 'after';
    }
    return event.clientY - rect.top < rect.height * 0.5 ? 'before' : 'after';
  }

  function openActionsMenu() {
    setConfirmDelete(false);
    if (actionsMenuOpen) {
      setActionsMenuOpen(false);
      return;
    }
    measureAnchor(actionsBtnRef.current, (rect) => {
      setActionsAnchor(rect);
      setActionsMenuOpen(true);
    });
  }

  return (
    <Animated.View
      entering={FadeInDown.duration(150)}
      exiting={FadeOut.duration(120)}
      layout={LinearTransition.springify().damping(24).stiffness(260)}
      style={[styles.wrap, isDragging ? styles.dragging : null]}>
      {dropIndicator === 'before' ? (
        <View pointerEvents="none" style={[styles.dropLineWrap, styles.dropLineBefore]}>
          <View style={styles.dropDot} />
          <View style={styles.dropLine} />
        </View>
      ) : null}

      <WebDragBox
        draggable={Platform.OS === 'web'}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onDragStart={(event) => {
          event.stopPropagation();
          if (event.dataTransfer) {
            event.dataTransfer.setData('text/sotaq-kanban-card', card.id);
            event.dataTransfer.setData('text/plain', card.id);
            event.dataTransfer.effectAllowed = 'move';
          }
          onDragStart?.(card.id);
        }}
        onDragEnd={() => {
          onDragEnd?.();
        }}
        onDragOver={(event) => {
          if (!isCardDragActive || isDragging) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          onDragOverCard?.(card.id, resolveVerticalPosition(event));
        }}
        onDrop={(event) => {
          if (!isCardDragActive) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const droppedId =
            event.dataTransfer?.getData('text/sotaq-kanban-card') ||
            event.dataTransfer?.getData('text/plain') ||
            '';
          if (droppedId && droppedId !== card.id) {
            onDropOnCard?.(droppedId, card.id, dropIndicator ?? resolveVerticalPosition(event));
          } else {
            onDragEnd?.();
          }
        }}
        style={[
          styles.card,
          cardColor
            ? {
                backgroundColor: hovered
                  ? hexWithAlpha(cardColor.color, 0.26)
                  : hexWithAlpha(cardColor.color, 0.17),
                borderColor:
                  hovered || actionsMenuOpen
                    ? hexWithAlpha(cardColor.color, 0.58)
                    : hexWithAlpha(cardColor.color, 0.34),
              }
            : {
                backgroundColor: hovered ? colors.surfaceActive : colors.surfaceSubtle,
                borderColor: hovered || actionsMenuOpen ? colors.line : 'transparent',
              },
        ]}>
        {/* Clean compact title (+ subtle completion time in Done column) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={card.title}
          onPress={onPress}
          style={styles.titleHit}>
          <Text style={[styles.title, styles.titleFlex, { color: colors.text }]} numberOfLines={3}>
            {card.title}
          </Text>
          {completedTime ? (
            <Text style={[styles.completedTimeText, { color: colors.muted }]}>
              {completedTime}
            </Text>
          ) : null}
        </Pressable>

        {/* Minimal Footer — only when subtasks/description exist or on Mobile */}
        {showFooter ? (
          <View style={styles.footerRow}>
            <View style={styles.metaRow}>
              {totalSubtasks > 0 ? (
                <Pressable onPress={onPress} style={styles.subtleMeta}>
                  <AppIcon
                    name="check"
                    size={11}
                    color={doneSubtasks === totalSubtasks ? colors.success : colors.muted}
                  />
                  <Text
                    style={[
                      styles.metaText,
                      {
                        color: doneSubtasks === totalSubtasks ? colors.success : colors.muted,
                      },
                    ]}>
                    {doneSubtasks}/{totalSubtasks}
                  </Text>
                </Pressable>
              ) : null}

              {hasDescription ? (
                <Pressable onPress={onPress} style={styles.subtleMeta}>
                  <AppIcon name="alignLeft" size={11} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>

            {/* Mobile compact column arrows & menu */}
            {!isDesktop ? (
              <View style={styles.mobileActions}>
                {canMoveLeft ? (
                  <RipplePressable
                    accessibilityLabel={t('В предыдущую колонку')}
                    hitSlop={4}
                    onPress={() => onMoveColumnStep(-1)}
                    style={StyleSheet.flatten([
                      styles.mobileActionBtn,
                      { backgroundColor: colors.surface },
                    ])}>
                    <AppIcon name="chevronLeft" size="xs" color={colors.muted} />
                  </RipplePressable>
                ) : null}
                {canMoveRight ? (
                  <RipplePressable
                    accessibilityLabel={t('В следующую колонку')}
                    hitSlop={4}
                    onPress={() => onMoveColumnStep(1)}
                    style={StyleSheet.flatten([
                      styles.mobileActionBtn,
                      { backgroundColor: colors.surface },
                    ])}>
                    <AppIcon name="chevronRight" size="xs" color={colors.muted} />
                  </RipplePressable>
                ) : null}
                <View ref={actionsBtnRef} collapsable={false}>
                  <RipplePressable
                    accessibilityLabel={t('Действия с карточкой')}
                    hitSlop={4}
                    onPress={openActionsMenu}
                    style={StyleSheet.flatten([
                      styles.mobileActionBtn,
                      { backgroundColor: colors.surface },
                    ])}>
                    <AppIcon name="more" size="xs" color={colors.muted} />
                  </RipplePressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Desktop Web Floating Quick-Move Bar on Hover (zero layout shift!) */}
        {isDesktop ? (
          <View
            pointerEvents={showDesktopHoverBar ? 'auto' : 'none'}
            style={[
              styles.hoverToolbar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.line,
              },
              showDesktopHoverBar ? styles.hoverToolbarVisible : styles.hoverToolbarHidden,
            ]}>
            {canMoveUp ? (
              <RipplePressable
                accessibilityLabel={t('Поднять выше')}
                onPress={() => onReorderStep(-1)}
                style={styles.hoverBtn}>
                <AppIcon name="arrowUp" size={13} color={colors.muted} />
              </RipplePressable>
            ) : null}
            {canMoveDown ? (
              <RipplePressable
                accessibilityLabel={t('Опустить ниже')}
                onPress={() => onReorderStep(1)}
                style={styles.hoverBtn}>
                <AppIcon name="arrowDown" size={13} color={colors.muted} />
              </RipplePressable>
            ) : null}
            {canMoveLeft ? (
              <RipplePressable
                accessibilityLabel={t('В левую колонку')}
                onPress={() => onMoveColumnStep(-1)}
                style={styles.hoverBtn}>
                <AppIcon name="chevronLeft" size={14} color={colors.muted} />
              </RipplePressable>
            ) : null}
            {canMoveRight ? (
              <RipplePressable
                accessibilityLabel={t('В правую колонку')}
                onPress={() => onMoveColumnStep(1)}
                style={styles.hoverBtn}>
                <AppIcon name="chevronRight" size={14} color={colors.muted} />
              </RipplePressable>
            ) : null}
            <View ref={actionsBtnRef} collapsable={false}>
              <RipplePressable
                accessibilityLabel={t('Быстрые действия')}
                onPress={openActionsMenu}
                style={StyleSheet.flatten([
                  styles.hoverBtn,
                  actionsMenuOpen ? { backgroundColor: colors.surfaceActive } : null,
                ])}>
                <AppIcon
                  name="more"
                  size={14}
                  color={actionsMenuOpen ? colors.text : colors.muted}
                />
              </RipplePressable>
            </View>
          </View>
        ) : null}
      </WebDragBox>

      {dropIndicator === 'after' ? (
        <View pointerEvents="none" style={[styles.dropLineWrap, styles.dropLineAfter]}>
          <View style={styles.dropDot} />
          <View style={styles.dropLine} />
        </View>
      ) : null}

      {/* Floating Card Quick Actions Popover (Color, Column, Reorder, Details, Delete) */}
      <AnchoredPopover
        visible={actionsMenuOpen}
        anchor={actionsAnchor}
        width={236}
        estimatedHeight={boardColors.length > 0 ? 310 : 240}
        align="right"
        colors={colors}
        onClose={() => {
          setActionsMenuOpen(false);
          setConfirmDelete(false);
        }}>
        <View style={styles.popoverBody}>
          {/* Quick Board Color / Project Picker */}
          {boardColors.length > 0 ? (
            <View style={[styles.popoverSection, { borderBottomColor: colors.line }]}>
              <Text style={[styles.popoverCaption, { color: colors.muted }]}>{t('Цвет / Проект')}</Text>
              <View style={styles.quickChipRow}>
                {boardColors.map((item) => {
                  const selected = card.colorId === item.id;
                  return (
                    <RipplePressable
                      key={item.id}
                      onPress={() => {
                        onQuickUpdate({ colorId: selected ? null : item.id });
                        setActionsMenuOpen(false);
                      }}
                      style={StyleSheet.flatten([
                        styles.quickChip,
                        {
                          backgroundColor: selected
                            ? hexWithAlpha(item.color, 0.28)
                            : colors.surfaceSubtle,
                          borderWidth: StyleSheet.hairlineWidth,
                          borderColor: selected ? item.color : 'transparent',
                        },
                      ])}>
                      <View style={[styles.colorDot, { backgroundColor: item.color }]} />
                      <Text
                        style={[styles.quickChipText, { color: colors.text }]}
                        numberOfLines={1}>
                        {getBoardColorDisplayName(item)}
                      </Text>
                    </RipplePressable>
                  );
                })}
                {card.colorId ? (
                  <RipplePressable
                    accessibilityLabel={t('Убрать цвет')}
                    onPress={() => {
                      onQuickUpdate({ colorId: null });
                      setActionsMenuOpen(false);
                    }}
                    style={StyleSheet.flatten([
                      styles.quickIconChip,
                      { backgroundColor: colors.surfaceSubtle },
                    ])}>
                    <AppIcon name="close" size="xs" color={colors.muted} />
                  </RipplePressable>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Move to Column */}
          <View style={[styles.popoverSection, { borderBottomColor: colors.line }]}>
            <Text style={[styles.popoverCaption, { color: colors.muted }]}>{t('Колонка')}</Text>
            <View style={styles.popoverList}>
              {columns.map((col) => {
                const selected = col.id === card.columnId;
                return (
                  <Pressable
                    key={col.id}
                    onPress={() => {
                      setActionsMenuOpen(false);
                      if (!selected) {
                        onMoveToColumn(col.id);
                      }
                    }}
                    style={({ hovered: rowHovered }: { hovered?: boolean }) => [
                      styles.popoverRow,
                      selected
                        ? { backgroundColor: colors.surfaceActive }
                        : rowHovered
                          ? { backgroundColor: colors.surfaceSubtle }
                          : null,
                    ]}>
                    <View style={[styles.colorDot, { backgroundColor: col.accent }]} />
                    <Text
                      style={[styles.popoverLabel, { color: colors.text }]}
                      numberOfLines={1}>
                      {col.title}
                    </Text>
                    {selected ? <AppIcon name="check" size="xs" color={colors.text} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Reorder + Details + Delete */}
          <View style={styles.popoverList}>
            {canMoveUp || canMoveDown ? (
              <View style={styles.quickChipRow}>
                <RipplePressable
                  disabled={!canMoveUp}
                  onPress={() => {
                    onReorderStep(-1);
                    setActionsMenuOpen(false);
                  }}
                  style={StyleSheet.flatten([
                    styles.quickChip,
                    { backgroundColor: colors.surfaceSubtle },
                    !canMoveUp ? styles.disabled : null,
                  ])}>
                  <AppIcon name="arrowUp" size="xs" color={colors.text} />
                  <Text style={[styles.quickChipText, { color: colors.text }]}>{t('Выше')}</Text>
                </RipplePressable>
                <RipplePressable
                  disabled={!canMoveDown}
                  onPress={() => {
                    onReorderStep(1);
                    setActionsMenuOpen(false);
                  }}
                  style={StyleSheet.flatten([
                    styles.quickChip,
                    { backgroundColor: colors.surfaceSubtle },
                    !canMoveDown ? styles.disabled : null,
                  ])}>
                  <AppIcon name="arrowDown" size="xs" color={colors.text} />
                  <Text style={[styles.quickChipText, { color: colors.text }]}>{t('Ниже')}</Text>
                </RipplePressable>
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                setActionsMenuOpen(false);
                onPress();
              }}
              style={({ hovered: rowHovered }: { hovered?: boolean }) => [
                styles.popoverRow,
                rowHovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon name="edit" size="xs" color={colors.muted} />
              <Text style={[styles.popoverLabel, { color: colors.text }]}>{t('Открыть детали')}</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                setActionsMenuOpen(false);
                onDelete();
              }}
              style={({ hovered: rowHovered }: { hovered?: boolean }) => [
                styles.popoverRow,
                rowHovered ? { backgroundColor: colors.dangerBg } : null,
              ]}>
              <AppIcon name="trash" size="xs" color={colors.danger} />
              <Text style={[styles.popoverLabel, { color: colors.danger }]}>
                {confirmDelete ? t('Точно удалить?') : t('Удалить карточку')}
              </Text>
            </Pressable>
          </View>
        </View>
      </AnchoredPopover>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  dragging: {
    opacity: 0.35,
  },
  dropLineWrap: {
    position: 'absolute',
    left: 2,
    right: 2,
    height: 6,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },
  dropLineBefore: {
    top: -6,
  },
  dropLineAfter: {
    bottom: -6,
  },
  dropDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: DROP_BLUE,
    marginRight: -1,
  },
  dropLine: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: DROP_BLUE,
  },
  card: {
    position: 'relative',
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 5,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'grab',
          userSelect: 'none',
          transition: 'background-color 120ms ease, border-color 120ms ease',
        } as object)
      : null),
  },
  titleHit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  titleFlex: {
    flex: 1,
  },
  completedTimeText: {
    fontSize: 10.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    opacity: 0.72,
    marginTop: 2,
    flexShrink: 0,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  metaRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subtleMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    opacity: 0.8,
  },
  colorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  mobileActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mobileActionBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoverToolbar: {
    position: 'absolute',
    top: 4,
    right: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
    padding: 2,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.24)',
          transition: 'opacity 120ms ease',
        } as object)
      : null),
  },
  hoverToolbarVisible: {
    opacity: 1,
  },
  hoverToolbarHidden: {
    opacity: 0,
  },
  hoverBtn: {
    width: 22,
    height: 22,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverBody: {
    gap: 4,
  },
  popoverSection: {
    paddingHorizontal: 4,
    paddingBottom: 8,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  popoverCaption: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 4,
  },
  popoverList: {
    gap: 2,
  },
  popoverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 7,
    ...(Platform.OS === 'web'
      ? ({ cursor: 'pointer', transition: 'background-color 110ms ease' } as object)
      : null),
  },
  popoverLabel: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
  },
  quickChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    paddingHorizontal: 2,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
  },
  quickIconChip: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.35,
  },
});
