import { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { ROOT_NODE_ID } from '@/features/roadmap/tree-layout';
import {
  ROADMAP_COLORS,
  type RoadmapNodeRecord,
  type RoadmapNodeStatus,
  type RoadmapNodeType,
  type RoadmapRecord,
  type RoadmapSuggestion,
} from '@/features/roadmap/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type Props = {
  roadmap: RoadmapRecord;
  allNodes: RoadmapNodeRecord[];
  selectedNodeId: string;
  colors: ThemeColors;
  aiLoading: boolean;
  aiSuggestions: RoadmapSuggestion[];
  onClose: () => void;
  onUpdateRoadmap: (
    patch: Partial<{
      title: string;
      description: string;
      startValue: string;
      targetValue: string;
      currentValue: string;
      accentColor: string;
    }>,
  ) => Promise<void>;
  onUpdateNode: (
    nodeId: string,
    patch: Partial<{
      title: string;
      description: string;
      nodeType: RoadmapNodeType;
      status: RoadmapNodeStatus;
      color: string | null;
    }>,
  ) => Promise<void>;
  onDeleteNode: (nodeId: string) => Promise<void>;
  onAddSuggestion: (
    parentId: string | null,
    title: string,
    nodeType?: RoadmapNodeType,
  ) => Promise<void>;
  onRequestAiSuggestions: (parentNodeId: string | null, hint: string) => Promise<void>;
};

