import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import { WordCardItem } from '@/features/language/components/word-card-item';
import {
  VOCAB_STATUS_META,
  VOCAB_STATUS_ORDER,
  type VocabStatus,
  type VocabWordRecord,
} from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type Props = {
  wordsByStatus: Record<VocabStatus, VocabWordRecord[]>;
  languageCode: string;
  speakingId: string | null;
  colors: ThemeColors;
  isDesktop: boolean;
  knownCollapsed: boolean;
  onToggleKnownCollapsed: () => void;
  mobileActiveStatus?: VocabStatus;
  quickWordDraft: string;
  onChangeQuickWordDraft: (value: string) => void;
  onQuickAddWord: (withAi: boolean) => void;
  aiBusy: 'word' | 'examples' | 'sentence' | null;
  searchActive: boolean;
  draggingWordId: string | null;
  wordDropTarget: { id: string; position: 'before' | 'after' } | null;
  statusDropHover: VocabStatus | null;
  onSetStatusDropHover: (status: VocabStatus | null) => void;
  onDropWordOnStatus: (event: WebDomDragEvent, targetStatus: VocabStatus) => void;
  onSpeak: (id: string, text: string, langCode: string, rate?: number) => void;
  onOpen: (wordId: string) => void;
  onChangeStatus: (word: VocabWordRecord, status: VocabStatus) => void;
  onGenerateExamples: (word: VocabWordRecord) => void;
  onMoveByOffset: (wordId: string, delta: -1 | 1, columnList: VocabWordRecord[]) => void;
  onDelete: (wordId: string) => void;
  onDragStart: (wordId: string) => void;
  onDragEnd: () => void;
  onDragOverWord: (targetId: string, pos: 'before' | 'after') => void;
  onDragLeaveWord: (targetId: string) => void;
  onDropWordOnWord: (
    draggedWordId: string,
    targetWordId: string,
    position: 'before' | 'after',
  ) => void;
};

