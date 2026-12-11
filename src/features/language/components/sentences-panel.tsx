import { type ComponentRef, type RefObject, useMemo, useState } from 'react';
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
import { InteractiveReaderView } from '@/features/language/components/interactive-reader-view';
import { SentenceCardItem } from '@/features/language/components/sentence-card-item';
import type { AnalyzedSentenceRecord, VocabStatus, VocabWordRecord } from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import type { SentenceToken } from '@/services/ai/language-ai';
import { type ThemeColors, useViewport, withAlpha } from '@/theme/colors';

type Props = {
  sentences: AnalyzedSentenceRecord[];
  languageName: string;
  languageCode: string;
  speakingId: string | null;
  colors: ThemeColors;
  compact?: boolean;
  showPanelHeader?: boolean;
  sentenceDraft: string;
  onChangeSentenceDraft: (value: string) => void;
  sentenceInputRef: RefObject<ComponentRef<typeof TextInput> | null>;
  onAnalyzeSentence: () => void;
  aiBusy: 'word' | 'examples' | 'sentence' | null;
  aiProviderLabel: string;
  aiProviderIsMock: boolean;
  searchActive: boolean;
  vocabByNormalizedTerm: Map<string, VocabWordRecord>;
  draggingSentenceId: string | null;
  sentenceDropTarget: { id: string; position: 'before' | 'after' } | null;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
  onAddTokenToVocab: (sentenceId: string, token: SentenceToken) => void;
  onAddAllTokensToVocab: (sentenceId: string, tokens: SentenceToken[]) => void;
  onChangeWordStatus?: (word: VocabWordRecord, status: VocabStatus) => void;
  onOpenGrammarRule?: (ruleKey: string) => void;
  onMoveByOffset: (sentenceId: string, delta: -1 | 1) => void;
  onDelete: (sentenceId: string) => void;
  onCopyText: (text: string) => void;
  onDragStart: (sentenceId: string) => void;
  onDragEnd: () => void;
  onDragOver: (sentenceId: string, position: 'before' | 'after') => void;
  onDragLeave: (sentenceId: string) => void;
  onDropSentence: (
    draggedSentenceId: string,
    targetSentenceId: string,
    position: 'before' | 'after',
  ) => void;
};

