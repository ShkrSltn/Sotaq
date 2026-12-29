import { type ComponentRef, type ReactNode, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { MenuList, MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { useToast } from '@/components/toast-context';
import {
  EditableText,
  IconButton,
  StatusPicker,
  TextButton,
} from '@/features/language/components/language-ui';
import type { LanguageStore, WordPatch } from '@/features/language/language-store';
import { daysUntil, formatDays } from '@/features/language/review';
import { isWordDueForReview, type VocabWordRecord } from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport } from '@/theme/colors';

export function reviewLabel(word: VocabWordRecord): string {
  if (word.status === 'new' && !word.lastReviewedAt) return t('новое');
  if (isWordDueForReview(word)) return t('сегодня');
  if (!word.nextReviewAt) return '';
  const days = daysUntil(word.nextReviewAt);
  return days <= 0 ? t('сегодня') : t('через {time}', { time: formatDays(days) });
}

export function WordPanel({
  store,
  langId,
  languageCode,
  word,
  canMove,
  onMove,
  onBack,
  onDeleted,
}: {
  store: LanguageStore;
  langId: string;
  languageCode: string;
  word: VocabWordRecord;
  /** The list is in the user's own order. */
  canMove: boolean;
  onMove: (delta: -1 | 1) => void;
  onBack?: () => void;
  onDeleted: () => void;
}) {
  useLocale();
  const colors = useThemeColors();
  const toast = useToast();
  const { isDesktop } = useViewport();
  const { speak, speakingId } = useSpeech();
  const menuRef = useRef<ComponentRef<typeof View>>(null);
  const [menu, setMenu] = useState<AnchorRect | null>(null);
  const [generating, setGenerating] = useState(false);
  const [adding, setAdding] = useState(false);

  const review = word.status === 'new' && !word.lastReviewedAt ? '' : reviewLabel(word);

  const save = (patch: WordPatch) => void store.updateWord(langId, word.id, patch);

  const run = (action: () => void) => () => {
    setMenu(null);
    setTimeout(action, 0);
  };

  const remove = () => {
    void store.deleteWord(langId, word.id);
    const step = store.lastStep();
    onDeleted();
    toast.show({
      title: t('Слово удалено'),
      tone: 'undo',
      action: { label: t('Вернуть'), onPress: () => void store.undo(step) },
    });
  };

  const generate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      await store.generateExamples(langId, word);
    } catch (error) {
      toast.show({
        title: t('Примеры не получились'),
        description: error instanceof Error ? error.message : undefined,
        tone: 'warning',
      });
    }
    setGenerating(false);
  };

  return (
    <View testID="word-panel" style={styles.fill}>
      <View style={[styles.bar, isDesktop ? null : styles.barMobile]}>
        {onBack ? <IconButton icon="arrowLeft" label={t('Назад')} onPress={onBack} /> : null}
        <View style={styles.fill} />
        <IconButton
          icon="volume"
          label={t('Озвучить')}
          active={speakingId === word.id}
          onPress={() => speak(word.id, word.term, languageCode)}
        />
        <View ref={menuRef} collapsable={false}>
          <IconButton
            icon="more"
            label={t('Действия со словом')}
            onPress={() => measureAnchor(menuRef.current, setMenu)}
          />
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, isDesktop ? null : styles.contentMobile]}>
        <EditableText
          label={t('Слово')}
          value={word.term}
          placeholder={t('Слово')}
          required
          style={styles.term}
          onSave={(term) => save({ term: term.slice(0, 200) })}
        />
        <View style={styles.fields}>
          <Field label={t('Перевод')}>
            <EditableText
              label={t('Перевод')}
              value={word.translation}
              placeholder={t('Добавить перевод')}
              style={[styles.value, styles.translation]}
              onSave={(translation) => save({ translation })}
            />
          </Field>
          <Field label={t('Произношение')}>
            <EditableText
              label={t('Произношение')}
              value={word.reading}
              placeholder={t('Добавить транскрипцию')}
              style={styles.value}
              onSave={(reading) => save({ reading })}
            />
          </Field>
          <Field label={t('Часть речи')}>
            <EditableText
              label={t('Часть речи')}
              value={word.partOfSpeech}
              placeholder={t('Указать часть речи')}
              style={styles.value}
              onSave={(partOfSpeech) => save({ partOfSpeech })}
            />
          </Field>
          <Field label={t('Статус')} tall={!isDesktop}>
            <View style={styles.status}>
              <StatusPicker status={word.status} onChange={(status) => save({ status })} />
            </View>
          </Field>
          {review ? (
            <Field label={t('Повторить')}>
              <Text style={[styles.value, styles.plain, { color: colors.text }]}>{review}</Text>
            </Field>
          ) : null}
          <Field label={t('Пояснение')}>
            <EditableText
              label={t('Пояснение')}
              value={word.explanation}
              placeholder={t('Добавить пояснение')}
              style={styles.value}
              onSave={(explanation) => save({ explanation })}
            />
          </Field>
        </View>

        <View style={styles.examples}>
          <Text style={[styles.heading, { color: colors.text }]}>{t('Примеры')}</Text>
          {word.examples.map((example) => (
            <Example
              key={example.id}
              sentence={example.sentence}
              translation={example.translation}
              speaking={speakingId === example.id}
              onSpeak={() => speak(example.id, example.sentence, languageCode)}
              onDelete={() => void store.deleteExample(langId, word.id, example.id)}
            />
          ))}
          {adding ? (
            <ExampleForm
              onClose={() => setAdding(false)}
              onSave={(sentence, translation) =>
                store.addExamples(langId, word.id, [{ sentence, translation }], 'manual')
              }
            />
          ) : (
            <View style={styles.exampleActions}>
              <TextButton
                icon="sparkles"
                label={generating ? t('Придумываю…') : t('Придумать примеры')}
                onPress={() => void generate()}
              />
              <TextButton icon="plus" label={t('Свой пример')} onPress={() => setAdding(true)} />
            </View>
          )}
        </View>
      </ScrollView>

      {menu ? (
        <MenuSurface anchor={menu} height={canMove ? 120 : 50} onClose={() => setMenu(null)}>
          <MenuList
            items={[
              ...(canMove
                ? ([
                    { key: 'up', label: t('Выше в списке'), icon: 'arrowUp', onPress: run(() => onMove(-1)) },
                    { key: 'down', label: t('Ниже в списке'), icon: 'arrowDown', onPress: run(() => onMove(1)) },
                  ] as const)
                : []),
              { key: 'delete', label: t('Удалить слово'), icon: 'trash', danger: true, onPress: run(remove) },
            ]}
          />
        </MenuSurface>
      ) : null}
    </View>
  );
}

