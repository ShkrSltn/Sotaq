import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import type { IconName } from '@/components/app-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FadeIn as ContentFade, ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { NoteEditorPane } from '@/features/todos/components/note-editor-pane';
import { NotesListPane } from '@/features/todos/components/notes-list-pane';
import { TodoListDialog } from '@/features/todos/components/todo-list-dialog';
import {
  createTodo,
  createTodoList,
  deleteTodo,
  deleteTodoList,
  loadTodoWorkspace,
  toggleQuickNotePin,
  updateTodo,
  updateTodoList,
} from '@/features/todos/todos-repository';
import type { QuickNoteFolderRecord, QuickNoteRecord } from '@/features/todos/types';
import { extractNoteTags, getNoteDisplayTitle } from '@/features/todos/utils/note-helpers';
import { t, tStored, useLocale } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

export function TodoWorkspace() {
  useLocale();

  const db = useDatabase();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [folders, setFolders] = useState<QuickNoteFolderRecord[]>([]);
  const [notes, setNotes] = useState<QuickNoteRecord[]>([]);

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [isDraft, setIsDraft] = useState(false);
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);

  const [folderDialog, setFolderDialog] = useState<{
    open: boolean;
    editing: QuickNoteFolderRecord | null;
  }>({ open: false, editing: null });
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<QuickNoteRecord | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const data = await loadTodoWorkspace(db, userId);
    const activeNotes = data.todos.filter((n) => !n.isArchived);
    setFolders(data.lists);
    setNotes(activeNotes);
    return activeNotes;
  }, [db, userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadTodoWorkspace(db, userId).then((data) => {
      if (cancelled) return;
      const activeNotes = data.todos.filter((n) => !n.isArchived);
      setFolders(data.lists);
      setNotes(activeNotes);
      if (activeNotes.length > 0) {
        setSelectedNoteId(activeNotes[0].id);
      } else {
        setIsDraft(true);
      }
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [db, userId]);

  // Cmd/Ctrl + N shortcut on Web to create a new note instantly
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setSelectedNoteId(null);
        setIsDraft(true);
        if (!isDesktop) setMobileEditorOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop]);

  const folderById = useMemo(() => {
    const map = new Map<string, QuickNoteFolderRecord>();
    for (const f of folders) map.set(f.id, f);
    return map;
  }, [folders]);

  const folderCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) {
      if (n.listId) {
        map.set(n.listId, (map.get(n.listId) ?? 0) + 1);
      }
    }
    return map;
  }, [notes]);

  // Aggregate all #tags across active notes (Bear style)
  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      if (selectedFolderId && n.listId !== selectedFolderId) continue;
      for (const tag of extractNoteTags(n.title, n.notes)) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [notes, selectedFolderId]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (selectedFolderId && n.listId !== selectedFolderId) return false;
      if (selectedTag) {
        const tags = extractNoteTags(n.title, n.notes);
        if (!tags.includes(selectedTag)) return false;
      }
      if (q) {
        const hay = `${n.title}\n${n.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, selectedFolderId, selectedTag, searchQuery]);

  const selectedNote = useMemo(
    () => (selectedNoteId ? (notes.find((n) => n.id === selectedNoteId) ?? null) : null),
    [selectedNoteId, notes],
  );

  const handleAutoSave = useCallback(
    async (payload: {
      noteId: string | null;
      title: string;
      notes: string;
      listId: string | null;
      isPinned: boolean;
    }): Promise<string | null> => {
      if (!userId) return payload.noteId;
      const now = new Date().toISOString();

      if (!payload.noteId) {
        if (!payload.title.trim() && !payload.notes.trim()) {
          return null;
        }
        const createdId = await createTodo(db, userId, {
          title: payload.title,
          notes: payload.notes,
          listId: payload.listId,
          isPinned: payload.isPinned,
        });
        setSelectedNoteId(createdId);
        setIsDraft(false);
        await refresh();
        return createdId;
      }

      // Optimistic local list update so sidebar stays instant while typing
      setNotes((prev) =>
        prev.map((n) =>
          n.id === payload.noteId
            ? {
                ...n,
                title: payload.title,
                notes: payload.notes,
                listId: payload.listId,
                isPinned: payload.isPinned,
                updatedAt: now,
              }
            : n,
        ),
      );

      await updateTodo(db, payload.noteId, {
        title: payload.title,
        notes: payload.notes,
        listId: payload.listId,
        isPinned: payload.isPinned,
      });
      return payload.noteId;
    },
    [db, userId, refresh],
  );

  const handleTogglePin = useCallback(
    async (noteId: string, nextPinned: boolean) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, isPinned: nextPinned } : n)),
      );
      await toggleQuickNotePin(db, noteId, nextPinned);
      await refresh();
    },
    [db, refresh],
  );

  const handleDeleteNote = useCallback(
    async (noteId: string) => {
      await deleteTodo(db, noteId);
      const nextList = (await refresh()) ?? [];
      if (selectedNoteId === noteId) {
        if (nextList.length > 0 && isDesktop) {
          setSelectedNoteId(nextList[0].id);
          setIsDraft(false);
        } else {
          setSelectedNoteId(null);
          setIsDraft(isDesktop);
          setMobileEditorOpen(false);
        }
      }
      toast.show({ title: t('Заметка удалена'), tone: 'danger' });
    },
    [db, isDesktop, refresh, selectedNoteId, toast],
  );

  async function handleSaveFolder(title: string, icon: IconName) {
    if (!userId) return;
    if (folderDialog.editing) {
      await updateTodoList(db, folderDialog.editing.id, { title, icon });
    } else {
      await createTodoList(db, userId, title, icon);
    }
    setFolderDialog({ open: false, editing: null });
    await refresh();
  }

  async function handleDeleteFolder() {
    if (!folderDialog.editing) return;
    const id = folderDialog.editing.id;
    await deleteTodoList(db, id);
    if (selectedFolderId === id) setSelectedFolderId(null);
    setFolderDialog({ open: false, editing: null });
    await refresh();
  }

  if (loading) {
    return <ScreenLoader />;
  }

  const showList = isDesktop || !mobileEditorOpen;
  const showEditor = isDesktop || mobileEditorOpen;

  return (
    <ContentFade>
      <View style={[styles.splitRoot, { backgroundColor: colors.background }]}>
        {showList ? (
          <NotesListPane
            colors={colors}
            notes={filteredNotes}
            totalNotesCount={notes.length}
            folderCounts={folderCounts}
            folders={folders}
            allTags={allTags}
            selectedNoteId={selectedNoteId}
            isDraftSelected={isDraft}
            selectedFolderId={selectedFolderId}
            selectedTag={selectedTag}
            searchQuery={searchQuery}
            folderById={folderById}
            isDesktop={isDesktop}
            onChangeSearch={setSearchQuery}
            onSelectFolder={(id) => {
              setSelectedFolderId(id);
              setSelectedTag(null);
            }}
            onSelectTag={setSelectedTag}
            onSelectNote={(id) => {
              setSelectedNoteId(id);
              setIsDraft(false);
              if (!isDesktop) setMobileEditorOpen(true);
            }}
            onRequestDeleteNote={(note) => setConfirmDeleteNote(note)}
            onCreateNote={() => {
              setSelectedNoteId(null);
              setIsDraft(true);
              if (!isDesktop) setMobileEditorOpen(true);
            }}
            onCreateFolder={() => setFolderDialog({ open: true, editing: null })}
            onEditFolder={(folder) => setFolderDialog({ open: true, editing: folder })}
          />
        ) : null}

        {showEditor ? (
          <NoteEditorPane
            colors={colors}
            note={selectedNote}
            isDraft={isDraft}
            defaultFolderId={selectedFolderId}
            folders={folders}
            isDesktop={isDesktop}
            onBackMobile={() => {
              setMobileEditorOpen(false);
              setIsDraft(false);
              void refresh();
            }}
            onAutoSave={handleAutoSave}
            onTogglePin={handleTogglePin}
            onDelete={async (noteId) => {
              const target = notes.find((n) => n.id === noteId) ?? null;
              if (target) setConfirmDeleteNote(target);
            }}
            onSelectTag={(tag) => {
              setSelectedTag((prev) => (prev === tag ? null : tag));
              if (!isDesktop) setMobileEditorOpen(false);
            }}
            onCopySuccess={() => toast.show({ title: t('Скопировано'), tone: 'success' })}
          />
        ) : null}

        <ConfirmDialog
          visible={Boolean(confirmDeleteNote)}
          title={t('Удалить заметку?')}
          message={confirmDeleteNote ? getNoteDisplayTitle(confirmDeleteNote) : undefined}
          onCancel={() => setConfirmDeleteNote(null)}
          onConfirm={async () => {
            const target = confirmDeleteNote;
            setConfirmDeleteNote(null);
            if (target) {
              await handleDeleteNote(target.id);
            }
          }}
        />

        <TodoListDialog
          visible={folderDialog.open}
          mode={folderDialog.editing ? 'edit' : 'create'}
          initialTitle={folderDialog.editing ? tStored(folderDialog.editing.title) : ''}
          initialIcon={folderDialog.editing?.icon ?? 'folder'}
          canDelete={Boolean(folderDialog.editing && folders.length > 1)}
          onClose={() => setFolderDialog({ open: false, editing: null })}
          onSubmit={handleSaveFolder}
          onDelete={folderDialog.editing ? handleDeleteFolder : undefined}
        />
      </View>
    </ContentFade>
  );
}

const styles = StyleSheet.create({
  splitRoot: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
});
