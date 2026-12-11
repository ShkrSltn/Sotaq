import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  type TextStyle,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import {
  CHEATSHEET_LEVEL_META,
  CHEATSHEET_LEVELS,
  type CheatSheetLevel,
  type CheatSheetTopic,
  getCheatSheetForLanguage,
} from '@/features/language/cheatsheet';
import type {
  GrammarKnowledgeRuleRecord,
  LanguageRecord,
} from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type LevelFilter = 'ALL' | CheatSheetLevel;

/** Renders plain prose with **bold** inline highlights cleanly */
function RichText({
  text,
  style,
  highlightColor,
}: {
  text: string;
  style: TextStyle | (TextStyle | null | false)[];
  highlightColor?: string;
}) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <Text
              key={idx}
              style={{
                fontWeight: '700',
                color: highlightColor,
              }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        return part;
      })}
    </Text>
  );
}

type SourceMode = 'personal' | 'reference';

type Props = {
  language: LanguageRecord;
  isDesktop: boolean;
  colors: ThemeColors;
  speakingId: string | null;
  personalRules?: GrammarKnowledgeRuleRecord[];
  focusRuleKey?: string | null;
  onClearFocusRuleKey?: () => void;
  onDeletePersonalRule?: (rule: GrammarKnowledgeRuleRecord) => void;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
};