/** A value never stands without its name. */
function Field({
  label,
  tall = false,
  children,
}: {
  label: string;
  /** The value is a row of large buttons. */
  tall?: boolean;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <View style={[styles.fieldRow, tall ? styles.fieldRowTall : null]}>
      <Text style={[styles.fieldLabel, { color: colors.muted }]}>{label}</Text>
      <View style={styles.fill}>{children}</View>
    </View>
  );
}

function Example({
  sentence,
  translation,
  speaking,
  onSpeak,
  onDelete,
}: {
  sentence: string;
  translation: string;
  speaking: boolean;
  onSpeak: () => void;
  onDelete: () => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View
      {...(isDesktop
        ? { onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) }
        : null)}
      style={styles.example}>
      <View style={styles.fill}>
        <Text selectable style={[styles.sentence, { color: colors.text }]}>
          {sentence}
        </Text>
        {translation ? (
          <Text selectable style={[styles.sentenceTranslation, { color: colors.muted }]}>
            {translation}
          </Text>
        ) : null}
      </View>
      <View
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.exampleSide, isDesktop && !hovered && !focused && !speaking ? styles.hidden : null]}>
        <IconButton icon="volume" label={t('Озвучить')} active={speaking} onPress={onSpeak} />
        <IconButton icon="close" label={t('Удалить пример')} onPress={onDelete} />
      </View>
    </View>
  );
}

