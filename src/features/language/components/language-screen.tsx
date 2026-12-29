import { type Href, router, Slot, useGlobalSearchParams, usePathname } from 'expo-router';
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { type MenuAction, MenuList, MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import { useAuth } from '@/features/auth/auth-context';
import { AddLanguageDialog } from '@/features/language/components/add-language-dialog';
import { GrammarCheatSheetView } from '@/features/language/components/grammar-cheatsheet-view';
import {
  Delayed,
  IconButton,
  isDialogOpen,
  isTyping,
  ListSkeleton,
  Message,
  readChoice,
  saveChoice,
  TextButton,
  webOnly,
} from '@/features/language/components/language-ui';
import { ReadingTab } from '@/features/language/components/reading-tab';
import { StudyScreen } from '@/features/language/components/study-screen';
import { ReviewBar } from '@/features/language/components/word-panel';
import { WordsTab } from '@/features/language/components/words-tab';
import { getLanguageStore } from '@/features/language/language-store';
import {
  isWordDueForReview,
  VOCAB_SORT_META,
  type VocabSortMode,
} from '@/features/language/types';
import { useUndoRedoHotkeys } from '@/hooks/use-undo-redo';
import { t, tStored, useLocale } from '@/i18n';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport } from '@/theme/colors';

const TABS = ['words', 'read', 'grammar'] as const;
type Tab = (typeof TABS)[number];
const SORTS = ['recent', 'manual', 'alpha'] as const satisfies readonly VocabSortMode[];

const hrefOf = (tab: Tab, openId?: string | null) =>
  `/language?tab=${tab}${openId ? `&open=${encodeURIComponent(openId)}` : ''}` as Href;

export function LanguageScreen() {
  useLocale();
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <LanguageSection key={user.id} userId={user.id} />
      <View style={styles.gone}>
        <Slot />
      </View>
    </>
  );
}

