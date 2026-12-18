import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiSettingsSection } from '@/components/ai-settings-section';
import { AppIcon } from '@/components/app-icon';
import { LanguagePicker } from '@/components/language-picker';
import { RipplePressable } from '@/components/ripple-pressable';
import { type WebDomDragEvent, WebDragBox } from '@/components/web-drag-box';
import { useAuth } from '@/features/auth/auth-context';
import {
  CONTROLLABLE_FEATURE_KEYS,
  type ControllableFeatureKey,
} from '@/features/auth/types';
import { FEATURES } from '@/features/registry';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type PresetDef = {
  id: string;
  label: string;
  keys: readonly ControllableFeatureKey[];
};

export const WORKSPACE_PAGE_PRESETS: readonly PresetDef[] = [
  {
    id: 'all',
    label: 'Все страницы',
    keys: CONTROLLABLE_FEATURE_KEYS,
  },
  {
    id: 'productivity',
    label: 'Продуктивность',
    keys: ['calendar', 'todos', 'habits', 'focus'],
  },
  {
    id: 'minimal',
    label: 'Минимализм',
    keys: ['todos', 'notes'],
  },
];

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function WorkspacePagesModal({ visible, onClose }: Props) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();
  const {
    allowedFeatures,
    pagePrefs,
    orderedControllableKeys,
    setMyPageEnabled,
    moveMyPage,
    reorderMyPage,
    applyMyPagePreset,
    resetMyPagePrefs,
  } = useAuth();

  const [draggingKey, setDraggingKey] = useState<ControllableFeatureKey | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    key: ControllableFeatureKey;
    position: 'before' | 'after';
  } | null>(null);

  if (!visible) {
    return null;
  }

  function handleRowDragOver(targetKey: ControllableFeatureKey, event: WebDomDragEvent) {
    if (!draggingKey || draggingKey === targetKey) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    const targetEl = event.currentTarget as HTMLElement | null;
    let position: 'before' | 'after' = 'before';
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const rect = targetEl.getBoundingClientRect();
      position = event.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
    }
    setDropTarget((prev) =>
      prev && prev.key === targetKey && prev.position === position
        ? prev
        : { key: targetKey, position },
    );
  }

  function handleRowDrop(targetKey: ControllableFeatureKey, event: WebDomDragEvent) {
    event.preventDefault();
    if (!draggingKey || draggingKey === targetKey) {
      setDraggingKey(null);
      setDropTarget(null);
      return;
    }
    const pos =
      dropTarget && dropTarget.key === targetKey ? dropTarget.position : 'before';
    const dragged = draggingKey;
    setDraggingKey(null);
    setDropTarget(null);
    void reorderMyPage(dragged, targetKey, pos);
  }

  const allowedKeys = orderedControllableKeys.filter((k) => allowedFeatures[k]);
  const enabledCount = allowedKeys.filter((k) => pagePrefs[k]?.enabled !== false).length;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View style={[styles.root, isDesktop ? styles.rootDesktop : styles.rootMobile]}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={FadeIn.duration(110)}
          style={[
            styles.card,
            isDesktop ? styles.cardDesktop : styles.cardMobile,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: isDesktop ? 16 : Math.max(insets.bottom, 16),
            },
          ]}>
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerTexts}>
              <Text style={[styles.title, { color: colors.text }]}>{t('Мои страницы')}</Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {t('Включи только нужные разделы · активно {on} из {total}', {
                  on: enabledCount,
                  total: allowedKeys.length,
                })}
              </Text>
            </View>
            <RipplePressable
              onPress={onClose}
              style={StyleSheet.flatten([
                styles.closeBtn,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
              <AppIcon name="close" size="xs" color={colors.muted} />
            </RipplePressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {/* Presets */}
            <View style={styles.presetsRow}>
              {WORKSPACE_PAGE_PRESETS.map((preset) => (
                <RipplePressable
                  key={preset.id}
                  onPress={() => applyMyPagePreset(preset.keys)}
                  style={StyleSheet.flatten([
                    styles.presetPill,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                  ])}>
                  <Text style={[styles.presetText, { color: colors.text }]}>{t(preset.label)}</Text>
                </RipplePressable>
              ))}
              <RipplePressable
                onPress={resetMyPagePrefs}
                style={StyleSheet.flatten([
                  styles.presetPill,
                  { backgroundColor: 'transparent', borderColor: colors.line },
                ])}>
                <Text style={[styles.presetText, { color: colors.muted }]}>{t('Сбросить')}</Text>
              </RipplePressable>
            </View>

            {/* Controllable Pages List */}
            <View style={[styles.listCard, { borderColor: colors.line }]}>
              {allowedKeys.map((key, idx) => {
                const feature = FEATURES.find((f) => f.key === key);
                if (!feature) return null;
                const enabled = pagePrefs[key]?.enabled !== false;
                const modColor = colors.modules[feature.key];

                const isDragged = draggingKey === key;
                const showBefore = dropTarget?.key === key && dropTarget.position === 'before';
                const showAfter = dropTarget?.key === key && dropTarget.position === 'after';

                return (
                  <WebDragBox
                    key={key}
                    draggable
                    onDragStart={(e) => {
                      if (e.dataTransfer) {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', key);
                      }
                      setDraggingKey(key);
                    }}
                    onDragOver={(e) => handleRowDragOver(key, e)}
                    onDragLeave={() => {
                      setDropTarget((prev) => (prev?.key === key ? null : prev));
                    }}
                    onDrop={(e) => handleRowDrop(key, e)}
                    onDragEnd={() => {
                      setDraggingKey(null);
                      setDropTarget(null);
                    }}
                    style={[
                      styles.row,
                      idx > 0
                        ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }
                        : null,
                      isDragged ? styles.rowDragging : null,
                      Platform.OS === 'web' ? ({ cursor: 'grab' } as object) : null,
                    ]}>
                    {showBefore ? (
                      <View
                        pointerEvents="none"
                        style={[
                          styles.dropLine,
                          styles.dropLineTop,
                          { backgroundColor: colors.dropIndicator },
                        ]}
                      />
                    ) : null}
                    {Platform.OS === 'web' ? (
                      <View style={styles.gripHandle}>
                        <AppIcon name="grip" size={14} color={colors.muted} />
                      </View>
                    ) : null}
                    <View
                      style={[
                        styles.iconBox,
                        {
                          backgroundColor: enabled
                            ? withAlpha(modColor, colors.isDark ? 0.16 : 0.12)
                            : colors.surfaceSubtle,
                          opacity: enabled ? 1 : 0.5,
                        },
                      ]}>
                      <AppIcon
                        name={feature.icon}
                        size="sm"
                        color={enabled ? modColor : colors.muted}
                      />
                    </View>

                    <View style={styles.rowTexts}>
                      <Text
                        style={[
                          styles.rowTitle,
                          { color: colors.text, opacity: enabled ? 1 : 0.55 },
                        ]}>
                        {t(feature.title)}
                      </Text>
                      <Text
                        style={[styles.rowDesc, { color: colors.muted }]}
                        numberOfLines={1}>
                        {t(feature.description)}
                      </Text>
                    </View>

                    <View style={styles.orderControls}>
                      <RipplePressable
                        disabled={idx === 0}
                        accessibilityLabel={t('Выше')}
                        onPress={() => moveMyPage(key, -1)}
                        style={StyleSheet.flatten([
                          styles.orderBtn,
                          { backgroundColor: colors.surfaceSubtle },
                          idx === 0 ? styles.disabled : null,
                        ])}>
                        <AppIcon name="arrowUp" size={11} color={colors.muted} />
                      </RipplePressable>
                      <RipplePressable
                        disabled={idx === allowedKeys.length - 1}
                        accessibilityLabel={t('Ниже')}
                        onPress={() => moveMyPage(key, 1)}
                        style={StyleSheet.flatten([
                          styles.orderBtn,
                          { backgroundColor: colors.surfaceSubtle },
                          idx === allowedKeys.length - 1 ? styles.disabled : null,
                        ])}>
                        <AppIcon name="arrowDown" size={11} color={colors.muted} />
                      </RipplePressable>
                    </View>

                    <Switch
                      value={enabled}
                      onValueChange={(val) => setMyPageEnabled(key, val)}
                      trackColor={{ false: colors.line, true: colors.success }}
                    />
                    {showAfter ? (
                      <View
                        pointerEvents="none"
                        style={[
                          styles.dropLine,
                          styles.dropLineBottom,
                          { backgroundColor: colors.dropIndicator },
                        ]}
                      />
                    ) : null}
                  </WebDragBox>
                );
              })}
            </View>

            <Text style={[styles.hint, { color: colors.muted }]}>{t('Скрытые страницы не удаляют данные — их можно вернуть в любой момент. Порядок применяется к сайдбару и мобильной панели.')}</Text>

            <View style={[styles.languageSection, { borderTopColor: colors.line }]}>
              <Text style={[styles.languageSectionTitle, { color: colors.muted }]}>
                {t('Язык интерфейса')}
              </Text>
              <LanguagePicker />
            </View>

            <AiSettingsSection />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  rootDesktop: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  rootMobile: {
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 12, 16, 0.52)',
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardDesktop: {
    width: '100%',
    maxWidth: 490,
    maxHeight: '85%',
    borderRadius: 18,
  },
  cardMobile: {
    width: '100%',
    maxHeight: '86%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerTexts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
    gap: 12,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  rowDragging: {
    opacity: 0.42,
  },
  gripHandle: {
    opacity: 0.5,
  },
  dropLine: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 2,
    borderRadius: 2,
    zIndex: 10,
  },
  dropLineTop: {
    top: 0,
  },
  dropLineBottom: {
    bottom: 0,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowTexts: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  rowTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  rowDesc: {
    fontSize: 11,
  },
  orderControls: {
    flexDirection: 'row',
    gap: 4,
  },
  orderBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.3,
  },
  hint: {
    fontSize: 11,
    lineHeight: 16,
  },
  languageSection: {
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  languageSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
  },
});
