import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

export type OmniboxIntent = 'word' | 'sentence';

function detectIntent(raw: string): OmniboxIntent {
  const clean = raw.trim();
  if (!clean) return 'word';
  if (clean.includes('\n')) return 'sentence';
  if (/[.!?。！？]/.test(clean) && clean.split(/\s+/).length >= 3) return 'sentence';
  const words = clean.split(/\s+/).filter(Boolean);
  return words.length >= 4 ? 'sentence' : 'word';
}

type Props = {
  colors: ThemeColors;
  languageName: string;
  busy: boolean;
  onSubmitWord: (term: string) => Promise<void> | void;
  onSubmitSentence: (text: string) => Promise<void> | void;
  onOpenManualWordModal: (initialTerm?: string) => void;
};

export function SmartLanguageOmnibox({
  colors,
  languageName,
  busy,
  onSubmitWord,
  onSubmitSentence,
  onOpenManualWordModal,
}: Props) {
  useLocale();

  const [value, setValue] = useState('');
  const [manualOverride, setManualOverride] = useState<OmniboxIntent | null>(null);

  const autoIntent = useMemo(() => detectIntent(value), [value]);
  const intent: OmniboxIntent = value.trim() ? (manualOverride ?? autoIntent) : 'word';
  const canSubmit = value.trim().length > 0 && !busy;

  async function handleSubmit() {
    const clean = value.trim();
    if (!clean || busy) return;
    const chosenIntent = intent;
    setValue('');
    setManualOverride(null);
    if (chosenIntent === 'sentence') {
      await onSubmitSentence(clean);
    } else {
      await onSubmitWord(clean);
    }
  }

  return (
    <View
      style={[
        styles.shell,
        {
          backgroundColor: colors.surface,
          borderColor: value.trim()
            ? withAlpha(colors.modules.language, 0.5)
            : colors.line,
        },
      ]}>
      <AppIcon
        name={intent === 'sentence' ? 'bookOpen' : 'sparkles'}
        size={15}
        color={value.trim() ? colors.modules.language : colors.muted}
      />

      <TextInput
        value={value}
        onChangeText={(next) => {
          setValue(next);
          if (!next.trim()) setManualOverride(null);
        }}
        onSubmitEditing={handleSubmit}
        placeholder={t('Слово или фраза на «{name}» или любом языке — ИИ переведёт и разберёт…', {
          name: languageName,
        })}
        placeholderTextColor={colors.muted}
        returnKeyType="go"
        style={[
          styles.input,
          { color: colors.text },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />

      {value.trim().length > 0 ? (
        <Pressable
          onPress={() =>
            setManualOverride(intent === 'word' ? 'sentence' : 'word')
          }
          style={({ hovered }: { hovered?: boolean }) => [
            styles.intentBadge,
            {
              backgroundColor: hovered
                ? colors.surfaceActive
                : withAlpha(colors.modules.language, colors.isDark ? 0.18 : 0.12),
            },
          ]}>
          <Text style={[styles.intentBadgeText, { color: colors.modules.language }]}>
            {intent === 'word' ? t('Слово') : t('Разбор текста')}
          </Text>
        </Pressable>
      ) : (
        <Pressable
          accessibilityLabel={t('Добавить вручную')}
          onPress={() => onOpenManualWordModal()}
          style={({ hovered }: { hovered?: boolean }) => [
            styles.manualBtn,
            hovered ? { backgroundColor: colors.surfaceSubtle } : null,
          ]}>
          <AppIcon name="plus" size={13} color={colors.muted} />
        </Pressable>
      )}

      <RipplePressable
        disabled={!canSubmit}
        onPress={handleSubmit}
        style={StyleSheet.flatten([
          styles.goBtn,
          {
            backgroundColor: canSubmit ? colors.accent : colors.surfaceSubtle,
          },
        ])}>
        {busy ? (
          <ActivityIndicator size="small" color={colors.accentText} />
        ) : (
          <Text
            style={[
              styles.goBtnText,
              { color: canSubmit ? colors.accentText : colors.muted },
            ]}>
            {intent === 'sentence' ? t('Разобрать') : t('Добавить')}
          </Text>
        )}
      </RipplePressable>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    paddingRight: 6,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 4,
    minWidth: 0,
  },
  intentBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  intentBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  manualBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  goBtn: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