function LanguageSection({ userId }: { userId: string }) {
  const colors = useThemeColors();
  const toast = useToast();
  const { isDesktop } = useViewport();
  const { speak, speakingId } = useSpeech();
  const store = getLanguageStore(userId);
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const { languages, activeId } = state;
  const language = languages.find((lang) => lang.id === activeId);
  const data = activeId ? state.data[activeId] : undefined;

  // Other sections cover this one without closing it: keep the place they cover
  const isFocused = usePathname() === '/language';
  const params = useGlobalSearchParams<{ tab?: string; open?: string }>();
  const [place, setPlace] = useState<{ tab: Tab; open: string | null }>(() => ({
    tab: readChoice('sotaq_lang_tab', TABS),
    open: null,
  }));
  const addressedTab = TABS.find((item) => item === params.tab);
  const addressedOpen = typeof params.open === 'string' ? params.open : null;
  if (isFocused && addressedTab && (addressedTab !== place.tab || addressedOpen !== place.open)) {
    setPlace({ tab: addressedTab, open: addressedOpen });
  }
  const { tab } = place;
  useEffect(() => saveChoice('sotaq_lang_tab', tab), [tab]);

  // On a computer the list and the opened item are both in view, so picking one is not a new place
  const [picked, setPicked] = useState<Record<'words' | 'read', string | null>>({ words: null, read: null });
  const openIn = (nextTab: 'words' | 'read', id: string | null) => {
    if (isDesktop) {
      setPicked((current) => ({ ...current, [nextTab]: id }));
      if (nextTab !== tab) router.push(hrefOf(nextTab));
    } else if (id) router.push(hrefOf(nextTab, id));
  };
  const openId = (nextTab: 'words' | 'read') =>
    isDesktop ? picked[nextTab] : tab === nextTab ? place.open : null;
  const back = () => (router.canGoBack() ? router.back() : router.replace(hrefOf(tab)));

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sort, setSort] = useState<VocabSortMode>(() => readChoice('sotaq_lang_sort', SORTS));
  const [hideTranslations, setHideTranslations] = useState(false);
  const [manual, setManual] = useState(false);
  const [studying, setStudying] = useState(false);
  const [focusRule, setFocusRule] = useState<string | null>(null);
  const clearFocusRule = useCallback(() => setFocusRule(null), []);
  const [dialog, setDialog] = useState<'create' | 'edit' | null>(null);
  const [menu, setMenu] = useState<{ kind: 'languages' | 'more'; anchor: AnchorRect } | null>(null);

  const languagesRef = useRef<ComponentRef<typeof View>>(null);
  const moreRef = useRef<ComponentRef<typeof View>>(null);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const wordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const textInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (isFocused) void store.load();
  }, [store, isFocused]);

  const onAdded = (type: 'words' | 'read', langId: string, id: string, existed: boolean) => {
    if (langId !== activeId) return;
    if (type === 'read') openIn('read', id);
    else if (tab !== 'words') {
      toast.show({
        title: existed ? t('Уже есть в словаре') : t('Слово добавлено'),
        tone: 'success',
        action: { label: t('Открыть'), onPress: () => openIn('words', id) },
      });
    } else if (existed) {
      toast.show({ title: t('Уже есть в словаре'), tone: 'info' });
      openIn('words', id);
    } else if (isDesktop && !document.activeElement?.closest('[data-testid="word-panel"]')) {
      openIn('words', id);
    }
  };
  const onEvent = useRef<Parameters<typeof store.listen>[0]>(() => {});
  useEffect(() => {
    onEvent.current = (event) => {
      if (event.type === 'error') {
        toast.show({ title: event.title, description: event.message, tone: 'warning' });
      } else if (event.type === 'word') onAdded('words', event.langId, event.wordId, event.existed);
      else onAdded('read', event.langId, event.sentenceId, false);
    };
  });
  useEffect(() => store.listen((event) => onEvent.current(event)), [store]);

  const step = async (direction: 'undo' | 'redo') => {
    if (await store[direction]()) {
      toast.show({ title: direction === 'undo' ? t('Отменено') : t('Возвращено'), tone: 'undo' });
    }
  };
  useUndoRedoHotkeys({
    enabled: isFocused && !studying && !dialog,
    onUndo: () => void step('undo'),
    onRedo: () => void step('redo'),
  });

  const openSearch = () => {
    setSearchOpen(true);
    setTimeout(() => searchRef.current?.focus(), 0);
  };
  const closeSearch = () => {
    setQuery('');
    setSearchOpen(false);
  };
  const keysActive = isFocused && !studying && !dialog && !menu;
  useEffect(() => {
    if (Platform.OS !== 'web' || !keysActive) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Slash' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target) || isDialogOpen()) return;
      event.preventDefault();
      setSearchOpen(true);
      setTimeout(() => searchRef.current?.focus(), 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keysActive]);

  if (state.phase === 'error') {
    return (
      <Message title={t('Не удалось загрузить языки')}>
        <TextButton label={t('Повторить')} onPress={store.retry} />
      </Message>
    );
  }
  if (state.phase === 'loading') {
    return (
      <Delayed>
        <ScreenLoader />
      </Delayed>
    );
  }

  const languageDialog = (
    <AddLanguageDialog
      visible={dialog !== null}
      mode={dialog ?? 'create'}
      language={dialog === 'edit' ? language : null}
      canDelete={languages.length > 1}
      existingCodes={new Set(languages.map((lang) => lang.code.toLowerCase()))}
      onClose={() => setDialog(null)}
      onCreate={(input) => store.createLanguage(input)}
      onUpdate={(id, input) => store.updateLanguage(id, input)}
      onDelete={(id) => store.deleteLanguage(id)}
    />
  );
  if (!language) {
    return (
      <>
        <Message title={t('Какой язык учим?')}>
          <TextButton primary label={t('Добавить язык')} onPress={() => setDialog('create')} />
        </Message>
        {languageDialog}
      </>
    );
  }

  const words = data?.words ?? [];
  const due = words.filter((word) => isWordDueForReview(word)).length;
  const reviewLabel = due > 0 ? t('Повторить {count}', { count: due }) : t('Тренировка');
  const pending = state.pending.filter((item) => item.langId === language.id);
  const failed = Boolean(state.failed[language.id]);

  const selectLanguage = (id: string) => {
    setPicked({ words: null, read: null });
    setManual(false);
    closeSearch();
    store.selectLanguage(id);
    if (place.open) router.replace(hrefOf(tab));
  };

  const deleteRule = (ruleId: string) => {
    void store.deleteRule(language.id, ruleId);
    const undoStep = store.lastStep();
    toast.show({
      title: t('Правило удалено'),
      tone: 'undo',
      action: { label: t('Вернуть'), onPress: () => void store.undo(undoStep) },
    });
  };
  const run = (action: () => void) => () => {
    setMenu(null);
    setTimeout(action, 0);
  };
  const startManual = () => {
    setMenu(null);
    setTimeout(() => {
      setManual(true);
      wordInputRef.current?.focus();
    }, 0);
  };
  const history: MenuAction[] = [
    ...(state.canUndo
      ? [{ key: 'undo', label: t('Отменить'), icon: 'undo' as const, onPress: run(() => void step('undo')) }]
      : []),
    ...(state.canRedo
      ? [{ key: 'redo', label: t('Вернуть'), icon: 'redo' as const, onPress: run(() => void step('redo')) }]
      : []),
  ];
  const moreItems: MenuAction[] =
    tab === 'words'
      ? [
          ...SORTS.map((key) => ({
            key,
            label: t(VOCAB_SORT_META[key].label),
            icon: ({ recent: 'clock', manual: 'grip', alpha: 'text' } as const)[key],
            checked: sort === key,
            onPress: run(() => {
              saveChoice('sotaq_lang_sort', key);
              setSort(key);
            }),
          })),
          {
            key: 'hide',
            label: t('Скрыть переводы'),
            icon: 'subtitles',
            checked: hideTranslations,
            onPress: run(() => setHideTranslations(!hideTranslations)),
          },
          {
            key: 'manual',
            label: t('Добавить без перевода'),
            icon: 'edit',
            onPress: startManual,
          },
          ...history,
        ]
      : tab === 'read'
        ? history
        : [];

  const languageItems: MenuAction[] = [
    ...languages.map((lang) => {
      const count = state.data[lang.id]?.words.length ?? state.stats[lang.id]?.wordCount ?? 0;
      return {
        key: lang.id,
        label: count > 0 ? `${tStored(lang.name)} · ${count}` : tStored(lang.name),
        icon: 'language' as const,
        checked: lang.id === language.id,
        onPress: run(() => selectLanguage(lang.id)),
      };
    }),
    { key: 'add', label: t('Добавить язык'), icon: 'plus', onPress: run(() => setDialog('create')) },
    { key: 'edit', label: t('Изменить язык'), icon: 'edit', onPress: run(() => setDialog('edit')) },
  ];

  const languageButton = (
    <View ref={languagesRef} collapsable={false} style={styles.shrink}>
      <Pressable
        role="button"
        aria-label={t('Язык: {name}', { name: tStored(language.name) })}
        onPress={() =>
          measureAnchor(languagesRef.current, (anchor) => setMenu({ kind: 'languages', anchor }))
        }
        style={({ hovered }: { hovered?: boolean }) => [
          styles.language,
          isDesktop ? null : styles.touch,
          hovered ? { backgroundColor: colors.surfaceSubtle } : null,
        ]}>
        <Text numberOfLines={1} style={[styles.languageName, { color: colors.text }]}>
          {tStored(language.name)}
        </Text>
        <AppIcon name="chevronDown" size={14} color={colors.muted} />
      </Pressable>
    </View>
  );

  const labels: Record<Tab, string> = {
    words: t('Слова'),
    read: t('Чтение'),
    grammar: t('Грамматика'),
  };
  const tabs = (
    <View role="tablist" style={[styles.tabs, isDesktop ? null : styles.tabsMobile]}>
      {TABS.map((key) => (
        <Pressable
          key={key}
          role="tab"
          aria-selected={tab === key}
          onPress={() => {
            if (tab === key && !place.open) return;
            setQuery('');
            setSearchOpen(false);
            router.push(hrefOf(key));
          }}
          style={({ hovered }: { hovered?: boolean }) => [
            styles.tab,
            isDesktop ? null : styles.tabMobile,
            tab === key
              ? { backgroundColor: colors.surfaceActive }
              : hovered
                ? { backgroundColor: colors.surfaceSubtle }
                : null,
          ]}>
          <Text style={[styles.tabText, { color: tab === key ? colors.text : colors.muted }]}>
            {labels[key]}
            {key === 'words' && isDesktop && words.length > 0 ? (
              <Text style={{ color: colors.muted }}>{`  ${words.length}`}</Text>
            ) : null}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  const searchLabel = {
    words: t('Найти слово'),
    read: t('Найти текст'),
    grammar: t('Найти правило'),
  }[tab];
  const search = searchOpen ? (
    <View
      style={[
        styles.search,
        isDesktop ? styles.searchDesktop : styles.searchMobile,
        { backgroundColor: colors.surface },
      ]}>
      <AppIcon name="search" size={15} color={colors.muted} />
      <TextInput
        ref={searchRef}
        aria-label={searchLabel}
        value={query}
        onChangeText={setQuery}
        onBlur={() => {
          if (!query && isDesktop) setSearchOpen(false);
        }}
        onKeyPress={(event) => {
          if (event.nativeEvent.key === 'Escape') closeSearch();
        }}
        placeholder={searchLabel}
        placeholderTextColor={colors.muted}
        style={[
          styles.searchInput,
          isDesktop ? null : styles.searchInputMobile,
          { color: colors.text },
          webOnly({ outlineStyle: 'none' }),
        ]}
      />
      <IconButton icon="close" size={14} label={t('Закрыть поиск')} onPress={closeSearch} />
    </View>
  ) : (
    <IconButton icon="search" label={searchLabel} onPress={openSearch} />
  );
  const more =
    moreItems.length > 0 ? (
      <View ref={moreRef} collapsable={false}>
        <IconButton
          icon="more"
          label={t('Ещё')}
          onPress={() => measureAnchor(moreRef.current, (anchor) => setMenu({ kind: 'more', anchor }))}
        />
      </View>
    ) : null;

  const itemOpen = !isDesktop && Boolean(place.open);

  return (
    <View style={styles.root}>
      {isDesktop ? (
        <View style={[styles.header, { borderColor: colors.line }]}>
          {languageButton}
          {tabs}
          <View style={styles.fill} />
          {search}
          {more}
          {words.length > 0 ? (
            <TextButton
              icon="study"
              primary={due > 0}
              label={reviewLabel}
              onPress={() => setStudying(true)}
            />
          ) : null}
        </View>
      ) : itemOpen ? null : (
        <View>
          <View style={styles.headerMobile}>
            {searchOpen ? (
              search
            ) : (
              <>
                {languageButton}
                <View style={styles.fill} />
                {search}
                {more}
              </>
            )}
          </View>
          {tabs}
        </View>
      )}

      {tab === 'words' ? (
        <WordsTab
          key={language.id}
          store={store}
          language={language}
          data={data}
          failed={failed}
          pending={pending}
          query={query}
          onClearQuery={closeSearch}
          sort={sort}
          hideTranslations={hideTranslations}
          openId={openId('words')}
          onOpen={(id) => openIn('words', id)}
          onBack={back}
          manual={manual}
          onManualDone={() => setManual(false)}
          addRef={wordInputRef}
          active={keysActive}
        />
      ) : tab === 'read' ? (
        <ReadingTab
          key={language.id}
          store={store}
          language={language}
          data={data}
          failed={failed}
          pending={pending}
          query={query}
          openId={openId('read')}
          onOpen={(id) => openIn('read', id)}
          onBack={back}
          onOpenWord={(id) => openIn('words', id)}
          onOpenRule={(ruleKey) => {
            setFocusRule(ruleKey);
            router.push(hrefOf('grammar'));
          }}
          addRef={textInputRef}
        />
      ) : data ? (
        <GrammarCheatSheetView
          key={language.id}
          language={language}
          isDesktop={isDesktop}
          colors={colors}
          speakingId={speakingId}
          personalRules={data.rules}
          focusRuleKey={focusRule}
          query={query}
          onClearFocusRuleKey={clearFocusRule}
          onDeletePersonalRule={(rule) => deleteRule(rule.id)}
          onSpeak={speak}
        />
      ) : failed ? (
        <Message title={t('Не удалось загрузить правила')}>
          <TextButton label={t('Повторить')} onPress={store.retry} />
        </Message>
      ) : (
        <ListSkeleton />
      )}

      {!isDesktop && tab === 'words' && !itemOpen && words.length > 0 ? (
        <ReviewBar label={reviewLabel} primary={due > 0} onPress={() => setStudying(true)} />
      ) : null}

      {menu ? (
        <MenuSurface
          anchor={menu.anchor}
          height={(menu.kind === 'more' ? moreItems : languageItems).length * 34 + 10}
          onClose={() => setMenu(null)}>
          <MenuList items={menu.kind === 'more' ? moreItems : languageItems} />
        </MenuSurface>
      ) : null}
      {studying ? (
        <StudyScreen
          store={store}
          language={language}
          words={words}
          onClose={() => setStudying(false)}
        />
      ) : null}
      {languageDialog}
    </View>
  );
}

const styles = StyleSheet.create({
  gone: { display: 'none' },
  root: { flex: 1, minHeight: 0 },
  fill: { flex: 1 },
  shrink: { flexShrink: 1, minWidth: 0 },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerMobile: { height: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: 8, paddingRight: 4 },
  language: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 8 },
  touch: { height: 44 },
  languageName: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  tabs: { flexDirection: 'row', gap: 2, marginLeft: 6 },
  tabsMobile: { marginLeft: 0, paddingHorizontal: 12 },
  tab: { height: 32, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 8 },
  tabMobile: { flex: 1, height: 44, alignItems: 'center', paddingHorizontal: 4 },
  tabText: { fontSize: 14, fontWeight: '500' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, paddingLeft: 10 },
  searchDesktop: { width: 230, height: 32 },
  searchMobile: { flex: 1, height: 44, marginLeft: 4 },
  searchInput: { flex: 1, minWidth: 0, fontSize: 14, paddingVertical: 0, borderWidth: 0 },
  searchInputMobile: { fontSize: 16 },
});
