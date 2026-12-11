import { useMemo, useState } from 'react';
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
import {
  CEFR_LEVEL_META,
  CEFR_LEVELS,
  type CefrLevel,
  type CheckAnswerResult,
  type CurriculumLesson,
  getCurriculumForLanguage,
  type LessonPracticeExercise,
  type LessonProgressRecord,
  type LessonProgressStatus,
  type LessonVocabItem,
} from '@/features/language/curriculum';
import type { LanguageRecord, VocabWordRecord } from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import {
  checkLessonAnswerAI,
  generateLessonPracticeAI,
} from '@/services/ai/openai-language-ai';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type LessonInnerTab = 'rules' | 'vocab' | 'practice';

type Props = {
  language: LanguageRecord;
  isDesktop: boolean;
  colors: ThemeColors;
  speakingId: string | null;
  vocabByNormalizedTerm: Map<string, VocabWordRecord>;
  progressByKey: Map<string, LessonProgressRecord>;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
  onAddVocabItem: (item: LessonVocabItem) => Promise<void>;
  onAddAllVocabItems: (items: LessonVocabItem[]) => Promise<void>;
  onAnalyzeSentenceInReader: (sentenceText: string) => Promise<void>;
  onUpdateProgress: (
    lessonKey: string,
    status: LessonProgressStatus,
    practiceScore?: number,
  ) => Promise<void>;
  onNotify: (message: string) => void;
};