export function GrammarCheatSheetView({
  language,
  isDesktop,
  colors,
  speakingId,
  personalRules = [],
  focusRuleKey = null,
  onClearFocusRuleKey,
  onDeletePersonalRule,
  onSpeak,
}: Props) {
  useLocale();

  const referenceTopics = useMemo(
    () => getCheatSheetForLanguage(language.code),
    [language.code],
  );

  const personalTopics = useMemo<CheatSheetTopic[]>(
    () =>
      personalRules.map((rule, idx) => ({
        id: rule.ruleKey,
        level: rule.level,
        order: idx + 1,
        title: rule.title,
        summary: rule.summary || t('Из ваших разобранных предложений'),
        formula: rule.formula || undefined,
        explanation: rule.explanation,
        examples: rule.examples.map((ex) => ({
          text: ex.sentence,
          translation: ex.translation,
        })),
      })),
    [personalRules],
  );

  const personalRuleByKey = useMemo(() => {
    const map = new Map<string, GrammarKnowledgeRuleRecord>();
    for (const rule of personalRules) {
      map.set(rule.ruleKey, rule);
    }
    return map;
  }, [personalRules]);

  const [sourceMode, setSourceMode] = useState<SourceMode>(() =>
    personalRules.length > 0 || referenceTopics.length === 0 ? 'personal' : 'reference',
  );
  const [prevFocusKey, setPrevFocusKey] = useState<string | null>(focusRuleKey);

  const topics = sourceMode === 'personal' ? personalTopics : referenceTopics;

  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');
  const [query, setQuery] = useState('');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(
    topics[0]?.id ?? null,
  );
  const [prevLangCode, setPrevLangCode] = useState(language.code);

  if (focusRuleKey && focusRuleKey !== prevFocusKey) {
    setPrevFocusKey(focusRuleKey);
    setSourceMode('personal');
    setLevelFilter('ALL');
    setQuery('');
    setActiveTopicId(focusRuleKey);
  } else if (!focusRuleKey && prevFocusKey !== null) {
    setPrevFocusKey(null);
  }

  const contentScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const tocScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const topicYMapRef = useRef<Record<string, number>>({});
  const tocGroupYMapRef = useRef<Record<string, number>>({});
  const tocItemLayoutMapRef = useRef<
    Record<string, { level: CheatSheetLevel; y: number; height: number }>
  >({});
  const tocScrollYRef = useRef(0);
  const tocViewportHeightRef = useRef(0);
  const activeTopicIdRef = useRef<string | null>(topics[0]?.id ?? null);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current) {
        clearTimeout(programmaticTimerRef.current);
      }
    };
  }, []);

  if (language.code !== prevLangCode) {
    setPrevLangCode(language.code);
    setLevelFilter('ALL');
    setQuery('');
    setActiveTopicId(topics[0]?.id ?? null);
  }

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return topics.filter((topic) => {
      if (levelFilter !== 'ALL' && topic.level !== levelFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        topic.title,
        topic.summary,
        topic.formula ?? '',
        ...(topic.formulaChips ?? []),
        topic.explanation,
        ...(topic.steps ?? []),
        ...(topic.compare?.map((c) => `${c.wrong} ${c.right} ${c.why}`) ?? []),
        ...(topic.pitfalls ?? []),
        ...topic.examples.map((e) => `${e.text} ${e.translation} ${e.note ?? ''}`),
        ...(topic.table ? topic.table.rows.flat() : []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [topics, levelFilter, query]);

  const groupedToc = useMemo(() => {
    const groups: { level: CheatSheetLevel; items: CheatSheetTopic[] }[] = [];
    for (const lvl of CHEATSHEET_LEVELS) {
      const items = filteredTopics.filter((item) => item.level === lvl);
      if (items.length > 0) {
        groups.push({ level: lvl, items });
      }
    }
    return groups;
  }, [filteredTopics]);

  const effectiveActiveTopicId = useMemo(() => {
    if (activeTopicId && filteredTopics.some((item) => item.id === activeTopicId)) {
      return activeTopicId;
    }
    return filteredTopics[0]?.id ?? null;
  }, [activeTopicId, filteredTopics]);

  useEffect(() => {
    activeTopicIdRef.current = effectiveActiveTopicId;
  }, [effectiveActiveTopicId]);

  // Keep the active TOC item visible inside the left navigation rail
  useEffect(() => {
    if (!isDesktop || !effectiveActiveTopicId) return;
    const itemLayout = tocItemLayoutMapRef.current[effectiveActiveTopicId];
    const viewportH = tocViewportHeightRef.current;
    if (!itemLayout || viewportH <= 0) return;

    const groupY = tocGroupYMapRef.current[itemLayout.level] ?? 0;
    const itemTop = groupY + itemLayout.y;
    const itemBottom = itemTop + itemLayout.height;
    const viewTop = tocScrollYRef.current;
    const viewBottom = viewTop + viewportH;
    const margin = 36;

    if (itemTop - margin < viewTop || itemBottom + margin > viewBottom) {
      const targetY = Math.max(0, itemTop - viewportH * 0.35);
      tocScrollRef.current?.scrollTo({ y: targetY, animated: true });
    }
  }, [effectiveActiveTopicId, isDesktop]);

  const jumpToTopic = useCallback((topicId: string) => {
    activeTopicIdRef.current = topicId;
    setActiveTopicId(topicId);
    isProgrammaticScrollRef.current = true;
    if (programmaticTimerRef.current) {
      clearTimeout(programmaticTimerRef.current);
    }
    programmaticTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 500);
    const y = topicYMapRef.current[topicId];
    if (typeof y === 'number') {
      contentScrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
    }
  }, []);

  useEffect(() => {
    if (!focusRuleKey) return;
    const timer = setTimeout(() => {
      jumpToTopic(focusRuleKey);
      onClearFocusRuleKey?.();
    }, 80);
    return () => clearTimeout(timer);
  }, [focusRuleKey, jumpToTopic, onClearFocusRuleKey]);

  const handleContentScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (isProgrammaticScrollRef.current) return;
      if (filteredTopics.length === 0) return;

      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const scrollY = contentOffset.y;
      const viewportH = layoutMeasurement.height;
      const contentH = contentSize.height;

      // When scrolled to the very bottom, highlight the last visible topic
      if (contentH > viewportH && scrollY + viewportH >= contentH - 28) {
        const lastId = filteredTopics[filteredTopics.length - 1]?.id ?? null;
        if (lastId && lastId !== activeTopicIdRef.current) {
          activeTopicIdRef.current = lastId;
          setActiveTopicId(lastId);
        }
        return;
      }

      const probeY = scrollY + 96;
      let currentId = filteredTopics[0].id;
      for (const topic of filteredTopics) {
        const y = topicYMapRef.current[topic.id];
        if (typeof y === 'number' && y <= probeY) {
          currentId = topic.id;
        }
      }

      if (currentId !== activeTopicIdRef.current) {
        activeTopicIdRef.current = currentId;
        setActiveTopicId(currentId);
      }
    },
    [filteredTopics],
  );

  return (
    <View style={styles.root}>
      {/* Top Filter Bar: Source Mode + Search + CEFR Level Pills */}
      <View
        style={[
          styles.topFilterBar,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
        <View
          style={[
            styles.modeSwitchTrack,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
          ]}>
          <Pressable
            onPress={() => {
              setSourceMode('personal');
              setLevelFilter('ALL');
              setQuery('');
            }}
            style={[
              styles.modeSwitchBtn,
              sourceMode === 'personal' ? { backgroundColor: colors.surfaceActive } : null,
            ]}>
            <Text
              style={[
                styles.modeSwitchText,
                { color: sourceMode === 'personal' ? colors.text : colors.muted },
              ]}>
              {t('Моя база')} · {personalRules.length}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setSourceMode('reference');
              setLevelFilter('ALL');
              setQuery('');
            }}
            style={[
              styles.modeSwitchBtn,
              sourceMode === 'reference' ? { backgroundColor: colors.surfaceActive } : null,
            ]}>
            <Text
              style={[
                styles.modeSwitchText,
                { color: sourceMode === 'reference' ? colors.text : colors.muted },
              ]}>
              {t('Справочник A1–C1')}
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.searchWrap,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
          ]}>
          <AppIcon name="search" size={14} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t(
              'Поиск по шпаргалке: Dativ, Passiv, Conditional, предлоги, глаголы…',
            )}
            placeholderTextColor={colors.muted}
            style={[
              styles.searchInput,
              { color: colors.text },
              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
            ]}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <AppIcon name="close" size={13} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.levelPillsRow}>
          <Pressable
            onPress={() => setLevelFilter('ALL')}
            style={[
              styles.levelChip,
              {
                backgroundColor:
                  levelFilter === 'ALL'
                    ? withAlpha(colors.modules.language, colors.isDark ? 0.22 : 0.14)
                    : colors.surfaceSubtle,
                borderColor:
                  levelFilter === 'ALL' ? colors.modules.language : 'transparent',
              },
            ]}>
            <Text
              style={[
                styles.levelChipText,
                {
                  color:
                    levelFilter === 'ALL' ? colors.modules.language : colors.text,
                },
              ]}>
              {t('Все')} · {topics.length}
            </Text>
          </Pressable>

          {CHEATSHEET_LEVELS.map((lvl) => {
            const meta = CHEATSHEET_LEVEL_META[lvl];
            const cnt = topics.filter((item) => item.level === lvl).length;
            const active = levelFilter === lvl;
            return (
              <Pressable
                key={lvl}
                onPress={() => setLevelFilter(lvl)}
                style={[
                  styles.levelChip,
                  {
                    backgroundColor: active
                      ? withAlpha(meta.color, colors.isDark ? 0.22 : 0.14)
                      : colors.surfaceSubtle,
                    borderColor: active ? meta.color : 'transparent',
                  },
                ]}>
                <Text
                  style={[
                    styles.levelChipText,
                    { color: active ? meta.color : colors.text },
                  ]}>
                  {lvl} · {cnt}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Split: Left TOC (desktop) + Right Full Grammar Reference */}
      <View style={[styles.bodyRow, isDesktop ? styles.bodyDesktop : styles.bodyMobile]}>
        {isDesktop ? (
          <View
            style={[
              styles.tocPane,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}>
            <ScrollView
              ref={tocScrollRef}
              onLayout={(e) => {
                tocViewportHeightRef.current = e.nativeEvent.layout.height;
              }}
              onScroll={(e) => {
                tocScrollYRef.current = e.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={32}
              contentContainerStyle={styles.tocContent}
              showsVerticalScrollIndicator={false}>
              {groupedToc.map((group) => {
                const meta = CHEATSHEET_LEVEL_META[group.level];
                return (
                  <View
                    key={group.level}
                    onLayout={(e) => {
                      tocGroupYMapRef.current[group.level] = e.nativeEvent.layout.y;
                    }}
                    style={styles.tocGroup}>
                    <View style={styles.tocGroupHead}>
                      <View
                        style={[styles.tocDot, { backgroundColor: meta.color }]}
                      />
                      <Text style={[styles.tocGroupTitle, { color: meta.color }]}>
                        {group.level} · {t(meta.title)}
                      </Text>
                    </View>
                    {group.items.map((item) => {
                      const selected = effectiveActiveTopicId === item.id;
                      return (
                        <Pressable
                          key={item.id}
                          onLayout={(e) => {
                            tocItemLayoutMapRef.current[item.id] = {
                              level: group.level,
                              y: e.nativeEvent.layout.y,
                              height: e.nativeEvent.layout.height,
                            };
                          }}
                          onPress={() => jumpToTopic(item.id)}
                          style={({ hovered }: { hovered?: boolean }) => [
                            styles.tocItem,
                            {
                              backgroundColor: selected
                                ? withAlpha(meta.color, colors.isDark ? 0.14 : 0.1)
                                : hovered
                                  ? colors.surfaceSubtle
                                  : 'transparent',
                            },
                          ]}>
                          <Text
                            style={[
                              styles.tocNum,
                              { color: selected ? meta.color : colors.muted },
                              selected ? { fontWeight: '700' } : null,
                            ]}>
                            {item.order}
                          </Text>
                          <Text
                            style={[
                              styles.tocItemText,
                              { color: selected ? colors.text : colors.muted },
                              selected ? { fontWeight: '600' } : null,
                            ]}
                            numberOfLines={2}>
                            {item.title}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <ScrollView
          ref={contentScrollRef}
          onScroll={handleContentScroll}
          scrollEventThrottle={32}
          style={[
            styles.cardsPane,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
          contentContainerStyle={styles.cardsContent}
          showsVerticalScrollIndicator={false}>
          {topics.length === 0 ? (
            <View style={styles.emptyCardInner}>
              <AppIcon name="bookOpen" size={28} color={colors.modules.language} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {sourceMode === 'personal'
                  ? t('Ваша база грамматики пока пуста')
                  : t('Полная шпаргалка A1–C1 сейчас доступна для Немецкого и Английского')}
              </Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                {sourceMode === 'personal'
                  ? t(
                      'Разбирайте предложения в Студии — новые правила будут автоматически собираться сюда по уровням A1–C1 без повторов.',
                    )
                  : t(
                      'Переключитесь на Немецкий (DE) или Английский (EN), чтобы открыть справочник всех правил от A1 до C1.',
                    )}
              </Text>
            </View>
          ) : filteredTopics.length === 0 ? (
            <View style={styles.noResults}>
              <Text style={[styles.noResultsText, { color: colors.muted }]}>
                {t('По запросу ничего не найдено')}
              </Text>
            </View>
          ) : (
            filteredTopics.map((topic, tIdx) => {
              const lvlMeta = CHEATSHEET_LEVEL_META[topic.level];
              const isLast = tIdx === filteredTopics.length - 1;
              const personalMeta =
                sourceMode === 'personal' ? personalRuleByKey.get(topic.id) : undefined;
              return (
                <View
                  key={topic.id}
                  onLayout={(e) => {
                    topicYMapRef.current[topic.id] = e.nativeEvent.layout.y;
                  }}
                  style={[
                    styles.topicCard,
                    !isLast
                      ? {
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: colors.line,
                        }
                      : null,
                  ]}>
                  {/* 1. HEADER */}
                  <View style={styles.topicHeaderBlock}>
                    <View style={styles.topicHeadTopRow}>
                      <View style={styles.topicHeadRow}>
                        <Text style={[styles.levelTag, { color: lvlMeta.color }]}>
                          {topic.level} · {topic.order}
                        </Text>
                        <Text style={[styles.topicTitle, { color: colors.text }]}>
                          {topic.title}
                        </Text>
                      </View>
                      {personalMeta ? (
                        <View style={styles.personalMetaRight}>
                          <Text style={[styles.occurrencesText, { color: colors.muted }]}>
                            {t('{count}×', { count: personalMeta.occurrences })}
                          </Text>
                          {onDeletePersonalRule ? (
                            <Pressable
                              accessibilityLabel={t('Удалить')}
                              onPress={() => onDeletePersonalRule(personalMeta)}
                              style={({ hovered }: { hovered?: boolean }) => [
                                styles.deleteRuleBtn,
                                hovered
                                  ? { backgroundColor: withAlpha(colors.danger, 0.14) }
                                  : null,
                              ]}>
                              <AppIcon name="trash" size={13} color={colors.muted} />
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                    <Text style={[styles.topicSummary, { color: colors.muted }]}>
                      {topic.summary}
                    </Text>
                  </View>

                  {/* 2. PLAIN HUMAN EXPLANATION */}
                  <View
                    style={[
                      styles.ideaBox,
                      {
                        backgroundColor: withAlpha(
                          lvlMeta.color,
                          colors.isDark ? 0.08 : 0.05,
                        ),
                      },
                    ]}>
                    <RichText
                      text={topic.explanation}
                      style={[styles.explanationText, { color: colors.text }]}
                      highlightColor={colors.text}
                    />
                  </View>

                  {/* 3. VISUAL FORMULA CHIPS OR FORMULA BOX */}
                  {topic.formulaChips && topic.formulaChips.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <Text style={[styles.blockEyebrow, { color: colors.muted }]}>
                        {t('Схема')}
                      </Text>
                      <View style={styles.chipsWrap}>
                        {topic.formulaChips.map((chip, cIdx) => {
                          const isArrow = chip === '→' || chip === '+' || chip === 'или' || chip === '|';
                          if (isArrow) {
                            return (
                              <Text
                                key={cIdx}
                                style={[styles.chipConnector, { color: colors.muted }]}>
                                {chip}
                              </Text>
                            );
                          }
                          return (
                            <View
                              key={cIdx}
                              style={[
                                styles.formulaChip,
                                {
                                  backgroundColor: withAlpha(lvlMeta.color, colors.isDark ? 0.14 : 0.08),
                                },
                              ]}>
                              <Text style={[styles.formulaChipText, { color: colors.text }]}>
                                {chip}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ) : topic.formula ? (
                    <View
                      style={[
                        styles.formulaBox,
                        {
                          backgroundColor: withAlpha(lvlMeta.color, colors.isDark ? 0.12 : 0.07),
                        },
                      ]}>
                      <Text style={[styles.formulaText, { color: lvlMeta.color }]}>
                        {topic.formula}
                      </Text>
                    </View>
                  ) : null}

                  {/* 4. STEP-BY-STEP BULLET RULES */}
                  {topic.steps && topic.steps.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <Text style={[styles.blockEyebrow, { color: colors.muted }]}>
                        {t('Главное по пунктам')}
                      </Text>
                      <View style={styles.stepsList}>
                        {topic.steps.map((step, sIdx) => (
                          <View
                            key={sIdx}
                            style={[
                              styles.stepRow,
                              { backgroundColor: colors.surfaceSubtle },
                            ]}>
                            <Text style={[styles.stepNumText, { color: lvlMeta.color }]}>
                              {sIdx + 1}.
                            </Text>
                            <RichText
                              text={step}
                              style={[styles.stepText, { color: colors.text }]}
                              highlightColor={colors.text}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* 5. SPACIOUS ZEBRA TABLE */}
                  {topic.table ? (
                    <View style={styles.sectionBlock}>
                      <Text style={[styles.blockEyebrow, { color: colors.muted }]}>
                        {t('Таблица')}
                      </Text>
                      <View
                        style={[
                          styles.tableWrap,
                          { borderColor: colors.line },
                        ]}>
                        <View
                          style={[
                            styles.tableRow,
                            styles.tableHeadRow,
                            {
                              backgroundColor: colors.surfaceSubtle,
                              borderBottomColor: colors.line,
                            },
                          ]}>
                          {topic.table.headers.map((h, hIdx) => (
                            <Text
                              key={hIdx}
                              style={[styles.tableHeadCell, { color: colors.text }]}>
                              {h}
                            </Text>
                          ))}
                        </View>
                        {topic.table.rows.map((row, rIdx) => (
                          <View
                            key={rIdx}
                            style={[
                              styles.tableRow,
                              rIdx % 2 === 1
                                ? {
                                    backgroundColor: colors.isDark
                                      ? 'rgba(255,255,255,0.02)'
                                      : 'rgba(0,0,0,0.018)',
                                  }
                                : null,
                              rIdx < topic.table!.rows.length - 1
                                ? {
                                    borderBottomWidth: StyleSheet.hairlineWidth,
                                    borderBottomColor: colors.line,
                                  }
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
                    </View>
                  ) : null}

                  {/* 6. VISUAL ❌ WRONG vs ✅ RIGHT CONTRAST */}
                  {topic.compare && topic.compare.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <Text style={[styles.blockEyebrow, { color: colors.muted }]}>
                        {t('Как не ошибиться')}
                      </Text>
                      <View style={styles.compareList}>
                        {topic.compare.map((cmp, cIdx) => (
                          <View key={cIdx} style={styles.compareCard}>
                            <View style={styles.comparePairRow}>
                              <View
                                style={[
                                  styles.compareBad,
                                  { backgroundColor: colors.dangerBg },
                                ]}>
                                <Text style={[styles.compareBadgeBad, { color: colors.danger }]}>
                                  ✕ {t('Неверно')}
                                </Text>
                                <Text style={[styles.compareSentence, { color: colors.text }]}>
                                  {cmp.wrong}
                                </Text>
                              </View>
                              <View
                                style={[
                                  styles.compareGood,
                                  { backgroundColor: colors.successBg },
                                ]}>
                                <Text style={[styles.compareBadgeGood, { color: colors.success }]}>
                                  ✓ {t('Правильно')}
                                </Text>
                                <Text style={[styles.compareSentence, { color: colors.text }]}>
                                  {cmp.right}
                                </Text>
                              </View>
                            </View>
                            <Text style={[styles.compareWhy, { color: colors.muted }]}>
                              {cmp.why}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {/* 7. EXAMPLES WITH TTS */}
                  {topic.examples.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <Text style={[styles.blockEyebrow, { color: colors.muted }]}>
                        {t('Примеры')}
                      </Text>
                      <View style={styles.examplesList}>
                        {topic.examples.map((ex, eIdx) => {
                          const speakKey = `cs-${topic.id}-${eIdx}`;
                          const isSpeaking = speakingId === speakKey;
                          return (
                            <Pressable
                              key={eIdx}
                              onPress={() => onSpeak(speakKey, ex.text, language.code)}
                              style={({ hovered }: { hovered?: boolean }) => [
                                styles.exampleRow,
                                {
                                  backgroundColor: isSpeaking
                                    ? withAlpha(colors.modules.language, colors.isDark ? 0.14 : 0.08)
                                    : hovered
                                      ? colors.surfaceActive
                                      : colors.surfaceSubtle,
                                },
                              ]}>
                              <View
                                style={[
                                  styles.speakBtn,
                                  {
                                    backgroundColor: isSpeaking
                                      ? withAlpha(colors.modules.language, 0.22)
                                      : colors.surface,
                                  },
                                ]}>
                                <AppIcon
                                  name="volume"
                                  size={14}
                                  color={
                                    isSpeaking ? colors.modules.language : colors.muted
                                  }
                                />
                              </View>
                              <View style={styles.exampleTexts}>
                                <Text style={[styles.exampleTarget, { color: colors.text }]}>
                                  {ex.text}
                                </Text>
                                <Text style={[styles.exampleTrans, { color: colors.muted }]}>
                                  {ex.translation}
                                </Text>
                                {ex.note ? (
                                  <Text style={[styles.exampleNote, { color: lvlMeta.color }]}>
                                    {ex.note}
                                  </Text>
                                ) : null}
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  {/* 8. EXTRA PITFALLS */}
                  {topic.pitfalls && topic.pitfalls.length > 0 ? (
                    <View
                      style={[
                        styles.pitfallBox,
                        { backgroundColor: colors.warningBg },
                      ]}>
                      <Text style={[styles.blockEyebrow, { color: colors.warning }]}>
                        {t('На что обратить внимание')}
                      </Text>
                      {topic.pitfalls.map((p, pIdx) => (
                        <RichText
                          key={pIdx}
                          text={`• ${p}`}
                          style={[styles.pitfallText, { color: colors.text }]}
                          highlightColor={colors.warning}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    gap: 12,
  },
  topFilterBar: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  modeSwitchTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  modeSwitchBtn: {
    paddingHorizontal: 11,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  modeSwitchText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  searchWrap: {
    flex: 1,
    minWidth: 220,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  levelPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  levelChip: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bodyRow: {
    flex: 1,
    gap: 14,
  },
  bodyDesktop: {
    flexDirection: 'row',
  },
  bodyMobile: {
    flexDirection: 'column',
  },
  tocPane: {
    width: 280,
    flexGrow: 0,
    flexShrink: 0,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tocContent: {
    padding: 12,
    gap: 14,
  },
  tocGroup: {
    gap: 3,
  },
  tocGroupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    marginBottom: 4,
  },
  tocDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  tocGroupTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  tocItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
  },
  tocNum: {
    fontSize: 12.5,
    fontWeight: '500',
    minWidth: 20,
    fontVariant: ['tabular-nums'],
  },
  tocItemText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  cardsPane: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
  },
  cardsContent: {
    paddingHorizontal: 28,
    paddingVertical: 8,
  },
  topicCard: {
    paddingVertical: 26,
    gap: 16,
    maxWidth: 820,
  },
  topicHeaderBlock: {
    gap: 6,
  },
  topicHeadTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  topicHeadRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 10,
  },
  personalMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  occurrencesText: {
    fontSize: 12.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  deleteRuleBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  levelTag: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  topicTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  topicSummary: {
    fontSize: 14,
    lineHeight: 20,
  },
  blockEyebrow: {
    fontSize: 13,
    fontWeight: '600',
  },
  ideaBox: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  explanationText: {
    fontSize: 15,
    lineHeight: 23,
  },
  sectionBlock: {
    gap: 10,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  formulaChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  formulaChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  chipConnector: {
    fontSize: 14,
    fontWeight: '600',
  },
  formulaBox: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  formulaText: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 21,
  },
  stepsList: {
    gap: 8,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  stepNumText: {
    fontSize: 14,
    fontWeight: '700',
    minWidth: 18,
    fontVariant: ['tabular-nums'],
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  tableWrap: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 14,
  },
  tableHeadRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableHeadCell: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  tableCell: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  compareList: {
    gap: 10,
  },
  compareCard: {
    gap: 8,
  },
  comparePairRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  compareBad: {
    flex: 1,
    minWidth: 200,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  compareGood: {
    flex: 1,
    minWidth: 200,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  compareBadgeBad: {
    fontSize: 13,
    fontWeight: '600',
  },
  compareBadgeGood: {
    fontSize: 13,
    fontWeight: '600',
  },
  compareSentence: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  compareWhy: {
    fontSize: 13.5,
    lineHeight: 20,
    paddingHorizontal: 2,
  },
  examplesList: {
    gap: 8,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 11,
  },
  speakBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exampleTexts: {
    flex: 1,
    gap: 3,
  },
  exampleTarget: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 22,
  },
  exampleTrans: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  exampleNote: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  pitfallBox: {
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 12,
    gap: 6,
  },
  pitfallText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  noResults: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 14,
  },
  emptyCardInner: {
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 440,
  },
});
