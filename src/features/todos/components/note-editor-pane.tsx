import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import type { QuickNoteFolderRecord, QuickNoteRecord } from '@/features/todos/types';
import {
  countWords,
  extractNoteTags,
  formatRelativeNoteTime,
  parseNoteBodySegments,
} from '@/features/todos/utils/note-helpers';
import { t, tStored, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type Props = {
  colors: ThemeColors;
  note: QuickNoteRecord | null;
  isDraft: boolean;
  defaultFolderId: string | null;
  folders: QuickNoteFolderRecord[];
  isDesktop: boolean;
  onBackMobile?: () => void;
  onAutoSave: (payload: {
    noteId: string | null;
    title: string;
    notes: string;
    listId: string | null;
    isPinned: boolean;
  }) => Promise<string | null>;
  onTogglePin: (noteId: string, nextPinned: boolean) => Promise<void>;
  onDelete: (noteId: string) => Promise<void>;
  onSelectTag: (tag: string) => void;
  onCopySuccess: () => void;
};

export function NoteEditorPane(props: Props) {
  const editorKey = props.isDraft ? 'draft' : (props.note?.id ?? 'empty');
  if (!props.isDraft && !props.note) {
    return (
      <View style={styles.emptySheet}>
        <Text style={[styles.emptySheetText, { color: props.colors.muted }]}>
          {t('Выберите заметку или создайте новую')}
        </Text>
      </View>
    );
  }
  return <NoteEditorSheet key={editorKey} {...props} />;
}

function NoteEditorSheet({
  colors,
  note,
  isDraft,
  defaultFolderId,
  folders,
  isDesktop,
  onBackMobile,
  onAutoSave,
  onTogglePin,
  onDelete,
  onSelectTag,
  onCopySuccess,
}: Props) {
  useLocale();

  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.notes ?? '');
  const [folderId, setFolderId] = useState<string | null>(
    isDraft ? defaultFolderId : (note?.listId ?? null),
  );
  const [isPinned, setIsPinned] = useState(note?.isPinned ?? false);
  const [persistedId, setPersistedId] = useState<string | null>(note?.id ?? null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [folderAnchor, setFolderAnchor] = useState<AnchorRect | null>(null);

  const activeIdRef = useRef<string | null>(note?.id ?? null);
  const dirtyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const lastTextInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const folderBtnRef = useRef<ComponentRef<typeof View>>(null);
  const latestRef = useRef({ title, body, folderId, isPinned });
  const onAutoSaveRef = useRef(onAutoSave);

  useEffect(() => {
    latestRef.current = { title, body, folderId, isPinned };
  }, [title, body, folderId, isPinned]);

  useEffect(() => {
    onAutoSaveRef.current = onAutoSave;
  }, [onAutoSave]);

  const flushSave = async () => {
    if (!dirtyRef.current) return;
    const { title: curTitle, body: curBody, folderId: curFolder, isPinned: curPin } =
      latestRef.current;
    if (!curTitle.trim() && !curBody.trim() && !activeIdRef.current) {
      dirtyRef.current = false;
      return;
    }
    dirtyRef.current = false;
    setSaveState('saving');
    const savedId = await onAutoSaveRef.current({
      noteId: activeIdRef.current,
      title: curTitle,
      notes: curBody,
      listId: curFolder,
      isPinned: curPin,
    });
    if (savedId) {
      activeIdRef.current = savedId;
      setPersistedId(savedId);
    }
    setSaveState('saved');
  };

  function scheduleSave() {
    dirtyRef.current = true;
    setSaveState('saving');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void flushSave();
    }, 450);
  }

  // Flush pending changes if user switches note or leaves screen
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (dirtyRef.current) {
        const { title: curTitle, body: curBody, folderId: curFolder, isPinned: curPin } =
          latestRef.current;
        if (curTitle.trim() || curBody.trim() || activeIdRef.current) {
          void onAutoSaveRef.current({
            noteId: activeIdRef.current,
            title: curTitle,
            notes: curBody,
            listId: curFolder,
            isPinned: curPin,
          });
        }
      }
    };
  }, []);

  const currentFolder = useMemo(
    () => (folderId ? (folders.find((f) => f.id === folderId) ?? null) : null),
    [folderId, folders],
  );
  const noteTags = useMemo(() => extractNoteTags(title, body), [title, body]);
  const segments = useMemo(() => parseNoteBodySegments(body), [body]);
  const words = useMemo(() => countWords(title, body), [title, body]);

  function updateBody(next: string) {
    setBody(next);
    latestRef.current.body = next;
    scheduleSave();
  }

  function handleInsertCheckbox() {
    const prefix = body.length === 0 || body.endsWith('\n') ? '' : '\n';
    updateBody(`${body}${prefix}- [ ] `);
  }

  function handleToggleCheckbox(lineIndex: number, currentlyChecked: boolean, text: string) {
    const lines = body.split('\n');
    lines[lineIndex] = `- [${currentlyChecked ? ' ' : 'x'}] ${text}`;
    updateBody(lines.join('\n'));
  }

  function handleEditCheckboxText(lineIndex: number, checked: boolean, nextText: string) {
    const lines = body.split('\n');
    lines[lineIndex] = `- [${checked ? 'x' : ' '}] ${nextText}`;
    updateBody(lines.join('\n'));
  }

  function handleCheckboxSubmit(lineIndex: number) {
    const lines = body.split('\n');
    const cur = lines[lineIndex] ?? '';
    const m = cur.match(/^\s*[-*]\s*\[([ xX])\]\s?(.*)$/);
    // Pressing Enter on an empty checkbox converts it back to a plain line
    if (m && m[2].trim().length === 0) {
      lines[lineIndex] = '';
    } else {
      lines.splice(lineIndex + 1, 0, '- [ ] ');
    }
    updateBody(lines.join('\n'));
  }

  function handleEditTextSegment(startLine: number, endLine: number, nextText: string) {
    const lines = body.split('\n');
    const replacementLines = nextText.split('\n');
    lines.splice(startLine, endLine - startLine + 1, ...replacementLines);
    updateBody(lines.join('\n'));
  }

  function handleFocusFreeArea() {
    const lastSeg = segments[segments.length - 1];
    if (lastSeg?.kind === 'checkbox') {
      updateBody(`${body}\n`);
      setTimeout(() => {
        lastTextInputRef.current?.focus();
      }, 30);
      return;
    }
    (lastTextInputRef.current ?? bodyInputRef.current)?.focus();
  }

  const updatedLabel = note?.updatedAt ? formatRelativeNoteTime(note.updatedAt) : t('Сейчас');

  async function handlePinPress() {
    const next = !isPinned;
    setIsPinned(next);
    latestRef.current.isPinned = next;
    if (activeIdRef.current) {
      await onTogglePin(activeIdRef.current, next);
    } else {
      scheduleSave();
    }
  }

  async function handleCopy() {
    const fullText = [title.trim(), body.trim()].filter(Boolean).join('\n\n');
    if (!fullText) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(fullText);
        onCopySuccess();
      } catch {
        // Ignore clipboard denial
      }
    }
  }

  return (
    <View style={styles.sheetRoot}>
      {/* Minimal Top Bar */}
      <View style={[styles.topBar, { borderBottomColor: withAlpha(colors.line, 0.55) }]}>
        <View style={styles.topLeft}>
          {!isDesktop && onBackMobile ? (
            <Pressable
              accessibilityLabel={t('Назад')}
              onPress={async () => {
                await flushSave();
                onBackMobile();
              }}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.iconBtn,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon name="chevronLeft" size="sm" color={colors.text} />
            </Pressable>
          ) : null}

          <View ref={folderBtnRef} collapsable={false}>
            <Pressable
              onPress={() => {
                measureAnchor(folderBtnRef.current, (rect) => {
                  setFolderAnchor(rect);
                  setFolderMenuOpen(true);
                });
              }}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.folderBtn,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon
                name={currentFolder?.icon ?? 'folder'}
                size={12}
                color={colors.muted}
              />
              <Text style={[styles.folderBtnText, { color: colors.muted }]} numberOfLines={1}>
                {currentFolder ? tStored(currentFolder.title) : t('Без папки')}
              </Text>
              <AppIcon name="chevronDown" size={10} color={colors.muted} />
            </Pressable>
          </View>

          <Text style={[styles.metaStatus, { color: colors.muted }]}>
            {saveState === 'saving'
              ? t('Сохранение…')
              : saveState === 'saved'
                ? t('Сохранено')
                : words > 0
                  ? t('{n} слов', { n: words })
                  : ''}
          </Text>
        </View>

        <View style={styles.topRight}>
          <Pressable
            accessibilityLabel={isPinned ? t('Открепить') : t('Закрепить')}
            onPress={handlePinPress}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.iconBtn,
              hovered ? { backgroundColor: colors.surfaceSubtle } : null,
            ]}>
            <AppIcon
              name="star"
              size={14}
              color={isPinned ? colors.warning : colors.muted}
            />
          </Pressable>

          <Pressable
            accessibilityLabel={t('Вставить чекбокс')}
            onPress={handleInsertCheckbox}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.iconBtn,
              hovered ? { backgroundColor: colors.surfaceSubtle } : null,
            ]}>
            <AppIcon name="checkCircle" size={14} color={colors.muted} />
          </Pressable>

          {Platform.OS === 'web' ? (
            <Pressable
              accessibilityLabel={t('Копировать')}
              onPress={handleCopy}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.iconBtn,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}>
              <AppIcon name="copy" size={14} color={colors.muted} />
            </Pressable>
          ) : null}

          {persistedId ? (
            <Pressable
              accessibilityLabel={t('Удалить')}
              onPress={() => {
                dirtyRef.current = false;
                void onDelete(persistedId);
              }}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.iconBtn,
                hovered ? { backgroundColor: withAlpha(colors.danger, 0.14) } : null,
              ]}>
              <AppIcon name="trash" size={14} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Clean Writing Canvas */}
      <ScrollView
        style={styles.canvasScroll}
        contentContainerStyle={[
          styles.canvasContent,
          isDesktop ? styles.canvasContentDesktop : null,
        ]}
        keyboardShouldPersistTaps="handled">
        {/* Distinct Title + Meta Subtitle Header */}
        <View style={[styles.docHeader, { borderBottomColor: withAlpha(colors.line, 0.7) }]}>
          <TextInput
            value={title}
            onChangeText={(next) => {
              setTitle(next);
              latestRef.current.title = next;
              scheduleSave();
            }}
            autoFocus={isDraft}
            placeholder={t('Заголовок')}
            placeholderTextColor={withAlpha(colors.muted, 0.45)}
            returnKeyType="next"
            onSubmitEditing={() => (bodyInputRef.current ?? lastTextInputRef.current)?.focus()}
            style={[
              styles.titleInput,
              { color: colors.text },
              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
            ]}
          />
          <View style={styles.docSubRow}>
            <Text style={[styles.docSubText, { color: colors.muted }]}>
              {updatedLabel}
              {words > 0 ? ` · ${t('{n} слов', { n: words })}` : ''}
              {currentFolder ? ` · ${tStored(currentFolder.title)}` : ''}
            </Text>
          </View>
        </View>

        {/* Freeform Writing Area: plain text & native interactive checkboxes in-place */}
        <View style={styles.segmentsStack}>
          {segments.map((seg, idx) => {
            if (seg.kind === 'checkbox') {
              return (
                <View key={`cb-${seg.lineIndex}`} style={styles.inlineCheckRow}>
                  <Pressable
                    onPress={() => handleToggleCheckbox(seg.lineIndex, seg.checked, seg.text)}
                    style={[
                      styles.checkBox,
                      {
                        borderColor: seg.checked ? colors.success : colors.muted,
                        backgroundColor: seg.checked ? colors.success : 'transparent',
                      },
                    ]}>
                    {seg.checked ? <AppIcon name="check" size={10} color="#FFFFFF" /> : null}
                  </Pressable>
                  <TextInput
                    value={seg.text}
                    onChangeText={(next) =>
                      handleEditCheckboxText(seg.lineIndex, seg.checked, next)
                    }
                    onSubmitEditing={() => handleCheckboxSubmit(seg.lineIndex)}
                    onKeyPress={(e) => {
                      if (
                        e.nativeEvent.key === 'Backspace' &&
                        seg.text.length === 0
                      ) {
                        const lines = body.split('\n');
                        lines.splice(seg.lineIndex, 1);
                        updateBody(lines.join('\n'));
                      }
                    }}
                    placeholder={t('Пункт списка…')}
                    placeholderTextColor={withAlpha(colors.muted, 0.45)}
                    returnKeyType="next"
                    style={[
                      styles.inlineCheckInput,
                      {
                        color: seg.checked ? colors.muted : colors.text,
                        textDecorationLine: seg.checked ? 'line-through' : 'none',
                      },
                      Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                    ]}
                  />
                </View>
              );
            }

            const isOnlyBlock = segments.length === 1;
            const isFirstText = idx === 0;
            const isLastBlock = idx === segments.length - 1;
            return (
              <TextInput
                key={`txt-${seg.startLine}`}
                ref={(node) => {
                  if (isFirstText) bodyInputRef.current = node;
                  if (isLastBlock) lastTextInputRef.current = node;
                }}
                value={seg.text}
                onChangeText={(next) =>
                  handleEditTextSegment(seg.startLine, seg.endLine, next)
                }
                multiline
                scrollEnabled={false}
                placeholder={
                  isOnlyBlock
                    ? t('Начните писать… Используйте #тег для организации или - [ ] для списка')
                    : undefined
                }
                placeholderTextColor={withAlpha(colors.muted, 0.45)}
                textAlignVertical="top"
                style={[
                  styles.bodyInput,
                  isOnlyBlock || isLastBlock ? styles.bodyInputFull : styles.bodyInputCompact,
                  { color: colors.text },
                  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                ]}
              />
            );
          })}
        </View>

        {/* Tap anywhere below content to continue writing freely */}
        <Pressable
          onPress={handleFocusFreeArea}
          style={styles.freeSpaceTapArea}
        />

        {/* Detected #tags in this note (click to filter) */}
        {noteTags.length > 0 ? (
          <View style={styles.noteTagsFooter}>
            {noteTags.map((tag) => (
              <Pressable
                key={tag}
                onPress={() => onSelectTag(tag)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.noteTagPill,
                  {
                    backgroundColor: hovered
                      ? withAlpha(colors.modules.todos, 0.22)
                      : withAlpha(colors.modules.todos, colors.isDark ? 0.14 : 0.1),
                  },
                ]}>
                <Text style={[styles.noteTagText, { color: colors.modules.todos }]}>
                  #{tag}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* Folder Picker Popover */}
      <AnchoredPopover
        visible={folderMenuOpen}
        anchor={folderAnchor}
        width={210}
        estimatedHeight={220}
        align="left"
        colors={colors}
        onClose={() => setFolderMenuOpen(false)}>
        <View style={styles.folderMenu}>
          <Pressable
            onPress={() => {
              setFolderId(null);
              latestRef.current.folderId = null;
              setFolderMenuOpen(false);
              scheduleSave();
            }}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.folderMenuItem,
              folderId === null || hovered ? { backgroundColor: colors.surfaceActive } : null,
            ]}>
            <AppIcon name="folder" size={12} color={colors.muted} />
            <Text style={[styles.folderMenuText, { color: colors.text }]}>{t('Без папки')}</Text>
            {folderId === null ? <AppIcon name="check" size={12} color={colors.text} /> : null}
          </Pressable>

          {folders.map((f) => {
            const active = folderId === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  setFolderId(f.id);
                  latestRef.current.folderId = f.id;
                  setFolderMenuOpen(false);
                  scheduleSave();
                }}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.folderMenuItem,
                  active || hovered ? { backgroundColor: colors.surfaceActive } : null,
                ]}>
                <AppIcon name={f.icon} size={12} color={colors.muted} />
                <Text style={[styles.folderMenuText, { color: colors.text }]} numberOfLines={1}>
                  {tStored(f.title)}
                </Text>
                {active ? <AppIcon name="check" size={12} color={colors.text} /> : null}
              </Pressable>
            );
          })}
        </View>
      </AnchoredPopover>
    </View>
  );
}

