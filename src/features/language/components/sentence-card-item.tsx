import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import { CHEATSHEET_LEVEL_META } from '@/features/language/cheatsheet';
import {
  type AnalyzedSentenceRecord,
  VOCAB_STATUS_META,
  type VocabStatus,
  type VocabWordRecord,
} from '@/features/language/types';
import type { SentenceToken } from '@/services/ai/language-ai';
import { type ThemeColors, withAlpha } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

const DROP_BLUE = '#3B82F6';
export const SENTENCE_DRAG_MIME = 'application/x-sotaq-sentence';

type Props = {
  sentence: AnalyzedSentenceRecord;
  languageCode: string;
  speakingId: string | null;
  colors: ThemeColors;
  compact?: boolean;
  vocabByNormalizedTerm: Map<string, VocabWordRecord>;
  canDrag: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isDragging: boolean;
  dropIndicator: 'before' | 'after' | null;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
  onAddTokenToVocab: (sentenceId: string, token: SentenceToken) => void;
  onAddAllTokensToVocab: (sentenceId: string, tokens: SentenceToken[]) => void;
  onOpenGrammarRule?: (ruleKey: string) => void;
  onMoveByOffset: (sentenceId: string, delta: -1 | 1) => void;
  onDelete: (sentenceId: string) => void;
  onCopyText: (text: string) => void;
  onDragStart: (sentenceId: string, event: WebDomDragEvent) => void;
  onDragEnd: () => void;
  onDragOver: (sentenceId: string, position: 'before' | 'after') => void;
  onDragLeave: (sentenceId: string) => void;
  onDropSentence: (
    draggedSentenceId: string,
    targetSentenceId: string,
    position: 'before' | 'after',
  ) => void;
};

