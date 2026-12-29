import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  computeRoadmapTreeLayout,
  type PositionedNode,
  ROOT_NODE_ID,
} from '@/features/roadmap/tree-layout';
import {
  NODE_STATUS_META,
  type RoadmapLayoutDirection,
  type RoadmapNodeRecord,
  type RoadmapNodeStatus,
  type RoadmapRecord,
} from '@/features/roadmap/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';
import { getDisplayTone } from '@/theme/tones';

type Props = {
  roadmap: RoadmapRecord;
  nodes: RoadmapNodeRecord[];
  direction: RoadmapLayoutDirection;
  zoom: number;
  selectedNodeId: string | null;
  colors: ThemeColors;
  showAssistButton: boolean;
  onSelectNode: (nodeId: string | null) => void;
  onAddChild: (parentId: string | null, title: string) => Promise<void>;
  onRenameNode: (nodeId: string, title: string) => Promise<void>;
  onRenameRoot: (title: string) => Promise<void>;
  onCycleNodeStatus: (node: RoadmapNodeRecord, nextStatus: RoadmapNodeStatus) => void;
  onToggleMilestone: (node: RoadmapNodeRecord) => void;
  onToggleCollapse: (node: RoadmapNodeRecord) => void;
  onDeleteNode: (nodeId: string) => void;
  onOpenAssistForNode: (parentNodeId: string | null) => void;
};

