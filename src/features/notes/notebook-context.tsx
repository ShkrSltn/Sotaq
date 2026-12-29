import { type Href, router } from 'expo-router';
import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';
import { Platform } from 'react-native';

import { collectSubtree, type NotePageRecord } from '@/features/notes/types';
import { useNotebook } from '@/features/notes/use-notebook';

export const pageHref = (pageId: string) =>
  `/notes?page=${encodeURIComponent(pageId)}` as Href;

const lastPageKey = (userId: string) => `sotaq-notebook-last:${userId}`;
const lastPages = new Map<string, string>();

export function rememberPage(userId: string, pageId: string) {
  lastPages.set(userId, pageId);
  if (Platform.OS !== 'web') return;
  try {
    window.localStorage.setItem(lastPageKey(userId), pageId);
  } catch {
    // Without storage the notebook opens the freshest page
  }
}

/** The page to show when the address names none. */
export function pickStartPage(userId: string, pages: NotePageRecord[]): string | null {
  let last = lastPages.get(userId) ?? null;
  if (!last && Platform.OS === 'web') {
    try {
      last = window.localStorage.getItem(lastPageKey(userId));
    } catch {
      last = null;
    }
  }
  if (last && pages.some((page) => page.id === last)) return last;
  return [...pages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.id ?? null;
}

/** What to open instead of a page that goes to the trash. */
function neighbourOf(pages: NotePageRecord[], pageId: string): string | null {
  const page = pages.find((p) => p.id === pageId);
  if (!page) return null;
  const siblings = pages.filter((p) => p.parentId === page.parentId);
  const index = siblings.findIndex((p) => p.id === pageId);
  return (siblings[index + 1] ?? siblings[index - 1])?.id ?? page.parentId;
}

function useNotebookValue(userId: string, activePageId: string | null, isDesktop: boolean) {
  const openPage = useCallback(
    (pageId: string) => {
      if (pageId !== activePageId) router.push(pageHref(pageId));
    },
    [activePageId],
  );
  const notebook = useNotebook(userId, openPage);
  const [freshPageId, setFreshPageId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const { pages, createPage, trashPage } = notebook;

  /** A new page opens with the caret in its title. */
  const startPage = (parentId: string | null, title = '') => {
    const id = createPage(parentId, title);
    setFreshPageId(id);
    return id;
  };
  const addPage = (parentId: string | null, title = '') => openPage(startPage(parentId, title));

  const removePage = async (pageId: string) => {
    if (pages && activePageId && collectSubtree(pages, pageId).has(activePageId)) {
      const next = isDesktop ? neighbourOf(pages, pageId) : null;
      router.replace(next ? pageHref(next) : ('/notes' as Href));
      // The closing editor hands over its last words first
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await trashPage(pageId);
  };

  return {
    ...notebook,
    userId,
    activePageId,
    isDesktop,
    freshPageId,
    openPage,
    startPage,
    addPage,
    removePage,
    searchOpen,
    setSearchOpen,
    trashOpen,
    setTrashOpen,
  };
}

type NotebookValue = ReturnType<typeof useNotebookValue> & {
  listOpen: boolean;
  toggleList: () => void;
};

const NotebookContext = createContext<NotebookValue | null>(null);

export function NotebookProvider({
  userId,
  activePageId,
  isDesktop,
  listOpen,
  toggleList,
  children,
}: {
  userId: string;
  activePageId: string | null;
  isDesktop: boolean;
  listOpen: boolean;
  toggleList: () => void;
  children: ReactNode;
}) {
  const value = useNotebookValue(userId, activePageId, isDesktop);
  return (
    <NotebookContext.Provider value={{ ...value, listOpen, toggleList }}>
      {children}
    </NotebookContext.Provider>
  );
}

export function useNotebookContext(): NotebookValue {
  const value = useContext(NotebookContext);
  if (!value) throw new Error('useNotebookContext must be used inside NotebookProvider');
  return value;
}
