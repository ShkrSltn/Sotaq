import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { FadeIn as ContentFade, ScreenLoader } from '@/components/screen-loader';
import { useToast } from '@/components/toast-context';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { QuickNoteCard } from '@/features/todos/components/quick-note-card';
import { QuickNoteComposer } from '@/features/todos/components/quick-note-composer';
import { QuickNoteEditorModal } from '@/features/todos/components/quick-note-editor-modal';
import { TodoListDialog } from '@/features/todos/components/todo-list-dialog';
import {
  createTodo,
  createTodoList,
  deleteTodo,
  deleteTodoList,
  loadTodoWorkspace,
  toggleQuickNoteArchive,
  toggleQuickNotePin,
  updateQuickNoteColor,
  updateTodo,
  updateTodoList,
} from '@/features/todos/todos-repository';
import type {
  QuickNoteColorKey,
  QuickNoteFilter,
  QuickNoteFolderRecord,
  QuickNoteRecord,
} from '@/features/todos/types';
import { t, tStored, useLocale } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

export function TodoWorkspace() {
  useLocale();

  const db = useDatabase();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const colors = useThemeColors();
  const { isDesktop, width } = useViewport();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [folders, setFolders] = useState<QuickNoteFolderRecord[]>([]);
  const [notes, setNotes] = useState<QuickNoteRecord[]>([]);
  const [filter, setFilter] = useState<QuickNoteFilter>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [listMode, setListMode] = useState(false);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [folderDialog, setFolderDialog] = useState<{
    open: boolean;
    editing: QuickNoteFolderRecord | null;
  }>({ open: false, editing: null });

  const refresh = useCallback(async () => {
    if (!userId) return;
    const data = await loadTodoWorkspace(db, userId);
    setFolders(data.lists);
    setNotes(data.todos);
  }, [db, userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadTodoWorkspace(db, userId).then((data) => {
      if (!cancelled) {
        setFolders(data.lists);
        setNotes(data.todos);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [db, userId]);

  const folderById = useMemo(() => {
    const map = new Map<string, QuickNoteFolderRecord>();
    for (const f of folders) map.set(f.id, f);
    return map;
  }, [folders]);

  const editingNote = useMemo(
    () => (editingNoteId ? (notes.find((n) => n.id === editingNoteId) ?? null) : null),
    [editingNoteId, notes],
  );

  const counts = useMemo(() => {
    let active = 0;
    let pinned = 0;
    let archived = 0;
    const byFolder = new Map<string, number>();

    for (const n of notes) {
      if (n.isArchived) {
        archived += 1;
        continue;
      }
      active += 1;
      if (n.isPinned) pinned += 1;
      if (n.listId) {
        byFolder.set(n.listId, (byFolder.get(n.listId) ?? 0) + 1);
      }
    }
    return { active, pinned, archived, byFolder };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filter === 'archive') {
        if (!n.isArchived) return false;
      } else {
        if (n.isArchived) return false;
        if (filter === 'pinned' && !n.isPinned) return false;
      }
      if (selectedFolderId && n.listId !== selectedFolderId) {
        return false;
      }
      if (q) {
        const hay = `${n.title}\n${n.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, filter, selectedFolderId, searchQuery]);

  const pinnedNotes = useMemo(
    () => (filter === 'archive' ? [] : filteredNotes.filter((n) => n.isPinned)),
    [filteredNotes, filter],
  );
  const otherNotes = useMemo(
    () => (filter === 'archive' ? filteredNotes : filteredNotes.filter((n) => !n.isPinned)),
    [filteredNotes, filter],
  );

  const colCount = listMode ? 1 : width >= 1140 ? 3 : width >= 640 ? 2 : 1;

  async function handleCreateNote(input: {
    title: string;
    notes: string;
    listId: string | null;
    color: QuickNoteColorKey;
    isPinned: boolean;
  }) {
    if (!userId) return;
    await createTodo(db, userId, {
      title: input.title,
      notes: input.notes,
      listId: input.listId,
      color: input.color,
      isPinned: input.isPinned,
    });
    await refresh();
    toast.show({ title: t('Заметка сохранена'), tone: 'success' });
  }

  async function handleSaveNote(
    noteId: string,
    patch: {
      title: string;
      notes: string;
      listId: string | null;
      color: QuickNoteColorKey;
      isPinned: boolean;
    },
  ) {
    await updateTodo(db, noteId, patch);
    await refresh();
  }

  async function handleTogglePin(note: QuickNoteRecord) {
    const next = !note.isPinned;
    setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, isPinned: next } : n)));
    await toggleQuickNotePin(db, note.id, next);
    await refresh();
  }

  async function handleChangeColor(note: QuickNoteRecord, color: QuickNoteColorKey) {
    setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, color } : n)));
    await updateQuickNoteColor(db, note.id, color);
    await refresh();
  }

  async function handleToggleArchive(note: QuickNoteRecord) {
    const next = !note.isArchived;
    await toggleQuickNoteArchive(db, note.id, next);
    await refresh();
    toast.show({
      title: next ? t('Перемещено в архив') : t('Возвращено из архива'),
      tone: 'info',
    });
  }

  async function handleDeleteNote(note: QuickNoteRecord) {
    await deleteTodo(db, note.id);
    if (editingNoteId === note.id) setEditingNoteId(null);
    await refresh();
    toast.show({ title: t('Заметка удалена'), tone: 'danger' });
  }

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

  function renderCardsGrid(items: QuickNoteRecord[]) {
    return (
      <View style={[styles.grid, colCount === 1 ? styles.gridSingle : null]}>
        {items.map((note) => (
          <View
            key={note.id}
            style={[
              styles.gridItem,
              colCount === 3
                ? styles.gridCol3
                : colCount === 2
                  ? styles.gridCol2
                  : styles.gridCol1,
            ]}>
            <QuickNoteCard
              note={note}
              folder={note.listId ? (folderById.get(note.listId) ?? null) : null}
              colors={colors}
              listMode={listMode}
              onOpen={(n) => setEditingNoteId(n.id)}
              onTogglePin={handleTogglePin}
              onChangeColor={handleChangeColor}
              onToggleArchive={handleToggleArchive}
              onDelete={handleDeleteNote}
            />
          </View>
        ))}
      </View>
    );
  }

  if (loading) {
    return <ScreenLoader />;
  }

  return (
    <ContentFade>
      <View style={styles.screen}>
        {/* Top Toolbar */}
        <View style={[styles.topBar, isDesktop ? styles.topBarDesktop : null]}>
          <View style={styles.titleBlock}>
            <Text style={[styles.pageTitle, { color: colors.text }]}>{t('Быстрые заметки')}</Text>
            <Text style={[styles.pageCount, { color: colors.muted }]}>
              {counts.active}
            </Text>
          </View>

          <View style={styles.topControls}>
            <View
              style={[
                styles.searchWrap,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}>
              <AppIcon name="search" size={14} color={colors.muted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('Поиск по заметкам…')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.searchInput,
                  { color: colors.text },
                  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                ]}
              />
              {searchQuery ? (
                <Pressable onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                  <AppIcon name="close" size={12} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>

            <RipplePressable
              accessibilityLabel={listMode ? t('Сетка') : t('Список')}
              onPress={() => setListMode((v) => !v)}
              style={StyleSheet.flatten([
                styles.iconToolBtn,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ])}>
              <AppIcon name={listMode ? 'kanban' : 'list'} size="xs" color={colors.text} />
            </RipplePressable>

            <RipplePressable
              onPress={() => setFolderDialog({ open: true, editing: null })}
              style={StyleSheet.flatten([
                styles.newFolderBtn,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ])}>
              <AppIcon name="plus" size="xs" color={colors.text} />
              <Text style={[styles.newFolderText, { color: colors.text }]}>{t('Папка')}</Text>
            </RipplePressable>
          </View>
        </View>

        {/* Filter & Folder Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={[styles.chipsRow, isDesktop ? styles.chipsRowDesktop : null]}>
          {(
            [
              { key: 'all', label: t('Все'), count: counts.active, icon: 'bookmark' as IconName },
              { key: 'pinned', label: t('Закреплённые'), count: counts.pinned, icon: 'star' as IconName },
              { key: 'archive', label: t('Архив'), count: counts.archived, icon: 'folder' as IconName },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key && !selectedFolderId;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  setFilter(tab.key);
                  setSelectedFolderId(null);
                }}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.accent
                      : hovered
                        ? colors.surfaceActive
                        : colors.surface,
                    borderColor: active ? colors.accent : colors.line,
                  },
                ]}>
                <AppIcon
                  name={tab.icon}
                  size={12}
                  color={active ? colors.accentText : colors.muted}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? colors.accentText : colors.text },
                  ]}>
                  {tab.label}
                </Text>
                {tab.count > 0 ? (
                  <Text
                    style={[
                      styles.filterChipCount,
                      { color: active ? colors.accentText : colors.muted },
                    ]}>
                    {tab.count}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}

          {folders.length > 0 ? (
            <View style={[styles.chipDivider, { backgroundColor: colors.line }]} />
          ) : null}

          {folders.map((folder) => {
            const active = selectedFolderId === folder.id;
            const folderCount = counts.byFolder.get(folder.id) ?? 0;
            return (
              <Pressable
                key={folder.id}
                onPress={() => {
                  if (active) {
                    setSelectedFolderId(null);
                  } else {
                    setFilter('all');
                    setSelectedFolderId(folder.id);
                  }
                }}
                onLongPress={() => setFolderDialog({ open: true, editing: folder })}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.filterChip,
                  {
                    backgroundColor: active
                      ? colors.accent
                      : hovered
                        ? colors.surfaceActive
                        : colors.surface,
                    borderColor: active ? colors.accent : colors.line,
                  },
                ]}>
                <AppIcon
                  name={folder.icon}
                  size={12}
                  color={active ? colors.accentText : colors.muted}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? colors.accentText : colors.text },
                  ]}>
                  {tStored(folder.title)}
                </Text>
                {folderCount > 0 ? (
                  <Text
                    style={[
                      styles.filterChipCount,
                      { color: active ? colors.accentText : colors.muted },
                    ]}>
                    {folderCount}
                  </Text>
                ) : null}
                {active ? (
                  <Pressable
                    accessibilityLabel={t('Редактировать папку')}
                    onPress={(e) => {
                      e.stopPropagation();
                      setFolderDialog({ open: true, editing: folder });
                    }}
                    style={styles.folderEditDot}>
                    <AppIcon name="more" size={11} color={colors.accentText} />
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Main Scroll Body */}
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={[styles.bodyContent, isDesktop ? styles.bodyContentDesktop : null]}
          keyboardShouldPersistTaps="handled">
          {filter !== 'archive' ? (
            <QuickNoteComposer
              colors={colors}
              folders={folders}
              defaultFolderId={selectedFolderId}
              onCreate={handleCreateNote}
            />
          ) : null}

          {filteredNotes.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={[styles.emptyIconWrap, { backgroundColor: colors.surfaceSubtle }]}>
                <AppIcon name="bookmark" size={24} color={colors.muted} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {searchQuery.trim()
                  ? t('Ничего не найдено')
                  : filter === 'archive'
                    ? t('Архив пуст')
                    : t('Здесь пока нет заметок')}
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.muted }]}>
                {filter === 'archive'
                  ? t('Архивированные заметки появятся здесь')
                  : t('Запишите быструю мысль сверху — её можно закрепить, раскрасить или отправить в Канбан')}
              </Text>
            </View>
          ) : (
            <View style={styles.sectionsWrap}>
              {pinnedNotes.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <Text style={[styles.sectionHeading, { color: colors.muted }]}>
                    {t('ЗАКРЕПЛЁННЫЕ')}
                  </Text>
                  {renderCardsGrid(pinnedNotes)}
                </View>
              ) : null}

              {otherNotes.length > 0 ? (
                <View style={styles.sectionBlock}>
                  {pinnedNotes.length > 0 ? (
                    <Text style={[styles.sectionHeading, { color: colors.muted }]}>
                      {t('ОСТАЛЬНЫЕ')}
                    </Text>
                  ) : null}
                  {renderCardsGrid(otherNotes)}
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        <QuickNoteEditorModal
          note={editingNote}
          folders={folders}
          colors={colors}
          onClose={() => setEditingNoteId(null)}
          onSave={handleSaveNote}
          onToggleArchive={handleToggleArchive}
          onDelete={handleDeleteNote}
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
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  topBarDesktop: {
    paddingHorizontal: 28,
    paddingTop: 18,
  },
  titleBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  pageCount: {
    fontSize: 13,
    fontWeight: '600',
  },
  topControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    justifyContent: 'flex-end',
    minWidth: 220,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    maxWidth: 280,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 2,
  },
  iconToolBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newFolderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  newFolderText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  chipsScroll: {
    flexGrow: 0,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  chipsRowDesktop: {
    paddingHorizontal: 28,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  filterChipCount: {
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.75,
  },
  folderEditDot: {
    marginLeft: 2,
    padding: 2,
  },
  chipDivider: {
    width: 1,
    height: 16,
    marginHorizontal: 4,
  },
  bodyScroll: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 40,
    gap: 22,
  },
  bodyContentDesktop: {
    paddingHorizontal: 28,
    maxWidth: 1160,
    width: '100%',
    alignSelf: 'center',
  },
  sectionsWrap: {
    gap: 22,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    paddingLeft: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  gridSingle: {
    marginHorizontal: 0,
    gap: 8,
  },
  gridItem: {
    paddingHorizontal: 6,
    paddingBottom: 12,
  },
  gridCol3: {
    width: '33.3333%',
  },
  gridCol2: {
    width: '50%',
  },
  gridCol1: {
    width: '100%',
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    gap: 10,
    maxWidth: 380,
    alignSelf: 'center',
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
});