export function RoadmapTreeCanvas({
  roadmap,
  nodes,
  direction,
  zoom,
  selectedNodeId,
  colors,
  showAssistButton,
  onSelectNode,
  onAddChild,
  onRenameNode,
  onRenameRoot,
  onCycleNodeStatus,
  onToggleMilestone,
  onToggleCollapse,
  onDeleteNode,
  onOpenAssistForNode,
}: Props) {
  useLocale();

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [addingUnderId, setAddingUnderId] = useState<string | null>(null);
  const [newChildDraft, setNewChildDraft] = useState('');

  const layout = useMemo(
    () => computeRoadmapTreeLayout(roadmap, nodes, direction),
    [roadmap, nodes, direction],
  );

  const scaledW = Math.max(layout.width * zoom, 320);
  const scaledH = Math.max(layout.height * zoom, 320);

  // A narrow screen would otherwise open on the empty corner of the tree: start at the goal itself.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewportWidthRef = useRef(0);
  const centeredKeyRef = useRef('');

  function centerOnRoot() {
    const root = layout.nodes.find((item) => item.id === ROOT_NODE_ID);
    const key = `${roadmap.id}:${direction}`;
    if (!root || !viewportWidthRef.current || centeredKeyRef.current === key) return;
    centeredKeyRef.current = key;
    const rootCenter = (root.x + root.width / 2) * zoom;
    const x = direction === 'vertical' ? rootCenter - viewportWidthRef.current / 2 : 0;
    scrollRef.current?.scrollTo({ x: Math.max(0, x), animated: false });
  }

  function startEdit(id: string, currentTitle: string) {
    setAddingUnderId(null);
    setEditingId(id);
    setEditingDraft(currentTitle);
  }

  async function commitEdit() {
    const id = editingId;
    const clean = editingDraft.trim();
    setEditingId(null);
    if (!id || !clean) return;
    if (id === ROOT_NODE_ID) {
      if (clean !== roadmap.title) {
        await onRenameRoot(clean);
      }
    } else {
      const existing = nodes.find((n) => n.id === id);
      if (existing && clean !== existing.title) {
        await onRenameNode(id, clean);
      }
    }
  }

  function startAddUnder(parentId: string) {
    setEditingId(null);
    setAddingUnderId(parentId);
    setNewChildDraft('');
  }

  async function commitAddUnder() {
    const target = addingUnderId;
    const clean = newChildDraft.trim();
    setAddingUnderId(null);
    setNewChildDraft('');
    if (!target || !clean) return;
    await onAddChild(target === ROOT_NODE_ID ? null : target, clean);
  }

  function renderInlineAddBubble(item: PositionedNode) {
    if (addingUnderId !== item.id) {
      return null;
    }
    const isVert = direction === 'vertical';
    const bubbleStyle = isVert
      ? { top: item.height + 10, left: (item.width - 210) / 2 }
      : { left: item.width + 10, top: (item.height - 40) / 2 };

    return (
      <View
        style={[
          styles.inlineAddBubble,
          bubbleStyle,
          {
            backgroundColor: colors.surface,
            borderColor: item.branchColor,
            shadowColor: '#000',
          },
        ]}>
        <TextInput
          autoFocus
          value={newChildDraft}
          onChangeText={setNewChildDraft}
          onSubmitEditing={() => void commitAddUnder()}
          onBlur={() => {
            if (newChildDraft.trim()) {
              void commitAddUnder();
            } else {
              setAddingUnderId(null);
            }
          }}
          placeholder={t('Новый узел…')}
          placeholderTextColor={colors.muted}
          style={[styles.inlineAddInput, { color: colors.text }]}
        />
        <RipplePressable
          onPress={() => void commitAddUnder()}
          style={StyleSheet.flatten([
            styles.inlineAddConfirm,
            { backgroundColor: item.branchColor },
          ])}>
          <AppIcon name="check" size={12} color="#FFFFFF" />
        </RipplePressable>
      </View>
    );
  }

  function renderNodeCard(item: PositionedNode) {
    const isHovered = hoveredId === item.id;
    const isEditing = editingId === item.id;
    const showHoverBar = isHovered || Platform.OS !== 'web';

    if (item.isRoot) {
      const pct =
        item.descendantTotal > 0
          ? Math.round((item.descendantDone / item.descendantTotal) * 100)
          : 0;
      const metricLine =
        roadmap.startValue || roadmap.targetValue
          ? [roadmap.currentValue || roadmap.startValue, roadmap.targetValue]
              .filter(Boolean)
              .join(' → ')
          : '';

      return (
        <View
          key={item.id}
          onPointerEnter={() => setHoveredId(item.id)}
          onPointerLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
          style={[
            styles.nodeAnchor,
            {
              left: item.x,
              top: item.y,
              width: item.width,
              height: item.height,
              zIndex: isHovered || addingUnderId === item.id ? 30 : 2,
            },
          ]}>
          <Pressable
            onPress={() => {
              if (selectedNodeId === ROOT_NODE_ID) {
                startEdit(ROOT_NODE_ID, roadmap.title);
              } else {
                onSelectNode(ROOT_NODE_ID);
              }
            }}
            style={[
              styles.rootCard,
              {
                backgroundColor: colors.surface,
                borderColor: withAlpha(
                  getDisplayTone(roadmap.accentColor),
                  selectedNodeId === ROOT_NODE_ID || isHovered ? 0.95 : 0.6,
                ),
              },
            ]}>
            <View style={styles.rootTopRow}>
              <View
                style={[
                  styles.rootIconBadge,
                  { backgroundColor: withAlpha(getDisplayTone(roadmap.accentColor), 0.22) },
                ]}>
                <AppIcon name="target" size={14} color={getDisplayTone(roadmap.accentColor)} />
              </View>

              {isEditing ? (
                <TextInput
                  autoFocus
                  value={editingDraft}
                  onChangeText={setEditingDraft}
                  onSubmitEditing={() => void commitEdit()}
                  onBlur={() => void commitEdit()}
                  style={[styles.editInput, styles.rootTitle, { color: colors.text }]}
                />
              ) : (
                <Text style={[styles.rootTitle, { color: colors.text }]} numberOfLines={2}>
                  {roadmap.title}
                </Text>
              )}
            </View>

            <View style={styles.rootBottomRow}>
              {metricLine ? (
                <Text style={[styles.rootMetric, { color: getDisplayTone(roadmap.accentColor) }]} numberOfLines={1}>
                  {metricLine}
                </Text>
              ) : (
                <View />
              )}
              <View style={styles.rootPctWrap}>
                <View style={[styles.miniTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.miniFill,
                      { width: `${pct}%`, backgroundColor: getDisplayTone(roadmap.accentColor) },
                    ]}
                  />
                </View>
                <Text style={[styles.rootPctText, { color: colors.muted }]}>{pct}%</Text>
              </View>
            </View>
          </Pressable>

          {/* Floating quick actions on hover */}
          {showHoverBar && !isEditing ? (
            <View
              style={[
                styles.hoverActions,
                direction === 'vertical' ? styles.hoverActionsBottom : styles.hoverActionsRight,
              ]}>
              <RipplePressable
                accessibilityLabel={t('Добавить узел')}
                onPress={() => startAddUnder(ROOT_NODE_ID)}
                style={StyleSheet.flatten([
                  styles.fabPill,
                  { backgroundColor: getDisplayTone(roadmap.accentColor) },
                ])}>
                <AppIcon name="plus" size={13} color="#FFFFFF" />
              </RipplePressable>

              {showAssistButton ? (
                <RipplePressable
                  accessibilityLabel={t('Подсказать шаги')}
                  onPress={() => onOpenAssistForNode(null)}
                  style={StyleSheet.flatten([
                    styles.fabPill,
                    { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 },
                  ])}>
                  <AppIcon name="sparkles" size={12} color={getDisplayTone(roadmap.accentColor)} />
                </RipplePressable>
              ) : null}
            </View>
          ) : null}

          {renderInlineAddBubble(item)}
        </View>
      );
    }

    const node = item.node!;
    const isDone = node.status === 'done';
    const isInProgress = node.status === 'in_progress';
    const isMilestone = node.nodeType === 'milestone';
    const hasChildren = item.childCount > 0;
    const statusMeta = NODE_STATUS_META[node.status];

    const isSelected = selectedNodeId === node.id;
    const accent = isMilestone ? (isDone ? colors.success : colors.warning) : item.branchColor;
    const borderColor =
      isSelected || isHovered
        ? accent
        : isMilestone
          ? withAlpha(accent, 0.7)
          : isDone
            ? withAlpha(colors.success, 0.55)
            : isInProgress
              ? withAlpha(colors.warning, 0.6)
              : colors.line;

    const bgColor = isMilestone
      ? withAlpha(accent, 0.14)
      : isDone
        ? withAlpha(colors.success, 0.1)
        : colors.surface;

    return (
      <View
        key={item.id}
        onPointerEnter={() => setHoveredId(item.id)}
        onPointerLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
        style={[
          styles.nodeAnchor,
          {
            left: item.x,
            top: item.y,
            width: item.width,
            height: item.height,
            zIndex: isHovered || addingUnderId === item.id ? 30 : 2,
          },
        ]}>
        <Pressable
          onPress={() => {
            if (isEditing) return;
            if (isSelected) {
              startEdit(node.id, node.title);
            } else {
              onSelectNode(node.id);
            }
          }}
          style={[
            styles.nodeCard,
            {
              backgroundColor: bgColor,
              borderColor,
              borderWidth: isSelected ? 1.8 : 1.2,
            },
          ]}>
          <View style={styles.nodeRow}>
            {/* 1-click completion / status circle */}
            <RipplePressable
              accessibilityLabel={t('Отметить выполнение')}
              onPress={() => onCycleNodeStatus(node, statusMeta.next)}
              style={StyleSheet.flatten([
                styles.statusCircle,
                {
                  borderColor: isDone
                    ? colors.success
                    : isInProgress
                      ? colors.warning
                      : isMilestone
                        ? colors.warning
                        : colors.muted,
                  backgroundColor: isDone
                    ? colors.success
                    : isInProgress
                      ? withAlpha(colors.warning, 0.22)
                      : 'transparent',
                },
              ])}>
              {isDone ? (
                <AppIcon name="check" size={11} color="#FFFFFF" />
              ) : isMilestone ? (
                <AppIcon name="star" size={11} color={colors.warning} />
              ) : isInProgress ? (
                <View style={[styles.inProgressDot, { backgroundColor: colors.warning }]} />
              ) : null}
            </RipplePressable>

            {/* Title (inline editable on click) */}
            {isEditing ? (
              <TextInput
                autoFocus
                value={editingDraft}
                onChangeText={setEditingDraft}
                onSubmitEditing={() => void commitEdit()}
                onBlur={() => void commitEdit()}
                style={[styles.editInput, styles.nodeTitle, { color: colors.text }]}
              />
            ) : (
              <Text
                style={[
                  styles.nodeTitle,
                  isMilestone ? styles.nodeTitleMilestone : null,
                  isDone ? styles.nodeTitleDone : null,
                  { color: colors.text },
                ]}
                numberOfLines={2}>
                {node.title}
              </Text>
            )}

            {/* Collapse toggle if has children */}
            {hasChildren && !isEditing ? (
              <RipplePressable
                onPress={() => onToggleCollapse(node)}
                style={styles.collapseBtn}>
                <AppIcon
                  name={node.collapsed ? 'chevronRight' : 'chevronDown'}
                  size={12}
                  color={colors.muted}
                />
              </RipplePressable>
            ) : null}
          </View>

          {/* Subtle bottom progress bar for parent branches or milestone star */}
          {item.descendantTotal > 0 ? (
            <View style={styles.nodeProgressRow}>
              <View style={[styles.nodeMiniTrack, { backgroundColor: colors.surfaceSubtle }]}>
                <View
                  style={[
                    styles.miniFill,
                    {
                      width: `${Math.round((item.descendantDone / item.descendantTotal) * 100)}%`,
                      backgroundColor: colors.success,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.nodeProgressText, { color: colors.muted }]}>
                {item.descendantDone}/{item.descendantTotal}
              </Text>
            </View>
          ) : null}
        </Pressable>

        {/* Clean icon-only hover controls directly on the diagram */}
        {showHoverBar && !isEditing ? (
          <View
            style={[
              styles.hoverActions,
              direction === 'vertical' ? styles.hoverActionsBottom : styles.hoverActionsRight,
            ]}>
            <RipplePressable
              accessibilityLabel={t('Добавить дочерний узел')}
              onPress={() => startAddUnder(node.id)}
              style={StyleSheet.flatten([
                styles.fabPill,
                { backgroundColor: accent },
              ])}>
              <AppIcon name="plus" size={13} color="#FFFFFF" />
            </RipplePressable>

            <RipplePressable
              accessibilityLabel={t('Отметить как важную точку (Milestone)')}
              onPress={() => onToggleMilestone(node)}
              style={StyleSheet.flatten([
                styles.fabPill,
                {
                  backgroundColor: isMilestone ? colors.warning : colors.surface,
                  borderColor: isMilestone ? colors.warning : colors.line,
                  borderWidth: 1,
                },
              ])}>
              <AppIcon name="star" size={11} color={isMilestone ? '#FFFFFF' : colors.muted} />
            </RipplePressable>

            {showAssistButton ? (
              <RipplePressable
                accessibilityLabel={t('Подсказать следующие шаги')}
                onPress={() => onOpenAssistForNode(node.id)}
                style={StyleSheet.flatten([
                  styles.fabPill,
                  { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 },
                ])}>
                <AppIcon name="sparkles" size={11} color={colors.modules.roadmap} />
              </RipplePressable>
            ) : null}

            <RipplePressable
              accessibilityLabel={t('Удалить')}
              onPress={() => onDeleteNode(node.id)}
              style={StyleSheet.flatten([
                styles.fabPill,
                { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 },
              ])}>
              <AppIcon name="trash" size={11} color={colors.danger} />
            </RipplePressable>
          </View>
        ) : null}

        {renderInlineAddBubble(item)}
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.outerScroll}
      contentContainerStyle={styles.outerScrollContent}
      showsVerticalScrollIndicator
      nestedScrollEnabled>
      <ScrollView
        ref={scrollRef}
        horizontal
        onLayout={(event) => {
          viewportWidthRef.current = event.nativeEvent.layout.width;
          centerOnRoot();
        }}
        onContentSizeChange={centerOnRoot}
        showsHorizontalScrollIndicator
        contentContainerStyle={[
          styles.horizontalContent,
          { minWidth: scaledW, minHeight: scaledH },
        ]}>
        <View style={{ width: scaledW, height: scaledH }}>
          <View
            style={[
              styles.canvasStage,
              {
                width: layout.width,
                height: layout.height,
                transform: [
                  { translateX: (scaledW - layout.width) / 2 },
                  { translateY: (scaledH - layout.height) / 2 },
                  { scale: zoom },
                ],
              },
            ]}>
            <Svg
              width={layout.width}
              height={layout.height}
              style={StyleSheet.absoluteFill}
              pointerEvents="none">
              {layout.edges.map((edge) => (
                <Path
                  key={edge.id}
                  d={edge.path}
                  fill="none"
                  stroke={
                    edge.isDone
                      ? colors.success
                      : edge.isActive
                        ? edge.color
                        : withAlpha(colors.muted, 0.35)
                  }
                  strokeWidth={edge.isDone ? 2.6 : edge.isActive ? 2.2 : 1.75}
                  strokeDasharray={!edge.isDone && !edge.isActive ? '5 4' : undefined}
                />
              ))}
            </Svg>

            {layout.nodes.map((item) => renderNodeCard(item))}
          </View>
        </View>
      </ScrollView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  outerScroll: {
    flex: 1,
  },
  outerScrollContent: {
    flexGrow: 1,
  },
  horizontalContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  canvasStage: {
    position: 'relative',
  },
  nodeAnchor: {
    position: 'absolute',
  },
  rootCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'space-between',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 3,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  rootTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rootIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rootTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  rootBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rootMetric: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  rootPctWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniTrack: {
    width: 52,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniFill: {
    height: '100%',
    borderRadius: 3,
  },
  rootPctText: {
    fontSize: 11,
    fontWeight: '600',
  },
  nodeCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center',
    gap: 7,
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transition: 'border-color 140ms ease, background-color 140ms ease',
        } as object)
      : null),
  },
  nodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  statusCircle: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.7,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inProgressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nodeTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 18,
  },
  nodeTitleMilestone: {
    fontWeight: '600',
  },
  nodeTitleDone: {
    textDecorationLine: 'line-through',
    opacity: 0.65,
  },
  editInput: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  collapseBtn: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 30,
  },
  nodeMiniTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  nodeProgressText: {
    fontSize: 11,
    fontWeight: '600',
  },
  hoverActions: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 40,
  },
  hoverActionsBottom: {
    bottom: -14,
    left: 0,
    right: 0,
    justifyContent: 'center',
  },
  hoverActionsRight: {
    right: -14,
    top: 0,
    bottom: 0,
    flexDirection: 'column',
    justifyContent: 'center',
  },
  fabPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.22,
    shadowRadius: 5,
    elevation: 3,
  },
  inlineAddBubble: {
    position: 'absolute',
    width: 210,
    height: 40,
    borderRadius: 8,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 5,
    gap: 6,
    zIndex: 50,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 5,
  },
  inlineAddInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  inlineAddConfirm: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
