import { type ComponentRef, useEffect, useRef, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MenuList, MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import {
  IconButton,
  isTyping,
  readChoice,
  saveChoice,
  TextButton,
  webOnly,
} from '@/features/language/components/language-ui';
import type { LanguageStore } from '@/features/language/language-store';
import { computeReview, formatDays, isToday } from '@/features/language/review';
import { reviewLabel } from '@/features/language/components/word-panel';
import {
  isWordDueForReview,
  type LanguageRecord,
  type ReviewRating,
  type VocabWordRecord,
} from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

const MODES = ['flip', 'listening', 'cloze', 'typing'] as const;
const DECKS = ['due', 'learning', 'all'] as const;
type Mode = (typeof MODES)[number];
type Deck = (typeof DECKS)[number];

const MODE_LABELS: Record<Mode, string> = {
  flip: 'Карточки',
  listening: 'На слух',
  cloze: 'Слово в предложении',
  typing: 'Набор слова',
};
const DECK_LABELS: Record<Deck, string> = {
  due: 'Пора повторить',
  learning: 'Всё, что учу',
  all: 'Весь словарь',
};
const RATINGS: readonly { key: ReviewRating; label: string }[] = [
  { key: 'again', label: 'Не помню' },
  { key: 'good', label: 'Помню' },
  { key: 'easy', label: 'Легко' },
];

function normalizeAnswer(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'«»()]/g, '')
    .replace(/\s+/g, ' ');
}

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

type Verdict = 'exact' | 'close' | 'wrong';

function checkAnswer(answer: string, term: string): Verdict {
  const expected = normalizeAnswer(term);
  const distance = editDistance(normalizeAnswer(answer), expected);
  if (distance === 0) return 'exact';
  return distance === 1 && expected.length >= 4 ? 'close' : 'wrong';
}

/** The sentence with the word cut out, or null when the word is not in it. */
function maskTerm(sentence: string, term: string): string | null {
  const clean = term.trim();
  const stem = clean.slice(0, Math.max(4, clean.length - 2));
  for (const [text, tail] of [
    [clean, ''],
    [stem.length >= 4 ? stem : '', '[\\p{L}]*'],
  ]) {
    if (!text) continue;
    const pattern = new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + tail, 'giu');
    const masked = sentence.replace(pattern, '_____');
    if (masked !== sentence) return masked;
  }
  return null;
}

/** Four options in an order that stays the same for a word. */
function buildChoices(current: VocabWordRecord, words: VocabWordRecord[]): VocabWordRecord[] {
  const rank = (word: VocabWordRecord) => {
    let hash = 7;
    for (const char of current.id + word.id) hash = (hash * 31 + char.charCodeAt(0)) % 1_000_003;
    return hash;
  };
  const others = words
    .filter((word) => word.id !== current.id)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 3);
  return [current, ...others].sort((a, b) => rank(a) % 97 - rank(b) % 97 || rank(a) - rank(b));
}

function buildQueue(words: VocabWordRecord[], deck: Deck): string[] {
  return words
    .filter((word) =>
      deck === 'all' ? true : deck === 'learning' ? word.status !== 'known' : isWordDueForReview(word),
    )
    .map((word) => word.id);
}

