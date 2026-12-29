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
  View,
} from 'react-native';

import { MenuList, MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import {
  CHEATSHEET_LEVEL_META,
  CHEATSHEET_LEVELS,
  type CheatSheetLevel,
  type CheatSheetTopic,
  getCheatSheetForLanguage,
} from '@/features/language/cheatsheet';
import { readChoice, saveChoice, Segments } from '@/features/language/components/language-ui';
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
                fontWeight: '600',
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
  query: string;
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
  query,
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
    referenceTopics.length === 0
      ? 'personal'
      : readChoice('sotaq_lang_rules', ['reference', 'personal'] as const),
  );
  const [prevFocusKey, setPrevFocusKey] = useState<string | null>(focusRuleKey);

  const topics = sourceMode === 'personal' ? personalTopics : referenceTopics;

  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');
  const [levelMenu, setLevelMenu] = useState<AnchorRect | null>(null);
  const levelRef = useRef<ComponentRef<typeof View>>(null);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(
    topics[0]?.id ?? null,
  );
  const [prevLangCode, setPrevLangCode] = useState(language.code);

  if (focusRuleKey && focusRuleKey !== prevFocusKey) {
    setPrevFocusKey(focusRuleKey);
    setSourceMode('personal');
    setLevelFilter('ALL');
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

  const levels = CHEATSHEET_LEVELS.filter((lvl) => topics.some((item) => item.level === lvl));
  const filterRow = (
    <View style={[styles.filterRow, isDesktop ? null : styles.filterRowMobile]}>
      <Segments
        label={t('Откуда правила')}
        value={sourceMode}
        onChange={(mode) => {
          saveChoice('sotaq_lang_rules', mode);
          setSourceMode(mode);
          setLevelFilter('ALL');
        }}
        options={[
          { key: 'reference' as SourceMode, label: t('Справочник') },
          { key: 'personal' as SourceMode, label: t('Моя база'), count: personalRules.length },
        ]}
      />
      {levels.length > 1 ? (
        <View ref={levelRef} collapsable={false}>
          <Pressable
            role="button"
            aria-label={t('Уровень')}
            onPress={() => measureAnchor(levelRef.current, setLevelMenu)}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.levelButton,
              isDesktop ? null : styles.levelButtonMobile,
              hovered ? { backgroundColor: colors.surfaceSubtle } : null,
            ]}>
            <Text style={[styles.levelButtonText, { color: colors.muted }]}>
              {levelFilter === 'ALL' ? t('Все уровни') : levelFilter}
            </Text>
            <AppIcon name="chevronDown" size={13} color={colors.muted} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      {/* Main Split: Left TOC (desktop) + Right Full Grammar Reference */}
      <View style={[styles.bodyRow, isDesktop ? styles.bodyDesktop : styles.bodyMobile]}>
        {isDesktop ? null : filterRow}
        {isDesktop ? (
          <View style={[styles.tocPane, { borderColor: colors.line }]}>
            {filterRow}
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
                                ? withAlpha(meta.color, 0.14)
                                : hovered
                                  ? colors.surfaceSubtle
                                  : 'transparent',
                            },
                          ]}>
                          <Text
                            style={[
                              styles.tocNum,
                              { color: selected ? meta.color : colors.muted },
                              selected ? { fontWeight: '600' } : null,
                            ]}>
                            {item.order}
                          </Text>
                          <Text
                            style={[
                              styles.tocItemText,
                              { color: selected ? colors.text : colors.muted },
                              selected ? { fontWeight: '500' } : null,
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
          style={styles.cardsPane}
          contentContainerStyle={[styles.cardsContent, isDesktop ? null : styles.cardsContentMobile]}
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
                      'Разбирайте тексты во вкладке «Чтение»: правила из них соберутся здесь сами, без повторов.',
                    )
                  : t(
                      'Переключитесь на Немецкий (DE) или Английский (EN), чтобы открыть справочник всех правил от A1 до C1.',
                    )}
              </Text>
            </View>
          ) : filteredTopics.length === 0 ? (
            <View style={styles.noResults}>
              <Text style={[styles.noResultsText, { color: colors.muted }]}>
                {t('Ничего не нашлось')}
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
                  <View>
                    <RichText
                      text={topic.explanation}
                      style={[styles.explanationText, { color: colors.text }]}
                      highlightColor={colors.text}
                    />
                  </View>

                  {/* 3. VISUAL FORMULA CHIPS OR FORMULA BOX */}
                  {topic.formulaChips && topic.formulaChips.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <Text style={[styles.blockEyebrow, { color: colors.text }]}>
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
                                  backgroundColor: withAlpha(lvlMeta.color, 0.14),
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
                          backgroundColor: withAlpha(lvlMeta.color, 0.12),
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
                      <Text style={[styles.blockEyebrow, { color: colors.text }]}>
                        {t('Главное по пунктам')}
                      </Text>
                      <View style={styles.stepsList}>
                        {topic.steps.map((step, sIdx) => (
                          <View key={sIdx} style={styles.stepRow}>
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
                      <Text style={[styles.blockEyebrow, { color: colors.text }]}>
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
                                    backgroundColor: 'rgba(255,255,255,0.02)',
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
                                  cIdx === 0 ? { fontWeight: '500' } : null,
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
                      <Text style={[styles.blockEyebrow, { color: colors.text }]}>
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
                      <Text style={[styles.blockEyebrow, { color: colors.text }]}>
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
                                  backgroundColor: hovered ? colors.surfaceSubtle : 'transparent',
                                },
                              ]}>
                              <View style={styles.speakBtn}>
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
      {levelMenu ? (
        <MenuSurface anchor={levelMenu} height={230} onClose={() => setLevelMenu(null)}>
          <MenuList
            items={(['ALL', ...levels] as LevelFilter[]).map((lvl) => ({
              key: lvl,
              label:
                lvl === 'ALL' ? t('Все уровни') : `${lvl} · ${t(CHEATSHEET_LEVEL_META[lvl].title)}`,
              icon: lvl === 'ALL' ? 'list' : 'study',
              checked: levelFilter === lvl,
              onPress: () => {
                setLevelMenu(null);
                setLevelFilter(lvl);
              },
            }))}
          />
        </MenuSurface>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 6,
  },
  filterRowMobile: { paddingTop: 4 },
  levelButton: { height: 28, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, borderRadius: 6 },
  levelButtonMobile: { height: 44 },
  levelButtonText: { fontSize: 13, fontWeight: '500' },
  cardsContentMobile: { paddingHorizontal: 20 },
  root: { flex: 1, minHeight: 0 },
  bodyRow: { flex: 1, minHeight: 0 },
  bodyDesktop: {
    flexDirection: 'row',
  },
  bodyMobile: {
    flexDirection: 'column',
  },
  tocPane: { width: 330, flexGrow: 0, flexShrink: 0, borderRightWidth: StyleSheet.hairlineWidth },
  tocContent: {
    padding: 12,
    gap: 26,
  },
  tocGroup: {
    gap: 2,
  },
  tocGroupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  tocDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  tocGroupTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  tocItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tocNum: {
    fontSize: 13,
    fontWeight: '500',
    minWidth: 20,
    fontVariant: ['tabular-nums'],
  },
  tocItemText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  cardsPane: { flex: 1 },
  cardsContent: { paddingHorizontal: 40, paddingVertical: 8, paddingBottom: 48 },
  topicCard: {
    paddingVertical: 28,
    gap: 32,
    width: '100%',
    maxWidth: 680,
  },
  topicHeaderBlock: {
    gap: 8,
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
    fontSize: 13,
    fontWeight: '500',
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
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  topicTitle: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '600',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  topicSummary: {
    fontSize: 14,
    lineHeight: 20,
  },
  blockEyebrow: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  explanationText: {
    fontSize: 16,
    lineHeight: 26,
  },
  sectionBlock: {
    gap: 14,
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
    borderRadius: 8,
  },
  formulaChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  chipConnector: {
    fontSize: 14,
    fontWeight: '500',
  },
  formulaBox: {
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  formulaText: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 21,
  },
  stepsList: {
    gap: 12,
  },
  stepRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  stepNumText: {
    fontSize: 14,
    fontWeight: '600',
    minWidth: 18,
    fontVariant: ['tabular-nums'],
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 24,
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
    fontWeight: '500',
  },
  tableCell: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  compareList: {
    gap: 20,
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
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  compareGood: {
    flex: 1,
    minWidth: 200,
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 10,
    gap: 4,
  },
  compareBadgeBad: {
    fontSize: 13,
    fontWeight: '500',
  },
  compareBadgeGood: {
    fontSize: 13,
    fontWeight: '500',
  },
  compareSentence: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 21,
  },
  compareWhy: {
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 2,
  },
  examplesList: {
    gap: 8,
  },
  exampleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8 },
  speakBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exampleTexts: {
    flex: 1,
    gap: 3,
  },
  exampleTarget: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
  },
  exampleTrans: {
    fontSize: 14,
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
    fontSize: 14,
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
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 440,
  },
});
