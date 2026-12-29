import { type ComponentRef, useRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { PageIcon } from '@/components/look/page-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import type { QuickNoteFolderRecord, QuickNoteRecord } from '@/features/todos/types';
import {
  formatRelativeNoteTime,
  getNoteDisplayTitle,
  getNotePreviewLine,
} from '@/features/todos/utils/note-helpers';
import { t, tStored, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type Props = {
  colors: ThemeColors;
  notes: QuickNoteRecord[];
  totalNotesCount: number;
  folderCounts: Map<string, number>;
  folders: QuickNoteFolderRecord[];
  allTags: { tag: string; count: number }[];
  selectedNoteId: string | null;
  isDraftSelected: boolean;
  selectedFolderId: string | null;
  selectedTag: string | null;
  searchQuery: string;
  folderById: Map<string, QuickNoteFolderRecord>;
  isDesktop: boolean;
  onChangeSearch: (q: string) => void;
  onSelectFolder: (folderId: string | null) => void;
  onSelectTag: (tag: string | null) => void;
  onSelectNote: (noteId: string) => void;
  onRequestDeleteNote: (note: QuickNoteRecord) => void;
  onCreateNote: () => void;
  onCreateFolder: () => void;
  onEditFolder: (folder: QuickNoteFolderRecord) => void;
};

export function NotesListPane({
  colors,
  notes,
  totalNotesCount,
  folderCounts,
  folders,
  allTags,
  selectedNoteId,
  isDraftSelected,
  selectedFolderId,
  selectedTag,
  searchQuery,
  folderById,
  isDesktop,
  onChangeSearch,
  onSelectFolder,
  onSelectTag,
  onSelectNote,
  onRequestDeleteNote,
  onCreateNote,
  onCreateFolder,
  onEditFolder,
}: Props) {
  useLocale();
  const searchInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const pinned = notes.filter((n) => n.isPinned);
  const regular = notes.filter((n) => !n.isPinned);
  const activeFolder = selectedFolderId ? (folderById.get(selectedFolderId) ?? null) : null;

  function renderNoteRow(note: QuickNoteRecord) {
    const active = !isDraftSelected && selectedNoteId === note.id;
    const title = getNoteDisplayTitle(note);
    const preview = getNotePreviewLine(note);
    const timeLabel = formatRelativeNoteTime(note.updatedAt);
    const folder = note.listId ? folderById.get(note.listId) : undefined;

    return (
      <Pressable
        key={note.id}
        onPress={() => onSelectNote(note.id)}
        style={({ hovered }: { hovered?: boolean }) => [
          styles.noteRow,
          {
            backgroundColor: active
              ? colors.surfaceActive
              : hovered
                ? colors.surfaceSubtle
                : 'transparent',
          },
        ]}>
        {({ hovered }: { hovered?: boolean }) => (
          <>
            <View style={styles.noteRowTop}>
              <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.noteRowRight}>
                {note.isPinned ? <AppIcon name="star" size={11} color={colors.warning} /> : null}
                {hovered || active || Platform.OS !== 'web' ? (
                  <Pressable
                    accessibilityLabel={t('Удалить заметку')}
                    onPress={(e) => {
                      e.stopPropagation();
                      onRequestDeleteNote(note);
                    }}
                    style={({ hovered: hDel }: { hovered?: boolean }) => [
                      styles.noteDeleteBtn,
                      hDel ? { backgroundColor: withAlpha(colors.danger, 0.16) } : null,
                    ]}>
                    <AppIcon name="trash" size={12} color={colors.muted} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View style={styles.noteRowMeta}>
              <Text style={[styles.noteTime, { color: colors.muted }]}>{timeLabel}</Text>
              {preview ? (
                <Text style={[styles.notePreview, { color: colors.muted }]} numberOfLines={1}>
                  {preview}
                </Text>
              ) : null}
            </View>

            {!selectedFolderId && folder ? (
              <View style={styles.noteFolderRow}>
                <PageIcon icon={folder.icon} fallback="folder" size={12} color={colors.muted} />
                <Text style={[styles.noteFolderText, { color: colors.muted }]} numberOfLines={1}>
                  {tStored(folder.title)}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.pane,
        isDesktop
          ? [styles.paneDesktop, { borderRightColor: colors.line }]
          : styles.paneMobile,
      ]}>
      {/* Top Search + New Note Button */}
      <View style={styles.topRow}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
          ]}>
          <AppIcon name="search" size={13} color={colors.muted} />
          <TextInput
            ref={searchInputRef}
            value={searchQuery}
            onChangeText={onChangeSearch}
            placeholder={t('Поиск по заметкам…')}
            placeholderTextColor={colors.muted}
            style={[
              styles.searchInput,
              { color: colors.text },
              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
            ]}
          />
          {searchQuery ? (
            <Pressable onPress={() => onChangeSearch('')} style={styles.clearBtn}>
              <AppIcon name="close" size={11} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <RipplePressable
          accessibilityLabel={t('Новая заметка')}
          onPress={onCreateNote}
          style={StyleSheet.flatten([styles.newBtn, { backgroundColor: colors.accent }])}>
          <AppIcon name="plus" size="xs" color={colors.accentText} />
        </RipplePressable>
      </View>

      {/* Explicit Folders Section (clear selection, counts, and hover settings button) */}
      <View style={styles.foldersSection}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionHeaderText, { color: colors.muted }]}>{t('Папки')}</Text>
          <Pressable
            accessibilityLabel={t('Новая папка')}
            onPress={onCreateFolder}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.sectionAddBtn,
              hovered ? { backgroundColor: colors.surfaceSubtle } : null,
            ]}>
            <AppIcon name="plus" size={12} color={colors.muted} />
          </Pressable>
        </View>

        <Pressable
          onPress={() => onSelectFolder(null)}
          style={({ hovered }: { hovered?: boolean }) => [
            styles.folderRow,
            {
              backgroundColor:
                selectedFolderId === null
                  ? colors.surfaceActive
                  : hovered
                    ? colors.surfaceSubtle
                    : 'transparent',
            },
          ]}>
          <AppIcon
            name="bookmark"
            size={13}
            color={selectedFolderId === null ? colors.text : colors.muted}
          />
          <Text
            style={[
              styles.folderRowText,
              { color: selectedFolderId === null ? colors.text : colors.muted },
            ]}
            numberOfLines={1}>
            {t('Все заметки')}
          </Text>
          <Text style={[styles.folderRowCount, { color: colors.muted }]}>
            {totalNotesCount}
          </Text>
        </Pressable>

        {folders.map((folder) => {
          const active = selectedFolderId === folder.id;
          const count = folderCounts.get(folder.id) ?? 0;
          return (
            <Pressable
              key={folder.id}
              onPress={() => onSelectFolder(folder.id)}
              onLongPress={() => onEditFolder(folder)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.folderRow,
                {
                  backgroundColor: active
                    ? colors.surfaceActive
                    : hovered
                      ? colors.surfaceSubtle
                      : 'transparent',
                },
              ]}>
              {({ hovered }: { hovered?: boolean }) => (
                <>
                  <PageIcon
                    icon={folder.icon}
                    fallback="folder"
                    size={14}
                    color={active ? colors.text : colors.muted}
                  />
                  <Text
                    style={[
                      styles.folderRowText,
                      { color: active ? colors.text : colors.muted },
                    ]}
                    numberOfLines={1}>
                    {tStored(folder.title)}
                  </Text>

                  {hovered || active || Platform.OS !== 'web' ? (
                    <Pressable
                      accessibilityLabel={t('Редактировать папку')}
                      onPress={(e) => {
                        e.stopPropagation();
                        onEditFolder(folder);
                      }}
                      style={({ hovered: hBtn }: { hovered?: boolean }) => [
                        styles.folderEditBtn,
                        hBtn ? { backgroundColor: withAlpha(colors.text, 0.1) } : null,
                      ]}>
                      <AppIcon name="more" size={12} color={colors.muted} />
                    </Pressable>
                  ) : null}

                  <Text style={[styles.folderRowCount, { color: colors.muted }]}>{count}</Text>
                </>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Automatic #tags Section (only when notes contain #tags) */}
      {allTags.length > 0 ? (
        <View style={styles.tagsSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeaderText, { color: colors.muted }]}>{t('Теги')}</Text>
            {selectedTag ? (
              <Pressable onPress={() => onSelectTag(null)} style={styles.clearTagBtn}>
                <Text style={[styles.clearTagText, { color: colors.muted }]}>{t('Сбросить')}</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.tagsWrap}>
            {allTags.map(({ tag, count }) => {
              const active = selectedTag === tag;
              return (
                <Pressable
                  key={tag}
                  onPress={() => onSelectTag(active ? null : tag)}
                  style={({ hovered }: { hovered?: boolean }) => [
                    styles.tagChip,
                    {
                      backgroundColor: active
                        ? withAlpha(colors.modules.todos, 0.24)
                        : hovered
                          ? colors.surfaceSubtle
                          : withAlpha(colors.text, 0.05),
                    },
                  ]}>
                  <Text
                    style={[
                      styles.tagChipText,
                      { color: active ? colors.modules.todos : colors.muted },
                    ]}>
                    #{tag}
                  </Text>
                  <Text style={[styles.tagChipCount, { color: colors.muted }]}>{count}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={[styles.listDivider, { backgroundColor: colors.line }]} />

      {/* Active Filter Status Bar above Notes List */}
      <View style={styles.listHeaderRow}>
        <Text style={[styles.sectionHeaderText, { color: colors.muted }]} numberOfLines={1}>
          {activeFolder ? tStored(activeFolder.title) : t('Заметки')} · {notes.length}
        </Text>
        {selectedTag ? (
          <Pressable
            onPress={() => onSelectTag(null)}
            style={[
              styles.activeFilterPill,
              { backgroundColor: withAlpha(colors.modules.todos, 0.16) },
            ]}>
            <Text style={[styles.activeFilterText, { color: colors.modules.todos }]}>
              #{selectedTag} ×
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Notes List */}
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled">
        {isDraftSelected ? (
          <View style={[styles.noteRow, { backgroundColor: colors.surfaceActive }]}>
            <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={1}>
              {t('Новая заметка')}
            </Text>
            <Text style={[styles.noteTime, { color: colors.muted }]}>{t('Сейчас')}</Text>
          </View>
        ) : null}

        {notes.length === 0 && !isDraftSelected ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyText, { color: colors.muted }]}>
              {searchQuery.trim() || selectedTag
                ? t('Ничего не найдено')
                : t('Здесь пока нет заметок')}
            </Text>
          </View>
        ) : (
          <>
            {pinned.map(renderNoteRow)}
            {regular.map(renderNoteRow)}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pane: {
    minHeight: 0,
  },
  paneMobile: {
    flex: 1,
  },
  paneDesktop: {
    width: 300,
    flexGrow: 0,
    flexShrink: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  newBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foldersSection: {
    paddingHorizontal: 10,
    paddingBottom: 8,
    gap: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  sectionHeaderText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.7,
  },
  sectionAddBtn: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    height: 32,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  folderEditBtn: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderRowCount: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    minWidth: 16,
    textAlign: 'right',
  },
  tagsSection: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 4,
  },
  clearTagBtn: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  clearTagText: {
    fontSize: 11,
    fontWeight: '500',
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    paddingHorizontal: 4,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  tagChipCount: {
    fontSize: 11,
    opacity: 0.75,
  },
  listDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  activeFilterPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  activeFilterText: {
    fontSize: 11,
    fontWeight: '500',
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 2,
  },
  noteRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 3,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  noteRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noteRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  noteDeleteBtn: {
    width: 22,
    height: 22,
    // Taller than the title line: without this the row grows when the button appears
    marginVertical: -4,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  noteTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  noteRowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteTime: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  notePreview: {
    flex: 1,
    fontSize: 12,
    opacity: 0.8,
  },
  noteFolderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  noteFolderText: {
    fontSize: 11,
    fontWeight: '500',
  },
  emptyWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
  },
});
