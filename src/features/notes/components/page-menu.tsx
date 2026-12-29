import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AnchorRect } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import {
  type MenuAction,
  MenuList,
  MenuSurface,
} from '@/components/action-menu';
import { useNotebookContext } from '@/features/notes/notebook-context';
import {
  collectSubtree,
  type NotePageRecord,
  PAGE_COVERS,
  PAGE_ICONS,
  type PageCoverKey,
  resolveNotePageIcon,
} from '@/features/notes/types';
import { t, tStored } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

export type PageMenuView = 'main' | 'move' | 'icon' | 'cover';
export type OpenPageMenu = { pageId: string; anchor: AnchorRect; view?: PageMenuView };

const COVER_KEYS = Object.keys(PAGE_COVERS) as PageCoverKey[];

type Props = {
  menu: OpenPageMenu | null;
  /** Opened from the list or from the page itself: the sets of actions differ a little. */
  place: 'list' | 'page';
  onClose: () => void;
  onRename?: (page: NotePageRecord) => void;
  onCopyMarkdown?: () => void;
};

export function PageMenu(props: Props) {
  const { pages } = useNotebookContext();
  const page = pages?.find((p) => p.id === props.menu?.pageId);
  if (!props.menu || !page) return null;
  return <PageMenuContent key={page.id} {...props} menu={props.menu} page={page} />;
}

function PageMenuContent({
  menu,
  page,
  place,
  onClose,
  onRename,
  onCopyMarkdown,
}: Props & { menu: OpenPageMenu; page: NotePageRecord }) {
  const colors = useThemeColors();
  const { pages, updatePage, movePage, duplicatePage, addPage, removePage, isDesktop } =
    useNotebookContext();
  const [view, setView] = useState<PageMenuView>(menu.view ?? 'main');

  const run = (action: () => void) => () => {
    onClose();
    // The closing menu gives focus back to its button, so a new field has to appear after that
    setTimeout(action, 0);
  };

  const mainItems: MenuAction[] = [
    ...(place === 'list'
      ? [
          { key: 'rename', label: t('Переименовать'), icon: 'edit' as const, onPress: run(() => onRename?.(page)) },
          {
            key: 'favorite',
            label: page.isFavorite ? t('Убрать из избранного') : t('В избранное'),
            icon: 'star' as const,
            filled: page.isFavorite,
            onPress: run(() => updatePage(page.id, { isFavorite: !page.isFavorite })),
          },
        ]
      : [
          { key: 'icon', label: t('Иконка'), icon: 'smile' as const, onPress: () => setView('icon') },
          { key: 'cover', label: t('Обложка'), icon: 'cover' as const, onPress: () => setView('cover') },
          ...(isDesktop
            ? [
                {
                  key: 'wide',
                  label: t('Во всю ширину'),
                  icon: 'maximize' as const,
                  checked: page.fullWidth,
                  onPress: run(() => updatePage(page.id, { fullWidth: !page.fullWidth })),
                },
              ]
            : []),
        ]),
    { key: 'child', label: t('Вложенная страница'), icon: 'filePlus', onPress: run(() => addPage(page.id)) },
    { key: 'duplicate', label: t('Дублировать'), icon: 'copy', onPress: run(() => void duplicatePage(page.id)) },
    ...(onCopyMarkdown
      ? [{ key: 'markdown', label: t('Копировать как Markdown'), icon: 'code' as const, onPress: run(onCopyMarkdown) }]
      : []),
    { key: 'move', label: t('Переместить в…'), icon: 'moveFolder', onPress: () => setView('move') },
    { key: 'delete', label: t('Удалить'), icon: 'trash', danger: true, onPress: run(() => void removePage(page.id)) },
  ];

  const own = collectSubtree(pages ?? [], page.id);
  const moveItems: MenuAction[] = [
    ...(page.parentId
      ? [{ key: 'root', label: t('На верхний уровень'), icon: 'rootUp' as const, onPress: run(() => movePage(page.id, null)) }]
      : []),
    ...(pages ?? [])
      .filter((target) => !own.has(target.id) && target.id !== page.parentId)
      .map((target) => ({
        key: target.id,
        label: tStored(target.title.trim()) || t('Без названия'),
        icon: resolveNotePageIcon(target.icon),
        onPress: run(() => movePage(page.id, target.id)),
      })),
  ];

  if (view === 'main' || view === 'move') {
    const items = view === 'main' ? mainItems : moveItems;
    return (
      <MenuSurface anchor={menu.anchor} height={Math.min(430, items.length * 34 + 12)} onClose={onClose}>
        {items.length > 0 ? (
          <MenuList key={view} items={items} />
        ) : (
          <Text style={[styles.empty, { color: colors.muted }]}>{t('Других страниц нет')}</Text>
        )}
      </MenuSurface>
    );
  }

  const icon = resolveNotePageIcon(page.icon);
  const isSet = view === 'icon' ? icon !== 'notes' : page.coverColor !== null;
  return (
    <MenuSurface anchor={menu.anchor} height={210} onClose={onClose}>
      <View style={styles.grid}>
        {view === 'icon'
          ? PAGE_ICONS.filter((name) => name !== 'notes').map((name) => (
              <Pressable
                key={name}
                role="button"
                aria-label={name}
                onPress={run(() => updatePage(page.id, { icon: name }))}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.icon,
                  isDesktop ? null : styles.iconMobile,
                  hovered || name === icon ? { backgroundColor: colors.surfaceActive } : null,
                ]}>
                <AppIcon name={name} size={18} color={name === icon ? colors.accent : colors.text} />
              </Pressable>
            ))
          : COVER_KEYS.map((key) => (
              <Pressable
                key={key}
                role="button"
                aria-label={t(PAGE_COVERS[key].label)}
                onPress={run(() => updatePage(page.id, { coverColor: key }))}
                style={[
                  styles.cover,
                  {
                    backgroundColor: PAGE_COVERS[key].dark,
                    borderColor: page.coverColor === key ? colors.accent : colors.line,
                  },
                ]}>
                <Text style={[styles.coverLabel, { color: colors.text }]}>{t(PAGE_COVERS[key].label)}</Text>
              </Pressable>
            ))}
      </View>
      {isSet ? (
        <MenuList
          items={[
            {
              key: 'none',
              label: view === 'icon' ? t('Убрать иконку') : t('Убрать обложку'),
              icon: 'close',
              onPress: run(() => updatePage(page.id, view === 'icon' ? { icon: 'notes' } : { coverColor: null })),
            },
          ]}
        />
      ) : null}
    </MenuSurface>
  );
}

const styles = StyleSheet.create({
  empty: { padding: 12, fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4 },
  icon: { width: 34, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  iconMobile: { width: 46, height: 46 },
  cover: {
    width: '48%',
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  coverLabel: { fontSize: 13 },
});
