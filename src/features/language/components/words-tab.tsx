import { type ComponentRef, memo, type RefObject, useEffect, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, type TextInput, View } from 'react-native';

import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import { AddBox, PendingList } from '@/features/language/components/add-box';
import {
  isDialogOpen,
  isTyping,
  ListSkeleton,
  Message,
  Segments,
  StatusDot,
  TextButton,
} from '@/features/language/components/language-ui';
import { reviewLabel, WordPanel } from '@/features/language/components/word-panel';
import type { LanguageData, LanguageStore, PendingAdd } from '@/features/language/language-store';
import {
  isWordDueForReview,
  type LanguageRecord,
  VOCAB_STATUS_META,
  VOCAB_STATUS_ORDER,
  type VocabSortMode,
  type VocabStatus,
  type VocabWordRecord,
} from '@/features/language/types';
import { t, useLocale } from '@/i18n';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport } from '@/theme/colors';

const ROW = 40;
const ROW_MOBILE = 60;

type Filter = VocabStatus | 'all';
type Drop = { id: string; after: boolean };

function sortWords(words: VocabWordRecord[], sort: VocabSortMode): VocabWordRecord[] {
  if (sort === 'manual') return words;
  return [...words].sort((a, b) =>
    sort === 'recent'
      ? b.createdAt.localeCompare(a.createdAt)
      : a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }),
  );
}

