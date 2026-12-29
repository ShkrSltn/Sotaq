import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { AnchorRect } from '@/components/anchored-popover';
import {
  type MenuAction,
  MenuList,
  MenuSurface,
} from '@/components/action-menu';
import { COVER_PICKER_WIDTH, CoverPicker } from '@/components/look/cover-picker';
import { ICON_PICKER_WIDTH, IconPicker } from '@/components/look/icon-picker';
import { PageIcon } from '@/components/look/page-icon';
import { useNotebookContext } from '@/features/notes/notebook-context';
import {
  collectSubtree,
  type NotePageRecord,
} from '@/features/notes/types';
import { t, tStored } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

export type PageMenuView = 'main' | 'move' | 'icon' | 'cover';
export type OpenPageMenu = { pageId: string; anchor: AnchorRect; view?: PageMenuView };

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
          { key: 'icon', label: t('Иконка'), icon: 'smile' as const, onPress: () => setView('icon') },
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
        icon: 'notes' as const,
        image: <PageIcon icon={target.icon} size={16} />,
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

  if (view === 'icon') {
    return (
      <MenuSurface anchor={menu.anchor} height={430} width={ICON_PICKER_WIDTH} align="left" onClose={onClose}>
        <IconPicker icon={page.icon} onPick={(icon) => run(() => updatePage(page.id, { icon }))()} />
      </MenuSurface>
    );
  }
  return (
    <MenuSurface anchor={menu.anchor} height={366} width={COVER_PICKER_WIDTH} onClose={onClose}>
      <CoverPicker
        cover={page.coverColor}
        onPick={(coverColor) => run(() => updatePage(page.id, { coverColor }))()}
      />
    </MenuSurface>
  );
}

const styles = StyleSheet.create({
  empty: { padding: 12, fontSize: 14 },
});