export function StudyScreen({
  store,
  language,
  words,
  onClose,
}: {
  store: LanguageStore;
  language: LanguageRecord;
  words: VocabWordRecord[];
  onClose: () => void;
}) {
  useLocale();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { isDesktop } = useViewport();
  const { speak, stop, speakingId } = useSpeech();
  const menuRef = useRef<ComponentRef<typeof View>>(null);
  const answerRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [mode, setMode] = useState<Mode>(() => readChoice('sotaq_lang_study_mode', MODES));
  const [deck, setDeck] = useState<Deck>(() => {
    const saved = readChoice('sotaq_lang_study_deck', DECKS);
    return saved === 'due' && !words.some((word) => isWordDueForReview(word)) ? 'all' : saved;
  });
  const [autoSpeak, setAutoSpeak] = useState(
    () => readChoice('sotaq_lang_study_sound', ['on', 'off'] as const) === 'on',
  );
  const [queue, setQueue] = useState(() => buildQueue(words, deck));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState({ total: 0, remembered: 0 });
  const [revealed, setRevealed] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [menu, setMenu] = useState<AnchorRect | null>(null);

  const word = words.find((item) => item.id === queue[index]);
  const finished = index >= queue.length;
  const example = word?.examples
    .map((item) => ({ ...item, masked: maskTerm(item.sentence, word.term) }))
    .find((item) => item.masked);
  // Without a sentence the word is typed from its translation
  const task: Mode = mode === 'cloze' && !example ? 'typing' : mode;
  const verdict = revealed && answer.trim() && word ? checkAnswer(answer, word.term) : null;

  const reset = () => {
    setRevealed(false);
    setChoice(null);
    setAnswer('');
  };
  const start = (nextDeck: Deck) => {
    stop();
    setDeck(nextDeck);
    setQueue(buildQueue(words, nextDeck));
    setIndex(0);
    setResults({ total: 0, remembered: 0 });
    reset();
  };
  const close = () => {
    stop();
    onClose();
  };
  const reveal = () => {
    if (!word || revealed) return;
    setRevealed(true);
    if (task !== 'flip' && task !== 'listening') speak(word.id, word.term, language.code);
  };
  const rate = (rating: ReviewRating) => {
    if (!word || !revealed) return;
    store.rate(language.id, word.id, rating);
    setResults({
      total: results.total + 1,
      remembered: results.remembered + (rating === 'again' ? 0 : 1),
    });
    if (rating === 'again') setQueue([...queue, word.id]);
    setIndex(index + 1);
    reset();
  };

  // A deleted word is skipped
  if (!finished && !word) setQueue(queue.filter((id) => id !== queue[index]));

  const wordId = word?.id;
  const term = word?.term;
  const speakOnShow = task === 'listening' || (task === 'flip' && autoSpeak);
  useEffect(() => {
    if (!wordId || !term || !speakOnShow) return;
    const timer = setTimeout(() => speak(wordId, term, language.code), 120);
    return () => clearTimeout(timer);
  }, [wordId, term, index, speakOnShow, language.code, speak]);

  const typing = !revealed && (task === 'typing' || task === 'cloze');
  useEffect(() => {
    if (typing) answerRef.current?.focus();
    // After the answer the field is gone and the keys rate the card
    else if (Platform.OS === 'web') (document.activeElement as HTMLElement | null)?.blur();
  }, [typing, index]);

  const choices = task === 'listening' && word ? buildChoices(word, words) : [];
  const pick = (id: string) => {
    setChoice(id);
    setRevealed(true);
  };

  const onKey = (event: KeyboardEvent) => {
    if (menu || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
    if (event.code === 'KeyR' && word) speak(word.id, word.term, language.code);
    else if (finished) return;
    else if (revealed && digit >= 0 && digit < 3) rate(RATINGS[digit].key);
    else if (!revealed && digit >= 0 && choices[digit]) pick(choices[digit].id);
    else if (event.code === 'Space') {
      if (revealed) rate('good');
      else reveal();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const latestOnKey = useRef(onKey);
  useEffect(() => {
    latestOnKey.current = onKey;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listener = (event: KeyboardEvent) => latestOnKey.current(event);
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);

  const run = (action: () => void) => () => {
    setMenu(null);
    setTimeout(action, 0);
  };

  const card = word ? (
    <View style={styles.card}>
      {task === 'flip' ? (
        <Term word={word} />
      ) : task === 'listening' ? (
        <>
          <Pressable
            role="button"
            aria-label={t('Послушать ещё раз')}
            onPress={() => speak(word.id, word.term, language.code)}
            style={[styles.listen, { backgroundColor: withAlpha(colors.accent, 0.16) }]}>
            <AppIcon name="volume" size={30} color={colors.accent} />
          </Pressable>
          <View style={styles.choices}>
            {choices.map((item, position) => {
              const right = item.id === word.id;
              const wrong = revealed && choice === item.id && !right;
              return (
                <Pressable
                  key={item.id}
                  role="button"
                  disabled={revealed}
                  onPress={() => pick(item.id)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.choice,
                    {
                      backgroundColor:
                        revealed && right
                          ? colors.successBg
                          : wrong
                            ? colors.dangerBg
                            : hovered && !revealed
                              ? colors.surfaceActive
                              : colors.surface,
                    },
                  ]}>
                  <Text style={[styles.choiceText, { color: colors.text }]}>{item.term}</Text>
                  {isDesktop && !revealed ? (
                    <Text style={[styles.key, { color: colors.muted }]}>{position + 1}</Text>
                  ) : revealed && right ? (
                    <AppIcon name="check" size={16} color={colors.success} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      ) : (
        <>
          {task === 'cloze' && example ? (
            <Text style={[styles.sentence, { color: colors.text }]}>
              {revealed ? example.sentence : example.masked}
            </Text>
          ) : null}
          <Text
            style={[
              task === 'cloze' ? styles.hint : styles.translation,
              { color: task === 'cloze' ? colors.muted : colors.text },
            ]}>
            {(task === 'cloze' && example?.translation) || word.translation || t('Перевода нет')}
          </Text>
          {revealed ? null : (
            <TextInput
              ref={answerRef}
              aria-label={t('Ваш ответ')}
              value={answer}
              onChangeText={setAnswer}
              onSubmitEditing={reveal}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t('Напишите слово')}
              placeholderTextColor={colors.muted}
              style={[
                styles.answer,
                { color: colors.text, backgroundColor: colors.surface },
                webOnly({ outlineStyle: 'none' }),
              ]}
            />
          )}
        </>
      )}

      {revealed ? (
        <View style={styles.revealed}>
          {verdict ? (
            <Text
              style={[
                styles.verdict,
                {
                  color:
                    verdict === 'exact'
                      ? colors.success
                      : verdict === 'close'
                        ? colors.warning
                        : colors.danger,
                },
              ]}>
              {verdict === 'exact'
                ? t('Верно')
                : verdict === 'close'
                  ? t('Почти: проверьте одну букву')
                  : t('Ваш ответ: {answer}', { answer: answer.trim() })}
            </Text>
          ) : null}
          {task === 'typing' || task === 'cloze' ? <Term word={word} /> : null}
          {task !== 'typing' ? (
            <Text style={[styles.translation, { color: colors.text }]}>
              {word.translation || t('Перевода нет')}
            </Text>
          ) : null}
          {task !== 'cloze' && word.examples[0] ? (
            <View>
              <Text style={[styles.hint, { color: colors.muted }]}>{word.examples[0].sentence}</Text>
              <Text style={[styles.hint, { color: colors.muted }]}>{word.examples[0].translation}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  ) : null;

  const upcoming = words
    .filter((item) => item.nextReviewAt && !isWordDueForReview(item))
    .sort((a, b) => (a.nextReviewAt ?? '').localeCompare(b.nextReviewAt ?? ''))[0];
  const today = words.filter((item) => isToday(item.lastReviewedAt)).length;

  return (
    <Modal visible animationType="none" onRequestClose={close}>
      <View
        style={[
          styles.root,
          { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}>
        <View style={styles.bar}>
          <IconButton icon="close" label={t('Закончить тренировку')} onPress={close} />
          <View
            role="progressbar"
            aria-label={t('Пройдено карточек')}
            aria-valuenow={Math.min(index, queue.length)}
            aria-valuemax={queue.length}
            style={[styles.track, { backgroundColor: colors.surfaceSubtle }]}>
            <View
              style={[
                styles.progress,
                {
                  backgroundColor: colors.accent,
                  width: `${queue.length ? Math.round((index / queue.length) * 100) : 0}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.count, { color: colors.muted }]}>
            {Math.min(index + 1, queue.length)} / {queue.length}
          </Text>
          {word ? (
            <IconButton
              icon="volume"
              label={t('Озвучить')}
              active={speakingId === word.id}
              onPress={() => speak(word.id, word.term, language.code)}
            />
          ) : null}
          <View ref={menuRef} collapsable={false}>
            <IconButton
              icon="more"
              label={t('Настройки тренировки')}
              onPress={() => measureAnchor(menuRef.current, setMenu)}
            />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.stage} keyboardShouldPersistTaps="handled">
          {finished ? (
            <View style={styles.done}>
              <Text style={[styles.doneTitle, { color: colors.text }]}>
                {queue.length === 0 ? t('Здесь пока нечего повторять') : t('На этом всё')}
              </Text>
              {results.total > 0 ? (
                <Text style={[styles.doneText, { color: colors.muted }]}>
                  {t('Карточек: {total}. Вспомнили: {remembered}. Слов за сегодня: {today}', {
                    ...results,
                    today,
                  })}
                </Text>
              ) : null}
              {upcoming ? (
                <Text style={[styles.doneText, { color: colors.muted }]}>
                  {t('Следующее повторение: {when}', { when: reviewLabel(upcoming) })}
                </Text>
              ) : null}
              <View style={styles.doneActions}>
                {deck !== 'all' && words.length > 0 ? (
                  <TextButton label={t('Весь словарь')} onPress={() => start('all')} />
                ) : null}
                <TextButton primary label={t('Готово')} onPress={close} />
              </View>
            </View>
          ) : (
            card
          )}
        </ScrollView>

        {word ? (
          <View style={styles.footer}>
            {revealed ? (
              RATINGS.map((rating) => {
                const { intervalDays } = computeReview(word, rating.key);
                const tone =
                  rating.key === 'again'
                    ? colors.danger
                    : rating.key === 'easy'
                      ? colors.success
                      : colors.text;
                return (
                  <Pressable
                    key={rating.key}
                    role="button"
                    onPress={() => rate(rating.key)}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.rating,
                      { backgroundColor: hovered ? colors.surfaceActive : colors.surface },
                    ]}>
                    <Text style={[styles.ratingLabel, { color: tone }]}>{t(rating.label)}</Text>
                    <Text style={[styles.ratingTime, { color: colors.muted }]}>
                      {intervalDays === 0 ? t('ещё раз') : formatDays(intervalDays)}
                    </Text>
                  </Pressable>
                );
              })
            ) : task === 'listening' ? null : (
              <Pressable
                role="button"
                onPress={reveal}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.rating,
                  { backgroundColor: hovered ? colors.surfaceActive : colors.surface },
                ]}>
                <Text style={[styles.ratingLabel, { color: colors.text }]}>
                  {typing && answer.trim() ? t('Проверить') : t('Показать ответ')}
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}
        {isDesktop && word ? (
          <Text style={[styles.keys, { color: colors.muted }]}>
            {revealed
              ? t('1, 2, 3: оценить · Пробел: помню · R: послушать')
              : typing
                ? t('Enter: проверить')
                : task === 'listening'
                  ? t('1–4: выбрать · R: послушать')
                  : t('Пробел: показать · R: послушать')}
          </Text>
        ) : (
          <View style={styles.keysGap} />
        )}
      </View>

      {menu ? (
        <MenuSurface anchor={menu} height={300} onClose={() => setMenu(null)}>
          <MenuList
            items={[
              ...MODES.map((key) => ({
                key,
                label: t(MODE_LABELS[key]),
                icon: ({ flip: 'study', listening: 'volume', cloze: 'quote', typing: 'edit' } as const)[key],
                checked: mode === key,
                onPress: run(() => {
                  saveChoice('sotaq_lang_study_mode', key);
                  setMode(key);
                  reset();
                }),
              })),
              ...DECKS.map((key) => ({
                key,
                label: t(DECK_LABELS[key]),
                icon: ({ due: 'clock', learning: 'brain', all: 'list' } as const)[key],
                checked: deck === key,
                onPress: run(() => {
                  saveChoice('sotaq_lang_study_deck', key);
                  start(key);
                }),
              })),
              {
                key: 'sound',
                label: t('Озвучивать сразу'),
                icon: autoSpeak ? 'volume' : 'volumeOff',
                checked: autoSpeak,
                onPress: run(() => {
                  saveChoice('sotaq_lang_study_sound', autoSpeak ? 'off' : 'on');
                  setAutoSpeak(!autoSpeak);
                }),
              },
            ]}
          />
        </MenuSurface>
      ) : null}
    </Modal>
  );
}

function Term({ word }: { word: VocabWordRecord }) {
  const colors = useThemeColors();
  return (
    <View style={styles.termBlock}>
      <Text style={[styles.term, { color: colors.text }]}>{word.term}</Text>
      {word.reading ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{word.reading}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  progress: { height: 4, borderRadius: 2 },
  count: { fontSize: 13, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'right' },
  stage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 560, alignItems: 'center', gap: 20 },
  termBlock: { alignItems: 'center', gap: 6 },
  term: { fontSize: 40, lineHeight: 50, fontWeight: '600', textAlign: 'center' },
  sentence: { fontSize: 24, lineHeight: 36, textAlign: 'center' },
  translation: { fontSize: 22, lineHeight: 30, textAlign: 'center' },
  hint: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  revealed: { alignItems: 'center', gap: 14, width: '100%' },
  verdict: { fontSize: 15, fontWeight: '500', textAlign: 'center' },
  listen: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  choices: { width: '100%', maxWidth: 420, gap: 8 },
  choice: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, borderRadius: 10 },
  choiceText: { flexShrink: 1, fontSize: 16, fontWeight: '500' },
  key: { fontSize: 13 },
  answer: { width: '100%', maxWidth: 420, height: 52, borderRadius: 10, borderWidth: 0, paddingHorizontal: 16, fontSize: 18, textAlign: 'center' },
  footer: { width: '100%', maxWidth: 560, minHeight: 60, marginHorizontal: 'auto', flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  rating: { flex: 1, height: 60, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  ratingLabel: { fontSize: 15, fontWeight: '600' },
  ratingTime: { fontSize: 13 },
  keys: { height: 56, paddingTop: 16, fontSize: 13, textAlign: 'center' },
  keysGap: { height: 16 },
  done: { alignItems: 'center', gap: 8 },
  doneTitle: { fontSize: 24, fontWeight: '600', textAlign: 'center' },
  doneText: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  doneActions: { flexDirection: 'row', gap: 8, marginTop: 16 },
});