export function CurriculumPathView({
  language,
  isDesktop,
  colors,
  speakingId,
  vocabByNormalizedTerm,
  progressByKey,
  onSpeak,
  onAddVocabItem,
  onAddAllVocabItems,
  onAnalyzeSentenceInReader,
  onUpdateProgress,
  onNotify,
}: Props) {
  useLocale();

  const lessons = useMemo(
    () => getCurriculumForLanguage(language.code),
    [language.code],
  );

  const [activeLevel, setActiveLevel] = useState<CefrLevel>('A1');
  const [selectedLessonKey, setSelectedLessonKey] = useState<string | null>(
    lessons[0]?.key ?? null,
  );
  const [prevLangCode, setPrevLangCode] = useState(language.code);
  const [mobileShowLesson, setMobileShowLesson] = useState(false);
  const [innerTab, setInnerTab] = useState<LessonInnerTab>('rules');
  const [addingKey, setAddingKey] = useState<string | null>(null);
  const [analyzingSentence, setAnalyzingSentence] = useState<string | null>(null);

  // AI Practice state scoped to selected lesson
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceExercises, setPracticeExercises] = useState<LessonPracticeExercise[]>([]);
  const [practiceIdx, setPracticeIdx] = useState(0);
  const [choicePicked, setChoicePicked] = useState<string | null>(null);
  const [translateDraft, setTranslateDraft] = useState('');
  const [checkingAnswer, setCheckingAnswer] = useState(false);
  const [answerResult, setAnswerResult] = useState<CheckAnswerResult | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [practiceFinished, setPracticeFinished] = useState(false);

  if (language.code !== prevLangCode) {
    setPrevLangCode(language.code);
    setActiveLevel('A1');
    setSelectedLessonKey(lessons[0]?.key ?? null);
    setMobileShowLesson(false);
    setInnerTab('rules');
    setPracticeExercises([]);
    setPracticeFinished(false);
  }

  const levelLessons = useMemo(
    () => lessons.filter((l) => l.level === activeLevel),
    [lessons, activeLevel],
  );

  const activeLesson: CurriculumLesson | null = useMemo(() => {
    if (lessons.length === 0) return null;
    return (
      lessons.find((l) => l.key === selectedLessonKey) ??
      levelLessons[0] ??
      lessons[0]
    );
  }, [lessons, levelLessons, selectedLessonKey]);

  const totalCompleted = useMemo(() => {
    return lessons.filter((l) => progressByKey.get(l.key)?.status === 'completed').length;
  }, [lessons, progressByKey]);

  function selectLesson(lesson: CurriculumLesson) {
    setSelectedLessonKey(lesson.key);
    setActiveLevel(lesson.level);
    setInnerTab('rules');
    setPracticeExercises([]);
    setPracticeIdx(0);
    setChoicePicked(null);
    setTranslateDraft('');
    setAnswerResult(null);
    setCorrectCount(0);
    setPracticeFinished(false);
    if (!isDesktop) {
      setMobileShowLesson(true);
    }
  }

  function handleSelectLevel(level: CefrLevel) {
    setActiveLevel(level);
    const firstInLevel = lessons.find((l) => l.level === level);
    if (firstInLevel) {
      setSelectedLessonKey(firstInLevel.key);
      setInnerTab('rules');
      setPracticeExercises([]);
      setPracticeFinished(false);
    }
  }

  async function handleStartPractice(lesson: CurriculumLesson) {
    if (practiceLoading) return;
    setPracticeLoading(true);
    setPracticeExercises([]);
    setPracticeIdx(0);
    setChoicePicked(null);
    setTranslateDraft('');
    setAnswerResult(null);
    setCorrectCount(0);
    setPracticeFinished(false);
    try {
      const items = await generateLessonPracticeAI({
        targetLangCode: language.code,
        targetLangName: language.name,
        nativeLangCode: language.nativeLang,
        cefrLevel: lesson.level,
        lessonTitle: lesson.title,
        grammarFocus: lesson.grammarFocus,
        count: 4,
      });
      if (items.length === 0) {
        onNotify(t('Не удалось сгенерировать практику по уроку.'));
        return;
      }
      setPracticeExercises(items);
      const currentStatus = progressByKey.get(lesson.key)?.status;
      if (!currentStatus || currentStatus === 'not_started') {
        void onUpdateProgress(lesson.key, 'in_progress');
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : t('Не удалось сгенерировать практику по уроку.'),
      );
    } finally {
      setPracticeLoading(false);
    }
  }

  function handlePickChoice(option: string, ex: LessonPracticeExercise) {
    if (choicePicked !== null) return;
    setChoicePicked(option);
    const isCorrect =
      option.trim().toLowerCase() === ex.correctAnswer.trim().toLowerCase();
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    }
    setAnswerResult({
      isCorrect,
      feedback: ex.explanation,
      idealAnswer: ex.correctAnswer,
    });
  }

  async function handleCheckTranslation(ex: LessonPracticeExercise, lesson: CurriculumLesson) {
    const clean = translateDraft.trim();
    if (!clean || checkingAnswer || answerResult) return;
    setCheckingAnswer(true);
    try {
      const res = await checkLessonAnswerAI({
        targetLangCode: language.code,
        targetLangName: language.name,
        nativeLangCode: language.nativeLang,
        lessonTitle: lesson.title,
        prompt: ex.prompt,
        expectedAnswer: ex.correctAnswer,
        userAnswer: clean,
      });
      setAnswerResult(res);
      if (res.isCorrect) {
        setCorrectCount((c) => c + 1);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t('Не удалось проверить ответ.'));
    } finally {
      setCheckingAnswer(false);
    }
  }

  function handleNextExercise(lesson: CurriculumLesson) {
    if (practiceIdx + 1 < practiceExercises.length) {
      setPracticeIdx((i) => i + 1);
      setChoicePicked(null);
      setTranslateDraft('');
      setAnswerResult(null);
    } else {
      setPracticeFinished(true);
      const pct = Math.round((correctCount / Math.max(1, practiceExercises.length)) * 100);
      void onUpdateProgress(lesson.key, pct >= 50 ? 'completed' : 'in_progress', pct);
    }
  }

  if (lessons.length === 0) {
    return (
      <View style={[styles.emptyLangCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <AppIcon name="compass" size={28} color={colors.modules.language} />
        <Text style={[styles.emptyLangTitle, { color: colors.text }]}>
          {t('Встроенная программа A1–B2 сейчас доступна для Немецкого и Английского')}
        </Text>
        <Text style={[styles.emptyLangSub, { color: colors.muted }]}>
          {t(
            'Для языка «{name}» вы можете вводить любые слова и предложения сверху на русском или другом языке — ИИ автоматически переведёт их и разберёт грамматику.',
            { name: language.name },
          )}
        </Text>
      </View>
    );
  }

  const activeProgress = activeLesson ? progressByKey.get(activeLesson.key) : undefined;
  const isCompleted = activeProgress?.status === 'completed';
  const missingVocabItems = activeLesson
    ? activeLesson.vocab.filter(
        (v) => !vocabByNormalizedTerm.has(v.term.trim().toLowerCase()),
      )
    : [];

  const showSidebar = isDesktop || !mobileShowLesson;
  const showDetail = isDesktop || mobileShowLesson;

  return (
    <View style={[styles.root, isDesktop ? styles.rootDesktop : styles.rootMobile]}>
      {/* LEFT PANE: CEFR Levels + Vertical Lesson Chain */}
      {showSidebar ? (
        <View
          style={[
            styles.chainPane,
            isDesktop ? styles.chainPaneDesktop : styles.chainPaneMobile,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          {/* Overall Course Progress */}
          <View style={[styles.chainHeader, { borderBottomColor: colors.line }]}>
            <View style={styles.chainTitleRow}>
              <Text style={[styles.chainTitle, { color: colors.text }]}>
                {t('Программа A1–B2')}
              </Text>
              <Text style={[styles.chainCount, { color: colors.muted }]}>
                {totalCompleted}/{lessons.length}
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colors.modules.language,
                    width: `${Math.round((totalCompleted / Math.max(1, lessons.length)) * 100)}%`,
                  },
                ]}
              />
            </View>

            {/* Level Pills */}
            <View style={styles.levelRow}>
              {CEFR_LEVELS.map((lvl) => {
                const meta = CEFR_LEVEL_META[lvl];
                const items = lessons.filter((l) => l.level === lvl);
                const done = items.filter(
                  (l) => progressByKey.get(l.key)?.status === 'completed',
                ).length;
                const active = activeLevel === lvl;
                return (
                  <Pressable
                    key={lvl}
                    onPress={() => handleSelectLevel(lvl)}
                    style={[
                      styles.levelPill,
                      {
                        backgroundColor: active
                          ? withAlpha(meta.color, colors.isDark ? 0.22 : 0.14)
                          : colors.surfaceSubtle,
                        borderColor: active ? meta.color : 'transparent',
                      },
                    ]}>
                    <Text
                      style={[
                        styles.levelPillCode,
                        { color: active ? meta.color : colors.text },
                      ]}>
                      {lvl}
                    </Text>
                    <Text style={[styles.levelPillCount, { color: colors.muted }]}>
                      {done}/{items.length}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Vertical Chain of Lessons */}
          <ScrollView
            style={styles.chainScroll}
            contentContainerStyle={styles.chainScrollContent}
            showsVerticalScrollIndicator={false}>
            <Text style={[styles.levelSubtitle, { color: colors.muted }]}>
              {activeLevel} · {t(CEFR_LEVEL_META[activeLevel].title)}
            </Text>

            {levelLessons.map((lesson, idx) => {
              const prog = progressByKey.get(lesson.key);
              const done = prog?.status === 'completed';
              const inProg = prog?.status === 'in_progress';
              const isSelected = activeLesson?.key === lesson.key;
              const lvlColor = CEFR_LEVEL_META[lesson.level].color;
              const isLast = idx === levelLessons.length - 1;

              return (
                <View key={lesson.key} style={styles.chainItemRow}>
                  {/* Vertical timeline spine */}
                  <View style={styles.spineCol}>
                    <View
                      style={[
                        styles.nodeDot,
                        done
                          ? { backgroundColor: '#10B981', borderColor: '#10B981' }
                          : isSelected
                            ? { backgroundColor: lvlColor, borderColor: lvlColor }
                            : inProg
                              ? { backgroundColor: withAlpha(lvlColor, 0.25), borderColor: lvlColor }
                              : { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                      ]}>
                      {done ? (
                        <AppIcon name="check" size={11} color="#FFFFFF" />
                      ) : (
                        <Text
                          style={[
                            styles.nodeNum,
                            { color: isSelected ? '#FFFFFF' : colors.muted },
                          ]}>
                          {lesson.order}
                        </Text>
                      )}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.spineLine,
                          { backgroundColor: done ? withAlpha('#10B981', 0.45) : colors.line },
                        ]}
                      />
                    ) : null}
                  </View>

                  {/* Lesson Card */}
                  <Pressable
                    onPress={() => selectLesson(lesson)}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.lessonNavCard,
                      {
                        backgroundColor: isSelected
                          ? withAlpha(lvlColor, colors.isDark ? 0.14 : 0.09)
                          : hovered
                            ? colors.surfaceSubtle
                            : 'transparent',
                        borderColor: isSelected ? withAlpha(lvlColor, 0.5) : colors.line,
                      },
                    ]}>
                    <Text
                      style={[styles.lessonNavTitle, { color: colors.text }]}
                      numberOfLines={2}>
                      {lesson.title}
                    </Text>
                    <Text
                      style={[styles.lessonNavSub, { color: colors.muted }]}
                      numberOfLines={1}>
                      ~{lesson.estimatedMin} {t('мин')} · {lesson.vocab.length} {t('слов')}
                      {prog && prog.practiceScore > 0 ? ` · ${prog.practiceScore}%` : ''}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* RIGHT PANE: Active Lesson Content */}
      {showDetail && activeLesson ? (
        <View
          style={[
            styles.detailPane,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          {/* Lesson Header */}
          <View style={[styles.detailHeader, { borderBottomColor: colors.line }]}>
            {!isDesktop ? (
              <Pressable
                onPress={() => setMobileShowLesson(false)}
                style={styles.mobileBackBtn}>
                <AppIcon name="arrowLeft" size={15} color={colors.muted} />
                <Text style={[styles.mobileBackText, { color: colors.muted }]}>
                  {t('К списку уроков')}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.detailHeaderTop}>
              <View style={styles.detailTitles}>
                <View style={styles.detailBadgeRow}>
                  <View
                    style={[
                      styles.cefrTag,
                      {
                        backgroundColor: withAlpha(
                          CEFR_LEVEL_META[activeLesson.level].color,
                          0.16,
                        ),
                      },
                    ]}>
                    <Text
                      style={[
                        styles.cefrTagText,
                        { color: CEFR_LEVEL_META[activeLesson.level].color },
                      ]}>
                      {activeLesson.level} · {t('Шаг {n}', { n: activeLesson.order })}
                    </Text>
                  </View>
                  <Text style={[styles.estLabel, { color: colors.muted }]}>
                    ~{activeLesson.estimatedMin} {t('мин')}
                  </Text>
                </View>
                <Text style={[styles.detailTitle, { color: colors.text }]}>
                  {activeLesson.title}
                </Text>
                <Text style={[styles.detailSub, { color: colors.muted }]}>
                  {activeLesson.subtitle}
                </Text>
              </View>

              <Pressable
                onPress={() =>
                  void onUpdateProgress(
                    activeLesson.key,
                    isCompleted ? 'in_progress' : 'completed',
                  )
                }
                style={[
                  styles.completeToggleBtn,
                  {
                    backgroundColor: isCompleted
                      ? withAlpha('#10B981', 0.16)
                      : colors.surfaceSubtle,
                    borderColor: isCompleted ? '#10B981' : colors.line,
                  },
                ]}>
                <AppIcon
                  name={isCompleted ? 'checkCircle' : 'circle'}
                  size={15}
                  color={isCompleted ? '#10B981' : colors.muted}
                />
                <Text
                  style={[
                    styles.completeToggleText,
                    { color: isCompleted ? '#10B981' : colors.text },
                  ]}>
                  {isCompleted ? t('Пройдено') : t('Отметить пройденным')}
                </Text>
              </Pressable>
            </View>

            {/* 3 Clean Inner Tabs */}
            <View style={styles.innerTabsRow}>
              {(
                [
                  { id: 'rules', label: t('Шпаргалка'), icon: 'bookOpen' },
                  {
                    id: 'vocab',
                    label: `${t('Слова и фразы')} (${activeLesson.vocab.length + activeLesson.sentences.length})`,
                    icon: 'sparkles',
                  },
                  { id: 'practice', label: t('Практика с ИИ'), icon: 'zap' },
                ] as const
              ).map((tab) => {
                const active = innerTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    onPress={() => setInnerTab(tab.id)}
                    style={[
                      styles.innerTabBtn,
                      {
                        borderBottomColor: active
                          ? colors.modules.language
                          : 'transparent',
                      },
                    ]}>
                    <AppIcon
                      name={tab.icon}
                      size={14}
                      color={active ? colors.modules.language : colors.muted}
                    />
                    <Text
                      style={[
                        styles.innerTabText,
                        { color: active ? colors.text : colors.muted },
                      ]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Lesson Body */}
          <ScrollView
            style={styles.detailScroll}
            contentContainerStyle={styles.detailScrollContent}
            showsVerticalScrollIndicator={false}>
            {/* TAB 1: RULES & CHEAT SHEET */}
            {innerTab === 'rules' ? (
              <>
                {activeLesson.rules.map((rule, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.ruleCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <Text style={[styles.ruleTitle, { color: colors.text }]}>
                      {rule.title}
                    </Text>
                    {rule.formula ? (
                      <View
                        style={[
                          styles.formulaBox,
                          {
                            backgroundColor: withAlpha(colors.modules.language, 0.1),
                            borderColor: withAlpha(colors.modules.language, 0.3),
                          },
                        ]}>
                        <Text
                          style={[
                            styles.formulaText,
                            { color: colors.modules.language },
                          ]}>
                          {rule.formula}
                        </Text>
                      </View>
                    ) : null}
                    <Text style={[styles.ruleBody, { color: colors.text }]}>
                      {rule.explanation}
                    </Text>

                    {rule.table ? (
                      <View
                        style={[
                          styles.tableWrap,
                          { borderColor: colors.line, backgroundColor: colors.surface },
                        ]}>
                        <View
                          style={[
                            styles.tableRow,
                            styles.tableHeaderRow,
                            { borderBottomColor: colors.line },
                          ]}>
                          {rule.table.headers.map((h, hIdx) => (
                            <Text
                              key={hIdx}
                              style={[styles.tableHeaderCell, { color: colors.muted }]}>
                              {h}
                            </Text>
                          ))}
                        </View>
                        {rule.table.rows.map((row, rIdx) => (
                          <View
                            key={rIdx}
                            style={[
                              styles.tableRow,
                              rIdx < rule.table!.rows.length - 1
                                ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }
                                : null,
                            ]}>
                            {row.map((cell, cIdx) => (
                              <Text
                                key={cIdx}
                                style={[
                                  styles.tableCell,
                                  { color: cIdx === 0 ? colors.text : colors.muted },
                                  cIdx === 0 ? { fontWeight: '600' } : null,
                                ]}>
                                {cell}
                              </Text>
                            ))}
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ))}

                {activeLesson.pitfalls.length > 0 ? (
                  <View
                    style={[
                      styles.pitfallBox,
                      {
                        backgroundColor: colors.warningBg,
                        borderColor: withAlpha(colors.warning, 0.35),
                      },
                    ]}>
                    <View style={styles.pitfallHeader}>
                      <AppIcon name="callout" size={15} color={colors.warning} />
                      <Text style={[styles.pitfallTitle, { color: colors.warning }]}>
                        {t('Частые ошибки и подсказки')}
                      </Text>
                    </View>
                    {activeLesson.pitfalls.map((tip, idx) => (
                      <Text key={idx} style={[styles.pitfallText, { color: colors.text }]}>
                        • {tip}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.nextActionRow}>
                  <RipplePressable
                    onPress={() => setInnerTab('vocab')}
                    style={StyleSheet.flatten([
                      styles.nextStepBtn,
                      { backgroundColor: colors.accent },
                    ])}>
                    <Text style={[styles.nextStepBtnText, { color: colors.accentText }]}>
                      {t('Дальше: Слова и примеры →')}
                    </Text>
                  </RipplePressable>
                </View>
              </>
            ) : null}

            {/* TAB 2: VOCAB & SENTENCES */}
            {innerTab === 'vocab' ? (
              <>
                <View style={styles.sectionHeaderRow}>
                  <Text style={[styles.sectionHeading, { color: colors.text }]}>
                    {t('Ключевые слова урока')}
                  </Text>
                  {missingVocabItems.length > 0 ? (
                    <Pressable
                      onPress={async () => {
                        setAddingKey('__all__');
                        try {
                          await onAddAllVocabItems(missingVocabItems);
                        } finally {
                          setAddingKey(null);
                        }
                      }}
                      disabled={addingKey !== null}
                      style={[
                        styles.addAllBtn,
                        {
                          backgroundColor: withAlpha(colors.modules.language, 0.14),
                          borderColor: withAlpha(colors.modules.language, 0.4),
                        },
                      ]}>
                      {addingKey === '__all__' ? (
                        <ActivityIndicator size="small" color={colors.modules.language} />
                      ) : (
                        <>
                          <AppIcon name="plus" size={13} color={colors.modules.language} />
                          <Text
                            style={[
                              styles.addAllBtnText,
                              { color: colors.modules.language },
                            ]}>
                            {t('Добавить все новые ({n})', { n: missingVocabItems.length })}
                          </Text>
                        </>
                      )}
                    </Pressable>
                  ) : (
                    <Text style={[styles.allInVocabLabel, { color: '#10B981' }]}>
                      ✓ {t('Все слова в словаре')}
                    </Text>
                  )}
                </View>

                <View style={styles.vocabGrid}>
                  {activeLesson.vocab.map((item) => {
                    const inVocab = vocabByNormalizedTerm.has(
                      item.term.trim().toLowerCase(),
                    );
                    const speakKey = `curr-word-${activeLesson.key}-${item.term}`;
                    const isSpeaking = speakingId === speakKey;
                    return (
                      <View
                        key={item.term}
                        style={[
                          styles.vocabCard,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                        ]}>
                        <View style={styles.vocabCardLeft}>
                          <View style={styles.vocabTermRow}>
                            <Text style={[styles.vocabTerm, { color: colors.text }]}>
                              {item.term}
                            </Text>
                            {item.reading ? (
                              <Text style={[styles.vocabReading, { color: colors.muted }]}>
                                {item.reading}
                              </Text>
                            ) : null}
                          </View>
                          <Text style={[styles.vocabTrans, { color: colors.muted }]}>
                            {item.translation} · {item.partOfSpeech}
                          </Text>
                        </View>

                        <View style={styles.vocabCardActions}>
                          <Pressable
                            onPress={() => onSpeak(speakKey, item.term, language.code)}
                            style={[
                              styles.iconSquareBtn,
                              {
                                backgroundColor: isSpeaking
                                  ? withAlpha(colors.modules.language, 0.2)
                                  : colors.surface,
                                borderColor: colors.line,
                              },
                            ]}>
                            <AppIcon
                              name="volume"
                              size={14}
                              color={isSpeaking ? colors.modules.language : colors.muted}
                            />
                          </Pressable>

                          {inVocab ? (
                            <View
                              style={[
                                styles.inVocabPill,
                                { backgroundColor: withAlpha('#10B981', 0.14) },
                              ]}>
                              <AppIcon name="check" size={12} color="#10B981" />
                            </View>
                          ) : (
                            <Pressable
                              disabled={addingKey !== null}
                              onPress={async () => {
                                setAddingKey(item.term);
                                try {
                                  await onAddVocabItem(item);
                                } finally {
                                  setAddingKey(null);
                                }
                              }}
                              style={[
                                styles.addOneBtn,
                                { backgroundColor: colors.surface, borderColor: colors.line },
                              ]}>
                              {addingKey === item.term ? (
                                <ActivityIndicator size="small" color={colors.text} />
                              ) : (
                                <>
                                  <AppIcon name="plus" size={12} color={colors.text} />
                                  <Text style={[styles.addOneText, { color: colors.text }]}>
                                    {t('В словарь')}
                                  </Text>
                                </>
                              )}
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>

                <Text style={[styles.sectionHeading, { color: colors.text, marginTop: 8 }]}>
                  {t('Живые предложения по теме')}
                </Text>

                {activeLesson.sentences.map((sent, idx) => {
                  const speakKey = `curr-sent-${activeLesson.key}-${idx}`;
                  const isSpeaking = speakingId === speakKey;
                  const isBusyHere = analyzingSentence === sent.text;

                  return (
                    <View
                      key={idx}
                      style={[
                        styles.sentenceCard,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                      ]}>
                      <Text style={[styles.sentenceTarget, { color: colors.text }]}>
                        {sent.text}
                      </Text>
                      <Text style={[styles.sentenceTrans, { color: colors.muted }]}>
                        {sent.translation}
                      </Text>
                      <Text style={[styles.sentenceNote, { color: colors.modules.language }]}>
                        {sent.note}
                      </Text>

                      <View style={styles.sentenceActions}>
                        <Pressable
                          onPress={() => onSpeak(speakKey, sent.text, language.code)}
                          style={[
                            styles.smallActionBtn,
                            { backgroundColor: colors.surface, borderColor: colors.line },
                          ]}>
                          <AppIcon
                            name="volume"
                            size={13}
                            color={isSpeaking ? colors.modules.language : colors.muted}
                          />
                          <Text style={[styles.smallActionText, { color: colors.text }]}>
                            {t('Озвучить')}
                          </Text>
                        </Pressable>

                        <Pressable
                          disabled={analyzingSentence !== null}
                          onPress={async () => {
                            setAnalyzingSentence(sent.text);
                            try {
                              await onAnalyzeSentenceInReader(sent.text);
                            } finally {
                              setAnalyzingSentence(null);
                            }
                          }}
                          style={[
                            styles.smallActionBtn,
                            { backgroundColor: colors.surface, borderColor: colors.line },
                          ]}>
                          {isBusyHere ? (
                            <ActivityIndicator size="small" color={colors.modules.language} />
                          ) : (
                            <>
                              <AppIcon name="bookOpen" size={13} color={colors.modules.language} />
                              <Text style={[styles.smallActionText, { color: colors.text }]}>
                                {t('Разобрать в Читателе')}
                              </Text>
                            </>
                          )}
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </>
            ) : null}

            {/* TAB 3: INTERACTIVE AI PRACTICE */}
            {innerTab === 'practice' ? (
              <View style={styles.practiceWrap}>
                {practiceExercises.length === 0 ? (
                  <View
                    style={[
                      styles.practiceIntroCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <AppIcon name="zap" size={28} color={colors.modules.language} />
                    <Text style={[styles.practiceIntroTitle, { color: colors.text }]}>
                      {t('Интерактивная тренировка по теме урока')}
                    </Text>
                    <Text style={[styles.practiceIntroSub, { color: colors.muted }]}>
                      {t(
                        'ИИ создаст 4 свежих упражнения строго на правило «{title}»: выбор формы и перевод с проверкой ошибок.',
                        { title: activeLesson.title },
                      )}
                    </Text>
                    <RipplePressable
                      disabled={practiceLoading}
                      onPress={() => void handleStartPractice(activeLesson)}
                      style={StyleSheet.flatten([
                        styles.startPracticeBtn,
                        { backgroundColor: colors.modules.language },
                      ])}>
                      {practiceLoading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <AppIcon name="sparkles" size={15} color="#FFFFFF" />
                          <Text style={styles.startPracticeBtnText}>
                            {t('Запустить практику с ИИ')}
                          </Text>
                        </>
                      )}
                    </RipplePressable>
                  </View>
                ) : practiceFinished ? (
                  <View
                    style={[
                      styles.practiceIntroCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                    ]}>
                    <AppIcon name="checkCircle" size={34} color="#10B981" />
                    <Text style={[styles.practiceIntroTitle, { color: colors.text }]}>
                      {t('Практика завершена: {done} из {total}', {
                        done: correctCount,
                        total: practiceExercises.length,
                      })}
                    </Text>
                    <Text style={[styles.practiceIntroSub, { color: colors.muted }]}>
                      {correctCount >= Math.ceil(practiceExercises.length / 2)
                        ? t('Отличный результат! Урок отмечен как пройденный — можно переходить к следующему шагу цепочки.')
                        : t('Хорошая разминка! Можно заглянуть в шпаргалку и попробовать новый набор заданий.')}
                    </Text>
                    <View style={styles.finishActions}>
                      <Pressable
                        onPress={() => void handleStartPractice(activeLesson)}
                        style={[
                          styles.secondaryPracticeBtn,
                          { backgroundColor: colors.surface, borderColor: colors.line },
                        ]}>
                        <Text style={[styles.secondaryPracticeBtnText, { color: colors.text }]}>
                          {t('Ещё 4 задания')}
                        </Text>
                      </Pressable>
                      {(() => {
                        const curIdx = lessons.findIndex((l) => l.key === activeLesson.key);
                        const nextLesson = curIdx >= 0 ? lessons[curIdx + 1] : null;
                        if (!nextLesson) return null;
                        return (
                          <RipplePressable
                            onPress={() => selectLesson(nextLesson)}
                            style={StyleSheet.flatten([
                              styles.startPracticeBtn,
                              { backgroundColor: colors.accent },
                            ])}>
                            <Text style={[styles.nextStepBtnText, { color: colors.accentText }]}>
                              {t('Следующий урок →')}
                            </Text>
                          </RipplePressable>
                        );
                      })()}
                    </View>
                  </View>
                ) : (
                  (() => {
                    const ex = practiceExercises[practiceIdx];
                    if (!ex) return null;
                    return (
                      <View
                        style={[
                          styles.exerciseCard,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                        ]}>
                        <View style={styles.exTopRow}>
                          <Text style={[styles.exStepLabel, { color: colors.modules.language }]}>
                            {t('Задание {cur} из {total}', {
                              cur: practiceIdx + 1,
                              total: practiceExercises.length,
                            })}
                          </Text>
                          <Text style={[styles.exTypeLabel, { color: colors.muted }]}>
                            {ex.type === 'choice' ? t('Выберите вариант') : t('Переведите фразу')}
                          </Text>
                        </View>

                        <Text style={[styles.exPrompt, { color: colors.text }]}>
                          {ex.prompt}
                        </Text>
                        {ex.hint ? (
                          <Text style={[styles.exHint, { color: colors.muted }]}>
                            {t('Подсказка')}: {ex.hint}
                          </Text>
                        ) : null}

                        {ex.type === 'choice' ? (
                          <View style={styles.optionsList}>
                            {ex.options.map((opt) => {
                              const picked = choicePicked === opt;
                              const isRight =
                                opt.trim().toLowerCase() ===
                                ex.correctAnswer.trim().toLowerCase();
                              const showResult = choicePicked !== null;
                              let border: string = colors.line;
                              let bg: string = colors.surface;
                              if (showResult && isRight) {
                                border = '#10B981';
                                bg = withAlpha('#10B981', 0.14);
                              } else if (showResult && picked && !isRight) {
                                border = colors.danger;
                                bg = colors.dangerBg;
                              }
                              return (
                                <Pressable
                                  key={opt}
                                  disabled={showResult}
                                  onPress={() => handlePickChoice(opt, ex)}
                                  style={[
                                    styles.optionBtn,
                                    { backgroundColor: bg, borderColor: border },
                                  ]}>
                                  <Text style={[styles.optionText, { color: colors.text }]}>
                                    {opt}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : (
                          <View style={styles.translateInputWrap}>
                            <TextInput
                              value={translateDraft}
                              onChangeText={setTranslateDraft}
                              editable={!answerResult}
                              placeholder={t('Напишите перевод на языке «{name}»…', {
                                name: language.name,
                              })}
                              placeholderTextColor={colors.muted}
                              onSubmitEditing={() =>
                                void handleCheckTranslation(ex, activeLesson)
                              }
                              style={[
                                styles.translateInput,
                                {
                                  backgroundColor: colors.surface,
                                  borderColor: colors.line,
                                  color: colors.text,
                                },
                                Platform.OS === 'web'
                                  ? ({ outlineStyle: 'none' } as object)
                                  : null,
                              ]}
                            />
                            {!answerResult ? (
                              <RipplePressable
                                disabled={!translateDraft.trim() || checkingAnswer}
                                onPress={() => void handleCheckTranslation(ex, activeLesson)}
                                style={StyleSheet.flatten([
                                  styles.checkBtn,
                                  {
                                    backgroundColor: translateDraft.trim()
                                      ? colors.accent
                                      : colors.line,
                                  },
                                ])}>
                                {checkingAnswer ? (
                                  <ActivityIndicator size="small" color={colors.accentText} />
                                ) : (
                                  <Text
                                    style={[
                                      styles.nextStepBtnText,
                                      { color: colors.accentText },
                                    ]}>
                                    {t('Проверить')}
                                  </Text>
                                )}
                              </RipplePressable>
                            ) : null}
                          </View>
                        )}

                        {answerResult ? (
                          <View
                            style={[
                              styles.feedbackBox,
                              {
                                backgroundColor: answerResult.isCorrect
                                  ? withAlpha('#10B981', 0.12)
                                  : colors.dangerBg,
                                borderColor: answerResult.isCorrect
                                  ? withAlpha('#10B981', 0.4)
                                  : withAlpha(colors.danger, 0.4),
                              },
                            ]}>
                            <Text
                              style={[
                                styles.feedbackTitle,
                                {
                                  color: answerResult.isCorrect
                                    ? '#10B981'
                                    : colors.danger,
                                },
                              ]}>
                              {answerResult.isCorrect ? t('Верно!') : t('Есть неточность')}
                            </Text>
                            {answerResult.feedback ? (
                              <Text style={[styles.feedbackText, { color: colors.text }]}>
                                {answerResult.feedback}
                              </Text>
                            ) : null}
                            <View style={styles.idealRow}>
                              <Text style={[styles.idealLabel, { color: colors.muted }]}>
                                {t('Эталон')}:{' '}
                                <Text style={{ color: colors.text, fontWeight: '700' }}>
                                  {answerResult.idealAnswer}
                                </Text>
                              </Text>
                              <Pressable
                                onPress={() =>
                                  onSpeak(
                                    `ex-ideal-${ex.id}`,
                                    answerResult.idealAnswer,
                                    language.code,
                                  )
                                }
                                style={[
                                  styles.iconSquareBtn,
                                  { backgroundColor: colors.surface, borderColor: colors.line },
                                ]}>
                                <AppIcon name="volume" size={13} color={colors.modules.language} />
                              </Pressable>
                            </View>

                            <RipplePressable
                              onPress={() => handleNextExercise(activeLesson)}
                              style={StyleSheet.flatten([
                                styles.nextExBtn,
                                { backgroundColor: colors.accent },
                              ])}>
                              <Text style={[styles.nextStepBtnText, { color: colors.accentText }]}>
                                {practiceIdx + 1 < practiceExercises.length
                                  ? t('Следующее задание →')
                                  : t('Завершить практику')}
                              </Text>
                            </RipplePressable>
                          </View>
                        ) : null}
                      </View>
                    );
                  })()
                )}
              </View>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    gap: 14,
  },
  rootDesktop: {
    flexDirection: 'row',
  },
  rootMobile: {
    flexDirection: 'column',
  },
  chainPane: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  chainPaneDesktop: {
    width: 320,
    flexGrow: 0,
    flexShrink: 0,
  },
  chainPaneMobile: {
    flex: 1,
  },
  chainHeader: {
    padding: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chainTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chainTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  chainCount: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  levelRow: {
    flexDirection: 'row',
    gap: 6,
  },
  levelPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  levelPillCode: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  levelPillCount: {
    fontSize: 10,
    fontWeight: '600',
  },
  chainScroll: {
    flex: 1,
  },
  chainScrollContent: {
    padding: 12,
    gap: 2,
  },
  levelSubtitle: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  chainItemRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  spineCol: {
    width: 24,
    alignItems: 'center',
  },
  nodeDot: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  nodeNum: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  spineLine: {
    width: 2,
    flex: 1,
    minHeight: 16,
    marginVertical: 2,
  },
  lessonNavCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    gap: 3,
  },
  lessonNavTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  lessonNavSub: {
    fontSize: 11.5,
  },
  detailPane: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  detailHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  mobileBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  mobileBackText: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailHeaderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  detailTitles: {
    flex: 1,
    minWidth: 220,
    gap: 4,
  },
  detailBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cefrTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cefrTagText: {
    fontSize: 11,
    fontWeight: '800',
  },
  estLabel: {
    fontSize: 12,
  },
  detailTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  detailSub: {
    fontSize: 13,
    lineHeight: 18,
  },
  completeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  completeToggleText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  innerTabsRow: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 4,
  },
  innerTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 10,
    borderBottomWidth: 2,
  },
  innerTabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  detailScroll: {
    flex: 1,
  },
  detailScrollContent: {
    padding: 20,
    gap: 14,
  },
  ruleCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  ruleTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  formulaBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  formulaText: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 19,
  },
  ruleBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  tableWrap: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 4,
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  tableHeaderRow: {
    borderBottomWidth: 1,
  },
  tableHeaderCell: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  tableCell: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  pitfallBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  pitfallHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pitfallTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  pitfallText: {
    fontSize: 13,
    lineHeight: 19,
  },
  nextActionRow: {
    alignItems: 'flex-end',
    marginTop: 4,
  },
  nextStepBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextStepBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
  },
  addAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  addAllBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  allInVocabLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  vocabGrid: {
    gap: 8,
  },
  vocabCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  vocabCardLeft: {
    flex: 1,
    gap: 2,
  },
  vocabTermRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  vocabTerm: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  vocabReading: {
    fontSize: 12,
  },
  vocabTrans: {
    fontSize: 12.5,
  },
  vocabCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconSquareBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inVocabPill: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addOneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
  },
  addOneText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sentenceCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 5,
  },
  sentenceTarget: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
  },
  sentenceTrans: {
    fontSize: 13,
  },
  sentenceNote: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  sentenceActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  smallActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  practiceWrap: {
    gap: 12,
  },
  practiceIntroCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
    gap: 12,
  },
  practiceIntroTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  practiceIntroSub: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 440,
  },
  startPracticeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 11,
    marginTop: 4,
  },
  startPracticeBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  finishActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  secondaryPracticeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
  },
  secondaryPracticeBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  exerciseCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  exTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  exStepLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  exTypeLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  exPrompt: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
  },
  exHint: {
    fontSize: 12.5,
  },
  optionsList: {
    gap: 8,
    marginTop: 4,
  },
  optionBtn: {
    borderRadius: 11,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  translateInputWrap: {
    gap: 10,
    marginTop: 4,
  },
  translateInput: {
    minHeight: 46,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  checkBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  feedbackBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    marginTop: 4,
  },
  feedbackTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  feedbackText: {
    fontSize: 13,
    lineHeight: 19,
  },
  idealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  idealLabel: {
    flex: 1,
    fontSize: 13,
  },
  nextExBtn: {
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 9,
    marginTop: 4,
  },
  emptyLangCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyLangTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyLangSub: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 460,
  },
});
