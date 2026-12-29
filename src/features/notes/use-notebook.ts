import type { JSONContent } from '@tiptap/core';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { useToast } from '@/components/toast-context';
import { nowIso } from '@/db/client';
import {
  duplicateNotePage,
  listNotePages,
  moveNotePage,
  type PagePatch,
  restoreNotePage,
  trashNotePage,
  updateNotePage,
} from '@/features/notes/notes-repository';
import { getPageStore, type PageEntry } from '@/features/notes/page-store';
import { collectSubtree, type NotePageRecord } from '@/features/notes/types';
import { t } from '@/i18n';

function newRecord(
  userId: string,
  input: { id: string; title: string; parentId: string | null; icon: string },
  position: number,
): NotePageRecord {
  const ts = nowIso();
  return {
    ...input,
    userId,
    isFavorite: false,
    coverColor: null,
    fullWidth: false,
    position,
    createdAt: ts,
    updatedAt: ts,
  };
}

/** Pages of the notebook. Every action shows at once and reaches the server afterwards. */
export function useNotebook(userId: string, onOpen: (pageId: string) => void) {
  const store = getPageStore(userId);
  const toast = useToast();
  const [pages, setPages] = useState<NotePageRecord[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const failed = useSyncExternalStore(store.subscribe, store.isFailed, store.isFailed);

  const patch = useCallback((pageId: string, change: Partial<NotePageRecord>) => {
    setPages((list) => list?.map((p) => (p.id === pageId ? { ...p, ...change } : p)) ?? null);
  }, []);

  const add = useCallback(
    (input: { id: string; title: string; parentId: string | null; icon: string }) => {
      setPages((list) => {
        if (!list || list.some((p) => p.id === input.id)) return list;
        const last = list.reduce((max, p) => Math.max(max, p.position), -1);
        return [...list, newRecord(userId, input, last + 1)];
      });
    },
    [userId],
  );

  const reload = useCallback(
    () =>
      listNotePages().then(
        (remote) => {
          setPages((local) => {
            // Pages that are still on their way to the server
            const pending = (local ?? []).filter(
              (p) => store.isCreating(p.id) && !remote.some((r) => r.id === p.id),
            );
            // Titles typed here may be newer than the list
            const merged = remote.map((p) => ({ ...p, title: store.pendingTitle(p.id) ?? p.title }));
            return [...merged, ...pending];
          });
          setLoadFailed(false);
        },
        () => setLoadFailed(true),
      ),
    [store],
  );

  const onOpenRef = useRef(onOpen);
  useEffect(() => {
    onOpenRef.current = onOpen;
  });

  useEffect(() => {
    const unlisten = store.listen((event) => {
      if (event.type === 'saved') {
        patch(event.pageId, { title: event.title, updatedAt: event.updatedAt });
      } else if (event.type === 'recovered') {
        if (event.create) add({ id: event.pageId, title: event.title, ...event.create });
      } else {
        add({ id: event.copyId, title: event.title, parentId: event.parentId, icon: 'notes' });
        toast.show({
          title: t('Страницу изменили на другом устройстве'),
          description: t('Ваш вариант сохранён отдельной страницей.'),
          tone: 'warning',
          durationMs: 7000,
          action: { label: t('Открыть'), onPress: () => onOpenRef.current(event.copyId) },
        });
      }
    });
    void reload().then(() => store.recover());
    return unlisten;
  }, [store, patch, add, reload, toast]);

  /** Runs a request; when it fails, says so and shows what the server really has. */
  const attempt = useCallback(
    async (request: () => Promise<unknown>) => {
      try {
        await request();
        return true;
      } catch (error) {
        toast.show({
          title: error instanceof Error ? error.message : t('Не удалось сохранить изменения'),
          tone: 'danger',
          icon: 'close',
        });
        await reload();
        return false;
      }
    },
    [reload, toast],
  );

  useEffect(() => {
    store.setParentLookup((pageId) => pages?.find((p) => p.id === pageId)?.parentId ?? null);
  }, [store, pages]);

  /** Takes the text from the editor. */
  const editPage = useCallback(
    (pageId: string, epoch: number, draft: { title: string; content: JSONContent }) => {
      store.edit(pageId, epoch, draft);
      setPages((list) =>
        list?.some((p) => p.id === pageId && p.title !== draft.title)
          ? list.map((p) => (p.id === pageId ? { ...p, title: store.peek(pageId)?.title ?? p.title } : p))
          : list,
      );
    },
    [store],
  );

  const createPage = useCallback(
    (parentId: string | null, title = '') => {
      const id = store.createPage({ parentId, icon: 'notes', title });
      add({ id, title, parentId, icon: 'notes' });
      return id;
    },
    [store, add],
  );

  const updatePage = useCallback(
    (pageId: string, change: PagePatch) => {
      patch(pageId, change);
      const { title, ...rest } = change;
      // An opened page saves its title together with the text
      const renamed = title !== undefined && store.rename(pageId, title);
      const remote = renamed ? rest : change;
      if (Object.keys(remote).length === 0) return;
      void attempt(async () => {
        await store.flush(pageId);
        await updateNotePage(pageId, remote);
      });
    },
    [store, patch, attempt],
  );

  const movePage = useCallback(
    (pageId: string, parentId: string | null, index?: number) => {
      setPages((list) => {
        const page = list?.find((p) => p.id === pageId);
        if (!list || !page || (parentId && collectSubtree(list, pageId).has(parentId))) return list;
        const siblings = list
          .filter((p) => p.parentId === parentId && p.id !== pageId)
          .sort((a, b) => a.position - b.position);
        siblings.splice(index ?? siblings.length, 0, { ...page, parentId });
        const placed = new Map(siblings.map((p, position) => [p.id, { ...p, position }]));
        return list.map((p) => placed.get(p.id) ?? p).sort((a, b) => a.position - b.position);
      });
      void attempt(async () => {
        await store.flush(pageId);
        await moveNotePage(pageId, parentId, index);
      });
    },
    [store, attempt],
  );

  const duplicatePage = useCallback(
    async (pageId: string) => {
      await attempt(async () => {
        await store.flush(pageId);
        const copy = await duplicateNotePage(pageId);
        await reload();
        onOpenRef.current(copy.id);
      });
    },
    [store, attempt, reload],
  );

  const trashPage = useCallback(
    async (pageId: string) => {
      const done = await attempt(async () => {
        await store.flush(pageId);
        setPages((list) => {
          if (!list) return list;
          const gone = collectSubtree(list, pageId);
          return list.filter((p) => !gone.has(p.id));
        });
        await trashNotePage(pageId);
      });
      if (!done) return;
      toast.show({
        title: t('Страница в корзине'),
        tone: 'undo',
        icon: 'trash',
        durationMs: 7000,
        action: {
          label: t('Вернуть'),
          onPress: async () => {
            if (await attempt(() => restoreNotePage(pageId))) {
              await reload();
              onOpenRef.current(pageId);
            }
          },
        },
      });
    },
    [store, attempt, reload, toast],
  );

  return {
    store,
    pages,
    loadFailed,
    failed,
    reload,
    createPage,
    editPage,
    updatePage,
    movePage,
    duplicatePage,
    trashPage,
  };
}

/** Text of one page. A page opened before shows at once and is checked in the background. */
export function usePageEntry(
  userId: string,
  pageId: string | null,
): { entry: PageEntry | null; error: boolean; retry: () => void } {
  const store = getPageStore(userId);
  const read = () => store.peek(pageId);
  const entry = useSyncExternalStore(store.subscribe, read, read);
  const [failedId, setFailedId] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!pageId) return;
    store.open(pageId).then(
      () => setFailedId(null),
      () => setFailedId(pageId),
    );
  }, [store, pageId]);

  useEffect(() => {
    load();
    if (typeof document === 'undefined') return;
    // Back in this tab: another device may have saved a newer version
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [load]);

  return { entry, error: !entry && failedId !== null && failedId === pageId, retry: load };
}