function ExampleForm({
  onSave,
  onClose,
}: {
  onSave: (sentence: string, translation: string) => Promise<void>;
  onClose: () => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const [sentence, setSentence] = useState('');
  const [translation, setTranslation] = useState('');
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle');

  const submit = async () => {
    if (!sentence.trim() || state === 'saving') return;
    setState('saving');
    try {
      await onSave(sentence.trim(), translation.trim());
      onClose();
    } catch {
      setState('failed');
    }
  };
  const fieldStyle = [
    styles.field,
    isDesktop ? null : styles.fieldMobile,
    { color: colors.text, backgroundColor: colors.surfaceSubtle },
  ];

  return (
    <View style={styles.form}>
      <TextInput
        autoFocus
        aria-label={t('Пример')}
        value={sentence}
        onChangeText={setSentence}
        onSubmitEditing={() => void submit()}
        placeholder={t('Пример')}
        placeholderTextColor={colors.muted}
        style={fieldStyle}
      />
      <TextInput
        aria-label={t('Перевод примера')}
        value={translation}
        onChangeText={setTranslation}
        onSubmitEditing={() => void submit()}
        placeholder={t('Перевод')}
        placeholderTextColor={colors.muted}
        style={fieldStyle}
      />
      {state === 'failed' ? (
        <Text style={[styles.small, { color: colors.danger }]}>
          {t('Не удалось сохранить. Попробуйте ещё раз')}
        </Text>
      ) : null}
      <View style={styles.exampleActions}>
        <TextButton primary label={t('Сохранить')} onPress={() => void submit()} />
        <TextButton label={t('Отмена')} onPress={onClose} />
      </View>
    </View>
  );
}

/** The phone keeps the review button within reach of the thumb. */
export function ReviewBar({
  label,
  primary,
  onPress,
}: {
  label: string;
  primary: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const color = primary ? colors.accentText : colors.text;
  return (
    <View style={[styles.reviewBar, { borderColor: colors.line }]}>
      <Pressable
        role="button"
        onPress={onPress}
        style={[styles.reviewButton, { backgroundColor: primary ? colors.accent : colors.surfaceSubtle }]}>
        <AppIcon name="study" size={18} color={color} />
        <Text style={[styles.reviewText, { color }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 0, minWidth: 0 },
  bar: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 12 },
  barMobile: { paddingHorizontal: 4 },
  content: { width: '100%', maxWidth: 640, paddingHorizontal: 32, paddingBottom: 48 },
  contentMobile: { paddingHorizontal: 20 },
  term: { fontSize: 26, lineHeight: 34, fontWeight: '600' },
  fields: { marginTop: 16, gap: 4 },
  fieldRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 20 },
  fieldRowTall: { alignItems: 'center' },
  fieldLabel: { width: 104, fontSize: 13, lineHeight: 22, paddingVertical: 5 },
  value: { fontSize: 15, lineHeight: 22, paddingVertical: 5 },
  plain: { fontSize: 14 },
  heading: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 18 },
  translation: { fontWeight: '600' },
  status: { minHeight: 32, justifyContent: 'center', marginLeft: -8 },
  examples: { marginTop: 28, gap: 14 },
  example: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  exampleSide: { flexDirection: 'row' },
  hidden: { opacity: 0 },
  sentence: { fontSize: 15, lineHeight: 24 },
  sentenceTranslation: { fontSize: 14, lineHeight: 20 },
  exampleActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  form: { gap: 8 },
  field: { height: 38, borderRadius: 8, paddingHorizontal: 12, fontSize: 14 },
  fieldMobile: { height: 46, fontSize: 16 },
  reviewBar: { padding: 10, borderTopWidth: StyleSheet.hairlineWidth },
  reviewButton: { height: 48, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  reviewText: { fontSize: 15, fontWeight: '600' },
});
