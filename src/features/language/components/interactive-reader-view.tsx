import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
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
  vocabByNormalizedTerm: Map<string, VocabWordRecord>;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
  onAddTokenToVocab: (sentenceId: string, token: SentenceToken) => void;
  onChangeWordStatus?: (word: VocabWordRecord, nextStatus: VocabStatus) => void;
  onDeleteSentence: (sentenceId: string) => void;
};

export function InteractiveReaderView({
  sentences,
  languageCode,
  speakingId,
  colors,
  vocabByNormalizedTerm,
  onSpeak,
  onAddTokenToVocab,
  onChangeWordStatus,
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

  const [activeToken, setActiveToken] = useState<{
    sentenceId: string;
    token: SentenceToken;
    anchor: AnchorRect;
  } | null>(null);
  const tokenRefs = useRef<Record<string, ComponentRef<typeof View> | null>>({});

  const activeSentence = useMemo(() => {
    if (sentences.length === 0) return null;
    return sentences.find((s) => s.id === selectedSentenceId) ?? sentences[0];
  }, [sentences, selectedSentenceId]);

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

  return (
    <View style={styles.root}>
      {/* Horizontal selector if user has multiple analyzed texts */}
      {sentences.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.switcherScroll}
          contentContainerStyle={styles.switcherRow}>
          {sentences.map((s) => {
            const active = s.id === activeSentence.id;
            return (
              <Pressable
                key={s.id}
                onPress={() => {
                  setSelectedSentenceId(s.id);
                  setActiveToken(null);
                }}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.switcherPill,
                  {
                    backgroundColor: active
                      ? colors.surfaceActive
                      : hovered
                        ? colors.surfaceSubtle
                        : 'transparent',
                    borderColor: active ? colors.text : colors.line,
                  },
                ]}>
                <Text
                  style={[
                    styles.switcherText,
                    { color: active ? colors.text : colors.muted },
                  ]}
                  numberOfLines={1}>
                  {s.originalText}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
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
            {activeSentence.rules.map((r, i) => (
              <View key={i} style={styles.ruleItem}>
                <Text style={[styles.ruleTitle, { color: colors.text }]}>{r.title}</Text>
                <Text style={[styles.ruleDesc, { color: colors.muted }]}>{r.explanation}</Text>
              </View>
            ))}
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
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
  switcherScroll: {
    flexGrow: 0,
  },
  switcherRow: {
    flexDirection: 'row',
    gap: 6,
  },
  switcherPill: {
    maxWidth: 210,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  switcherText: {
    fontSize: 12.5,
    fontWeight: '600',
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
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  extraBody: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  ruleItem: {
    marginTop: 4,
    gap: 2,
  },
  ruleTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  ruleDesc: {
    fontSize: 12.5,
    lineHeight: 18,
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
