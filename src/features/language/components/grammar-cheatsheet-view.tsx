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
import type { LanguageRecord } from '@/features/language/types';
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

type Props = {
  language: LanguageRecord;
  isDesktop: boolean;
  colors: ThemeColors;
  speakingId: string | null;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
};

export function GrammarCheatSheetView({
  language,
  isDesktop,
  colors,
  speakingId,
  onSpeak,
}: Props) {
  useLocale();

  const topics = useMemo(
    () => getCheatSheetForLanguage(language.code),
    [language.code],
  );

  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');
  const [query, setQuery] = useState('');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(
    topics[0]?.id ?? null,
  );
  const [prevLangCode, setPrevLangCode] = useState(language.code);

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

  if (topics.length === 0) {
    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
        <AppIcon name="bookOpen" size={28} color={colors.modules.language} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {t('Полная шпаргалка A1–C1 сейчас доступна для Немецкого и Английского')}
        </Text>
        <Text style={[styles.emptySub, { color: colors.muted }]}>
          {t(
            'Переключитесь на Немецкий (DE) или Английский (EN), чтобы открыть справочник всех правил от A1 до C1.',
          )}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Top Filter Bar: Search + CEFR Level Pills */}
      <View
        style={[
          styles.topFilterBar,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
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
                                ? withAlpha(meta.color, colors.isDark ? 0.14 : 0.09)
                                : hovered
                                  ? colors.surfaceSubtle
                                  : 'transparent',
                              borderColor: selected
                                ? withAlpha(meta.color, colors.isDark ? 0.34 : 0.26)
                                : 'transparent',
                            },
                          ]}>
                          <View
                            style={[
                              styles.tocNumBadge,
                              {
                                backgroundColor: selected
                                  ? meta.color
                                  : colors.surfaceSubtle,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.tocNum,
                                { color: selected ? '#FFFFFF' : colors.muted },
                              ]}>
                              {item.order}
                            </Text>
                          </View>
                          <Text
                            style={[
                              styles.tocItemText,
                              { color: selected ? colors.text : colors.muted },
                              selected ? { fontWeight: '700' } : null,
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
          {filteredTopics.length === 0 ? (
            <View style={styles.noResults}>
              <Text style={[styles.noResultsText, { color: colors.muted }]}>
                {t('По запросу ничего не найдено')}
              </Text>
            </View>
          ) : (
            filteredTopics.map((topic) => {
              const lvlMeta = CHEATSHEET_LEVEL_META[topic.level];
              return (
                <View
                  key={topic.id}
                  onLayout={(e) => {
                    topicYMapRef.current[topic.id] = e.nativeEvent.layout.y;
                  }}
                  style={[
                    styles.topicCard,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor:
                        effectiveActiveTopicId === topic.id
                          ? withAlpha(lvlMeta.color, 0.55)
                          : colors.line,
                    },
                  ]}>
                  {/* 1. HEADER */}
                  <View style={styles.topicHeaderBlock}>
                    <View style={styles.topicHeadRow}>
                      <View
                        style={[
                          styles.levelBadge,
                          { backgroundColor: withAlpha(lvlMeta.color, 0.18) },
                        ]}>
                        <Text style={[styles.levelBadgeText, { color: lvlMeta.color }]}>
                          {topic.level} · #{topic.order}
                        </Text>
                      </View>
                      <Text style={[styles.topicTitle, { color: colors.text }]}>
                        {topic.title}
                      </Text>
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
                          colors.isDark ? 0.07 : 0.045,
                        ),
                        borderColor: withAlpha(
                          lvlMeta.color,
                          colors.isDark ? 0.24 : 0.18,
                        ),
                      },
                    ]}>
                    <View style={styles.ideaHeader}>
                      <View
                        style={[styles.ideaDot, { backgroundColor: lvlMeta.color }]}
                      />
                      <Text style={[styles.blockEyebrow, { color: lvlMeta.color }]}>
                        {t('ПРОСТЫМИ СЛОВАМИ')}
                      </Text>
                    </View>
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
                        {t('СХЕМА')}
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
                                  backgroundColor: withAlpha(lvlMeta.color, colors.isDark ? 0.16 : 0.1),
                                  borderColor: withAlpha(lvlMeta.color, 0.35),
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
                          backgroundColor: withAlpha(lvlMeta.color, 0.1),
                          borderColor: withAlpha(lvlMeta.color, 0.3),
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
                        {t('ГЛАВНОЕ ПО ПУНКТАМ')}
                      </Text>
                      <View style={styles.stepsList}>
                        {topic.steps.map((step, sIdx) => (
                          <View
                            key={sIdx}
                            style={[
                              styles.stepRow,
                              { backgroundColor: colors.surface, borderColor: colors.line },
                            ]}>
                            <View
                              style={[
                                styles.stepNumBadge,
                                { backgroundColor: withAlpha(lvlMeta.color, 0.18) },
                              ]}>
                              <Text style={[styles.stepNumText, { color: lvlMeta.color }]}>
                                {sIdx + 1}
                              </Text>
                            </View>
                            <RichText
                              text={step}
                              style={[styles.stepText, { color: colors.text }]}
                              highlightColor={lvlMeta.color}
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
                        {t('ШПАРГАЛКА-ТАБЛИЦА')}
                      </Text>
                      <View
                        style={[
                          styles.tableWrap,
                          { backgroundColor: colors.surface, borderColor: colors.line },
                        ]}>
                        <View
                          style={[
                            styles.tableRow,
                            styles.tableHeadRow,
                            {
                              backgroundColor: withAlpha(lvlMeta.color, colors.isDark ? 0.1 : 0.06),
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
                                      ? 'rgba(255,255,255,0.025)'
                                      : 'rgba(0,0,0,0.02)',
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
                                  cIdx === 0 ? { fontWeight: '700' } : null,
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
                        {t('КАК НЕ ОШИБИТЬСЯ')}
                      </Text>
                      <View style={styles.compareList}>
                        {topic.compare.map((cmp, cIdx) => (
                          <View
                            key={cIdx}
                            style={[
                              styles.compareCard,
                              { backgroundColor: colors.surface, borderColor: colors.line },
                            ]}>
                            <View style={styles.comparePairRow}>
                              <View
                                style={[
                                  styles.compareBad,
                                  {
                                    backgroundColor: colors.dangerBg,
                                    borderColor: withAlpha(colors.danger, 0.35),
                                  },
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
                                  {
                                    backgroundColor: withAlpha('#10B981', colors.isDark ? 0.14 : 0.1),
                                    borderColor: withAlpha('#10B981', 0.4),
                                  },
                                ]}>
                                <Text style={styles.compareBadgeGood}>✓ {t('Правильно')}</Text>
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
                        {t('ЖИВЫЕ ПРИМЕРЫ')}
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
                                  backgroundColor: hovered
                                    ? colors.surfaceActive
                                    : colors.surface,
                                  borderColor: isSpeaking
                                    ? colors.modules.language
                                    : colors.line,
                                },
                              ]}>
                              <View
                                style={[
                                  styles.speakBtn,
                                  {
                                    backgroundColor: isSpeaking
                                      ? withAlpha(colors.modules.language, 0.22)
                                      : colors.surfaceSubtle,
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
                                    → {ex.note}
                                  </Text>
                                ) : null}
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  {/* 8. EXTRA PITFALLS (if no compare or additional notes) */}
                  {topic.pitfalls && topic.pitfalls.length > 0 ? (
                    <View
                      style={[
                        styles.pitfallBox,
                        {
                          backgroundColor: colors.warningBg,
                          borderColor: withAlpha(colors.warning, 0.35),
                        },
                      ]}>
                      <Text style={[styles.blockEyebrow, { color: colors.warning }]}>
                        {t('НА ЧТО ОБРАТИТЬ ВНИМАНИЕ')}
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
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tocItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  tocNumBadge: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tocNum: {
    fontSize: 11,
    fontWeight: '700',
  },
  tocItemText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  cardsPane: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
  },
  cardsContent: {
    padding: 18,
    gap: 20,
  },
  topicCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  topicHeaderBlock: {
    gap: 5,
  },
  topicHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  levelBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
  },
  levelBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  topicTitle: {
    fontSize: 18,
    fontWeight: '700',
    flexShrink: 1,
  },
  topicSummary: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  blockEyebrow: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  ideaBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  ideaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ideaDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  explanationText: {
    fontSize: 14.5,
    lineHeight: 22,
  },
  sectionBlock: {
    gap: 8,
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
    borderRadius: 10,
    borderWidth: 1,
  },
  formulaChipText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  chipConnector: {
    fontSize: 14,
    fontWeight: '800',
  },
  formulaBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  formulaText: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 21,
  },
  stepsList: {
    gap: 8,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stepNumBadge: {
    width: 22,
    height: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  tableWrap: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 12,
  },
  tableHeadRow: {
    borderBottomWidth: 1,
  },
  tableHeadCell: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableCell: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  compareList: {
    gap: 10,
  },
  compareCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  comparePairRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  compareBad: {
    flex: 1,
    minWidth: 200,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 3,
  },
  compareGood: {
    flex: 1,
    minWidth: 200,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 3,
  },
  compareBadgeBad: {
    fontSize: 11,
    fontWeight: '800',
  },
  compareBadgeGood: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '800',
  },
  compareSentence: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  compareWhy: {
    fontSize: 13,
    lineHeight: 19,
  },
  examplesList: {
    gap: 8,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 1,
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
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 21,
  },
  exampleTrans: {
    fontSize: 13,
    lineHeight: 18,
  },
  exampleNote: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  pitfallBox: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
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