export function WordsTab({
  store,
  language,
  data,
  failed,
  pending,
  query,
  onClearQuery,
  sort,
  hideTranslations,
  openId,
  onOpen,
  onBack,
  manual,
  onManualDone,
  addRef,
  active,
}: {
  store: LanguageStore;
  language: LanguageRecord;
  data: LanguageData | undefined;
  failed: boolean;
  pending: PendingAdd[];
  query: string;
  onClearQuery: () => void;
  sort: VocabSortMode;
  hideTranslations: boolean;
  openId: string | null;
  onOpen: (wordId: string | null) => void;
  onBack: () => void;
  manual: boolean;
  onManualDone: () => void;
  addRef: RefObject<ComponentRef<typeof TextInput> | null>;
  /** The keys work only while nothing covers the section. */
  active: boolean;
}) {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const { speak } = useSpeech();
  const listRef = useRef<FlatList<VocabWordRecord>>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);

  const words = data?.words ?? [];
  const search = query.trim().toLowerCase();
  const found = search
    ? words.filter((word) =>
        `${word.term} ${word.translation} ${word.reading} ${word.explanation}`
          .toLowerCase()
          .includes(search),
      )
    : words;
  const visible = sortWords(
    filter === 'all' ? found : found.filter((word) => word.status === filter),
    sort,
  );
  const opened = words.find((word) => word.id === openId);
  // On a computer the panel is never empty while there is something to show
  const selected = opened ?? (isDesktop ? visible[0] : undefined);
  const canMove = sort === 'manual' && !search;

  const move = (wordId: string, targetId: string, after: boolean) => {
    if (wordId === targetId) return;
    const rest = words.filter((word) => word.id !== wordId);
    const index = rest.findIndex((word) => word.id === targetId);
    void store.moveWord(language.id, wordId, (after ? rest[index + 1]?.id : targetId) ?? null);
  };
  const moveBy = (delta: -1 | 1) => {
    if (!selected) return;
    const target = visible[visible.indexOf(selected) + delta];
    if (target) move(selected.id, target.id, delta > 0);
  };

  const selectBy = (delta: number) => {
    const index = selected ? visible.indexOf(selected) : -1;
    const next = visible[Math.min(visible.length - 1, Math.max(0, index + delta))];
    if (!next) return;
    onOpen(next.id);
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-testid="word-${next.id}"]`);
      if (row) row.scrollIntoView({ block: 'nearest' });
      else listRef.current?.scrollToIndex({ index: visible.indexOf(next), viewPosition: 0.5, animated: false });
    });
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target) || isDialogOpen()) return;
    const onButton =
      event.target instanceof HTMLElement &&
      event.target !== document.body &&
      !event.target.closest('[data-testid="words-list"]');
    const status = VOCAB_STATUS_ORDER[['Digit1', 'Digit2', 'Digit3'].indexOf(event.code)];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (event.target instanceof HTMLElement && event.target.closest('[role="radiogroup"]')) return;
      selectBy(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.code === 'KeyN') addRef.current?.focus();
    else if (event.code === 'Space' && selected && !onButton) speak(selected.id, selected.term, language.code);
    else if (status && selected && selected.status !== status) {
      void store.updateWord(language.id, selected.id, { status });
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };
  const latestOnKey = useRef(onKey);
  useEffect(() => {
    latestOnKey.current = onKey;
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || !active || !isDesktop) return;
    const listener = (event: KeyboardEvent) => latestOnKey.current(event);
    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, [active, isDesktop]);

  const rowHeight = isDesktop ? ROW : ROW_MOBILE;
  const count = (status: VocabStatus) => found.filter((word) => word.status === status).length;

  const list = !data ? (
    failed ? (
      <Message title={t('Не удалось загрузить слова')}>
        <TextButton label={t('Повторить')} onPress={store.retry} />
      </Message>
    ) : (
      <ListSkeleton />
    )
  ) : words.length === 0 ? (
    pending.length > 0 ? null : (
      <Message
        title={t('Здесь появятся ваши слова')}
        text={t('Напишите слово сверху: перевод и примеры добавятся сами')}
      />
    )
  ) : visible.length === 0 ? (
    <Message title={search ? t('Ничего не нашлось') : t('В этом списке пока пусто')}>
      {search ? (
        <>
          <TextButton label={t('Сбросить поиск')} onPress={onClearQuery} />
          <TextButton
            icon="plus"
            label={t('Добавить «{text}»', { text: query.trim() })}
            onPress={() => {
              store.add(language.id, 'word', query);
              onClearQuery();
            }}
          />
        </>
      ) : (
        <TextButton label={t('Показать все')} onPress={() => setFilter('all')} />
      )}
    </Message>
  ) : (
    <FlatList
      ref={listRef}
      testID="words-list"
      data={visible}
      keyExtractor={(word) => word.id}
      getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
      initialNumToRender={24}
      windowSize={9}
      keyboardShouldPersistTaps="handled"
      style={styles.fill}
      contentContainerStyle={styles.listContent}
      renderItem={({ item }) => (
        <WordRow
          word={item}
          selected={isDesktop && item === selected}
          hideTranslation={hideTranslations}
          draggable={canMove && isDesktop}
          dragged={item.id === draggedId}
          drop={drop?.id === item.id ? (drop.after ? 'after' : 'before') : null}
          onOpen={onOpen}
          onDrag={setDraggedId}
          onHover={(id, after) => {
            if (drop?.id !== id || drop.after !== after) setDrop({ id, after });
          }}
          onDrop={() => {
            if (draggedId && drop) move(draggedId, drop.id, drop.after);
            setDraggedId(null);
            setDrop(null);
          }}
          onDragEnd={() => {
            setDraggedId(null);
            setDrop(null);
          }}
        />
      )}
    />
  );

  const panel = selected ? (
    <WordPanel
      key={selected.id}
      store={store}
      langId={language.id}
      languageCode={language.code}
      word={selected}
      canMove={canMove}
      onMove={moveBy}
      onBack={isDesktop ? undefined : onBack}
      onDeleted={() => {
        if (!isDesktop) return onBack();
        const index = visible.indexOf(selected);
        onOpen((visible[index + 1] ?? visible[index - 1])?.id ?? null);
      }}
    />
  ) : null;

  return (
    <View style={styles.split}>
      {/* The list stays in place under the word, so that "Back" returns to the same spot */}
      <View
        style={[
          styles.listPane,
          isDesktop ? [styles.listPaneDesktop, { borderColor: colors.line }] : null,
          !isDesktop && selected ? styles.gone : null,
        ]}>
        <View style={[styles.top, isDesktop ? null : styles.topMobile]}>
          <AddBox
            store={store}
            langId={language.id}
            place="words"
            inputRef={addRef}
            manual={manual}
            onManualDone={onManualDone}
          />
          {words.length > 0 ? (
            <Segments
              label={t('Какие слова показать')}
              value={filter}
              onChange={setFilter}
              options={[
                { key: 'all' as Filter, label: t('Все'), count: isDesktop ? undefined : found.length },
                ...VOCAB_STATUS_ORDER.map((key) => ({
                  key: key as Filter,
                  label: t(VOCAB_STATUS_META[key].pluralLabel),
                  count: count(key),
                  dot: VOCAB_STATUS_META[key].dotColor,
                })),
              ]}
            />
          ) : null}
        </View>
        <View style={styles.pendings}>
          <PendingList store={store} items={pending} />
        </View>
        <View style={styles.fill}>{list}</View>
      </View>
      {panel ? <View style={isDesktop ? styles.panelPane : styles.fill}>{panel}</View> : isDesktop ? (
        <View style={styles.panelPane} />
      ) : null}
    </View>
  );
}

const WordRow = memo(function WordRow({
  word,
  selected,
  hideTranslation,
  draggable,
  dragged,
  drop,
  onOpen,
  onDrag,
  onHover,
  onDrop,
  onDragEnd,
}: {
  word: VocabWordRecord;
  selected: boolean;
  hideTranslation: boolean;
  draggable: boolean;
  dragged: boolean;
  drop: 'before' | 'after' | null;
  onOpen: (wordId: string) => void;
  onDrag: (wordId: string) => void;
  onHover: (wordId: string, after: boolean) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}) {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const due = word.status !== 'new' && isWordDueForReview(word);
  const label = (
    <Text style={[styles.when, { color: due ? colors.warning : colors.muted }]}>
      {word.status === 'new' && !word.lastReviewedAt
        ? ''
        : reviewLabel(word)
          ? t('повтор {when}', { when: reviewLabel(word) })
          : ''}
    </Text>
  );
  const translation = (
    <Text numberOfLines={1} style={[styles.translation, { color: colors.muted }]}>
      {hideTranslation ? '•••' : word.translation}
    </Text>
  );

  const row = (
    <Pressable
      testID={`word-${word.id}`}
      role="button"
      aria-current={selected ? 'true' : undefined}
      onPress={() => onOpen(word.id)}
      style={({ hovered }: { hovered?: boolean }) => [
        styles.row,
        isDesktop ? null : styles.rowMobile,
        selected
          ? { backgroundColor: colors.surfaceActive }
          : hovered
            ? { backgroundColor: colors.surfaceSubtle }
            : null,
        dragged ? styles.dragged : null,
      ]}>
      <StatusDot status={word.status} />
      {isDesktop ? (
        <>
          <Text numberOfLines={1} style={[styles.term, { color: colors.text }]}>
            {word.term}
          </Text>
          {translation}
        </>
      ) : (
        <View style={styles.fillRow}>
          <Text numberOfLines={1} style={[styles.termMobile, { color: colors.text }]}>
            {word.term}
          </Text>
          {translation}
        </View>
      )}
      {label}
    </Pressable>
  );
  if (!isDesktop) return row;
  return (
    <WebDragBox
      draggable={draggable}
      onDragStart={(event) => {
        event.dataTransfer?.setData('text/plain', word.term);
        onDrag(word.id);
      }}
      onDragOver={(event: WebDomDragEvent) => {
        if (!draggable) return;
        event.preventDefault();
        const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
        onHover(word.id, event.clientY > box.top + box.height / 2);
      }}
      onDrop={(event) => {
        event.preventDefault();
        onDrop();
      }}
      onDragEnd={onDragEnd}>
      {row}
      {drop ? (
        <View
          pointerEvents="none"
          style={[
            styles.dropLine,
            { backgroundColor: colors.dropIndicator },
            drop === 'before' ? styles.dropBefore : styles.dropAfter,
          ]}
        />
      ) : null}
    </WebDragBox>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  fillRow: { flex: 1, minWidth: 0, gap: 1 },
  gone: { display: 'none' },
  split: { flex: 1, minHeight: 0, flexDirection: 'row' },
  listPane: { flex: 1, minWidth: 0, minHeight: 0 },
  listPaneDesktop: { flex: 1, minWidth: 340, maxWidth: 620, borderRightWidth: StyleSheet.hairlineWidth },
  panelPane: { flex: 1.1, minWidth: 0, minHeight: 0 },
  top: { gap: 12, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10 },
  topMobile: { paddingTop: 8 },
  pendings: { paddingHorizontal: 12 },
  listContent: { paddingHorizontal: 12, paddingBottom: 24 },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, borderRadius: 8 },
  rowMobile: { height: ROW_MOBILE, paddingHorizontal: 8 },
  dragged: { opacity: 0.4 },
  term: { flexShrink: 1, maxWidth: '55%', fontSize: 14, fontWeight: '500' },
  termMobile: { fontSize: 16, fontWeight: '500' },
  translation: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', fontSize: 14 },
  when: { fontSize: 13 },
  dropLine: { position: 'absolute', left: 8, right: 8, height: 2, borderRadius: 1 },
  dropBefore: { top: -1 },
  dropAfter: { bottom: -1 },
});
