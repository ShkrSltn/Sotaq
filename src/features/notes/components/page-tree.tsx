import { type ComponentRef, type RefObject, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { measureAnchor } from '@/components/anchored-popover';
import { AppIcon, type IconName } from '@/components/app-icon';
import { DragTrashZone } from '@/components/drag-trash-zone';
import { WebDragBox } from '@/components/web-drag-box';
import { type OpenPageMenu, PageMenu } from '@/features/notes/components/page-menu';
import { PageIcon } from '@/components/look/page-icon';
import { useNotebookContext } from '@/features/notes/notebook-context';
import { type NotePageRecord } from '@/features/notes/types';
import { t, tStored, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

const DRAG_TYPE = 'text/sotaq-page';
const isMac = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

type DropMode = 'before' | 'inside' | 'after';

/** List of pages. `scrollRef` keeps the place in the list while a page is open on a phone. */
export function PageTree({ scrollRef }: { scrollRef: RefObject<number> }) {
  useLocale();
  const colors = useThemeColors();
  const {
    pages: loaded,
    activePageId,
    isDesktop,
    openPage,
    addPage,
    removePage,
    updatePage,
    movePage,
    setSearchOpen,
    setTrashOpen,
  } = useNotebookContext();
  const pages = useMemo(() => loaded ?? [], [loaded]);

  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [menu, setMenu] = useState<OpenPageMenu | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ pageId: string; mode: DropMode } | null>(null);
  const menuButtons = useRef(new Map<string, ComponentRef<typeof View>>());

  const listRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useLayoutEffect(() => {
    if (scrollRef.current > 0) listRef.current?.scrollTo({ y: scrollRef.current, animated: false });
  }, [scrollRef]);

  const childrenByParent = useMemo(() => {
    const map = new Map<string | null, NotePageRecord[]>();
    for (const page of pages) {
      const list = map.get(page.parentId);
      if (list) list.push(page);
      else map.set(page.parentId, [page]);
    }
    return map;
  }, [pages]);
  const favorites = pages.filter((page) => page.isFavorite);

  const setCollapsed = (pageId: string, collapsed: boolean) =>
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (collapsed) next.add(pageId);
      else next.delete(pageId);
      return next;
    });

  function finishDrag() {
    setDraggingId(null);
    setDrop(null);
  }

  function dropOn(target: NotePageRecord) {
    const mode = drop?.mode ?? 'inside';
    const draggedId = draggingId;
    finishDrag();
    if (!draggedId || draggedId === target.id) return;
    if (mode === 'inside') {
      setCollapsed(target.id, false);
      movePage(draggedId, target.id);
      return;
    }
    const siblings = (childrenByParent.get(target.parentId) ?? []).filter((p) => p.id !== draggedId);
    const index = siblings.findIndex((p) => p.id === target.id);
    movePage(draggedId, target.parentId, mode === 'before' ? index : index + 1);
  }

  function commitRename() {
    if (!renaming) return;
    const title = renaming.title.trim();
    if (title !== pages.find((p) => p.id === renaming.id)?.title) updatePage(renaming.id, { title });
    setRenaming(null);
  }

  const openMenu = (key: string, pageId: string) =>
    measureAnchor(menuButtons.current.get(key), (anchor) => setMenu({ pageId, anchor }));

  function renderRow(page: NotePageRecord, depth: number, inFavorites = false) {
    const key = inFavorites ? `fav-${page.id}` : page.id;
    const children = inFavorites ? [] : (childrenByParent.get(page.id) ?? []);
    const collapsed = collapsedIds.has(page.id);
    const active = !inFavorites && page.id === activePageId;
    const dropMode = !inFavorites && drop?.pageId === page.id ? drop.mode : null;
    const color = active || !isDesktop ? colors.text : colors.muted;

    return (
      <View key={key}>
        <View testID={active ? 'notebook-row-active' : 'notebook-row'} style={styles.rowBox}>
          <WebDragBox
            draggable={isDesktop && !inFavorites && renaming?.id !== page.id}
            onDragStart={(event) => {
              event.dataTransfer?.setData(DRAG_TYPE, page.id);
              if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
              setDraggingId(page.id);
            }}
            onDragEnd={finishDrag}
            onDragOver={(event) => {
              if (!draggingId || draggingId === page.id || inFavorites) return;
              event.preventDefault();
              const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
              const ratio = (event.clientY - rect.top) / rect.height;
              const mode: DropMode = ratio < 0.28 ? 'before' : ratio > 0.72 ? 'after' : 'inside';
              if (drop?.pageId !== page.id || drop.mode !== mode) setDrop({ pageId: page.id, mode });
            }}
            onDragLeave={() => setDrop((prev) => (prev?.pageId === page.id ? null : prev))}
            onDrop={(event) => {
              event.preventDefault();
              dropOn(page);
            }}
            style={[
              styles.row,
              isDesktop ? null : styles.rowMobile,
              { paddingLeft: 4 + depth * 16 },
              active ? { backgroundColor: colors.surfaceActive } : null,
              draggingId === page.id ? styles.dragging : null,
              dropMode === 'inside' ? { backgroundColor: colors.surfaceActive } : null,
            ]}>
            {children.length > 0 ? (
              <Pressable
                role="button"
                aria-label={collapsed ? t('Раскрыть') : t('Свернуть')}
                aria-expanded={!collapsed}
                onPress={() => setCollapsed(page.id, !collapsed)}
                style={[styles.chevron, isDesktop ? null : styles.chevronMobile]}>
                <AppIcon name={collapsed ? 'chevronRight' : 'chevronDown'} size={14} color={colors.muted} />
              </Pressable>
            ) : (
              <View style={[styles.chevron, isDesktop ? null : styles.chevronMobile]} />
            )}

            {renaming?.id === page.id && !inFavorites ? (
              <TextInput
                value={renaming.title}
                onChangeText={(title) => setRenaming({ id: page.id, title })}
                onSubmitEditing={commitRename}
                onBlur={commitRename}
                onKeyPress={(event) => {
                  if (event.nativeEvent.key === 'Escape') setRenaming(null);
                }}
                autoFocus
                selectTextOnFocus
                maxLength={500}
                aria-label={t('Название')}
                placeholder={t('Без названия')}
                placeholderTextColor={colors.muted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface }]}
              />
            ) : (
              <Pressable
                role="link"
                aria-current={active ? 'page' : undefined}
                onPress={() => openPage(page.id)}
                onLongPress={isDesktop ? undefined : () => openMenu(key, page.id)}
                style={styles.main}>
                <PageIcon icon={page.icon} size={isDesktop ? 17 : 20} />
                <Text numberOfLines={1} style={[styles.title, isDesktop ? null : styles.titleMobile, { color }]}>
                  {tStored(page.title.trim()) || t('Без названия')}
                </Text>
              </Pressable>
            )}

            <View
              testID={menu?.pageId === page.id ? undefined : 'notebook-row-actions'}
              style={styles.actions}>
              {isDesktop && !inFavorites ? (
                <Pressable
                  role="button"
                  aria-label={t('Добавить вложенную страницу')}
                  onPress={() => {
                    setCollapsed(page.id, false);
                    addPage(page.id);
                  }}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.action,
                    hovered ? { backgroundColor: colors.surfaceActive } : null,
                  ]}>
                  <AppIcon name="plus" size={15} color={colors.muted} />
                </Pressable>
              ) : null}
              <View
                collapsable={false}
                ref={(node) => {
                  if (node) menuButtons.current.set(key, node);
                  else menuButtons.current.delete(key);
                }}>
                <Pressable
                  role="button"
                  aria-label={t('Меню страницы')}
                  aria-haspopup="menu"
                  onPress={() => openMenu(key, page.id)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.action,
                    isDesktop ? null : styles.actionMobile,
                    hovered ? { backgroundColor: colors.surfaceActive } : null,
                  ]}>
                  <AppIcon name="more" size={isDesktop ? 15 : 18} color={colors.muted} />
                </Pressable>
              </View>
            </View>
          </WebDragBox>
          {dropMode === 'before' || dropMode === 'after' ? (
            <View
              pointerEvents="none"
              style={[
                styles.dropLine,
                dropMode === 'before' ? styles.dropBefore : styles.dropAfter,
                { backgroundColor: colors.accent, left: 24 + depth * 16 },
              ]}
            />
          ) : null}
        </View>
        {collapsed ? null : children.map((child) => renderRow(child, depth + 1))}
      </View>
    );
  }

  const command = (icon: IconName, label: string, onPress: () => void, hint?: string) => (
    <Pressable
      testID="notebook-row"
      role="button"
      onPress={onPress}
      style={[styles.command, isDesktop ? null : styles.commandMobile]}>
      <AppIcon name={icon} size={isDesktop ? 15 : 18} color={colors.muted} />
      <Text style={[styles.title, isDesktop ? null : styles.titleMobile, { color: colors.text }]}>{label}</Text>
      {hint && isDesktop ? <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text> : null}
    </Pressable>
  );

  const caption = (text: string) => (
    <Text style={[styles.caption, { color: colors.muted }]}>{text}</Text>
  );

  return (
    <View testID="notebook-chrome" style={styles.container}>
      <View style={styles.top}>
        {command('search', t('Найти'), () => setSearchOpen(true), isMac ? '⌘K' : 'Ctrl K')}
        {command('plus', t('Новая страница'), () => addPage(null))}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        ref={listRef}
        scrollEventThrottle={64}
        onScroll={(event) => {
          scrollRef.current = event.nativeEvent.contentOffset.y;
        }}>
        {favorites.length > 0 ? (
          <View style={styles.section}>
            {caption(t('Избранное'))}
            {favorites.map((page) => renderRow(page, 0, true))}
          </View>
        ) : null}
        {pages.length > 0 ? (
          <View role="navigation" aria-label={t('Страницы')}>
            {caption(t('Страницы'))}
            {(childrenByParent.get(null) ?? []).map((page) => renderRow(page, 0))}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.bottom}>{command('trash', t('Корзина'), () => setTrashOpen(true))}</View>

      <PageMenu
        menu={menu}
        place="list"
        onClose={() => setMenu(null)}
        onRename={(page) => setRenaming({ id: page.id, title: page.title })}
      />
      <DragTrashZone
        visible={draggingId !== null}
        label={t('В корзину')}
        colors={colors}
        onDropDelete={() => {
          const pageId = draggingId;
          finishDrag();
          if (pageId) void removePage(pageId);
        }}
      />
    </View>
  );
}

const pointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null;

const styles = StyleSheet.create({
  container: { flex: 1 },
  top: { padding: 8, paddingBottom: 6, gap: 2 },
  bottom: { padding: 8 },
  command: { height: 32, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 9, borderRadius: 6 },
  commandMobile: { height: 46, gap: 13 },
  hint: { fontSize: 12 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 8, paddingBottom: 12 },
  section: { marginBottom: 12, gap: 2 },
  caption: { fontSize: 12, paddingHorizontal: 9, paddingTop: 10, paddingBottom: 6 },
  rowBox: { position: 'relative', borderRadius: 6 },
  row: { height: 32, flexDirection: 'row', alignItems: 'center', borderRadius: 6, paddingRight: 3 },
  rowMobile: { height: 46 },
  dragging: { opacity: 0.4 },
  chevron: { width: 20, height: 26, alignItems: 'center', justifyContent: 'center' },
  chevronMobile: { width: 30, height: 44 },
  main: { flex: 1, minWidth: 0, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, ...pointer },
  title: { flex: 1, fontSize: 14 },
  titleMobile: { fontSize: 16 },
  input: { flex: 1, minWidth: 0, height: 26, fontSize: 14, paddingHorizontal: 6, borderRadius: 4 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  action: { width: 24, height: 24, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  actionMobile: { width: 44, height: 44 },
  dropLine: { position: 'absolute', right: 4, height: 2, borderRadius: 1 },
  dropBefore: { top: -1 },
  dropAfter: { bottom: -1 },
});
