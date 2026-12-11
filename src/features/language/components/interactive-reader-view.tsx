import { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { CHEATSHEET_LEVEL_META } from '@/features/language/cheatsheet';
import {
  type AnalyzedSentenceRecord,
  VOCAB_STATUS_META,
  VOCAB_STATUS_ORDER,
  type VocabStatus,
  type VocabWordRecord,
} from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import type { SentenceToken } from '@/services/ai/language-ai';
import { type ThemeColors, withAlpha } from '@/theme/colors';

function normalizeLookup(text: string): string {
  return text.trim().toLowerCase();
}

type Props = {
  sentences: AnalyzedSentenceRecord[];
  languageCode: string;
  speakingId: string | null;
  colors: ThemeColors;
  showSidebarList?: boolean;
  vocabByNormalizedTerm: Map<string, VocabWordRecord>;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
  onAddTokenToVocab: (sentenceId: string, token: SentenceToken) => void;
  onChangeWordStatus?: (word: VocabWordRecord, nextStatus: VocabStatus) => void;
  onOpenGrammarRule?: (ruleKey: string) => void;
  onDeleteSentence: (sentenceId: string) => void;
};

export function InteractiveReaderView({
  sentences,
  languageCode,
  speakingId,
  colors,
  showSidebarList = false,
  vocabByNormalizedTerm,
  onSpeak,
  onAddTokenToVocab,
  onChangeWordStatus,
  onOpenGrammarRule,
  onDeleteSentence,
}: Props) {
  useLocale();

  const topSentenceId = sentences[0]?.id ?? null;
  const [prevTopSentenceId, setPrevTopSentenceId] = useState<string | null>(topSentenceId);
  const [selectedSentenceId, setSelectedSentenceId] = useState<string | null>(topSentenceId);

  if (topSentenceId !== prevTopSentenceId) {
    setPrevTopSentenceId(topSentenceId);
    setSelectedSentenceId(topSentenceId);
  }
  const [showTranslation, setShowTranslation] = useState(false);
  const [showGrammar, setShowGrammar] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerAnchor, setPickerAnchor] = useState<AnchorRect | null>(null);
  const pickerTriggerRef = useRef<ComponentRef<typeof View> | null>(null);

  const [activeToken, setActiveToken] = useState<{
    sentenceId: string;
    token: SentenceToken;
    anchor: AnchorRect;
  } | null>(null);
  const tokenRefs = useRef<Record<string, ComponentRef<typeof View> | null>>({});

  const activeIndex = useMemo(() => {
    if (sentences.length === 0) return -1;
    const idx = sentences.findIndex((s) => s.id === selectedSentenceId);
    return idx >= 0 ? idx : 0;
  }, [sentences, selectedSentenceId]);

  const activeSentence = activeIndex >= 0 ? sentences[activeIndex] : null;

  const indexedSentences = useMemo(
    () => sentences.map((item, idx) => ({ item, number: idx + 1 })),
    [sentences],
  );

  const filteredList = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return indexedSentences;
    return indexedSentences.filter(
      ({ item }) =>
        item.originalText.toLowerCase().includes(q) ||
        item.translation.toLowerCase().includes(q),
    );
  }, [indexedSentences, pickerQuery]);

  function selectSentenceById(id: string) {
    setSelectedSentenceId(id);
    setActiveToken(null);
    setPickerAnchor(null);
  }

  function stepSentence(delta: -1 | 1) {
    if (sentences.length <= 1 || activeIndex < 0) return;
    const nextIdx = activeIndex + delta;
    if (nextIdx < 0 || nextIdx >= sentences.length) return;
    selectSentenceById(sentences[nextIdx].id);
  }

  if (!activeSentence) {
    return (
      <View style={styles.emptyWrap}>
        <AppIcon name="bookOpen" size={26} color={colors.muted} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {t('Интерактивный читатель')}
        </Text>
        <Text style={[styles.emptySub, { color: colors.muted }]}>
          {t('Вставьте предложение или короткий абзац сверху — слова подсветятся по вашему словарю')}
        </Text>
      </View>
    );
  }

  const isSpeakingFull = speakingId === `reader-full-${activeSentence.id}`;
  const popoverWord = activeToken
    ? (vocabByNormalizedTerm.get(normalizeLookup(activeToken.token.lemma || activeToken.token.surface)) ??
        vocabByNormalizedTerm.get(normalizeLookup(activeToken.token.surface)) ??
        null)
    : null;

  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < sentences.length - 1;

  const renderSentenceListContent = (listHeight: number) => (
    <View style={styles.listPaneInner}>
      <View
        style={[
          styles.listSearchWrap,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
        ]}>
        <AppIcon name="search" size={13} color={colors.muted} />
        <TextInput
          value={pickerQuery}
          onChangeText={setPickerQuery}
          placeholder={t('Поиск по предложениям…')}
          placeholderTextColor={colors.muted}
          style={[
            styles.listSearchInput,
            { color: colors.text },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ]}
        />
        {pickerQuery.length > 0 ? (
          <Pressable onPress={() => setPickerQuery('')} hitSlop={8}>
            <AppIcon name="close" size={12} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {filteredList.length === 0 ? (
        <View style={styles.listEmpty}>
          <Text style={[styles.listEmptyText, { color: colors.muted }]}>
            {t('Подходящих предложений не найдено')}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(entry) => entry.item.id}
          style={{ maxHeight: listHeight }}
          contentContainerStyle={styles.listItemsContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          maxToRenderPerBatch={20}
          windowSize={5}
          renderItem={({ item: entry }) => {
            const active = entry.item.id === activeSentence.id;
            return (
              <Pressable
                onPress={() => selectSentenceById(entry.item.id)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.listRow,
                  {
                    backgroundColor: active
                      ? withAlpha(colors.modules.language, colors.isDark ? 0.16 : 0.1)
                      : hovered
                        ? colors.surfaceSubtle
                        : 'transparent',
                  },
                ]}>
                <Text
                  style={[
                    styles.listRowNum,
                    { color: active ? colors.modules.language : colors.muted },
                    active ? { fontWeight: '700' } : null,
                  ]}>
                  {entry.number}
                </Text>
                <View style={styles.listRowTexts}>
                  <Text
                    style={[
                      styles.listRowTitle,
                      { color: active ? colors.text : colors.text },
                      active ? { fontWeight: '600' } : null,
                    ]}
                    numberOfLines={2}>
                    {entry.item.originalText}
                  </Text>
                  {entry.item.translation ? (
                    <Text
                      style={[styles.listRowSub, { color: colors.muted }]}
                      numberOfLines={1}>
                      {entry.item.translation}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );

  return (
    <View style={[styles.root, showSidebarList && sentences.length > 1 ? styles.rootSplit : null]}>
      {/* Desktop full-tab left sidebar list */}
      {showSidebarList && sentences.length > 1 ? (
        <View
          style={[
            styles.sidebarListCard,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          {renderSentenceListContent(540)}
        </View>
      ) : null}

      <View style={styles.readerColumn}>
        {/* Scalable Navigator Bar: Prev · [1 / N · Preview ▾] · Next */}
        {sentences.length > 1 ? (
          <View
            style={[
              styles.navBar,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}>
            <Pressable
              accessibilityLabel={t('Предыдущее предложение')}
              disabled={!hasPrev}
              onPress={() => stepSentence(-1)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.navStepBtn,
                !hasPrev ? styles.navStepDisabled : null,
                hasPrev && hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon
                name="chevronLeft"
                size={15}
                color={hasPrev ? colors.text : colors.muted}
              />
            </Pressable>

            <View
              ref={pickerTriggerRef}
              collapsable={false}
              style={styles.navCenterWrap}>
              {showSidebarList ? (
                <View style={styles.navCenterStatic}>
                  <Text style={[styles.navCounter, { color: colors.modules.language }]}>
                    {activeIndex + 1} / {sentences.length}
                  </Text>
                  <Text
                    style={[styles.navPreview, { color: colors.muted }]}
                    numberOfLines={1}>
                    {activeSentence.originalText}
                  </Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    measureAnchor(pickerTriggerRef.current, (rect) => {
                      setPickerAnchor(rect);
                    });
                  }}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.navPickerBtn,
                    hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                  ]}>
                  <Text style={[styles.navCounter, { color: colors.modules.language }]}>
                    {activeIndex + 1} / {sentences.length}
                  </Text>
                  <Text
                    style={[styles.navPreview, { color: colors.text }]}
                    numberOfLines={1}>
                    {activeSentence.originalText}
                  </Text>
                  <AppIcon name="chevronDown" size={14} color={colors.muted} />
                </Pressable>
              )}
            </View>

            <Pressable
              accessibilityLabel={t('Следующее предложение')}
              disabled={!hasNext}
              onPress={() => stepSentence(1)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.navStepBtn,
                !hasNext ? styles.navStepDisabled : null,
                hasNext && hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon
                name="chevronRight"
                size={15}
                color={hasNext ? colors.text : colors.muted}
              />
            </Pressable>
          </View>
        ) : null}

        {/* Clean Reader Paper */}
      <View
        style={[
          styles.paper,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
        {/* Reader Controls */}
        <View style={[styles.paperHeader, { borderBottomColor: withAlpha(colors.line, 0.65) }]}>
          <View style={styles.paperHeaderLeft}>
            <RipplePressable
              onPress={() =>
                onSpeak(
                  `reader-full-${activeSentence.id}`,
                  activeSentence.originalText,
                  languageCode,
                )
              }
              style={StyleSheet.flatten([
                styles.speakFullBtn,
                {
                  backgroundColor: isSpeakingFull
                    ? colors.modules.language
                    : withAlpha(colors.modules.language, colors.isDark ? 0.18 : 0.12),
                },
              ])}>
              <AppIcon
                name="volume"
                size={13}
                color={isSpeakingFull ? '#FFFFFF' : colors.modules.language}
              />
              <Text
                style={[
                  styles.speakFullText,
                  { color: isSpeakingFull ? '#FFFFFF' : colors.modules.language },
                ]}>
                {t('Озвучить текст')}
              </Text>
            </RipplePressable>

            <Pressable
              onPress={() => setShowTranslation((v) => !v)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.metaToggleBtn,
                {
                  backgroundColor:
                    showTranslation || hovered ? colors.surfaceActive : colors.surfaceSubtle,
                },
              ]}>
              <Text style={[styles.metaToggleText, { color: colors.text }]}>
                {t('Перевод')}
              </Text>
            </Pressable>

            {activeSentence.grammarSummary || activeSentence.rules.length > 0 ? (
              <Pressable
                onPress={() => setShowGrammar((v) => !v)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.metaToggleBtn,
                  {
                    backgroundColor:
                      showGrammar || hovered ? colors.surfaceActive : colors.surfaceSubtle,
                  },
                ]}>
                <Text style={[styles.metaToggleText, { color: colors.text }]}>
                  {t('Грамматика')}
                </Text>
              </Pressable>
            ) : null}
          </View>

          <Pressable
            accessibilityLabel={t('Удалить')}
            onPress={() => onDeleteSentence(activeSentence.id)}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.deleteBtn,
              hovered ? { backgroundColor: withAlpha(colors.danger, 0.14) } : null,
            ]}>
            <AppIcon name="trash" size={13} color={colors.muted} />
          </Pressable>
        </View>

        {/* Interactive Highlighted Text Flow */}
        <View style={styles.tokensFlow}>
          {activeSentence.tokens.length > 0 ? (
            activeSentence.tokens.map((tok, idx) => {
              const refKey = `${activeSentence.id}-${idx}`;
              const matched =
                vocabByNormalizedTerm.get(normalizeLookup(tok.lemma || tok.surface)) ??
                vocabByNormalizedTerm.get(normalizeLookup(tok.surface)) ??
                null;

              const statusColor = matched
                ? matched.status === 'known'
                  ? null
                  : matched.status === 'learning'
                    ? colors.warning
                    : colors.info
                : null;

              const isSelected =
                activeToken?.sentenceId === activeSentence.id &&
                activeToken.token.surface === tok.surface &&
                activeToken.token.lemma === tok.lemma;

              return (
                <View
                  key={refKey}
                  ref={(node) => {
                    tokenRefs.current[refKey] = node;
                  }}
                  collapsable={false}>
                  <Pressable
                    onPress={() => {
                      measureAnchor(tokenRefs.current[refKey], (rect) => {
                        setActiveToken({
                          sentenceId: activeSentence.id,
                          token: tok,
                          anchor: rect,
                        });
                      });
                    }}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.wordToken,
                      statusColor
                        ? {
                            backgroundColor: withAlpha(
                              statusColor,
                              colors.isDark ? 0.2 : 0.14,
                            ),
                            borderBottomColor: withAlpha(statusColor, 0.65),
                            borderBottomWidth: 1.5,
                          }
                        : hovered || isSelected
                          ? {
                              backgroundColor: colors.surfaceActive,
                              borderBottomColor: colors.muted,
                              borderBottomWidth: 1,
                            }
                          : {
                              borderBottomColor: withAlpha(colors.line, 0.7),
                              borderBottomWidth: 1,
                              borderStyle: 'dashed',
                            },
                    ]}>
                    <Text style={[styles.wordTokenText, { color: colors.text }]}>
                      {tok.surface}
                    </Text>
                  </Pressable>
                </View>
              );
            })
          ) : (
            <Text style={[styles.wordTokenText, { color: colors.text }]}>
              {activeSentence.originalText}
            </Text>
          )}
        </View>

        {/* Legend */}
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.info }]} />
            <Text style={[styles.legendText, { color: colors.muted }]}>{t('Новое')}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
            <Text style={[styles.legendText, { color: colors.muted }]}>{t('Учу')}</Text>
          </View>
          <Text style={[styles.legendHint, { color: colors.muted }]}>
            {t('Нажмите на любое слово для перевода и озвучки')}
          </Text>
        </View>

        {/* Optional Translation & Grammar */}
        {showTranslation && activeSentence.translation ? (
          <View style={[styles.extraBox, { borderTopColor: withAlpha(colors.line, 0.65) }]}>
            <Text style={[styles.extraLabel, { color: colors.muted }]}>{t('Перевод')}</Text>
            <Text style={[styles.extraBody, { color: colors.text }]}>
              {activeSentence.translation}
            </Text>
          </View>
        ) : null}

        {showGrammar && (activeSentence.grammarSummary || activeSentence.rules.length > 0) ? (
          <View style={[styles.extraBox, { borderTopColor: withAlpha(colors.line, 0.65) }]}>
            <Text style={[styles.extraLabel, { color: colors.muted }]}>{t('Грамматика')}</Text>
            {activeSentence.grammarSummary ? (
              <Text style={[styles.extraBody, { color: colors.text }]}>
                {activeSentence.grammarSummary}
              </Text>
            ) : null}
            {activeSentence.rules.length > 0 ? (
              <View style={styles.ruleLinksWrap}>
                <Text style={[styles.ruleLinksHint, { color: colors.muted }]}>
                  {t('Правила в базе знаний:')}
                </Text>
                {activeSentence.rules.map((r, i) => {
                  const lvlColor = r.level
                    ? CHEATSHEET_LEVEL_META[r.level]?.color ?? colors.modules.language
                    : colors.modules.language;
                  const canJump = Boolean(r.ruleKey && onOpenGrammarRule);
                  return (
                    <Pressable
                      key={`${r.ruleKey ?? r.title}-${i}`}
                      disabled={!canJump}
                      onPress={() => {
                        if (r.ruleKey && onOpenGrammarRule) {
                          onOpenGrammarRule(r.ruleKey);
                        }
                      }}
                      style={({ hovered }: { hovered?: boolean }) => [
                        styles.ruleLinkRow,
                        {
                          backgroundColor:
                            canJump && hovered ? colors.surfaceActive : colors.surfaceSubtle,
                        },
                      ]}>
                      {r.level ? (
                        <Text style={[styles.ruleLinkLevel, { color: lvlColor }]}>
                          {r.level}
                        </Text>
                      ) : null}
                      <Text
                        style={[styles.ruleLinkTitle, { color: colors.text }]}
                        numberOfLines={1}>
                        {r.title}
                      </Text>
                      {canJump ? (
                        <AppIcon name="chevronRight" size={13} color={colors.muted} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Word Inspection Popover (LingQ-style directly over clicked word) */}
      <AnchoredPopover
        visible={Boolean(activeToken)}
        anchor={activeToken?.anchor ?? null}
        width={260}
        estimatedHeight={190}
        align="left"
        colors={colors}
        onClose={() => setActiveToken(null)}>
        {activeToken ? (
          <View style={styles.popoverBody}>
            <View style={styles.popoverTop}>
              <View style={styles.popoverTitleWrap}>
                <Text style={[styles.popoverWord, { color: colors.text }]}>
                  {activeToken.token.lemma || activeToken.token.surface}
                </Text>
                {activeToken.token.partOfSpeech ? (
                  <Text style={[styles.popoverPos, { color: colors.muted }]}>
                    {activeToken.token.partOfSpeech}
                  </Text>
                ) : null}
              </View>

              <Pressable
                onPress={() =>
                  onSpeak(
                    `tok-${activeToken.token.surface}`,
                    activeToken.token.lemma || activeToken.token.surface,
                    languageCode,
                  )
                }
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.popoverSpeakBtn,
                  {
                    backgroundColor: hovered
                      ? colors.surfaceActive
                      : colors.surfaceSubtle,
                  },
                ]}>
                <AppIcon name="volume" size={14} color={colors.modules.language} />
              </Pressable>
            </View>

            <Text style={[styles.popoverGloss, { color: colors.text }]}>
              {activeToken.token.translation || popoverWord?.translation || '—'}
            </Text>

            {activeToken.token.role ? (
              <Text style={[styles.popoverRole, { color: colors.muted }]}>
                {activeToken.token.role}
              </Text>
            ) : null}

            {popoverWord ? (
              <View style={styles.popoverStatusRow}>
                {VOCAB_STATUS_ORDER.map((st) => {
                  const active = popoverWord.status === st;
                  const meta = VOCAB_STATUS_META[st];
                  return (
                    <Pressable
                      key={st}
                      onPress={() => {
                        onChangeWordStatus?.(popoverWord, st);
                      }}
                      style={[
                        styles.popoverStatusBtn,
                        {
                          backgroundColor: active
                            ? withAlpha(meta.dotColor, 0.2)
                            : colors.surfaceSubtle,
                          borderColor: active ? meta.dotColor : colors.line,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.popoverStatusText,
                          { color: active ? colors.text : colors.muted },
                        ]}>
                        {t(meta.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <RipplePressable
                onPress={() => {
                  onAddTokenToVocab(activeToken.sentenceId, activeToken.token);
                  setActiveToken(null);
                }}
                style={StyleSheet.flatten([
                  styles.popoverAddBtn,
                  { backgroundColor: colors.accent },
                ])}>
                <AppIcon name="plus" size="xs" color={colors.accentText} />
                <Text style={[styles.popoverAddText, { color: colors.accentText }]}>
                  {t('В словарь')}
                </Text>
              </RipplePressable>
            )}
          </View>
        ) : null}
      </AnchoredPopover>

      {/* Searchable Sentence Picker Popover (compact / mobile mode) */}
      <AnchoredPopover
        visible={pickerAnchor !== null && !showSidebarList}
        anchor={pickerAnchor}
        onClose={() => setPickerAnchor(null)}
        width={340}
        colors={colors}>
        {renderSentenceListContent(340)}
      </AnchoredPopover>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  rootSplit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  sidebarListCard: {
    width: 290,
    flexGrow: 0,
    flexShrink: 0,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  readerColumn: {
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 360,
    lineHeight: 19,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  navStepBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  navStepDisabled: {
    opacity: 0.35,
  },
  navCenterWrap: {
    flex: 1,
    minWidth: 0,
  },
  navCenterStatic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    height: 32,
  },
  navPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  navCounter: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  navPreview: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  listPaneInner: {
    padding: 10,
    gap: 8,
  },
  listSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  listSearchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  listItemsContent: {
    gap: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 9,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  listRowNum: {
    fontSize: 12,
    fontWeight: '500',
    minWidth: 22,
    fontVariant: ['tabular-nums'],
  },
  listRowTexts: {
    flex: 1,
    gap: 2,
  },
  listRowTitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  listRowSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  listEmpty: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  listEmptyText: {
    fontSize: 13,
  },
  paper: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  paperHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  paperHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  speakFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  speakFullText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metaToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  metaToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  tokensFlow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 20,
  },
  wordToken: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  wordTokenText: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '500',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  legendHint: {
    fontSize: 11.5,
    opacity: 0.75,
  },
  extraBox: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  extraLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  extraBody: {
    fontSize: 14.5,
    lineHeight: 22,
  },
  ruleLinksWrap: {
    marginTop: 6,
    gap: 6,
  },
  ruleLinksHint: {
    fontSize: 12,
    fontWeight: '500',
  },
  ruleLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  ruleLinkLevel: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ruleLinkTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  popoverBody: {
    padding: 14,
    gap: 8,
  },
  popoverTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  popoverTitleWrap: {
    flex: 1,
    gap: 2,
  },
  popoverWord: {
    fontSize: 16,
    fontWeight: '700',
  },
  popoverPos: {
    fontSize: 11,
    fontWeight: '600',
  },
  popoverSpeakBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  popoverGloss: {
    fontSize: 14,
    fontWeight: '500',
  },
  popoverRole: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  popoverStatusRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  popoverStatusBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  popoverStatusText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  popoverAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 34,
    borderRadius: 9,
    marginTop: 4,
  },
  popoverAddText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
