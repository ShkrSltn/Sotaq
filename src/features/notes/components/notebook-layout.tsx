import { Slot, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { PageTree } from '@/features/notes/components/page-tree';
import { QuickFindModal } from '@/features/notes/components/quick-find-modal';
import { TrashModal } from '@/features/notes/components/trash-modal';
import { NotebookProvider, useNotebookContext } from '@/features/notes/notebook-context';
import { useLocale } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

/** Below this width the list lies over the page instead of squeezing the text. */
const ROOMY_WIDTH = 1200;

export function NotebookLayout() {
  useLocale();
  const { user } = useAuth();
  const { width, isDesktop } = useViewport();
  const roomy = width >= ROOMY_WIDTH;
  const isFocused = usePathname() === '/notes';
  const params = useGlobalSearchParams<{ page?: string }>();
  // Other sections cover the notebook without closing it: keep the page they cover
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const addressed = typeof params.page === 'string' ? params.page : null;
  if (isFocused && addressed !== activePageId) setActivePageId(addressed);

  const [pinned, setPinned] = useState(true);
  const [overlayFor, setOverlayFor] = useState<string | null | false>(false);
  // The overlay closes by itself when another page opens
  const listOpen = roomy ? pinned : overlayFor !== false && overlayFor === activePageId;
  const toggleList = () =>
    roomy ? setPinned(!pinned) : setOverlayFor(listOpen ? false : activePageId);

  if (!user) return null;
  return (
    <NotebookProvider
      key={user.id}
      userId={user.id}
      activePageId={activePageId}
      isDesktop={isDesktop}
      listOpen={isDesktop && listOpen}
      toggleList={toggleList}>
      <NotebookFrame overlay={!roomy} isFocused={isFocused} />
    </NotebookProvider>
  );
}

function NotebookFrame({ overlay, isFocused }: { overlay: boolean; isFocused: boolean }) {
  const colors = useThemeColors();
  const scrollRef = useRef(0);
  const {
    isDesktop,
    listOpen,
    toggleList,
    searchOpen,
    setSearchOpen,
    trashOpen,
    setTrashOpen,
    addPage,
  } = useNotebookContext();

  const shortcuts = useRef({ toggleList, addPage, setSearchOpen });
  useEffect(() => {
    shortcuts.current = { toggleList, addPage, setSearchOpen };
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || !isFocused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey) return;
      // `code` is the physical key, so the shortcuts work in any keyboard layout
      if (event.code === 'KeyK' && !event.altKey) shortcuts.current.setSearchOpen(true);
      else if (event.code === 'KeyN' && event.altKey) shortcuts.current.addPage(null);
      else if (event.code === 'Backslash' && !event.altKey) shortcuts.current.toggleList();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isFocused]);

  return (
    <View style={[styles.frame, { backgroundColor: colors.background }]}>
      {listOpen && !overlay ? (
        <View style={[styles.list, { borderRightColor: colors.line }]}>
          <PageTree scrollRef={scrollRef} />
        </View>
      ) : null}
      <View style={styles.page}>
        <Slot />
      </View>
      {listOpen && overlay && isDesktop ? (
        <>
          <Pressable tabIndex={-1} style={styles.shade} onPress={toggleList} />
          <View
            style={[
              styles.list,
              styles.overlay,
              { backgroundColor: colors.background, borderRightColor: colors.line },
            ]}>
            <PageTree scrollRef={scrollRef} />
          </View>
        </>
      ) : null}
      {searchOpen ? <QuickFindModal onClose={() => setSearchOpen(false)} /> : null}
      {trashOpen ? <TrashModal onClose={() => setTrashOpen(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, flexDirection: 'row' },
  list: { width: 232, borderRightWidth: 1 },
  overlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    ...(Platform.OS === 'web' ? ({ boxShadow: '8px 0 24px rgba(0, 0, 0, 0.3)' } as object) : null),
  },
  shade: { ...StyleSheet.absoluteFill, zIndex: 9, ...(Platform.OS === 'web' ? ({ cursor: 'default' } as object) : null) },
  page: { flex: 1, minWidth: 0 },
});