export function SentencesPanel({
  sentences,
  languageName,
  languageCode,
  speakingId,
  colors,
  compact = false,
  showPanelHeader = false,
  sentenceDraft,
  onChangeSentenceDraft,
  sentenceInputRef,
  onAnalyzeSentence,
  aiBusy,
  aiProviderLabel,
  aiProviderIsMock,
  searchActive,
  vocabByNormalizedTerm,
  draggingSentenceId,
  sentenceDropTarget,
  onSpeak,
  onAddTokenToVocab,
  onAddAllTokensToVocab,
  onChangeWordStatus,
  onOpenGrammarRule,
  onMoveByOffset,
  onDelete,
  onCopyText,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDropSentence,
}: Props) {
  useLocale();
  const { isDesktop } = useViewport();
  const [displayMode, setDisplayMode] = useState<'reader' | 'cards'>('reader');
  const [cardsQuery, setCardsQuery] = useState('');
  const [cardsVisibleCount, setCardsVisibleCount] = useState(20);

  const showSplitReader = !compact && isDesktop && displayMode === 'reader';

  const filteredCards = useMemo(() => {
    const q = cardsQuery.trim().toLowerCase();
    if (!q) return sentences;
    return sentences.filter(
      (item) =>
        item.originalText.toLowerCase().includes(q) ||
        item.translation.toLowerCase().includes(q),
    );
  }, [sentences, cardsQuery]);

  const visibleCards = useMemo(
    () => filteredCards.slice(0, cardsVisibleCount),
    [filteredCards, cardsVisibleCount],
  );
  const remainingCards = Math.max(0, filteredCards.length - visibleCards.length);

  const content = (
    <View
      style={[
        styles.inner,
        !compact ? (showSplitReader ? styles.innerSplitWide : styles.innerWide) : null,
      ]}>
      {showPanelHeader ? (
        <View style={styles.panelHeader}>
          <View style={styles.panelHeaderLeft}>
            <View
              style={[
                styles.panelIconBadge,
                {
                  backgroundColor: withAlpha(
                    colors.modules.language,
                    colors.isDark ? 0.18 : 0.12,
                  ),
                },
              ]}>
              <AppIcon name="quote" size={12} color={colors.modules.language} />
            </View>
            <Text style={[styles.panelTitle, { color: colors.text }]}>{t('Предложения')}</Text>
            <View
              style={[
                styles.countPill,
                {
                  backgroundColor: withAlpha(
                    colors.modules.language,
                    colors.isDark ? 0.18 : 0.12,
                  ),
                },
              ]}>
              <Text style={[styles.countPillText, { color: colors.modules.language }]}>
                {sentences.length}
              </Text>
            </View>
          </View>
          <Text style={[styles.panelHint, { color: colors.muted }]} numberOfLines={1}>
            {t('Клик по слову → в «Новые»')}
          </Text>
        </View>
      ) : null}

      {/* Reader vs Cards Mode Switcher */}
      {sentences.length > 0 ? (
        <View style={styles.viewSwitchRow}>
          <View
            style={[
              styles.viewSwitchTrack,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ]}>
            <Pressable
              onPress={() => setDisplayMode('reader')}
              style={[
                styles.viewSwitchBtn,
                displayMode === 'reader' ? { backgroundColor: colors.surfaceActive } : null,
              ]}>
              <Text
                style={[
                  styles.viewSwitchText,
                  { color: displayMode === 'reader' ? colors.text : colors.muted },
                ]}>
                {t('Читатель')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setDisplayMode('cards')}
              style={[
                styles.viewSwitchBtn,
                displayMode === 'cards' ? { backgroundColor: colors.surfaceActive } : null,
              ]}>
              <Text
                style={[
                  styles.viewSwitchText,
                  { color: displayMode === 'cards' ? colors.text : colors.muted },
                ]}>
                {t('Карточки')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Interactive Reader OR Sentences List */}
      {sentences.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            { borderColor: colors.line },
          ]}>
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            {searchActive
              ? t('Подходящих предложений не найдено')
              : t('Разобранных предложений пока нет — вставьте первое выше')}
          </Text>
        </View>
      ) : displayMode === 'reader' ? (
        <InteractiveReaderView
          sentences={sentences}
          languageCode={languageCode}
          speakingId={speakingId}
          colors={colors}
          showSidebarList={showSplitReader}
          vocabByNormalizedTerm={vocabByNormalizedTerm}
          onSpeak={onSpeak}
          onAddTokenToVocab={onAddTokenToVocab}
          onChangeWordStatus={onChangeWordStatus}
          onOpenGrammarRule={onOpenGrammarRule}
          onDeleteSentence={onDelete}
        />
      ) : (
        <View style={styles.list}>
          {sentences.length > 5 ? (
            <View
              style={[
                styles.cardsSearchWrap,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}>
              <AppIcon name="search" size={13} color={colors.muted} />
              <TextInput
                value={cardsQuery}
                onChangeText={(val) => {
                  setCardsQuery(val);
                  setCardsVisibleCount(20);
                }}
                placeholder={t('Поиск по предложениям…')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.cardsSearchInput,
                  { color: colors.text },
                  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                ]}
              />
              {cardsQuery.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setCardsQuery('');
                    setCardsVisibleCount(20);
                  }}
                  hitSlop={8}>
                  <AppIcon name="close" size={12} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {filteredCards.length === 0 ? (
            <View style={[styles.emptyBox, { borderColor: colors.line }]}>
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                {t('Подходящих предложений не найдено')}
              </Text>
            </View>
          ) : (
            <>
              {visibleCards.map((item, index) => (
                <SentenceCardItem
                  key={item.id}
                  sentence={item}
                  languageCode={languageCode}
                  speakingId={speakingId}
                  colors={colors}
                  compact={compact}
                  vocabByNormalizedTerm={vocabByNormalizedTerm}
                  canDrag={Platform.OS === 'web' && !searchActive && !cardsQuery.trim()}
                  canMoveUp={!searchActive && !cardsQuery.trim() && index > 0}
                  canMoveDown={
                    !searchActive && !cardsQuery.trim() && index < filteredCards.length - 1
                  }
                  isDragging={draggingSentenceId === item.id}
                  dropIndicator={
                    sentenceDropTarget?.id === item.id ? sentenceDropTarget.position : null
                  }
                  onSpeak={onSpeak}
                  onAddTokenToVocab={onAddTokenToVocab}
                  onAddAllTokensToVocab={onAddAllTokensToVocab}
                  onOpenGrammarRule={onOpenGrammarRule}
                  onMoveByOffset={onMoveByOffset}
                  onDelete={onDelete}
                  onCopyText={onCopyText}
                  onDragStart={(id) => onDragStart(id)}
                  onDragEnd={onDragEnd}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDropSentence={onDropSentence}
                />
              ))}

              {remainingCards > 0 ? (
                <Pressable
                  onPress={() => setCardsVisibleCount((c) => c + 20)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.loadMoreBtn,
                    {
                      backgroundColor: hovered ? colors.surfaceActive : colors.surface,
                      borderColor: colors.line,
                    },
                  ]}>
                  <Text style={[styles.loadMoreText, { color: colors.text }]}>
                    {t('Показать ещё {count} (осталось {remaining})', {
                      count: Math.min(20, remainingCards),
                      remaining: remainingCards,
                    })}
                  </Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      )}
    </View>
  );

  if (showPanelHeader) {
    return (
      <View
        style={[
          styles.studioShell,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
        ]}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.studioScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.fullScrollContent}
      keyboardShouldPersistTaps="handled">
      {content}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  studioShell: {
    flex: 1,
    minHeight: 0,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  studioScrollContent: {
    padding: 12,
    paddingBottom: 24,
  },
  fullScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    gap: 12,
  },
  innerWide: {
    maxWidth: 880,
  },
  innerSplitWide: {
    maxWidth: 1120,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  panelHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  panelIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  countPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  panelHint: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  composer: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 10,
  },
  composerCompact: {
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  input: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 62,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  inputCompact: {
    fontSize: 13.5,
    minHeight: 48,
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  aiHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  aiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  aiHintText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  analyzeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  list: {
    gap: 10,
  },
  cardsSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 36,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardsSearchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  loadMoreBtn: {
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  loadMoreText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  viewSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  viewSwitchTrack: {
    flexDirection: 'row',
    padding: 2,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  viewSwitchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  viewSwitchText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
});
