import * as WebBrowser from 'expo-web-browser';
import { type Href, router } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon, type IconName } from '@/components/app-icon';
import { useToast } from '@/components/toast-context';
import { type OpenPageMenu, PageMenu } from '@/features/notes/components/page-menu';
import { getEditorLabels } from '@/features/notes/editor/labels';
import PageEditor, { type EditorRequest } from '@/features/notes/editor/page-editor';
import { iconForEditor, parseCover, shiftCover } from '@/components/look/look';
import { rememberPage, useNotebookContext } from '@/features/notes/notebook-context';
import type { PageEntry } from '@/features/notes/page-store';
import type { NotePageRecord } from '@/features/notes/types';
import { usePageEntry } from '@/features/notes/use-notebook';
import { t, tStored, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

const DOM_OPTIONS = { scrollEnabled: false, style: { flex: 1 } } as const;
let requestCount = 0;

/** Shows its content only when the wait becomes noticeable. */
export function Delayed({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(timer);
  }, []);
  return visible ? children : null;
}

export function NotebookMessage({
  text,
  action,
  onAction,
}: {
  text: string;
  action: string;
  onAction: () => void;
}) {
  const colors = useThemeColors();
  return (
    <View style={styles.message}>
      <Text style={[styles.messageText, { color: colors.muted }]}>{text}</Text>
      <Pressable
        role="button"
        onPress={onAction}
        style={({ hovered }: { hovered?: boolean }) => [
          styles.messageButton,
          { backgroundColor: hovered ? colors.surfaceActive : colors.surfaceSubtle },
        ]}>
        <Text style={[styles.messageButtonText, { color: colors.text }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

function TextSkeleton() {
  const colors = useThemeColors();
  return (
    <View style={styles.skeleton} aria-label={t('Загрузка…')}>
      <View style={[styles.skeletonTitle, { backgroundColor: colors.surface }]} />
      {(['92%', '78%', '85%', '40%'] as const).map((width) => (
        <View key={width} style={[styles.skeletonLine, { width, backgroundColor: colors.surface }]} />
      ))}
    </View>
  );
}

export function NotebookPage({ pageId }: { pageId: string }) {
  useLocale();
  const { userId, pages, isDesktop, addPage } = useNotebookContext();
  const { entry, error, retry } = usePageEntry(userId, pageId);
  const page = pages?.find((p) => p.id === pageId);
  const exists = Boolean(page);

  useEffect(() => {
    if (exists) rememberPage(userId, pageId);
  }, [userId, pageId, exists]);

  if (pages && !page) {
    return (
      <NotebookMessage
        text={t('Этой страницы больше нет')}
        action={isDesktop || pages.length === 0 ? t('Новая страница') : t('К списку страниц')}
        onAction={() =>
          isDesktop || pages.length === 0 ? addPage(null) : router.replace('/notes' as Href)
        }
      />
    );
  }
  if (page && entry) return <OpenedPage key={entry.epoch} page={page} entry={entry} />;
  if (error) {
    return <NotebookMessage text={t('Не удалось загрузить страницу')} action={t('Повторить')} onAction={retry} />;
  }
  return (
    <Delayed>
      <TextSkeleton />
    </Delayed>
  );
}

function OpenedPage({ page, entry }: { page: NotePageRecord; entry: PageEntry }) {
  const toast = useToast();
  const { pages, isDesktop, freshPageId, startPage, editPage, openPage, updatePage } = useNotebookContext();
  const [content] = useState(entry.content);
  const [menu, setMenu] = useState<OpenPageMenu | null>(null);
  const [request, setRequest] = useState<EditorRequest | null>(null);
  const [titleVisible, setTitleVisible] = useState(true);
  const pageId = page.id;
  const { epoch } = entry;

  const pick = (view: 'icon' | 'cover') => async (anchor: AnchorRect) =>
    setMenu({ pageId, anchor, view });

  return (
    <View style={styles.fill}>
      <PageHeader
        page={page}
        showTitle={!titleVisible}
        onMenu={(anchor) => setMenu({ pageId, anchor })}
      />
      <PageEditor
        dom={DOM_OPTIONS}
        pageId={pageId}
        loadKey={String(epoch)}
        title={tStored(entry.title)}
        content={content}
        icon={iconForEditor(page.icon)}
        cover={parseCover(page.coverColor)}
        fullWidth={page.fullWidth}
        isDesktop={isDesktop}
        focusTitle={freshPageId === pageId && !entry.title}
        pages={(pages ?? []).map(({ id, title, icon }) => ({ id, title: tStored(title), icon: iconForEditor(icon) }))}
        labels={getEditorLabels()}
        request={request}
        onChange={async (id, loadKey, draft) => editPage(id, Number(loadKey), draft)}
        onOpenPage={async (id) => openPage(id)}
        onCreateSubpage={async () => startPage(pageId)}
        onOpenLink={async (href) => {
          if (Platform.OS === 'web') window.open(href, '_blank', 'noopener,noreferrer');
          else if (/^https?:/i.test(href)) await WebBrowser.openBrowserAsync(href);
          else await Linking.openURL(href);
        }}
        onPickIcon={pick('icon')}
        onPickCover={pick('cover')}
        onMoveCover={async (y) => updatePage(pageId, { coverColor: shiftCover(page.coverColor, y) })}
        onTitleVisible={async (visible) => setTitleVisible(visible)}
        onCopied={async () => toast.show({ title: t('Скопировано'), tone: 'success', icon: 'copy' })}
      />
      <PageMenu
        menu={menu}
        place="page"
        onClose={() => setMenu(null)}
        onCopyMarkdown={() => {
          requestCount += 1;
          setRequest({ id: requestCount, kind: 'copyMarkdown' });
        }}
      />
    </View>
  );
}

function HeaderButton({
  icon,
  label,
  filled = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  filled?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useNotebookContext();
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={({ hovered }: { hovered?: boolean }) => [
        styles.button,
        isDesktop ? null : styles.buttonMobile,
        hovered ? { backgroundColor: colors.surfaceSubtle } : null,
      ]}>
      <AppIcon
        name={icon}
        size={isDesktop ? 16 : 20}
        color={filled ? colors.accent : colors.muted}
        fill={filled ? colors.accent : 'none'}
      />
    </Pressable>
  );
}

function PageHeader({
  page,
  showTitle,
  onMenu,
}: {
  page: NotePageRecord;
  showTitle: boolean;
  onMenu: (anchor: AnchorRect) => void;
}) {
  const colors = useThemeColors();
  const { pages, isDesktop, failed, updatePage, openPage, toggleList, listOpen } = useNotebookContext();
  const menuButton = useRef<ComponentRef<typeof View>>(null);

  const parents: NotePageRecord[] = [];
  let parentId = page.parentId;
  while (parentId && parents.length < 20) {
    const parent = pages?.find((p) => p.id === parentId);
    if (!parent) break;
    parents.unshift(parent);
    ({ parentId } = parent);
  }
  const titleOf = (item: NotePageRecord) => tStored(item.title.trim()) || t('Без названия');

  return (
    <View style={styles.header}>
      <View testID="notebook-chrome" style={styles.left}>
        {isDesktop ? (
          <HeaderButton
            icon="sidebar"
            label={listOpen ? t('Скрыть список страниц') : t('Показать список страниц')}
            onPress={toggleList}
          />
        ) : (
          <HeaderButton
            icon="arrowLeft"
            label={t('Назад')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/notes' as Href))}
          />
        )}
        {isDesktop
          ? parents.map((parent) => (
              <View key={parent.id} style={styles.crumb}>
                <Pressable
                  role="link"
                  onPress={() => openPage(parent.id)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.crumbButton,
                    hovered ? { backgroundColor: colors.surfaceSubtle } : null,
                  ]}>
                  <Text numberOfLines={1} style={[styles.crumbText, { color: colors.muted }]}>
                    {titleOf(parent)}
                  </Text>
                </Pressable>
                <Text style={[styles.crumbText, { color: colors.muted }]}>/</Text>
              </View>
            ))
          : null}
        {showTitle ? (
          <Text numberOfLines={1} style={[styles.current, { color: colors.text }]}>
            {titleOf(page)}
          </Text>
        ) : null}
      </View>
      {failed ? (
        <Text role="status" numberOfLines={1} style={[styles.status, { color: colors.warning }]}>
          {t('Не сохранено, повторяю')}
        </Text>
      ) : null}
      <View testID="notebook-chrome" style={styles.right}>
        <HeaderButton
          icon="star"
          label={page.isFavorite ? t('Убрать из избранного') : t('В избранное')}
          filled={page.isFavorite}
          onPress={() => updatePage(page.id, { isFavorite: !page.isFavorite })}
        />
        <View ref={menuButton} collapsable={false}>
          <HeaderButton
            icon="more"
            label={t('Меню страницы')}
            onPress={() => measureAnchor(menuButton.current, onMenu)}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  header: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  left: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  button: { width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  buttonMobile: { width: 44, height: 44 },
  crumb: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  crumbButton: { flexShrink: 1, minWidth: 24, maxWidth: 180, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6 },
  crumbText: { fontSize: 13 },
  current: { flexShrink: 1, fontSize: 13, paddingHorizontal: 6 },
  status: { fontSize: 13 },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  messageText: { fontSize: 15, textAlign: 'center' },
  messageButton: { height: 38, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8 },
  messageButtonText: { fontSize: 14, fontWeight: '500' },
  skeleton: { width: '100%', maxWidth: 792, marginHorizontal: 'auto', paddingHorizontal: 56, paddingTop: 118, gap: 14 },
  skeletonTitle: { width: '45%', height: 32, borderRadius: 6, marginBottom: 12 },
  skeletonLine: { height: 14, borderRadius: 4 },
});
