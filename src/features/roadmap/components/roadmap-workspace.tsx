import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { FadeIn as ContentFade, ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import { CreateRoadmapModal } from '@/features/roadmap/components/create-roadmap-modal';
import { NodeInspectorPanel } from '@/features/roadmap/components/node-inspector-panel';
import { RoadmapTreeCanvas } from '@/features/roadmap/components/roadmap-tree-canvas';
import {
  createRoadmap,
  createRoadmapNode,
  deleteRoadmap,
  deleteRoadmapNode,
  generateRoadmapWithAi,
  listRoadmapNodes,
  listRoadmaps,
  suggestRoadmapNodesWithAi,
  updateRoadmap,
  updateRoadmapNode,
} from '@/features/roadmap/roadmap-repository';
import { ROOT_NODE_ID } from '@/features/roadmap/tree-layout';
import type {
  RoadmapLayoutDirection,
  RoadmapNodeRecord,
  RoadmapNodeStatus,
  RoadmapNodeType,
  RoadmapRecord,
  RoadmapSuggestion,
} from '@/features/roadmap/types';
import { t, useLocale } from '@/i18n';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';
import { getDisplayTone } from '@/theme/tones';

export function RoadmapWorkspace() {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const toast = useToast();

  const [roadmaps, setRoadmaps] = useState<RoadmapRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [nodes, setNodes] = useState<RoadmapNodeRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const [mapMenuAnchor, setMapMenuAnchor] = useState<AnchorRect | null>(null);
  const mapMenuBtnRef = useRef<ComponentRef<typeof View>>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<RoadmapSuggestion[]>([]);

  const activeRoadmap = useMemo(
    () => roadmaps.find((r) => r.id === activeId) ?? null,
    [roadmaps, activeId],
  );

  const loadNodes = useCallback(async (roadmapId: string) => {
    const list = await listRoadmapNodes(roadmapId);
    setNodes(list);
  }, []);

  const refreshAll = useCallback(
    async (preferredId?: string | null) => {
      const maps = await listRoadmaps();
      setRoadmaps(maps);

      const nextId =
        preferredId && maps.some((m) => m.id === preferredId)
          ? preferredId
          : maps[0]?.id ?? null;
      setActiveId(nextId);
      if (nextId) {
        await loadNodes(nextId);
      } else {
        setNodes([]);
      }
    },
    [loadNodes],
  );

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        await refreshAll();
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [refreshAll]);

  const progressPct = useMemo(() => {
    if (nodes.length === 0) return 0;
    const done = nodes.filter((n) => n.status === 'done').length;
    return Math.round((done / nodes.length) * 100);
  }, [nodes]);

  async function handleSelectMap(id: string) {
    setMapMenuOpen(false);
    if (id === activeId) return;
    setActiveId(id);
    setSelectedNodeId(null);
    setAiSuggestions([]);
    await loadNodes(id);
  }

  async function handleCreateRoadmap(input: {
    title: string;
    description: string;
    startValue: string;
    targetValue: string;
    accentColor: string;
    layoutDirection: RoadmapLayoutDirection;
    aiAssistEnabled: boolean;
    aiGoalPrompt?: string;
  }) {
    const created = await createRoadmap(input);
    if (input.aiGoalPrompt) {
      try {
        await generateRoadmapWithAi(created.id, input.aiGoalPrompt);
      } catch (err) {
        toast.show({
          title: err instanceof Error ? err.message : t('Не удалось сгенерировать с ИИ'),
          tone: 'danger',
        });
      }
    }
    await refreshAll(created.id);
    toast.show({ title: t('Карта пути создана'), tone: 'success' });
  }

  async function handleUpdateRoadmap(
    patch: Partial<{
      title: string;
      description: string;
      startValue: string;
      targetValue: string;
      currentValue: string;
      accentColor: string;
      layoutDirection: RoadmapLayoutDirection;
      aiAssistEnabled: boolean;
    }>,
  ) {
    if (!activeRoadmap) return;
    const updated = await updateRoadmap(activeRoadmap.id, patch);
    setRoadmaps((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
  }

  async function handleDeleteRoadmap(id: string) {
    setMapMenuOpen(false);
    await deleteRoadmap(id);
    setSelectedNodeId(null);
    await refreshAll();
    toast.show({ title: t('Карта удалена'), tone: 'danger' });
  }

  async function handleAddChild(
    parentId: string | null,
    title: string,
    source: 'manual' | 'ai' = 'manual',
    nodeType: RoadmapNodeType = 'step',
  ) {
    if (!activeRoadmap) return;
    const created = await createRoadmapNode(activeRoadmap.id, {
      parentId,
      title,
      nodeType,
      source,
    });
    setNodes((prev) => [...prev, created]);
  }

  async function handleUpdateNode(
    nodeId: string,
    patch: Partial<{
      title: string;
      description: string;
      nodeType: RoadmapNodeType;
      status: RoadmapNodeStatus;
      color: string | null;
      collapsed: boolean;
    }>,
  ) {
    const updated = await updateRoadmapNode(nodeId, patch);
    setNodes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  }

  async function handleDeleteNode(nodeId: string) {
    await deleteRoadmapNode(nodeId);
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
    if (activeRoadmap) {
      await loadNodes(activeRoadmap.id);
    }
  }

  async function handleRequestAiSuggestions(parentNodeId: string | null, hint: string) {
    if (!activeRoadmap || aiLoading) return;
    setAiLoading(true);
    try {
      const list = await suggestRoadmapNodesWithAi(activeRoadmap.id, {
        parentNodeId,
        contextHint: hint,
      });
      setAiSuggestions(list);
    } catch (err) {
      toast.show({
        title: err instanceof Error ? err.message : t('Ошибка ИИ-подсказки'),
        tone: 'danger',
      });
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) {
    return <ScreenLoader />;
  }

  const aiEnabled = Boolean(activeRoadmap?.aiAssistEnabled);

  const inspectorEl =
    activeRoadmap && selectedNodeId ? (
      <NodeInspectorPanel
        key={`${activeRoadmap.id}:${selectedNodeId}`}
        roadmap={activeRoadmap}
        allNodes={nodes}
        selectedNodeId={selectedNodeId}
        colors={colors}
        aiLoading={aiLoading}
        aiSuggestions={aiSuggestions}
        onClose={() => setSelectedNodeId(null)}
        onUpdateRoadmap={handleUpdateRoadmap}
        onUpdateNode={handleUpdateNode}
        onDeleteNode={handleDeleteNode}
        onAddSuggestion={(parentId, title, nodeType) =>
          handleAddChild(parentId, title, 'ai', nodeType)
        }
        onRequestAiSuggestions={handleRequestAiSuggestions}
      />
    ) : null;

  return (
    <ContentFade>
      <View style={[styles.screen, isDesktop ? styles.screenDesktop : styles.screenMobile]}>
        {/* Minimalist Top Toolbar */}
        <View style={styles.toolbar}>
          <View style={styles.toolbarLeft}>
            {activeRoadmap ? (
              <View ref={mapMenuBtnRef} collapsable={false}>
                <RipplePressable
                  onPress={() => {
                    if (mapMenuOpen) {
                      setMapMenuOpen(false);
                      return;
                    }
                    measureAnchor(mapMenuBtnRef.current, (rect) => {
                      setMapMenuAnchor(rect);
                      setMapMenuOpen(true);
                    });
                  }}
                  style={StyleSheet.flatten([
                    styles.mapSwitcherBtn,
                    {
                      backgroundColor: mapMenuOpen ? colors.surfaceActive : colors.surface,
                      borderColor: mapMenuOpen ? colors.text : colors.line,
                    },
                  ])}>
                  <View style={[styles.dot, { backgroundColor: getDisplayTone(activeRoadmap.accentColor) }]} />
                  <Text style={[styles.mapSwitcherTitle, { color: colors.text }]} numberOfLines={1}>
                    {activeRoadmap.title}
                  </Text>
                  <AppIcon name="chevronDown" size="xs" color={colors.muted} />
                </RipplePressable>
              </View>
            ) : (
              <Text style={[styles.pageTitle, { color: colors.text }]}>{t('Карта пути')}</Text>
            )}

            {activeRoadmap && isDesktop ? (
              <View style={styles.progressInline}>
                <View style={[styles.miniTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.miniFill,
                      {
                        width: `${progressPct}%`,
                        backgroundColor: getDisplayTone(activeRoadmap.accentColor),
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.progressText, { color: colors.muted }]}>{t('пройдено {n}%', { n: progressPct })}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.toolbarRight}>
            {activeRoadmap ? (
              <>
                <RipplePressable
                  accessibilityLabel={t('Ориентация дерева')}
                  onPress={() =>
                    void handleUpdateRoadmap({
                      layoutDirection:
                        activeRoadmap.layoutDirection === 'vertical' ? 'horizontal' : 'vertical',
                    })
                  }
                  style={StyleSheet.flatten([
                    styles.iconToolBtn,
                    isDesktop ? styles.textToolBtn : null,
                    { backgroundColor: colors.surface, borderColor: colors.line },
                  ])}>
                  <AppIcon
                    name={activeRoadmap.layoutDirection === 'vertical' ? 'arrowDown' : 'arrowRight'}
                    size="xs"
                    color={colors.text}
                  />
                  {isDesktop ? (
                    <Text style={[styles.toolText, { color: colors.text }]}>
                      {activeRoadmap.layoutDirection === 'vertical' ? t('Сверху вниз') : t('Слева направо')}
                    </Text>
                  ) : null}
                </RipplePressable>

                {isDesktop ? (
                  <View
                    style={[
                      styles.zoomGroup,
                      { backgroundColor: colors.surface, borderColor: colors.line },
                    ]}>
                    <RipplePressable
                      onPress={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                      style={styles.zoomBtn}>
                      <AppIcon name="divider" size="xs" color={colors.muted} />
                    </RipplePressable>
                    <Pressable onPress={() => setZoom(1)}>
                      <Text style={[styles.zoomText, { color: colors.muted }]}>
                        {Math.round(zoom * 100)}%
                      </Text>
                    </Pressable>
                    <RipplePressable
                      onPress={() => setZoom((z) => Math.min(1.35, Number((z + 0.1).toFixed(2))))}
                      style={styles.zoomBtn}>
                      <AppIcon name="plus" size="xs" color={colors.muted} />
                    </RipplePressable>
                  </View>
                ) : null}

                {/* 1-click AI Assist ON/OFF toggle */}
                <RipplePressable
                  accessibilityLabel={
                    aiEnabled ? t('Отключить ИИ-помощник') : t('Включить ИИ-помощник')
                  }
                  onPress={() => {
                    const next = !aiEnabled;
                    void handleUpdateRoadmap({ aiAssistEnabled: next });
                    toast.show({
                      title: next ? t('ИИ-помощник включён') : t('ИИ-помощник выключен'),
                      tone: 'info',
                    });
                  }}
                  style={StyleSheet.flatten([
                    styles.iconToolBtn,
                    isDesktop ? styles.textToolBtn : null,
                    {
                      backgroundColor: aiEnabled
                        ? withAlpha(colors.modules.roadmap, 0.18)
                        : colors.surface,
                      borderColor: aiEnabled
                        ? withAlpha(colors.modules.roadmap, 0.55)
                        : colors.line,
                    },
                  ])}>
                  <AppIcon
                    name="sparkles"
                    size="xs"
                    color={aiEnabled ? colors.modules.roadmap : colors.muted}
                  />
                  {isDesktop ? (
                    <Text style={[styles.toolText, { color: aiEnabled ? colors.text : colors.muted }]}>
                      {aiEnabled ? t('ИИ включён') : t('ИИ выключен')}
                    </Text>
                  ) : null}
                </RipplePressable>
              </>
            ) : null}

            <RipplePressable
              onPress={() => setCreateOpen(true)}
              style={StyleSheet.flatten([
                styles.primaryBtn,
                { backgroundColor: colors.accent },
              ])}>
              <AppIcon name="plus" size="xs" color={colors.accentText} />
              {isDesktop ? (
                <Text style={[styles.primaryBtnText, { color: colors.accentText }]}>
                  {t('Цель')}
                </Text>
              ) : null}
            </RipplePressable>
          </View>
        </View>

        {/* Main Workspace: Interactive Diagram + Minimalist Collapsible Right Sidebar */}
        {!activeRoadmap ? (
          <ScrollView contentContainerStyle={styles.emptyWrap}>
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}>
              <View
                style={[
                  styles.emptyIcon,
                  {
                    backgroundColor: withAlpha(
                      colors.modules.roadmap,
                      0.18,
                    ),
                  },
                ]}>
                <AppIcon name="compass" size="lg" color={colors.modules.roadmap} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {t('Построй свою карту пути')}
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.muted }]}>
                {t('Наводи на узлы, добавляй ветки плюсом, отмечай выполненное кликом по кружку.')}
              </Text>
              <RipplePressable
                onPress={() => setCreateOpen(true)}
                style={StyleSheet.flatten([
                  styles.emptyCta,
                  { backgroundColor: colors.accent },
                ])}>
                <AppIcon name="plus" size="xs" color={colors.accentText} />
                <Text style={[styles.emptyCtaText, { color: colors.accentText }]}>
                  {t('Создать цель')}
                </Text>
              </RipplePressable>
            </View>
          </ScrollView>
        ) : (
          <View style={styles.workspaceBody}>
            <View
              style={[
                styles.canvasShell,
                { backgroundColor: colors.background, borderColor: colors.line },
              ]}>
              <RoadmapTreeCanvas
                roadmap={activeRoadmap}
                nodes={nodes}
                direction={activeRoadmap.layoutDirection}
                zoom={zoom}
                selectedNodeId={selectedNodeId}
                colors={colors}
                showAssistButton={aiEnabled}
                onSelectNode={(id) => {
                  setSelectedNodeId(id);
                  setAiSuggestions([]);
                }}
                onAddChild={(parentId, title) => handleAddChild(parentId, title)}
                onRenameNode={(nodeId, title) => handleUpdateNode(nodeId, { title })}
                onRenameRoot={(title) => handleUpdateRoadmap({ title })}
                onCycleNodeStatus={(node, nextStatus) =>
                  void handleUpdateNode(node.id, { status: nextStatus })
                }
                onToggleMilestone={(node) =>
                  void handleUpdateNode(node.id, {
                    nodeType: node.nodeType === 'milestone' ? 'step' : 'milestone',
                  })
                }
                onToggleCollapse={(node) =>
                  void handleUpdateNode(node.id, { collapsed: !node.collapsed })
                }
                onDeleteNode={(nodeId) => void handleDeleteNode(nodeId)}
                onOpenAssistForNode={(parentNodeId) => {
                  setSelectedNodeId(parentNodeId ?? ROOT_NODE_ID);
                  setAiSuggestions([]);
                }}
              />
            </View>

            {isDesktop && inspectorEl ? inspectorEl : null}
          </View>
        )}

        {/* Mobile Inspector Sheet */}
        {!isDesktop && inspectorEl ? (
          <Modal
            visible
            transparent
            animationType="slide"
            onRequestClose={() => setSelectedNodeId(null)}>
            <Pressable style={styles.mobileModalBg} onPress={() => setSelectedNodeId(null)}>
              <Pressable style={styles.mobileModalSheet} onPress={(e) => e.stopPropagation()}>
                {inspectorEl}
              </Pressable>
            </Pressable>
          </Modal>
        ) : null}

        {/* Roadmap Switcher Popover */}
        <AnchoredPopover
          visible={mapMenuOpen}
          anchor={mapMenuAnchor}
          width={260}
          estimatedHeight={240}
          align="left"
          colors={colors}
          onClose={() => setMapMenuOpen(false)}>
          <View style={styles.popoverBody}>
            {roadmaps.map((item) => {
              const active = item.id === activeId;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.popoverRow,
                    active ? { backgroundColor: colors.surfaceActive } : null,
                  ]}>
                  <RipplePressable
                    onPress={() => void handleSelectMap(item.id)}
                    style={styles.popoverSelect}>
                    <View style={[styles.dot, { backgroundColor: getDisplayTone(item.accentColor) }]} />
                    <Text style={[styles.popoverText, { color: colors.text }]} numberOfLines={1}>
                      {item.title}
                    </Text>
                  </RipplePressable>
                  <RipplePressable
                    onPress={() => void handleDeleteRoadmap(item.id)}
                    style={styles.popoverTrash}>
                    <AppIcon name="trash" size="xs" color={colors.muted} />
                  </RipplePressable>
                </View>
              );
            })}
            <View style={[styles.popoverDivider, { backgroundColor: colors.line }]} />
            <RipplePressable
              onPress={() => {
                setMapMenuOpen(false);
                setCreateOpen(true);
              }}
              style={styles.popoverAdd}>
              <AppIcon name="plus" size="xs" color={colors.text} />
              <Text style={[styles.popoverText, { color: colors.text }]}>{t('Новая цель')}</Text>
            </RipplePressable>
          </View>
        </AnchoredPopover>

        <CreateRoadmapModal
          visible={createOpen}
          colors={colors}
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreateRoadmap}
        />
      </View>
    </ContentFade>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  screenDesktop: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  screenMobile: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  mapSwitcherBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 260,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  mapSwitcherTitle: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  progressInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  miniTrack: {
    width: 64,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  miniFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
  },
  iconToolBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textToolBtn: { width: 'auto', flexDirection: 'row', gap: 7, paddingHorizontal: 11 },
  toolText: { fontSize: 13, fontWeight: '500' },
  zoomGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 34,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
    gap: 4,
  },
  zoomBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomText: {
    fontSize: 12,
    fontWeight: '500',
    minWidth: 34,
    textAlign: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  workspaceBody: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 0,
  },
  canvasShell: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  emptyWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  emptyCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyCta: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 8,
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: '600',
  },
  mobileModalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  mobileModalSheet: {
    height: '72%',
    width: '100%',
    alignItems: 'center',
  },
  popoverBody: {
    gap: 4,
  },
  popoverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingRight: 4,
  },
  popoverSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    minWidth: 0,
  },
  popoverText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  popoverTrash: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  popoverDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
  },
  popoverAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
  },
});