export function VocabKanbanBoard({
  wordsByStatus,
  languageCode,
  speakingId,
  colors,
  isDesktop,
  knownCollapsed,
  onToggleKnownCollapsed,
  mobileActiveStatus = 'new',
  quickWordDraft,
  onChangeQuickWordDraft,
  onQuickAddWord,
  aiBusy,
  searchActive,
  draggingWordId,
  wordDropTarget,
  statusDropHover,
  onSetStatusDropHover,
  onDropWordOnStatus,
  onSpeak,
  onOpen,
  onChangeStatus,
  onGenerateExamples,
  onMoveByOffset,
  onDelete,
  onDragStart,
  onDragEnd,
  onDragOverWord,
  onDragLeaveWord,
  onDropWordOnWord,
}: Props) {
  useLocale();

  function renderQuickAdd() {
    if (searchActive) {
      return null;
    }
    const disabled = quickWordDraft.trim().length === 0 || aiBusy !== null;

    return (
      <View
        style={[
          styles.quickAddWrap,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}>
        <TextInput
          value={quickWordDraft}
          onChangeText={onChangeQuickWordDraft}
          onSubmitEditing={() => onQuickAddWord(false)}
          placeholder={t('Новое слово…')}
          placeholderTextColor={colors.muted}
          style={[styles.quickAddInput, { color: colors.text }]}
        />
        <RipplePressable
          accessibilityLabel={t('Добавить и разобрать с ИИ')}
          disabled={disabled}
          onPress={() => onQuickAddWord(true)}
          style={StyleSheet.flatten([
            styles.quickAddIconBtn,
            { backgroundColor: colors.surfaceSubtle },
            disabled ? styles.disabled : null,
          ])}>
          {aiBusy === 'word' ? (
            <ActivityIndicator size="small" color={colors.text} />
          ) : (
            <AppIcon name="sparkles" size="xs" color={colors.text} />
          )}
        </RipplePressable>

        <RipplePressable
          accessibilityLabel={t('Быстро добавить слово')}
          disabled={disabled}
          onPress={() => onQuickAddWord(false)}
          style={StyleSheet.flatten([
            styles.quickAddSubmitBtn,
            { backgroundColor: colors.accent },
            disabled ? styles.disabled : null,
          ])}>
          <AppIcon name="plus" size="xs" color={colors.accentText} />
        </RipplePressable>
      </View>
    );
  }

  function emptyMessage(status: VocabStatus): string {
    if (searchActive) {
      return t('Нет совпадений');
    }
    if (status === 'new') {
      return t('Добавьте слово выше или кликните по слову в предложении');
    }
    if (status === 'learning') {
      return t('Перетащите сюда слово из «Новых» или нажмите →');
    }
    return t('Сюда попадают выученные слова');
  }

  function renderColumn(status: VocabStatus) {
    const meta = VOCAB_STATUS_META[status];
    const items = wordsByStatus[status];
    const isDropOver = statusDropHover === status;
    const isKnown = status === 'known';

    if (isDesktop && isKnown && knownCollapsed) {
      return (
        <WebDragBox
          key={status}
          onDragOver={(event) => {
            if (!draggingWordId) {
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            if (event.dataTransfer) {
              event.dataTransfer.dropEffect = 'move';
            }
            if (statusDropHover !== status) {
              onSetStatusDropHover(status);
            }
          }}
          onDragLeave={() => {
            if (statusDropHover === status) {
              onSetStatusDropHover(null);
            }
          }}
          onDrop={(event) => onDropWordOnStatus(event, status)}
          style={[
            styles.collapsedRail,
            {
              backgroundColor: isDropOver
                ? withAlpha(meta.dotColor, colors.isDark ? 0.2 : 0.14)
                : colors.surfaceSubtle,
              borderColor: isDropOver ? meta.dotColor : colors.line,
            },
          ]}>
          <RipplePressable
            accessibilityLabel={t('Развернуть колонку «Знаю»')}
            onPress={onToggleKnownCollapsed}
            style={styles.collapsedRailPress}>
            <AppIcon name="chevronLeft" size="xs" color={isDropOver ? meta.dotColor : colors.muted} />
            <View style={[styles.statusDot, { backgroundColor: meta.dotColor }]} />
            <View
              style={[
                styles.countPill,
                {
                  backgroundColor: withAlpha(meta.dotColor, colors.isDark ? 0.18 : 0.14),
                },
              ]}>
              <Text style={[styles.countPillText, { color: meta.dotColor }]}>{items.length}</Text>
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.collapsedRailTitle,
                { color: isDropOver ? meta.dotColor : colors.muted },
              ]}>
              {t(meta.pluralLabel)}
            </Text>
          </RipplePressable>
        </WebDragBox>
      );
    }

    const columnContent = (
      <>
        {isDesktop ? (
          <View style={styles.colHeader}>
            <View style={styles.colHeaderLeft}>
              <View style={[styles.statusDot, { backgroundColor: meta.dotColor }]} />
              <Text style={[styles.colTitle, { color: colors.text }]}>{t(meta.pluralLabel)}</Text>
              <View
                style={[
                  styles.countPill,
                  {
                    backgroundColor: withAlpha(meta.dotColor, colors.isDark ? 0.18 : 0.12),
                  },
                ]}>
                <Text style={[styles.countPillText, { color: meta.dotColor }]}>{items.length}</Text>
              </View>
            </View>

            {isKnown ? (
              <RipplePressable
                accessibilityLabel={t('Свернуть колонку «Знаю»')}
                onPress={onToggleKnownCollapsed}
                style={styles.colCollapseBtn}>
                <AppIcon name="chevronRight" size="xs" color={colors.muted} />
              </RipplePressable>
            ) : null}
          </View>
        ) : null}

        {status === 'new' ? renderQuickAdd() : null}

        {items.length === 0 ? (
          <View
            style={[
              styles.emptyColBox,
              {
                borderColor: isDropOver ? meta.dotColor : colors.line,
                backgroundColor: isDropOver
                  ? withAlpha(meta.dotColor, colors.isDark ? 0.12 : 0.08)
                  : 'transparent',
              },
            ]}>
            <Text style={[styles.emptyColText, { color: isDropOver ? meta.dotColor : colors.muted }]}>
              {isDropOver
                ? t('Отпустите, чтобы перенести сюда')
                : emptyMessage(status)}
            </Text>
          </View>
        ) : (
          <View style={styles.cardsStack}>
            {items.map((word, index) => (
              <WordCardItem
                key={word.id}
                word={word}
                languageCode={languageCode}
                speakingId={speakingId}
                colors={colors}
                isDesktop={isDesktop}
                layoutMode="column"
                canDrag={Platform.OS === 'web'}
                canMoveUp={index > 0}
                canMoveDown={index < items.length - 1}
                isDragging={draggingWordId === word.id}
                dropIndicator={wordDropTarget?.id === word.id ? wordDropTarget.position : null}
                onSpeak={onSpeak}
                onOpen={onOpen}
                onChangeStatus={onChangeStatus}
                onGenerateExamples={onGenerateExamples}
                onMoveByOffset={(id, delta) => onMoveByOffset(id, delta, items)}
                onDelete={onDelete}
                onDragStart={(id) => onDragStart(id)}
                onDragEnd={onDragEnd}
                onDragOver={onDragOverWord}
                onDragLeave={onDragLeaveWord}
                onDropWord={onDropWordOnWord}
              />
            ))}
          </View>
        )}
      </>
    );

    if (!isDesktop) {
      return (
        <ScrollView
          key={status}
          style={styles.mobileScroll}
          contentContainerStyle={styles.mobileScrollContent}
          keyboardShouldPersistTaps="handled">
          {columnContent}
        </ScrollView>
      );
    }

    return (
      <WebDragBox
        key={status}
        onDragOver={(event) => {
          if (!draggingWordId) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          if (statusDropHover !== status) {
            onSetStatusDropHover(status);
          }
        }}
        onDragLeave={() => {
          if (statusDropHover === status) {
            onSetStatusDropHover(null);
          }
        }}
        onDrop={(event) => onDropWordOnStatus(event, status)}
        style={[
          styles.column,
          {
            backgroundColor: isDropOver
              ? withAlpha(meta.dotColor, colors.isDark ? 0.1 : 0.07)
              : colors.surfaceSubtle,
            borderColor: isDropOver ? meta.dotColor : colors.line,
          },
        ]}>
        <ScrollView
          style={styles.colScroll}
          contentContainerStyle={styles.colScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {columnContent}
        </ScrollView>
      </WebDragBox>
    );
  }

  if (!isDesktop) {
    return renderColumn(mobileActiveStatus);
  }

  return (
    <View style={styles.boardRow}>
      {VOCAB_STATUS_ORDER.map((status) => renderColumn(status))}
    </View>
  );
}

const styles = StyleSheet.create({
  boardRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 0,
  },
  column: {
    flex: 1,
    minWidth: 220,
    minHeight: 0,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({ transition: 'background-color 140ms ease, border-color 140ms ease' } as object)
      : null),
  },
  colScroll: {
    flex: 1,
  },
  colScrollContent: {
    padding: 12,
    gap: 10,
    paddingBottom: 24,
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 2,
  },
  colHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  colTitle: {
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
  colCollapseBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedRail: {
    width: 54,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? ({ transition: 'background-color 140ms ease, border-color 140ms ease' } as object)
      : null),
  },
  collapsedRailPress: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 4,
    gap: 10,
  },
  collapsedRailTitle: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  quickAddWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 11,
    paddingRight: 5,
    paddingVertical: 5,
  },
  quickAddInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    paddingVertical: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  quickAddIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddSubmitBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  cardsStack: {
    gap: 8,
  },
  emptyColBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingVertical: 22,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  emptyColText: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  mobileScroll: {
    flex: 1,
  },
  mobileScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 10,
  },
});
