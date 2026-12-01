import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  QUICK_NOTE_COLORS,
  type QuickNoteColorKey,
  type QuickNoteFolderRecord,
  type QuickNoteRecord,
  resolveQuickNoteColor,
} from '@/features/todos/types';
import { t, tStored, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

type Props = {
  note: QuickNoteRecord | null;
  folders: QuickNoteFolderRecord[];
  colors: ThemeColors;
  onClose: () => void;
  onSave: (
    noteId: string,
    patch: {
      title: string;
      notes: string;
      listId: string | null;
      color: QuickNoteColorKey;
      isPinned: boolean;
    },
  ) => Promise<void>;
  onToggleArchive: (note: QuickNoteRecord) => Promise<void>;
  onDelete: (note: QuickNoteRecord) => Promise<void>;
};

export function QuickNoteEditorModal(props: Props) {
  if (!props.note) return null;
  return <QuickNoteEditorContent key={props.note.id} {...props} note={props.note} />;
}

function QuickNoteEditorContent({
  note,
  folders,
  colors,
  onClose,
  onSave,
  onToggleArchive,
  onDelete,
}: Omit<Props, 'note'> & { note: QuickNoteRecord }) {
  useLocale();

  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.notes);
  const [folderId, setFolderId] = useState<string | null>(note.listId);
  const [color, setColor] = useState<QuickNoteColorKey>(note.color);
  const [isPinned, setIsPinned] = useState(note.isPinned);
  const [saving, setSaving] = useState(false);

  const colorSpec = resolveQuickNoteColor(color);
  const bg = colors.isDark ? colorSpec.darkBg : colorSpec.lightBg;
  const border = colors.isDark ? colorSpec.darkBorder : colorSpec.lightBorder;
  const canSave = (title.trim().length > 0 || body.trim().length > 0) && !saving;

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave(note.id, {
        title: title.trim(),
        notes: body.trim(),
        listId: folderId,
        color,
        isPinned,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingModalView style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={[styles.card, { backgroundColor: bg, borderColor: border }]}>
          <View style={[styles.header, { borderBottomColor: border }]}>
            <View style={styles.headerLeft}>
              <Pressable
                onPress={() => setIsPinned((v) => !v)}
                style={[
                  styles.headerPill,
                  {
                    backgroundColor: isPinned
                      ? withAlpha(colors.warning, 0.2)
                      : withAlpha(colors.text, 0.06),
                  },
                ]}>
                <AppIcon name="star" size={12} color={isPinned ? colors.warning : colors.muted} />
                <Text
                  style={[
                    styles.headerPillText,
                    { color: isPinned ? colors.warning : colors.muted },
                  ]}>
                  {isPinned ? t('Закреплено') : t('Закрепить')}
                </Text>
              </Pressable>
            </View>

            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size="sm" color={colors.muted} />
            </Pressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('Заголовок (необязательно)')}
              placeholderTextColor={colors.muted}
              style={[
                styles.titleInput,
                { color: colors.text },
                Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
              ]}
            />

            <TextInput
              value={body}
              onChangeText={setBody}
              multiline
              placeholder={t('Запишите мысль, идею, ссылку или список…')}
              placeholderTextColor={colors.muted}
              textAlignVertical="top"
              style={[
                styles.bodyInput,
                { color: colors.text },
                Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
              ]}
            />

            {/* Color Palette */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.muted }]}>{t('Цвет')}</Text>
              <View style={styles.paletteRow}>
                {QUICK_NOTE_COLORS.map((c) => {
                  const selected = color === c.key;
                  return (
                    <Pressable
                      key={c.key}
                      accessibilityLabel={t(c.label)}
                      onPress={() => setColor(c.key)}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: colors.isDark ? c.darkBg : c.lightBg,
                          borderColor: selected ? colors.text : c.swatch,
                          borderWidth: selected ? 2 : 1.5,
                        },
                      ]}>
                      {selected ? <AppIcon name="check" size={11} color={colors.text} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Folder Selector */}
            {folders.length > 0 ? (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.muted }]}>{t('Папка')}</Text>
                <View style={styles.folderRow}>
                  {folders.map((f) => {
                    const selected = folderId === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => setFolderId(selected ? null : f.id)}
                        style={[
                          styles.folderChip,
                          {
                            backgroundColor: selected
                              ? colors.accent
                              : withAlpha(colors.text, 0.06),
                            borderColor: selected ? colors.accent : border,
                          },
                        ]}>
                        <AppIcon
                          name={f.icon}
                          size={12}
                          color={selected ? colors.accentText : colors.muted}
                        />
                        <Text
                          style={[
                            styles.folderChipText,
                            { color: selected ? colors.accentText : colors.text },
                          ]}>
                          {tStored(f.title)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: border }]}>
            <View style={styles.footerLeft}>
              <Pressable
                onPress={async () => {
                  await onToggleArchive(note);
                  onClose();
                }}
                style={styles.dangerBtn}>
                <AppIcon name="folder" size={13} color={colors.muted} />
                <Text style={[styles.dangerText, { color: colors.muted }]}>
                  {note.isArchived ? t('Из архива') : t('В архив')}
                </Text>
              </Pressable>

              <Pressable
                onPress={async () => {
                  await onDelete(note);
                  onClose();
                }}
                style={styles.dangerBtn}>
                <AppIcon name="trash" size={13} color={colors.danger} />
                <Text style={[styles.dangerText, { color: colors.danger }]}>{t('Удалить')}</Text>
              </Pressable>
            </View>

            <RipplePressable
              disabled={!canSave}
              onPress={handleSave}
              style={StyleSheet.flatten([
                styles.saveBtn,
                { backgroundColor: colors.accent },
                !canSave ? styles.disabled : null,
              ])}>
              <Text style={[styles.saveText, { color: colors.accentText }]}>{t('Сохранить')}</Text>
            </RipplePressable>
          </View>
        </View>
      </KeyboardAvoidingModalView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
  },
  card: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '85%',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  headerPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    padding: 18,
    gap: 14,
  },
  titleInput: {
    fontSize: 19,
    fontWeight: '700',
    paddingVertical: 2,
  },
  bodyInput: {
    fontSize: 14.5,
    lineHeight: 22,
    minHeight: 140,
    paddingVertical: 2,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  folderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  folderChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  dangerText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.45,
  },
});
