import { useCallback, useEffect, useMemo, useState } from 'react';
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
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  isWordDueForReview,
  type LanguageRecord,
  type ReviewRating,
  VOCAB_STATUS_META,
  type VocabWordRecord,
} from '@/features/language/types';
import { t, tStored, useLocale } from '@/i18n';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

type StudyDeckMode = 'due' | 'learning' | 'all';
type PracticeMode = 'flip' | 'listening' | 'cloze' | 'typing';

const PRACTICE_MODES: readonly { key: PracticeMode; label: string }[] = [
  { key: 'flip', label: 'Карточки' },
  { key: 'listening', label: 'Аудирование' },
  { key: 'cloze', label: 'Контекст' },
  { key: 'typing', label: 'Набор' },
];

function normalizeAnswer(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'«»()]/g, '')
    .replace(/\s+/g, ' ');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function maskTermInSentence(sentence: string, term: string): string {
  const escaped = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return sentence;
  const re = new RegExp(escaped, 'gi');
  if (re.test(sentence)) {
    return sentence.replace(re, '______');
  }
  // Fallback: mask first stem match (first 4+ chars)
  const stem = term.trim().slice(0, Math.max(4, term.trim().length - 2));
  if (stem.length >= 4) {
    const stemEsc = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stemRe = new RegExp(`\\b${stemEsc}\\w*`, 'gi');
    if (stemRe.test(sentence)) {
      return sentence.replace(stemRe, '______');
    }
  }
  return sentence;
}

function buildListeningChoices(
  current: VocabWordRecord,
  allWords: VocabWordRecord[],
): VocabWordRecord[] {
  const others = allWords.filter((w) => w.id !== current.id);
  // Deterministic pseudo-shuffle seeded by current.id so options don't jump on re-render
  const seed = current.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const sorted = [...others].sort((a, b) => {
    const ha = (a.id.charCodeAt(0) * 31 + seed) % 97;
    const hb = (b.id.charCodeAt(0) * 31 + seed) % 97;
    return ha - hb;
  });
  const picks = [current, ...sorted.slice(0, 3)];
  return picks.sort((a, b) => {
    const ha = (a.term.charCodeAt(0) * 17 + seed) % 89;
    const hb = (b.term.charCodeAt(0) * 17 + seed) % 89;
    return ha - hb;
  });
}

type Props = {
  visible: boolean;
  language: LanguageRecord;
  words: VocabWordRecord[];
  onClose: () => void;
  onRateWord: (
    word: VocabWordRecord,
    rating: ReviewRating,
  ) => Promise<{ nextStatus: VocabWordRecord['status']; nextIntervalDays: number }>;
};

export function FlashcardStudyModal(props: Props) {
  if (!props.visible) {
    return null;
  }
  return <FlashcardStudyModalContent key={props.language.id} {...props} />;
}

function FlashcardStudyModalContent({
  language,
  words,
  onClose,
  onRateWord,
}: Props) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();
  const { speakingId, speak, stop } = useSpeech();

  const buildQueue = useCallback(
    (mode: StudyDeckMode): string[] => {
      let filtered: VocabWordRecord[];
      if (mode === 'due') {
        filtered = words.filter((w) => isWordDueForReview(w));
      } else if (mode === 'learning') {
        filtered = words.filter((w) => w.status !== 'known');
      } else {
        filtered = words;
      }
      return filtered.map((w) => w.id);
    },
    [words],
  );

  const initialDeck: StudyDeckMode = useMemo(() => {
    if (words.some((w) => isWordDueForReview(w))) return 'due';
    if (words.some((w) => w.status !== 'known')) return 'learning';
    return 'all';
  }, [words]);

  const [deckMode, setDeckMode] = useState<StudyDeckMode>(initialDeck);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('flip');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [queue, setQueue] = useState<string[]>(() => buildQueue(initialDeck));
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);

  // Mode-specific interactive states
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [typedResult, setTypedResult] = useState<'exact' | 'close' | 'wrong' | null>(null);

  // Session summary stats
  const [reviewedCount, setReviewedCount] = useState(0);
  const [rememberedCount, setRememberedCount] = useState(0);

  const wordMap = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const currentId = queue[index] ?? null;
  const currentWord = currentId ? (wordMap.get(currentId) ?? null) : null;
  const isFinished = queue.length > 0 && index >= queue.length;

  const resetCardInteraction = useCallback(() => {
    setRevealed(false);
    setSelectedChoiceId(null);
    setTypedAnswer('');
    setTypedResult(null);
  }, []);

  const switchDeck = useCallback(
    (nextDeck: StudyDeckMode) => {
      stop();
      setDeckMode(nextDeck);
      setQueue(buildQueue(nextDeck));
      setIndex(0);
      setReviewedCount(0);
      setRememberedCount(0);
      resetCardInteraction();
    },
    [buildQueue, resetCardInteraction, stop],
  );

  const switchPracticeMode = useCallback(
    (nextMode: PracticeMode) => {
      setPracticeMode(nextMode);
      resetCardInteraction();
    },
    [resetCardInteraction],
  );

  // Auto-speak word on card change in Flip (when autoSpeak on) and always in Listening
  useEffect(() => {
    if (!currentWord || isFinished) return;
    if (practiceMode === 'listening' || (practiceMode === 'flip' && autoSpeak)) {
      const timer = setTimeout(() => {
        speak(`study-${currentWord.id}`, currentWord.term, language.code);
      }, 120);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [currentWord, isFinished, practiceMode, autoSpeak, language.code, speak]);

  const handleRate = useCallback(
    async (rating: ReviewRating) => {
      if (!currentWord || ratingBusy) return;
      setRatingBusy(true);
      try {
        await onRateWord(currentWord, rating);
        setReviewedCount((c) => c + 1);
        if (rating !== 'again') {
          setRememberedCount((c) => c + 1);
        } else {
          // Re-queue "again" words once at the end of session
          setQueue((prev) => [...prev, currentWord.id]);
        }
        setIndex((i) => i + 1);
        resetCardInteraction();
      } finally {
        setRatingBusy(false);
      }
    },
    [currentWord, onRateWord, ratingBusy, resetCardInteraction],
  );

  const handleCheckTyped = useCallback(() => {
    if (!currentWord || !typedAnswer.trim()) return;
    const expected = normalizeAnswer(currentWord.term);
    const actual = normalizeAnswer(typedAnswer);
    const dist = levenshtein(expected, actual);
    if (dist === 0) {
      setTypedResult('exact');
    } else if (dist <= 1 && expected.length >= 4) {
      setTypedResult('close');
    } else {
      setTypedResult('wrong');
    }
    setRevealed(true);
    speak(`study-check-${currentWord.id}`, currentWord.term, language.code);
  }, [currentWord, language.code, speak, typedAnswer]);

  // Keyboard shortcuts on Web (Space = reveal, 1/2/3 = rate, R = replay audio)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !currentWord || isFinished) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (inInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!revealed) setRevealed(true);
      } else if (e.key === '1' && revealed) {
        e.preventDefault();
        void handleRate('again');
      } else if (e.key === '2' && revealed) {
        e.preventDefault();
        void handleRate('good');
      } else if (e.key === '3' && revealed) {
        e.preventDefault();
        void handleRate('easy');
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        speak(`study-${currentWord.id}`, currentWord.term, language.code);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentWord, handleRate, isFinished, language.code, revealed, speak]);

  const listeningChoices = useMemo(
    () => (currentWord ? buildListeningChoices(currentWord, words) : []),
    [currentWord, words],
  );

  const primaryExample = currentWord?.examples[0] ?? null;
  const progressPct =
    queue.length > 0 ? Math.min(100, Math.round((Math.min(index, queue.length) / queue.length) * 100)) : 0;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            stop();
            onClose();
          }}
        />

        <Animated.View
          entering={FadeIn.duration(130)}
          style={[
            styles.sheet,
            isDesktop ? styles.sheetDesktop : styles.sheetMobile,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: isDesktop ? 20 : Math.max(insets.bottom, 18),
            },
          ]}>
          {/* Top Progress Bar */}
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPct}%`, backgroundColor: colors.modules.language },
              ]}
            />
          </View>

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerLeft}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {tStored(language.name)}
              </Text>
              <Text style={[styles.headerCount, { color: colors.muted }]}>
                {queue.length > 0 ? `${Math.min(index + 1, queue.length)} / ${queue.length}` : '0'}
              </Text>
            </View>

            <View style={styles.headerRight}>
              <Pressable
                accessibilityLabel={t('Авто-озвучка')}
                onPress={() => setAutoSpeak((v) => !v)}
                style={[
                  styles.iconBtn,
                  {
                    backgroundColor: autoSpeak
                      ? withAlpha(colors.modules.language, 0.16)
                      : colors.surfaceSubtle,
                  },
                ]}>
                <AppIcon
                  name={autoSpeak ? 'volume' : 'volumeOff'}
                  size={14}
                  color={autoSpeak ? colors.modules.language : colors.muted}
                />
              </Pressable>

              <Pressable
                accessibilityLabel={t('Закрыть')}
                onPress={() => {
                  stop();
                  onClose();
                }}
                style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}>
                <AppIcon name="close" size="sm" color={colors.muted} />
              </Pressable>
            </View>
          </View>

          {/* 4-Mode Switcher + Deck Filter */}
          <View style={styles.controlsStrip}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeRow}>
              {PRACTICE_MODES.map((m) => {
                const active = practiceMode === m.key;
                return (
                  <Pressable
                    key={m.key}
                    onPress={() => switchPracticeMode(m.key)}
                    style={[
                      styles.modePill,
                      {
                        backgroundColor: active ? colors.accent : colors.surfaceSubtle,
                        borderColor: active ? colors.accent : colors.line,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.modePillText,
                        { color: active ? colors.accentText : colors.text },
                      ]}>
                      {t(m.label)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.deckRow}>
              {(
                [
                  { key: 'due', label: t('К повтору') },
                  { key: 'learning', label: t('Учу') },
                  { key: 'all', label: t('Все') },
                ] as const
              ).map((d) => {
                const active = deckMode === d.key;
                return (
                  <Pressable
                    key={d.key}
                    onPress={() => switchDeck(d.key)}
                    style={styles.deckBtn}>
                    <Text
                      style={[
                        styles.deckText,
                        { color: active ? colors.modules.language : colors.muted },
                      ]}>
                      {d.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Main Study Stage */}
          <ScrollView
            style={styles.stageScroll}
            contentContainerStyle={styles.stageContent}
            keyboardShouldPersistTaps="handled">
            {queue.length === 0 ? (
              <View style={styles.centerState}>
                <AppIcon name="checkCircle" size={32} color={colors.success} />
                <Text style={[styles.stateTitle, { color: colors.text }]}>
                  {t('На сегодня всё повторено')}
                </Text>
                <Text style={[styles.stateSub, { color: colors.muted }]}>
                  {t('Переключите набор на «Все», чтобы потренировать весь словарь')}
                </Text>
              </View>
            ) : isFinished ? (
              <View style={styles.centerState}>
                <AppIcon name="checkCircle" size={36} color={colors.success} />
                <Text style={[styles.stateTitle, { color: colors.text }]}>
                  {t('Тренировка завершена!')}
                </Text>
                <Text style={[styles.stateSub, { color: colors.muted }]}>
                  {t('Пройдено: {reviewed} · Запомнено: {percent}%', {
                    reviewed: reviewedCount,
                    percent:
                      reviewedCount > 0 ? Math.round((rememberedCount / reviewedCount) * 100) : 100,
                  })}
                </Text>
                <RipplePressable
                  onPress={() => switchDeck(deckMode)}
                  style={StyleSheet.flatten([
                    styles.primaryActionBtn,
                    { backgroundColor: colors.accent, marginTop: 8 },
                  ])}>
                  <Text style={[styles.primaryActionText, { color: colors.accentText }]}>
                    {t('Повторить ещё раз')}
                  </Text>
                </RipplePressable>
              </View>
            ) : currentWord ? (
              <View style={styles.cardWrap}>
                {/* Status dot + Audio controls */}
                <View style={styles.cardMetaRow}>
                  <View style={styles.statusTag}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: VOCAB_STATUS_META[currentWord.status].dotColor },
                      ]}
                    />
                    <Text style={[styles.statusTagText, { color: colors.muted }]}>
                      {t(VOCAB_STATUS_META[currentWord.status].label)}
                    </Text>
                  </View>

                  <View style={styles.audioRow}>
                    <Pressable
                      onPress={() =>
                        speak(`study-${currentWord.id}`, currentWord.term, language.code, 1.0)
                      }
                      style={[
                        styles.audioPill,
                        {
                          backgroundColor:
                            speakingId === `study-${currentWord.id}`
                              ? colors.modules.language
                              : colors.surfaceSubtle,
                        },
                      ]}>
                      <AppIcon
                        name="volume"
                        size={13}
                        color={
                          speakingId === `study-${currentWord.id}` ? '#FFFFFF' : colors.text
                        }
                      />
                      <Text
                        style={[
                          styles.audioPillText,
                          {
                            color:
                              speakingId === `study-${currentWord.id}` ? '#FFFFFF' : colors.text,
                          },
                        ]}>
                        {t('Озвучить')}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        speak(`slow-${currentWord.id}`, currentWord.term, language.code, 0.72)
                      }
                      style={[styles.audioPill, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.audioPillText, { color: colors.muted }]}>0.75×</Text>
                    </Pressable>
                  </View>
                </View>

                {/* MODE 1: FLIP */}
                {practiceMode === 'flip' ? (
                  <Pressable
                    onPress={() => setRevealed((v) => !v)}
                    style={[
                      styles.flashCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <Text style={[styles.termBig, { color: colors.text }]}>
                      {currentWord.term}
                    </Text>
                    {currentWord.reading ? (
                      <Text style={[styles.readingText, { color: colors.muted }]}>
                        {currentWord.reading}
                      </Text>
                    ) : null}

                    {revealed ? (
                      <View style={[styles.revealBlock, { borderTopColor: colors.line }]}>
                        <Text style={[styles.translationBig, { color: colors.text }]}>
                          {currentWord.translation || '—'}
                        </Text>
                        {primaryExample ? (
                          <Text style={[styles.exampleText, { color: colors.muted }]}>
                            {primaryExample.sentence}
                          </Text>
                        ) : null}
                      </View>
                    ) : (
                      <Text style={[styles.tapHint, { color: colors.muted }]}>
                        {t('Нажмите или Space, чтобы показать перевод')}
                      </Text>
                    )}
                  </Pressable>
                ) : null}

                {/* MODE 2: LISTENING (TTS + 4 Choices) */}
                {practiceMode === 'listening' ? (
                  <View
                    style={[
                      styles.flashCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <Pressable
                      onPress={() =>
                        speak(`study-${currentWord.id}`, currentWord.term, language.code, 1.0)
                      }
                      style={[
                        styles.bigListenBtn,
                        { backgroundColor: withAlpha(colors.modules.language, 0.16) },
                      ]}>
                      <AppIcon name="volume" size={28} color={colors.modules.language} />
                    </Pressable>
                    <Text style={[styles.tapHint, { color: colors.muted }]}>
                      {t('Прослушайте и выберите правильное слово')}
                    </Text>

                    <View style={styles.choicesGrid}>
                      {listeningChoices.map((choice) => {
                        const isPicked = selectedChoiceId === choice.id;
                        const isRight = choice.id === currentWord.id;
                        const showResult = selectedChoiceId !== null || revealed;
                        const borderColor = showResult
                          ? isRight
                            ? colors.success
                            : isPicked
                              ? colors.danger
                              : colors.line
                          : colors.line;
                        const bgColor = showResult
                          ? isRight
                            ? colors.successBg
                            : isPicked
                              ? colors.dangerBg
                              : colors.surface
                          : colors.surface;

                        return (
                          <Pressable
                            key={choice.id}
                            disabled={showResult}
                            onPress={() => {
                              setSelectedChoiceId(choice.id);
                              setRevealed(true);
                            }}
                            style={[styles.choiceBtn, { backgroundColor: bgColor, borderColor }]}>
                            <Text style={[styles.choiceTerm, { color: colors.text }]}>
                              {choice.term}
                            </Text>
                            {showResult ? (
                              <Text
                                style={[styles.choiceTrans, { color: colors.muted }]}
                                numberOfLines={1}>
                                {choice.translation}
                              </Text>
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {/* MODE 3: CLOZE CONTEXT */}
                {practiceMode === 'cloze' ? (
                  <View
                    style={[
                      styles.flashCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    {primaryExample ? (
                      <>
                        <Text style={[styles.clozeSentence, { color: colors.text }]}>
                          {revealed
                            ? primaryExample.sentence
                            : maskTermInSentence(primaryExample.sentence, currentWord.term)}
                        </Text>
                        {primaryExample.translation ? (
                          <Text style={[styles.clozeTranslation, { color: colors.muted }]}>
                            {primaryExample.translation}
                          </Text>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <Text style={[styles.translationBig, { color: colors.text }]}>
                          {currentWord.translation || '—'}
                        </Text>
                        <Text style={[styles.tapHint, { color: colors.muted }]}>
                          {t('У слова пока нет примера — вспомните перевод')}
                        </Text>
                      </>
                    )}

                    {revealed ? (
                      <View style={[styles.revealBlock, { borderTopColor: colors.line }]}>
                        <Text style={[styles.termBig, { color: colors.modules.language }]}>
                          {currentWord.term}
                        </Text>
                        <Text style={[styles.readingText, { color: colors.muted }]}>
                          {currentWord.translation}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.typingRow}>
                        <TextInput
                          value={typedAnswer}
                          onChangeText={setTypedAnswer}
                          onSubmitEditing={handleCheckTyped}
                          placeholder={t('Введите пропущенное слово…')}
                          placeholderTextColor={colors.muted}
                          style={[
                            styles.typingInput,
                            {
                              color: colors.text,
                              backgroundColor: colors.surface,
                              borderColor: colors.line,
                            },
                          ]}
                        />
                        <RipplePressable
                          onPress={() =>
                            typedAnswer.trim() ? handleCheckTyped() : setRevealed(true)
                          }
                          style={StyleSheet.flatten([
                            styles.checkBtn,
                            { backgroundColor: colors.accent },
                          ])}>
                          <Text style={[styles.checkBtnText, { color: colors.accentText }]}>
                            {typedAnswer.trim() ? t('Проверить') : t('Показать')}
                          </Text>
                        </RipplePressable>
                      </View>
                    )}
                  </View>
                ) : null}

                {/* MODE 4: TYPING */}
                {practiceMode === 'typing' ? (
                  <View
                    style={[
                      styles.flashCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <Text style={[styles.translationBig, { color: colors.text }]}>
                      {currentWord.translation || '—'}
                    </Text>
                    {currentWord.partOfSpeech ? (
                      <Text style={[styles.readingText, { color: colors.muted }]}>
                        {currentWord.partOfSpeech}
                      </Text>
                    ) : null}

                    <View style={styles.typingRow}>
                      <TextInput
                        value={typedAnswer}
                        onChangeText={setTypedAnswer}
                        onSubmitEditing={handleCheckTyped}
                        editable={!revealed}
                        autoFocus
                        placeholder={t('Напечатайте слово…')}
                        placeholderTextColor={colors.muted}
                        style={[
                          styles.typingInput,
                          {
                            color: colors.text,
                            backgroundColor: colors.surface,
                            borderColor:
                              typedResult === 'exact'
                                ? colors.success
                                : typedResult === 'close'
                                  ? colors.warning
                                  : typedResult === 'wrong'
                                    ? colors.danger
                                    : colors.line,
                          },
                        ]}
                      />
                      {!revealed ? (
                        <RipplePressable
                          onPress={() =>
                            typedAnswer.trim() ? handleCheckTyped() : setRevealed(true)
                          }
                          style={StyleSheet.flatten([
                            styles.checkBtn,
                            { backgroundColor: colors.accent },
                          ])}>
                          <Text style={[styles.checkBtnText, { color: colors.accentText }]}>
                            {typedAnswer.trim() ? t('Проверить') : t('Показать')}
                          </Text>
                        </RipplePressable>
                      ) : null}
                    </View>

                    {revealed ? (
                      <View style={[styles.revealBlock, { borderTopColor: colors.line }]}>
                        {typedResult ? (
                          <Text
                            style={[
                              styles.verdictText,
                              {
                                color:
                                  typedResult === 'exact'
                                    ? colors.success
                                    : typedResult === 'close'
                                      ? colors.warning
                                      : colors.danger,
                              },
                            ]}>
                            {typedResult === 'exact'
                              ? t('Точно!')
                              : typedResult === 'close'
                                ? t('Почти точно (опечатка)')
                                : t('Правильный ответ:')}
                          </Text>
                        ) : null}
                        <Text style={[styles.termBig, { color: colors.text }]}>
                          {currentWord.term}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* SRS Rating Footer */}
                {revealed ? (
                  <View style={styles.ratingRow}>
                    <RipplePressable
                      disabled={ratingBusy}
                      onPress={() => handleRate('again')}
                      style={StyleSheet.flatten([
                        styles.ratingBtn,
                        { backgroundColor: colors.dangerBg, borderColor: withAlpha(colors.danger, 0.35) },
                      ])}>
                      <Text style={[styles.ratingLabel, { color: colors.danger }]}>
                        1 · {t('Снова')}
                      </Text>
                    </RipplePressable>

                    <RipplePressable
                      disabled={ratingBusy}
                      onPress={() => handleRate('good')}
                      style={StyleSheet.flatten([
                        styles.ratingBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                      ])}>
                      <Text style={[styles.ratingLabel, { color: colors.text }]}>
                        2 · {t('Хорошо')}
                      </Text>
                    </RipplePressable>

                    <RipplePressable
                      disabled={ratingBusy}
                      onPress={() => handleRate('easy')}
                      style={StyleSheet.flatten([
                        styles.ratingBtn,
                        { backgroundColor: colors.successBg, borderColor: withAlpha(colors.success, 0.35) },
                      ])}>
                      <Text style={[styles.ratingLabel, { color: colors.success }]}>
                        3 · {t('Легко')}
                      </Text>
                    </RipplePressable>
                  </View>
                ) : practiceMode === 'flip' ? (
                  <RipplePressable
                    onPress={() => setRevealed(true)}
                    style={StyleSheet.flatten([
                      styles.primaryActionBtn,
                      { backgroundColor: colors.accent },
                    ])}>
                    <Text style={[styles.primaryActionText, { color: colors.accentText }]}>
                      {t('Показать ответ')}
                    </Text>
                  </RipplePressable>
                ) : null}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  sheet: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sheetDesktop: {
    maxWidth: 600,
    maxHeight: '88%',
    borderRadius: 20,
  },
  sheetMobile: {
    maxHeight: '92%',
    borderRadius: 20,
  },
  progressTrack: {
    height: 3,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerCount: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  controlsStrip: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 8,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  modePillText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  deckRow: {
    flexDirection: 'row',
    gap: 14,
    paddingLeft: 2,
  },
  deckBtn: {
    paddingVertical: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  deckText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stageScroll: {
    flexShrink: 1,
  },
  stageContent: {
    padding: 18,
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    gap: 10,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateSub: {
    fontSize: 13.5,
    textAlign: 'center',
    maxWidth: 340,
  },
  cardWrap: {
    gap: 14,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusTagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  audioPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  flashCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 220,
    gap: 10,
  },
  termBig: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  readingText: {
    fontSize: 14,
    textAlign: 'center',
  },
  translationBig: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  exampleText: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 4,
  },
  tapHint: {
    fontSize: 12.5,
    marginTop: 8,
    textAlign: 'center',
  },
  revealBlock: {
    width: '100%',
    marginTop: 12,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 6,
  },
  bigListenBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  choicesGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  choiceBtn: {
    width: '48.5%',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 11,
    borderWidth: 1,
    gap: 3,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  choiceTerm: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  choiceTrans: {
    fontSize: 11.5,
  },
  clozeSentence: {
    fontSize: 19,
    fontWeight: '600',
    lineHeight: 28,
    textAlign: 'center',
  },
  clozeTranslation: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  typingRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  typingInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  checkBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  verdictText: {
    fontSize: 13,
    fontWeight: '700',
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ratingBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  primaryActionBtn: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