const styles = StyleSheet.create({
  sheetRoot: {
    flex: 1,
    minHeight: 0,
  },
  emptySheet: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptySheetText: {
    fontSize: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 46,
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  folderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
    maxWidth: 160,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  metaStatus: {
    fontSize: 11.5,
    opacity: 0.75,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  canvasScroll: {
    flex: 1,
  },
  canvasContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 60,
  },
  canvasContentDesktop: {
    paddingHorizontal: 48,
    paddingTop: 34,
    maxWidth: 780,
    width: '100%',
    alignSelf: 'center',
  },
  docHeader: {
    paddingBottom: 14,
    marginBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  titleInput: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
    lineHeight: 35,
    paddingVertical: 2,
  },
  docSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  docSubText: {
    fontSize: 12,
    fontWeight: '500',
    opacity: 0.72,
  },
  freeSpaceTapArea: {
    flex: 1,
    minHeight: 120,
    ...(Platform.OS === 'web' ? ({ cursor: 'text' } as object) : null),
  },
  segmentsStack: {
    gap: 2,
  },
  bodyInput: {
    fontSize: 15.5,
    lineHeight: 25,
    paddingVertical: 2,
  },
  bodyInputFull: {
    minHeight: 320,
  },
  bodyInputCompact: {
    minHeight: 26,
  },
  inlineCheckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  checkBox: {
    width: 17,
    height: 17,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  inlineCheckInput: {
    flex: 1,
    fontSize: 15.5,
    lineHeight: 23,
    paddingVertical: 0,
  },
  noteTagsFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  noteTagPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  noteTagText: {
    fontSize: 12,
    fontWeight: '600',
  },
  folderMenu: {
    padding: 6,
    gap: 2,
  },
  folderMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderMenuText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
  },
});