export function SentenceCardItem({
  sentence,
  languageCode,
  speakingId,
  colors,
  compact = false,
  vocabByNormalizedTerm,
  canDrag,
  canMoveUp,
  canMoveDown,
  isDragging,
  dropIndicator,
  onSpeak,
  onAddTokenToVocab,
  onAddAllTokensToVocab,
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

  const [hovered, setHovered] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<AnchorRect | null>(null);
  const menuBtnRef = useRef<ComponentRef<typeof View>>(null);

  const unsavedTokens = useMemo(() => {
    const seen = new Set<string>();
    const list: SentenceToken[] = [];
    for (const token of sentence.tokens) {
      const key = (token.lemma || token.surface).trim().toLowerCase();
      if (!key || seen.has(key)) {
        continue;
      }
      const existing =
        vocabByNormalizedTerm.get(token.lemma.toLowerCase()) ??
        vocabByNormalizedTerm.get(token.surface.toLowerCase());
      if (!existing) {
        seen.add(key);
        list.push(token);
      }
    }
    return list;
  }, [sentence.tokens, vocabByNormalizedTerm]);

  function statusStyle(status: VocabStatus) {
    if (status === 'known') {
      return { bg: colors.successBg, fg: colors.success };
    }
    if (status === 'learning') {
      return { bg: colors.warningBg, fg: colors.warning };
    }
    return { bg: colors.surfaceActive, fg: colors.muted };
  }

  function resolveDropPosition(event: WebDomDragEvent): 'before' | 'after' {
    const el = event.currentTarget as HTMLElement | null;
    if (!el || typeof el.getBoundingClientRect !== 'function') {
      return 'after';
    }
    const rect = el.getBoundingClientRect();
    return event.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
  }

  return (
    <Animated.View
      entering={FadeInDown.duration(150)}
      layout={LinearTransition.springify().damping(24).stiffness(260)}
      style={[styles.wrap, isDragging ? styles.dragging : null]}>
      {dropIndicator === 'before' ? (
        <View pointerEvents="none" style={[styles.dropLineWrap, styles.dropLineBefore]}>
          <View style={styles.dropDot} />
          <View style={styles.dropLine} />
        </View>
      ) : null}

      <WebDragBox
        draggable={Platform.OS === 'web' && canDrag}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onDragStart={(event) => {
          event.stopPropagation();
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData(SENTENCE_DRAG_MIME, sentence.id);
            event.dataTransfer.setData('text/plain', sentence.id);
          }
          onDragStart(sentence.id, event);
        }}
        onDragEnd={() => onDragEnd()}
        onDragOver={(event) => {
          if (!canDrag) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          onDragOver(sentence.id, resolveDropPosition(event));
        }}
        onDragLeave={() => onDragLeave(sentence.id)}
        onDrop={(event) => {
          if (!canDrag) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const draggedId =
            event.dataTransfer?.getData(SENTENCE_DRAG_MIME) ||
            event.dataTransfer?.getData('text/plain') ||
            '';
          if (!draggedId || draggedId === sentence.id) {
            return;
          }
          onDropSentence(draggedId, sentence.id, resolveDropPosition(event));
        }}
        style={[
          styles.card,
          compact ? styles.cardCompact : null,
          {
            backgroundColor: colors.surface,
            borderColor: hovered ? colors.muted : colors.line,
          },
          Platform.OS === 'web' && canDrag ? styles.cardWebDraggable : null,
        ]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => setCollapsed((v) => !v)}
            style={styles.headerPressArea}>
            <View style={styles.titleRow}>
              {Platform.OS === 'web' && canDrag ? (
                <View style={[styles.gripWrap, { opacity: hovered ? 0.75 : 0.28 }]}>
                  <AppIcon name="grip" size="xs" color={colors.muted} />
                </View>
              ) : null}
              <View
                style={[
                  styles.phraseBadge,
                  {
                    backgroundColor: withAlpha(
                      colors.modules.language,
                      colors.isDark ? 0.16 : 0.12,
                    ),
                  },
                ]}>
                <AppIcon name="quote" size={11} color={colors.modules.language} />
              </View>
              <Text
                style={[
                  styles.original,
                  compact ? styles.originalCompact : null,
                  { color: colors.text },
                ]}>
                {sentence.originalText}
              </Text>
            </View>
            {sentence.translation ? (
              <Text style={[styles.trans, { color: colors.muted }]}>{sentence.translation}</Text>
            ) : null}
          </Pressable>

          <View style={styles.headerActions}>
            <RipplePressable
              accessibilityLabel={t('Озвучить предложение')}
              onPress={() => onSpeak(`sent-${sentence.id}`, sentence.originalText, languageCode, 0.95)}
              style={StyleSheet.flatten([
                styles.iconBtn,
                speakingId === `sent-${sentence.id}`
                  ? { backgroundColor: colors.accent }
                  : null,
              ])}>
              <AppIcon
                name="volume"
                size="sm"
                color={
                  speakingId === `sent-${sentence.id}` ? colors.accentText : colors.muted
                }
              />
            </RipplePressable>

            <RipplePressable
              accessibilityLabel={collapsed ? t('Развернуть разбор') : t('Свернуть разбор')}
              onPress={() => setCollapsed((v) => !v)}
              style={styles.iconBtn}>
              <AppIcon
                name={collapsed ? 'chevronRight' : 'chevronDown'}
                size="sm"
                color={colors.muted}
              />
            </RipplePressable>

            <View ref={menuBtnRef} collapsable={false}>
              <RipplePressable
                accessibilityLabel={t('Действия с предложением')}
                onPress={() => {
                  measureAnchor(menuBtnRef.current, (rect) => {
                    setMenuAnchor(rect);
                    setMenuOpen(true);
                  });
                }}
                style={StyleSheet.flatten([
                  styles.iconBtn,
                  { backgroundColor: menuOpen ? colors.surfaceActive : 'transparent' },
                ])}>
                <AppIcon name="more" size="sm" color={colors.muted} />
              </RipplePressable>
            </View>
          </View>
        </View>

        {!collapsed ? (
          <>
            {/* Tokens */}
            {sentence.tokens.length > 0 ? (
              <View style={styles.subBlock}>
                <View style={styles.subBlockHeader}>
                  <Text style={[styles.subBlockLabel, { color: colors.muted }]}>
                    {t('Слова ({n})', { n: sentence.tokens.length })}
                  </Text>
                  {unsavedTokens.length > 0 ? (
                    <RipplePressable
                      onPress={() => onAddAllTokensToVocab(sentence.id, unsavedTokens)}
                      style={StyleSheet.flatten([
                        styles.addAllBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                      ])}>
                      <AppIcon name="plus" size="xs" color={colors.text} />
                      <Text style={[styles.addAllText, { color: colors.text }]}>
                        {t('Все новые ({n})', { n: unsavedTokens.length })}
                      </Text>
                    </RipplePressable>
                  ) : (
                    <Text style={[styles.allSavedText, { color: colors.success }]}>{t('Все в словаре')}</Text>
                  )}
                </View>

                <View style={styles.tokensWrap}>
                  {sentence.tokens.map((token, idx) => {
                    const savedWord =
                      vocabByNormalizedTerm.get(token.lemma.toLowerCase()) ??
                      vocabByNormalizedTerm.get(token.surface.toLowerCase());
                    const st = savedWord ? statusStyle(savedWord.status) : null;

                    return (
                      <RipplePressable
                        key={`${sentence.id}-tok-${idx}`}
                        onPress={() => onAddTokenToVocab(sentence.id, token)}
                        style={StyleSheet.flatten([
                          styles.tokenCard,
                          compact ? styles.tokenCardCompact : null,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: savedWord
                              ? withAlpha(VOCAB_STATUS_META[savedWord.status].dotColor, 0.55)
                              : colors.line,
                          },
                        ])}>
                        <View style={styles.tokenTop}>
                          <Text style={[styles.tokenSurface, { color: colors.text }]}>
                            {token.surface}
                          </Text>
                          {savedWord && st ? (
                            <View style={[styles.tokenBadge, { backgroundColor: st.bg }]}>
                              <Text style={[styles.tokenBadgeText, { color: st.fg }]}>
                                {t(VOCAB_STATUS_META[savedWord.status].label)}
                              </Text>
                            </View>
                          ) : (
                            <Text style={[styles.tokenPlus, { color: colors.muted }]}>{t('+ словарь')}</Text>
                          )}
                        </View>
                        <Text style={[styles.tokenMeta, { color: colors.muted }]}>
                          {token.translation}
                        </Text>
                        {token.role ? (
                          <Text style={[styles.tokenRole, { color: colors.muted }]}>
                            {token.partOfSpeech} · {token.role}
                          </Text>
                        ) : null}
                      </RipplePressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Short 1-paragraph summary */}
            {sentence.grammarSummary ? (
              <View style={[styles.summaryBox, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.summaryText, { color: colors.text }]}>
                  {sentence.grammarSummary}
                </Text>
              </View>
            ) : null}

            {/* Compact links to Grammar Knowledge Base */}
            {sentence.rules.length > 0 ? (
              <View style={styles.subBlock}>
                <Text style={[styles.subBlockLabel, { color: colors.muted }]}>
                  {t('Правила в базе знаний:')}
                </Text>
                <View style={styles.rulesList}>
                  {sentence.rules.map((rule, idx) => {
                    const lvlColor = rule.level
                      ? CHEATSHEET_LEVEL_META[rule.level]?.color ?? colors.modules.language
                      : colors.modules.language;
                    const canJump = Boolean(rule.ruleKey && onOpenGrammarRule);
                    return (
                      <Pressable
                        key={`${sentence.id}-rule-${idx}`}
                        disabled={!canJump}
                        onPress={() => {
                          if (rule.ruleKey && onOpenGrammarRule) {
                            onOpenGrammarRule(rule.ruleKey);
                          }
                        }}
                        style={({ hovered: rowHover }: { hovered?: boolean }) => [
                          styles.ruleLinkRow,
                          {
                            backgroundColor:
                              canJump && rowHover ? colors.surfaceActive : colors.surfaceSubtle,
                          },
                        ]}>
                        {rule.level ? (
                          <Text style={[styles.ruleLinkLevel, { color: lvlColor }]}>
                            {rule.level}
                          </Text>
                        ) : null}
                        <Text
                          style={[styles.ruleTitle, { color: colors.text }]}
                          numberOfLines={1}>
                          {rule.title}
                        </Text>
                        {canJump ? (
                          <AppIcon name="chevronRight" size={13} color={colors.muted} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </>
        ) : null}
      </WebDragBox>

      {dropIndicator === 'after' ? (
        <View pointerEvents="none" style={[styles.dropLineWrap, styles.dropLineAfter]}>
          <View style={styles.dropDot} />
          <View style={styles.dropLine} />
        </View>
      ) : null}

      <AnchoredPopover
        visible={menuOpen}
        anchor={menuAnchor}
        width={210}
        estimatedHeight={220}
        align="right"
        colors={colors}
        onClose={() => setMenuOpen(false)}>
        <View style={styles.popoverBody}>
          <RipplePressable
            onPress={() => {
              setMenuOpen(false);
              onCopyText(sentence.originalText);
            }}
            style={styles.menuRow}>
            <AppIcon name="copy" size="xs" color={colors.muted} />
            <Text style={[styles.menuRowText, { color: colors.text }]}>{t('Скопировать текст')}</Text>
          </RipplePressable>

          {unsavedTokens.length > 0 ? (
            <RipplePressable
              onPress={() => {
                setMenuOpen(false);
                onAddAllTokensToVocab(sentence.id, unsavedTokens);
              }}
              style={styles.menuRow}>
              <AppIcon name="plus" size="xs" color={colors.muted} />
              <Text style={[styles.menuRowText, { color: colors.text }]}>
                {t('Добавить новые ({n})', { n: unsavedTokens.length })}
              </Text>
            </RipplePressable>
          ) : null}

          {canMoveUp || canMoveDown ? (
            <>
              <View style={[styles.menuDivider, { backgroundColor: colors.line }]} />
              {canMoveUp ? (
                <RipplePressable
                  onPress={() => {
                    setMenuOpen(false);
                    onMoveByOffset(sentence.id, -1);
                  }}
                  style={styles.menuRow}>
                  <AppIcon name="arrowUp" size="xs" color={colors.muted} />
                  <Text style={[styles.menuRowText, { color: colors.text }]}>{t('Поднять выше')}</Text>
                </RipplePressable>
              ) : null}
              {canMoveDown ? (
                <RipplePressable
                  onPress={() => {
                    setMenuOpen(false);
                    onMoveByOffset(sentence.id, 1);
                  }}
                  style={styles.menuRow}>
                  <AppIcon name="arrowDown" size="xs" color={colors.muted} />
                  <Text style={[styles.menuRowText, { color: colors.text }]}>{t('Опустить ниже')}</Text>
                </RipplePressable>
              ) : null}
            </>
          ) : null}

          <View style={[styles.menuDivider, { backgroundColor: colors.line }]} />

          <RipplePressable
            onPress={() => {
              setMenuOpen(false);
              onDelete(sentence.id);
            }}
            style={styles.menuRow}>
            <AppIcon name="trash" size="xs" color={colors.danger} />
            <Text style={[styles.menuRowText, { color: colors.danger }]}>{t('Удалить')}</Text>
          </RipplePressable>
        </View>
      </AnchoredPopover>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
  dragging: {
    opacity: 0.35,
  },
  dropLineWrap: {
    position: 'absolute',
    left: 6,
    right: 6,
    height: 6,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 20,
  },
  dropLineBefore: {
    top: -4,
  },
  dropLineAfter: {
    bottom: -4,
  },
  dropDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: DROP_BLUE,
    marginRight: -1,
  },
  dropLine: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: DROP_BLUE,
  },
  card: {
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
    gap: 13,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({ transition: 'border-color 120ms ease' } as object)
      : null),
  },
  cardCompact: {
    borderRadius: 13,
    padding: 12,
    gap: 10,
  },
  cardWebDraggable: {
    ...(Platform.OS === 'web'
      ? ({
          cursor: 'grab',
          userSelect: 'none',
        } as object)
      : null),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerPressArea: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  phraseBadge: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  gripWrap: {
    marginLeft: -4,
    marginTop: 5,
  },
  original: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
  },
  originalCompact: {
    fontSize: 15,
    lineHeight: 21,
  },
  trans: {
    fontSize: 14,
    lineHeight: 20,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subBlock: {
    gap: 8,
    minWidth: 0,
  },
  subBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  subBlockLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  addAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addAllText: {
    fontSize: 11,
    fontWeight: '600',
  },
  allSavedText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tokensWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    minWidth: 0,
  },
  tokenCard: {
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
    minWidth: 140,
    maxWidth: '100%',
    flexShrink: 1,
  },
  tokenCardCompact: {
    width: '100%',
    minWidth: 0,
  },
  tokenTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minWidth: 0,
  },
  tokenSurface: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  tokenBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  tokenBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tokenPlus: {
    fontSize: 10,
    fontWeight: '600',
    flexShrink: 0,
  },
  tokenMeta: {
    fontSize: 12,
    flexShrink: 1,
  },
  tokenRole: {
    fontSize: 11,
    lineHeight: 16,
    opacity: 0.8,
    flexShrink: 1,
  },
  rulesList: {
    gap: 8,
  },
  ruleLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  ruleLinkLevel: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ruleTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  summaryBox: {
    borderRadius: 10,
    padding: 11,
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 19,
  },
  popoverBody: {
    gap: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
  },
  menuRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 3,
    marginHorizontal: 6,
  },
});
