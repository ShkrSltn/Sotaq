import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  QUICK_NOTE_COLORS,
  type QuickNoteColorKey,
  type QuickNoteFolderRecord,
  resolveQuickNoteColor,
} from '@/features/todos/types';
import { t, tStored, useLocale } from '@/i18n';
import { type ThemeColors } from '@/theme/colors';

type Props = {
  colors: ThemeColors;
  folders: QuickNoteFolderRecord[];
  defaultFolderId: string | null;
  onCreate: (input: {
    title: string;
    notes: string;
    listId: string | null;
    color: QuickNoteColorKey;
    isPinned: boolean;
  }) => Promise<void>;
};

export function QuickNoteComposer({ colors, folders, defaultFolderId, onCreate }: Props) {
  useLocale();

  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [folderId, setFolderId] = useState<string | null>(defaultFolderId);
  const [color, setColor] = useState<QuickNoteColorKey>('default');
  const [isPinned, setIsPinned] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const colorSpec = resolveQuickNoteColor(color);
  const cardBg = colors.isDark ? colorSpec.darkBg : colorSpec.lightBg;
  const cardBorder = colors.isDark ? colorSpec.darkBorder : colorSpec.lightBorder;
  const canSave = (title.trim().length > 0 || body.trim().length > 0) && !saving;

  function handleExpand() {
    setFolderId(defaultFolderId);
    setExpanded(true);
  }

  function handleClose() {
    setExpanded(false);
    setTitle('');
    setBody('');
    setColor('default');
    setIsPinned(false);
    setPaletteOpen(false);
  }

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        notes: body.trim(),
        listId: folderId,
        color,
        isPinned,
      });
      handleClose();
    } finally {
      setSaving(false);
    }
  }

  if (!expanded) {
    return (
      <Pressable
        onPress={handleExpand}
        style={({ hovered }: { hovered?: boolean }) => [
          styles.collapsedBar,
          {
            backgroundColor: hovered ? colors.surfaceActive : colors.surface,
            borderColor: hovered ? colors.text : colors.line,
          },
        ]}>
        <AppIcon name="plus" size="sm" color={colors.muted} />
        <Text style={[styles.collapsedPlaceholder, { color: colors.muted }]}>
          {t('Записать мысль…')}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={[styles.expandedCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
      <View style={styles.titleRow}>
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
        <Pressable
          accessibilityLabel={t('Закрепить')}
          onPress={() => setIsPinned((v) => !v)}
          style={({ hovered }: { hovered?: boolean }) => [
            styles.iconBtn,
            isPinned
              ? { backgroundColor: colors.accent }
              : hovered
                ? { backgroundColor: colors.surfaceActive }
                : null,
          ]}>
          <AppIcon
            name="star"
            size="xs"
            color={isPinned ? colors.accentText : colors.muted}
          />
        </Pressable>
      </View>

      <TextInput
        value={body}
        onChangeText={setBody}
        autoFocus
        multiline
        placeholder={t('Запишите мысль, идею, ссылку или список…')}
        placeholderTextColor={colors.muted}
        textAlignVertical="top"
        onKeyPress={(e) => {
          if (Platform.OS === 'web') {
            const nativeEv = e.nativeEvent as unknown as {
              key?: string;
              metaKey?: boolean;
              ctrlKey?: boolean;
            };
            if (nativeEv.key === 'Enter' && (nativeEv.metaKey || nativeEv.ctrlKey)) {
              handleSave();
            }
          }
        }}
        style={[
          styles.bodyInput,
          { color: colors.text },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />

      {paletteOpen ? (
        <View style={styles.paletteRow}>
          {QUICK_NOTE_COLORS.map((c) => {
            const selected = color === c.key;
            return (
              <Pressable
                key={c.key}
                accessibilityLabel={t(c.label)}
                onPress={() => {
                  setColor(c.key);
                  setPaletteOpen(false);
                }}
                style={[
                  styles.swatchBtn,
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
      ) : null}

      <View style={[styles.footerRow, { borderTopColor: cardBorder }]}>
        <View style={styles.footerLeft}>
          <Pressable
            accessibilityLabel={t('Цвет')}
            onPress={() => setPaletteOpen((v) => !v)}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.toolChip,
              {
                backgroundColor:
                  paletteOpen || hovered ? colors.surfaceActive : colors.surfaceSubtle,
                borderColor: colors.line,
              },
            ]}>
            <View style={[styles.swatchDot, { backgroundColor: colorSpec.swatch }]} />
            <Text style={[styles.toolChipText, { color: colors.text }]}>{t('Цвет')}</Text>
          </Pressable>

          {folders.length > 0 ? (
            <View style={styles.folderChipsRow}>
              {folders.slice(0, 4).map((folder) => {
                const selected = folderId === folder.id;
                return (
                  <Pressable
                    key={folder.id}
                    onPress={() => setFolderId(selected ? null : folder.id)}
                    style={({ hovered }: { hovered?: boolean }) => [
                      styles.toolChip,
                      {
                        backgroundColor: selected
                          ? colors.accent
                          : hovered
                            ? colors.surfaceActive
                            : colors.surfaceSubtle,
                        borderColor: selected ? colors.accent : colors.line,
                      },
                    ]}>
                    <AppIcon
                      name={folder.icon}
                      size={11}
                      color={selected ? colors.accentText : colors.muted}
                    />
                    <Text
                      style={[
                        styles.toolChipText,
                        { color: selected ? colors.accentText : colors.text },
                      ]}
                      numberOfLines={1}>
                      {tStored(folder.title)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>

        <View style={styles.footerRight}>
          <Pressable
            onPress={handleClose}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.cancelBtn,
              hovered ? { backgroundColor: colors.surfaceActive } : null,
            ]}>
            <Text style={[styles.cancelText, { color: colors.muted }]}>{t('Отмена')}</Text>
          </Pressable>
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
    </View>
  );
}

const styles = StyleSheet.create({
  collapsedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'text' } as object) : null),
  },
  collapsedPlaceholder: {
    fontSize: 14.5,
    fontWeight: '500',
  },
  expandedCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 2,
  },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  bodyInput: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 74,
    paddingVertical: 2,
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  swatchBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  folderChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 130,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  swatchDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  toolChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cancelBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9,
  },
  saveText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.45,
  },
});