export function NodeInspectorPanel({
  roadmap,
  allNodes,
  selectedNodeId,
  colors,
  aiLoading,
  aiSuggestions,
  onClose,
  onUpdateRoadmap,
  onUpdateNode,
  onDeleteNode,
  onAddSuggestion,
  onRequestAiSuggestions,
}: Props) {
  useLocale();

  const isRoot = selectedNodeId === ROOT_NODE_ID;
  const node = isRoot ? null : allNodes.find((n) => n.id === selectedNodeId) ?? null;

  const [title, setTitle] = useState(isRoot ? roadmap.title : node?.title ?? '');
  const [description, setDescription] = useState(
    isRoot ? roadmap.description : node?.description ?? '',
  );
  const [startValue, setStartValue] = useState(roadmap.startValue);
  const [currentValue, setCurrentValue] = useState(roadmap.currentValue);
  const [targetValue, setTargetValue] = useState(roadmap.targetValue);
  const [aiHint, setAiHint] = useState('');
  const [titleHeight, setTitleHeight] = useState(() =>
    Math.max(28, Math.ceil((isRoot ? roadmap.title : node?.title ?? '').length / 26) * 24 + 6),
  );
  const [noteHeight, setNoteHeight] = useState(() =>
    Math.max(
      92,
      Math.ceil((isRoot ? roadmap.description : node?.description ?? '').length / 32) * 20 + 28,
    ),
  );

  if (!isRoot && !node) {
    return null;
  }

  async function saveText() {
    const clean = title.trim();
    if (!clean) return;
    if (isRoot) {
      await onUpdateRoadmap({
        title: clean,
        description: description.trim(),
        startValue: startValue.trim(),
        currentValue: currentValue.trim(),
        targetValue: targetValue.trim(),
      });
    } else if (node) {
      await onUpdateNode(node.id, {
        title: clean,
        description: description.trim(),
      });
    }
  }

  const isMilestone = node?.nodeType === 'milestone';
  const parentIdForAdd = isRoot ? null : node!.id;

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      {/* Compact Header */}
      <View style={[styles.header, { borderBottomColor: colors.line }]}>
        <Text style={[styles.headerTitle, { color: colors.muted }]}>
          {isRoot ? t('Цель') : isMilestone ? t('Веха') : t('Узел')}
        </Text>
        <View style={styles.headerActions}>
          {node ? (
            <RipplePressable
              accessibilityLabel={t('Удалить')}
              onPress={() => void onDeleteNode(node.id)}
              style={styles.iconBtn}>
              <AppIcon name="trash" size="xs" color={colors.danger} />
            </RipplePressable>
          ) : null}
          <RipplePressable onPress={onClose} style={styles.iconBtn}>
            <AppIcon name="close" size="xs" color={colors.muted} />
          </RipplePressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled">
        {/* Clean auto-growing title + full-height readable note */}
        <TextInput
          value={title}
          onChangeText={setTitle}
          onBlur={() => void saveText()}
          multiline
          scrollEnabled={false}
          onContentSizeChange={(e) => {
            const h = Math.ceil(e.nativeEvent.contentSize.height);
            if (h > 0) setTitleHeight(Math.max(28, h + 4));
          }}
          placeholder={t('Название…')}
          placeholderTextColor={colors.muted}
          style={[styles.titleInput, { color: colors.text, height: titleHeight }]}
        />

        <TextInput
          value={description}
          onChangeText={setDescription}
          onBlur={() => void saveText()}
          multiline
          scrollEnabled={false}
          onContentSizeChange={(e) => {
            const h = Math.ceil(e.nativeEvent.contentSize.height);
            if (h > 0) setNoteHeight(Math.max(92, h + 16));
          }}
          placeholder={t('Заметка…')}
          placeholderTextColor={colors.muted}
          style={[
            styles.noteInput,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.line,
              color: colors.text,
              height: noteHeight,
            },
          ]}
        />

        {/* Visual Status + Milestone row for regular nodes */}
        {node ? (
          <View style={styles.visualRow}>
            {(
              [
                { status: 'todo', icon: 'circle', color: colors.muted },
                { status: 'in_progress', icon: 'clock', color: colors.warning },
                { status: 'done', icon: 'check', color: colors.success },
              ] as const
            ).map((item) => {
              const active = node.status === item.status;
              return (
                <RipplePressable
                  key={item.status}
                  onPress={() => void onUpdateNode(node.id, { status: item.status })}
                  style={StyleSheet.flatten([
                    styles.stateTile,
                    {
                      backgroundColor: active
                        ? withAlpha(item.color, colors.isDark ? 0.22 : 0.14)
                        : colors.surfaceSubtle,
                      borderColor: active ? item.color : colors.line,
                    },
                  ])}>
                  <AppIcon name={item.icon} size={14} color={active ? item.color : colors.muted} />
                </RipplePressable>
              );
            })}

            <RipplePressable
              accessibilityLabel={t('Веха')}
              onPress={() =>
                void onUpdateNode(node.id, {
                  nodeType: isMilestone ? 'step' : 'milestone',
                })
              }
              style={StyleSheet.flatten([
                styles.stateTile,
                {
                  backgroundColor: isMilestone
                    ? withAlpha('#F59E0B', colors.isDark ? 0.24 : 0.16)
                    : colors.surfaceSubtle,
                  borderColor: isMilestone ? '#F59E0B' : colors.line,
                },
              ])}>
              <AppIcon name="star" size={14} color={isMilestone ? '#F59E0B' : colors.muted} />
            </RipplePressable>
          </View>
        ) : (
          /* Root Goal Metric Row */
          <View style={styles.metricsRow}>
            <TextInput
              value={startValue}
              onChangeText={setStartValue}
              onBlur={() => void saveText()}
              placeholder={t('Старт')}
              placeholderTextColor={colors.muted}
              style={[
                styles.metricInput,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
              ]}
            />
            <TextInput
              value={currentValue}
              onChangeText={setCurrentValue}
              onBlur={() => void saveText()}
              placeholder={t('Сейчас')}
              placeholderTextColor={colors.muted}
              style={[
                styles.metricInput,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
              ]}
            />
            <TextInput
              value={targetValue}
              onChangeText={setTargetValue}
              onBlur={() => void saveText()}
              placeholder={t('Цель')}
              placeholderTextColor={colors.muted}
              style={[
                styles.metricInput,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
              ]}
            />
          </View>
        )}

        {/* Single-row color dots */}
        <View style={styles.colorRow}>
          {ROADMAP_COLORS.map((hex) => {
            const active = isRoot ? roadmap.accentColor === hex : node?.color === hex;
            return (
              <Pressable
                key={hex}
                onPress={() => {
                  if (isRoot) {
                    void onUpdateRoadmap({ accentColor: hex });
                  } else if (node) {
                    void onUpdateNode(node.id, { color: active ? null : hex });
                  }
                }}
                style={[
                  styles.colorDot,
                  { backgroundColor: hex },
                  active ? { borderColor: colors.text, borderWidth: 2 } : null,
                ]}
              />
            );
          })}
        </View>

        {/* Compact AI Assist (only when enabled) */}
        {roadmap.aiAssistEnabled ? (
          <View style={[styles.assistBlock, { borderTopColor: colors.line }]}>
            <View style={styles.aiRow}>
              <TextInput
                value={aiHint}
                onChangeText={setAiHint}
                onSubmitEditing={() => void onRequestAiSuggestions(parentIdForAdd, aiHint)}
                placeholder={t('Что дальше? (ИИ)')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.aiInput,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
                ]}
              />
              <RipplePressable
                disabled={aiLoading}
                onPress={() => void onRequestAiSuggestions(parentIdForAdd, aiHint)}
                style={StyleSheet.flatten([
                  styles.aiBtn,
                  { backgroundColor: colors.accent },
                  aiLoading ? styles.disabled : null,
                ])}>
                {aiLoading ? (
                  <ActivityIndicator size="small" color={colors.accentText} />
                ) : (
                  <AppIcon name="sparkles" size="xs" color={colors.accentText} />
                )}
              </RipplePressable>
            </View>

            {aiSuggestions.map((s, idx) => (
              <View
                key={`${s.title}-${idx}`}
                style={[
                  styles.suggRow,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                ]}>
                <View style={styles.suggBody}>
                  <Text style={[styles.suggText, { color: colors.text }]}>{s.title}</Text>
                  {s.description ? (
                    <Text style={[styles.suggDesc, { color: colors.muted }]}>{s.description}</Text>
                  ) : null}
                </View>
                <RipplePressable
                  onPress={() => void onAddSuggestion(parentIdForAdd, s.title, s.nodeType)}
                  style={StyleSheet.flatten([
                    styles.suggPlus,
                    { backgroundColor: colors.surface, borderColor: colors.line },
                  ])}>
                  <AppIcon name="plus" size={11} color={colors.text} />
                </RipplePressable>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: 316,
    maxWidth: '100%',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  body: {
    padding: 14,
    gap: 13,
    paddingBottom: 24,
  },
  titleInput: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    paddingVertical: 2,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none', overflow: 'hidden', resize: 'none' } as object)
      : null),
  },
  noteInput: {
    minHeight: 92,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    lineHeight: 20,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none', overflow: 'hidden', resize: 'none' } as object)
      : null),
  },
  visualRow: {
    flexDirection: 'row',
    gap: 6,
  },
  stateTile: {
    flex: 1,
    height: 34,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  metricInput: {
    flex: 1,
    minWidth: 0,
    height: 32,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    fontSize: 12,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  assistBlock: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  aiRow: {
    flexDirection: 'row',
    gap: 6,
  },
  aiInput: {
    flex: 1,
    minWidth: 0,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 9,
    fontSize: 12.5,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  aiBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slugsRow: {
    flexDirection: 'row',
    gap: 5,
  },
  slugChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
  },
  slugText: {
    fontSize: 11,
    fontWeight: '600',
  },
  suggRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  suggBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  suggText: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
  },
  suggDesc: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  suggPlus: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
});
