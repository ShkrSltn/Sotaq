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
import { RipplePressable } from '@/components/ripple-pressable';
import { ROADMAP_COLORS, type RoadmapLayoutDirection } from '@/features/roadmap/types';
import { t, useLocale } from '@/i18n';
import type { ThemeColors } from '@/theme/colors';
import { AppSwitch } from '@/components/app-switch';
import { getDisplayTone } from '@/theme/tones';

type StartMode = 'blank' | 'ai';

type Props = {
  visible: boolean;
  colors: ThemeColors;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    description: string;
    startValue: string;
    targetValue: string;
    accentColor: string;
    layoutDirection: RoadmapLayoutDirection;
    aiAssistEnabled: boolean;
    aiGoalPrompt?: string;
  }) => Promise<void>;
};

export function CreateRoadmapModal({ visible, colors, onClose, onCreate }: Props) {
  useLocale();

  const [mode, setMode] = useState<StartMode>('blank');
  const [title, setTitle] = useState('');
  const [startValue, setStartValue] = useState('');
  const [targetValue, setTargetValue] = useState('');
  const [accentColor, setAccentColor] = useState<string>(ROADMAP_COLORS[0]);
  const [aiAssistEnabled, setAiAssistEnabled] = useState(true);
  const [aiGoalPrompt, setAiGoalPrompt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const cleanTitle = title.trim();
    if (!cleanTitle || submitting) return;

    setSubmitting(true);
    try {
      await onCreate({
        title: cleanTitle,
        description: '',
        startValue: startValue.trim(),
        targetValue: targetValue.trim(),
        accentColor,
        layoutDirection: 'vertical',
        aiAssistEnabled: mode === 'ai' ? true : aiAssistEnabled,
        aiGoalPrompt: mode === 'ai' ? aiGoalPrompt.trim() || cleanTitle : undefined,
      });
      setTitle('');
      setStartValue('');
      setTargetValue('');
      setAiGoalPrompt('');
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
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t('Новая цель')}</Text>
            <RipplePressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size="xs" color={colors.muted} />
            </RipplePressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {/* Start Mode: Manual or AI */}
            <View
              style={[
                styles.modeBar,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ]}>
              {(
                [
                  { key: 'blank', label: t('Вручную') },
                  { key: 'ai', label: t('Сгенерировать с ИИ') },
                ] as const
              ).map((item) => {
                const active = mode === item.key;
                return (
                  <RipplePressable
                    key={item.key}
                    onPress={() => setMode(item.key)}
                    style={StyleSheet.flatten([
                      styles.modeBtn,
                      active ? { backgroundColor: colors.surface } : null,
                    ])}>
                    <Text style={[styles.modeText, { color: active ? colors.text : colors.muted }]}>
                      {item.label}
                    </Text>
                  </RipplePressable>
                );
              })}
            </View>

            <View style={styles.section}>
              <Text style={[styles.label, { color: colors.muted }]}>{t('Название цели')}</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={t('Например: новый навык, проект или личная цель')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
                ]}
              />

              <View style={styles.row}>
                <View style={styles.half}>
                  <Text style={[styles.label, { color: colors.muted }]}>{t('Старт')}</Text>
                  <TextInput
                    value={startValue}
                    onChangeText={setStartValue}
                    placeholder={t('Начало')}
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.input,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
                    ]}
                  />
                </View>
                <View style={styles.half}>
                  <Text style={[styles.label, { color: colors.muted }]}>{t('Цель')}</Text>
                  <TextInput
                    value={targetValue}
                    onChangeText={setTargetValue}
                    placeholder={t('Результат')}
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.input,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
                    ]}
                  />
                </View>
              </View>

              {mode === 'ai' ? (
                <>
                  <Text style={[styles.label, { color: colors.muted }]}>
                    {t('Контекст для ИИ')}
                  </Text>
                  <TextInput
                    value={aiGoalPrompt}
                    onChangeText={setAiGoalPrompt}
                    multiline
                    placeholder={t(
                      'Опишите вашу текущую точку, сроки и ограничения, чтобы ИИ построил стартовое дерево…',
                    )}
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.textarea,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line, color: colors.text },
                    ]}
                  />
                </>
              ) : null}

              <View style={styles.colorRow}>
                {ROADMAP_COLORS.map((hex) => (
                  <Pressable
                    key={hex}
                    onPress={() => setAccentColor(hex)}
                    style={[
                      styles.colorDot,
                      { backgroundColor: getDisplayTone(hex) },
                      accentColor === hex ? { borderColor: colors.text, borderWidth: 2 } : null,
                    ]}
                  />
                ))}
              </View>
            </View>

            {/* AI Assist Toggle */}
            <View
              style={[
                styles.toggleBox,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ]}>
              <View style={styles.toggleText}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>
                  {t('ИИ-помощник (OpenAI)')}
                </Text>
                <Text style={[styles.toggleDesc, { color: colors.muted }]}>
                  {t('Подсказки следующих шагов для любого узла')}
                </Text>
              </View>
              <AppSwitch
                value={mode === 'ai' ? true : aiAssistEnabled}
                onValueChange={setAiAssistEnabled}
              />
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            <RipplePressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={[styles.cancelText, { color: colors.muted }]}>{t('Отмена')}</Text>
            </RipplePressable>
            <RipplePressable
              disabled={submitting || !title.trim()}
              onPress={() => void handleSubmit()}
              style={StyleSheet.flatten([
                styles.createBtn,
                { backgroundColor: colors.accent },
                submitting || !title.trim() ? styles.disabled : null,
              ])}>
              {submitting ? (
                <ActivityIndicator size="small" color={colors.accentText} />
              ) : (
                <Text style={[styles.createText, { color: colors.accentText }]}>
                  {mode === 'ai' ? t('Создать с ИИ') : t('Создать')}
                </Text>
              )}
            </RipplePressable>
          </View>
        </Pressable>
      </Pressable>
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
    maxHeight: '85%',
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
    gap: 14,
  },
  modeBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  section: {
    gap: 10,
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
    minHeight: 72,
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
    gap: 8,
  },
  half: {
    flex: 1,
    gap: 6,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 9,
    paddingTop: 2,
  },
  colorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  toggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  toggleDesc: {
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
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
  createBtn: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.45,
  },
});
