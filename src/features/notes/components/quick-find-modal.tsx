import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { NotebookDialog } from '@/features/notes/components/notebook-dialog';
import { useNotebookContext } from '@/features/notes/notebook-context';
import { type PageSearchResult, searchNotePages } from '@/features/notes/notes-repository';
import { type NotePageRecord, resolveNotePageIcon } from '@/features/notes/types';
import { t, tStored, useLocale } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

const RECENT_COUNT = 8;
const SEARCH_DELAY = 180;
const isMac = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

function Highlighted({ text, query }: { text: string; query: string }) {
  const colors = useThemeColors();
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <Text style={{ color: colors.accent }}>{text.slice(at, at + query.length)}</Text>
      {text.slice(at + query.length)}
    </>
  );
}

export function QuickFindModal({ onClose }: { onClose: () => void }) {
  useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const { pages: loaded, activePageId, openPage, addPage } = useNotebookContext();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [found, setFound] = useState<{ query: string; results: PageSearchResult[] } | null>(null);
  const clean = query.trim();

  useEffect(() => {
    if (!clean) return;
    let stale = false;
    const timer = setTimeout(() => {
      searchNotePages(clean).then(
        (results) => !stale && setFound({ query: clean, results }),
        // Offline: titles are still searched on the device
        () => !stale && setFound({ query: clean, results: [] }),
      );
    }, SEARCH_DELAY);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [clean]);

  const pages = loaded ?? [];
  const byId = new Map(pages.map((page) => [page.id, page]));
  const titleOf = (page: NotePageRecord) => tStored(page.title.trim()) || t('Без названия');
  const pathOf = (page: NotePageRecord) => {
    const names: string[] = [];
    const seen = new Set([page.id]);
    let parent = page.parentId ? byId.get(page.parentId) : undefined;
    while (parent && !seen.has(parent.id)) {
      seen.add(parent.id);
      names.unshift(titleOf(parent));
      parent = parent.parentId ? byId.get(parent.parentId) : undefined;
    }
    return names.join(' / ');
  };

  const settled = found?.query === clean;
  // While the next answer is on its way the previous one stays, so rows do not jump
  const snippets = new Map(clean ? found?.results.map((r) => [r.pageId, r.snippet]) : []);
  const byTitle = pages.filter((page) => titleOf(page).toLowerCase().includes(clean.toLowerCase()));
  const titleIds = new Set(byTitle.map((page) => page.id));
  const matches = clean
    ? [...byTitle, ...pages.filter((page) => snippets.has(page.id) && !titleIds.has(page.id))]
    : pages
        .filter((page) => page.id !== activePageId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, RECENT_COUNT);
  const count = matches.length + (clean ? 1 : 0);
  const index = Math.min(selected, Math.max(0, count - 1));

  const create = () => {
    onClose();
    addPage(null, clean);
  };
  const choose = (at: number) => {
    const page = matches[at];
    if (page) {
      onClose();
      openPage(page.id);
    } else if (clean && settled) {
      create();
    }
  };

  const row = (key: string, at: number, onPress: () => void, content: React.ReactNode) => (
    <Pressable
      key={key}
      role="option"
      aria-selected={at === index}
      tabIndex={-1}
      onPress={onPress}
      onHoverIn={() => setSelected(at)}
      ref={(node) => {
        if (at === index && Platform.OS === 'web') {
          (node as unknown as HTMLElement | null)?.scrollIntoView?.({ block: 'nearest' });
        }
      }}
      style={[
        styles.row,
        isDesktop ? null : styles.rowMobile,
        at === index && isDesktop ? { backgroundColor: colors.surfaceActive } : null,
      ]}>
      {content}
    </Pressable>
  );

  return (
    <NotebookDialog label={t('Найти')} onClose={onClose}>
      <View style={[styles.search, { borderBottomColor: colors.line }]}>
        <AppIcon name="search" size={17} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={(value) => {
            setQuery(value);
            setSelected(0);
          }}
          onKeyPress={(event) => {
            const native = event.nativeEvent as unknown as KeyboardEvent;
            const step = native.key === 'ArrowDown' ? 1 : native.key === 'ArrowUp' ? -1 : 0;
            if (step && count > 0) {
              event.preventDefault();
              setSelected((index + step + count) % count);
            } else if (native.key === 'Enter' && Platform.OS === 'web') {
              event.preventDefault();
              if (native.isComposing) return;
              if ((native.ctrlKey || native.metaKey) && clean) create();
              else choose(index);
            }
          }}
          onSubmitEditing={Platform.OS === 'web' ? undefined : () => choose(index)}
          autoFocus
          returnKeyType="search"
          aria-label={t('Найти страницу или текст')}
          placeholder={t('Найти страницу или текст')}
          placeholderTextColor={colors.muted}
          style={[styles.input, { color: colors.text }]}
        />
        {isDesktop ? null : (
          <Pressable role="button" hitSlop={10} onPress={onClose}>
            <Text style={[styles.title, { color: colors.muted }]}>{t('Отмена')}</Text>
          </Pressable>
        )}
      </View>

      <ScrollView role="list" style={styles.results} keyboardShouldPersistTaps="always">
        {!clean && matches.length > 0 ? (
          <Text style={[styles.caption, { color: colors.muted }]}>{t('Недавние')}</Text>
        ) : null}
        {matches.map((page, at) => {
          const detail = (clean && !titleIds.has(page.id) && snippets.get(page.id)) || pathOf(page);
          return row(
            page.id,
            at,
            () => choose(at),
            <>
              <AppIcon name={resolveNotePageIcon(page.icon)} size={16} color={colors.muted} />
              <View style={styles.texts}>
                <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
                  <Highlighted text={titleOf(page)} query={clean} />
                </Text>
                {detail ? (
                  <Text numberOfLines={1} style={[styles.detail, { color: colors.muted }]}>
                    <Highlighted text={detail} query={clean} />
                  </Text>
                ) : null}
              </View>
            </>,
          );
        })}
        {clean
          ? row(
              'create',
              matches.length,
              create,
              <>
                <AppIcon name="plus" size={16} color={colors.muted} />
                <Text numberOfLines={1} style={[styles.title, styles.texts, { color: colors.text }]}>
                  {t('Создать страницу «{title}»', { title: clean })}
                </Text>
                {isDesktop ? (
                  <Text style={[styles.detail, { color: colors.muted }]}>
                    {matches.length === 0 ? 'Enter' : isMac ? '⌘ Enter' : 'Ctrl Enter'}
                  </Text>
                ) : null}
              </>,
            )
          : null}
      </ScrollView>
    </NotebookDialog>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 16,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  results: { padding: 6, maxHeight: 420 },
  caption: { fontSize: 12, paddingHorizontal: 10, paddingTop: 6, paddingBottom: 4 },
  row: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  rowMobile: { minHeight: 50 },
  texts: { flex: 1, minWidth: 0 },
  title: { fontSize: 14 },
  detail: { fontSize: 12, marginTop: 1 },
});
