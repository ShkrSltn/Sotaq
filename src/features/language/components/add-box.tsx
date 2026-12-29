import { type ComponentRef, type RefObject, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import type { AddKind, LanguageStore, PendingAdd } from '@/features/language/language-store';
import { TextButton, webOnly } from '@/features/language/components/language-ui';
import { t, useLocale } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

/** The longest term the server takes. */
const MAX_WORD = 200;

function detectKind(text: string, place: 'words' | 'read'): AddKind {
  const clean = text.trim();
  if (clean.length > MAX_WORD || clean.includes('\n')) return 'text';
  const count = clean.split(/\s+/).length;
  if (place === 'read') return count > 1 ? 'text' : 'word';
  return count >= 4 || (count >= 3 && /[.!?。！？]/.test(clean)) ? 'text' : 'word';
}

export function AddBox({
  store,
  langId,
  place,
  inputRef,
  manual = false,
  onManualDone,
}: {
  store: LanguageStore;
  langId: string;
  place: 'words' | 'read';
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
  /** The word is saved as typed, without the AI. */
  manual?: boolean;
  onManualDone?: () => void;
}) {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<AddKind | null>(null);
  const [focused, setFocused] = useState(false);

  const clean = text.trim();
  const tooLong = clean.length > MAX_WORD;
  const kind = tooLong ? 'text' : (chosen ?? detectKind(text, place));

  const submit = () => {
    if (!clean) return;
    if (manual) {
      if (tooLong) return;
      void store.addManual(langId, clean);
      onManualDone?.();
    } else {
      store.add(langId, kind, clean);
    }
    setText('');
    setChosen(null);
  };

  const placeholder = manual
    ? t('Новое слово без перевода')
    : place === 'read'
      ? t('Вставьте текст, чтобы разобрать')
      : t('Добавить слово или фразу');

  return (
    <View
      style={[
        styles.box,
        isDesktop ? null : styles.boxMobile,
        { backgroundColor: colors.surface, borderColor: focused ? colors.accent : colors.line },
      ]}>
      <View style={[styles.lead, isDesktop ? null : styles.leadMobile]}>
        <AppIcon name="plus" size={16} color={focused ? colors.accent : colors.muted} />
      </View>
      <TextInput
        ref={inputRef}
        multiline
        aria-label={placeholder}
        value={text}
        onChangeText={setText}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          if (manual && !clean) onManualDone?.();
        }}
        onKeyPress={(event) => {
          if (Platform.OS !== 'web') return;
          const native = event.nativeEvent as unknown as KeyboardEvent;
          if (native.isComposing) return;
          if (native.key === 'Enter' && !native.shiftKey) {
            event.preventDefault();
            submit();
          } else if (native.key === 'Escape') {
            (event.target as unknown as HTMLElement).blur();
          }
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          isDesktop ? null : styles.inputMobile,
          { color: colors.text },
          webOnly({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' }),
        ]}
      />
      {clean ? (
        <View style={styles.side}>
          {manual ? null : (
            <Pressable
              role="button"
              aria-label={
                kind === 'word'
                  ? t('Добавить как слово. Нажмите, чтобы разобрать как текст')
                  : t('Разобрать как текст. Нажмите, чтобы добавить как слово')
              }
              disabled={tooLong}
              onPress={() => setChosen(kind === 'word' ? 'text' : 'word')}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.kind,
                isDesktop ? null : styles.touch,
                hovered && !tooLong ? { backgroundColor: colors.surfaceActive } : null,
              ]}>
              <Text style={[styles.kindText, { color: colors.muted }]}>
                {kind === 'word' ? t('Слово') : t('Разбор текста')}
              </Text>
              {tooLong ? null : <AppIcon name="turnInto" size={13} color={colors.muted} />}
            </Pressable>
          )}
          <Pressable
            role="button"
            aria-label={t('Добавить')}
            onPress={submit}
            style={[
              styles.submit,
              isDesktop ? null : styles.touch,
              { backgroundColor: colors.accent },
            ]}>
            <AppIcon name="arrowUp" size={16} color={colors.accentText} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/** What is still being translated, and what could not be. */
export function PendingList({ store, items }: { store: LanguageStore; items: PendingAdd[] }) {
  useLocale();
  const colors = useThemeColors();
  if (items.length === 0) return null;
  return (
    <View role="status" style={styles.pendingList}>
      {items.map((item) => (
        <View
          key={item.id}
          style={[styles.pending, item.error === null ? null : { backgroundColor: colors.surface }]}>
          <View style={styles.pendingTop}>
            <Text numberOfLines={item.error === null ? 1 : 3} style={[styles.pendingText, { color: colors.text }]}>
              {item.text}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.pendingState, { color: item.error === null ? colors.muted : colors.danger }]}>
              {item.error !== null
                ? t('Не получилось')
                : item.kind === 'word'
                  ? t('Перевожу…')
                  : t('Разбираю…')}
            </Text>
          </View>
          {item.error !== null ? (
            <>
              {item.error ? (
                <Text style={[styles.pendingError, { color: colors.muted }]}>{item.error}</Text>
              ) : null}
              <View style={styles.pendingActions}>
                <TextButton label={t('Повторить')} onPress={() => store.retryAdd(item.id)} />
                <TextButton
                  label={t('Сохранить без перевода')}
                  onPress={() => void store.saveAddAsIs(item.id)}
                />
                <TextButton label={t('Убрать')} onPress={() => store.dropAdd(item.id)} />
              </View>
            </>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 42,
    gap: 8,
    paddingLeft: 12,
    paddingRight: 5,
  },
  boxMobile: { minHeight: 48, paddingRight: 2 },
  input: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20, paddingVertical: 10, maxHeight: 180, borderWidth: 0 },
  inputMobile: { fontSize: 16, lineHeight: 22, paddingVertical: 12 },
  /** Stays at the first line while the text grows. */
  lead: { height: 40, alignSelf: 'flex-start', justifyContent: 'center' },
  leadMobile: { height: 46 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5 },
  kind: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, borderRadius: 6 },
  kindText: { fontSize: 13 },
  submit: { width: 30, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  touch: { minWidth: 44, height: 44, justifyContent: 'center' },
  pendingList: { gap: 4 },
  pending: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, gap: 8 },
  pendingTop: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  pendingText: { flex: 1, fontSize: 14, fontWeight: '500' },
  pendingState: { fontSize: 13 },
  pendingError: { fontSize: 13, lineHeight: 18 },
  pendingActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
