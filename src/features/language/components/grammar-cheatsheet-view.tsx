import { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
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
  const topicYMapRef = useRef<Record<string, number>>({});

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
        topic.explanation,
        ...(topic.pitfalls ?? []),
        ...topic.examples.map((e) => `${e.text} ${e.translation}`),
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

  function jumpToTopic(topicId: string) {
    setActiveTopicId(topicId);
    const y = topicYMapRef.current[topicId];
    if (typeof y === 'number') {
      contentScrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }
  }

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
              contentContainerStyle={styles.tocContent}
              showsVerticalScrollIndicator={false}>
              {groupedToc.map((group) => {
                const meta = CHEATSHEET_LEVEL_META[group.level];
                return (
                  <View key={group.level} style={styles.tocGroup}>
                    <View style={styles.tocGroupHead}>
                      <View
                        style={[styles.tocDot, { backgroundColor: meta.color }]}
                      />
                      <Text style={[styles.tocGroupTitle, { color: meta.color }]}>
                        {group.level} · {t(meta.title)}
                      </Text>
                    </View>
                    {group.items.map((item) => {
                      const selected = activeTopicId === item.id;
                      return (
                        <Pressable
                          key={item.id}
                          onPress={() => jumpToTopic(item.id)}
                          style={({ hovered }: { hovered?: boolean }) => [
                            styles.tocItem,
                            {
                              backgroundColor: selected
                                ? withAlpha(meta.color, colors.isDark ? 0.16 : 0.1)
                                : hovered
                                  ? colors.surfaceSubtle
                                  : 'transparent',
                            },
                          ]}>
                          <Text style={[styles.tocNum, { color: colors.muted }]}>
                            {item.order}.
                          </Text>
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
                        activeTopicId === topic.id
                          ? withAlpha(lvlMeta.color, 0.55)
                          : colors.line,
                    },
                  ]}>
                  <View style={styles.topicHeadRow}>
                    <View
                      style={[
                        styles.levelBadge,
                        { backgroundColor: withAlpha(lvlMeta.color, 0.16) },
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

                  {topic.formula ? (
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

                  <Text style={[styles.explanationText, { color: colors.text }]}>
                    {topic.explanation}
                  </Text>

                  {topic.table ? (
                    <View
                      style={[
                        styles.tableWrap,
                        { backgroundColor: colors.surface, borderColor: colors.line },
                      ]}>
                      <View
                        style={[
                          styles.tableRow,
                          styles.tableHeadRow,
                          { borderBottomColor: colors.line },
                        ]}>
                        {topic.table.headers.map((h, hIdx) => (
                          <Text
                            key={hIdx}
                            style={[styles.tableHeadCell, { color: colors.muted }]}>
                            {h}
                          </Text>
                        ))}
                      </View>
                      {topic.table.rows.map((row, rIdx) => (
                        <View
                          key={rIdx}
                          style={[
                            styles.tableRow,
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
                  ) : null}

                  {topic.examples.length > 0 ? (
                    <View style={styles.examplesList}>
                      {topic.examples.map((ex, eIdx) => {
                        const speakKey = `cs-${topic.id}-${eIdx}`;
                        const isSpeaking = speakingId === speakKey;
                        return (
                          <View
                            key={eIdx}
                            style={[
                              styles.exampleRow,
                              {
                                backgroundColor: colors.surface,
                                borderColor: colors.line,
                              },
                            ]}>
                            <Pressable
                              onPress={() => onSpeak(speakKey, ex.text, language.code)}
                              style={[
                                styles.speakBtn,
                                {
                                  backgroundColor: isSpeaking
                                    ? withAlpha(colors.modules.language, 0.2)
                                    : colors.surfaceSubtle,
                                },
                              ]}>
                              <AppIcon
                                name="volume"
                                size={13}
                                color={
                                  isSpeaking ? colors.modules.language : colors.muted
                                }
                              />
                            </Pressable>
                            <View style={styles.exampleTexts}>
                              <Text style={[styles.exampleTarget, { color: colors.text }]}>
                                {ex.text}
                              </Text>
                              <Text style={[styles.exampleTrans, { color: colors.muted }]}>
                                {ex.translation}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  {topic.pitfalls && topic.pitfalls.length > 0 ? (
                    <View
                      style={[
                        styles.pitfallBox,
                        {
                          backgroundColor: colors.warningBg,
                          borderColor: withAlpha(colors.warning, 0.35),
                        },
                      ]}>
                      {topic.pitfalls.map((p, pIdx) => (
                        <Text key={pIdx} style={[styles.pitfallText, { color: colors.text }]}>
                          ⚠ {p}
                        </Text>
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
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tocNum: {
    fontSize: 11.5,
    fontWeight: '600',
    width: 22,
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
    padding: 16,
    gap: 14,
  },
  topicCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  topicHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  levelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  levelBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  topicTitle: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  topicSummary: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  formulaBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  formulaText: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  explanationText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  tableWrap: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  tableHeadRow: {
    borderBottomWidth: 1,
  },
  tableHeadCell: {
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
  examplesList: {
    gap: 6,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  speakBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exampleTexts: {
    flex: 1,
    gap: 2,
  },
  exampleTarget: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  exampleTrans: {
    fontSize: 12,
    lineHeight: 17,
  },
  pitfallBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 4,
  },
  pitfallText: {
    fontSize: 12.5,
    lineHeight: 18,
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
