import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import {
  QUICK_NOTE_COLORS,
  type QuickNoteColorKey,
  type QuickNoteFolderRecord,
  type QuickNoteRecord,
  resolveQuickNoteColor,
} from '@/features/todos/types';
import { t, tStored, useLocale } from '@/i18n';
import { type ThemeColors, withAlpha } from '@/theme/colors';

function formatNoteDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm} · ${hh}:${min}`;
}

type Props = {
  note: QuickNoteRecord;
  folder: QuickNoteFolderRecord | null;
  colors: ThemeColors;
  listMode: boolean;
  onOpen: (note: QuickNoteRecord) => void;
  onTogglePin: (note: QuickNoteRecord) => void;
  onChangeColor: (note: QuickNoteRecord, color: QuickNoteColorKey) => void;
  onToggleArchive: (note: QuickNoteRecord) => void;
  onDelete: (note: QuickNoteRecord) => void;
};

export function QuickNoteCard({
  note,
  folder,
  colors,
  listMode,
  onOpen,
  onTogglePin,
  onChangeColor,
  onToggleArchive,
  onDelete,
}: Props) {
  useLocale();
  const [paletteOpen, setPaletteOpen] = useState(false);

  const colorSpec = resolveQuickNoteColor(note.color);
  const bg = colors.isDark ? colorSpec.darkBg : colorSpec.lightBg;
  const border = colors.isDark ? colorSpec.darkBorder : colorSpec.lightBorder;
  const hasTitle = note.title.trim().length > 0;
  const hasBody = note.notes.trim().length > 0;

  return (
    <Pressable
      onPress={() => onOpen(note)}
      style={({ hovered }: { hovered?: boolean }) => [
        styles.card,
        listMode ? styles.cardList : null,
        {
          backgroundColor: bg,
          borderColor: hovered ? withAlpha(colors.text, 0.35) : border,
        },
      ]}>
      {({ hovered }: { hovered?: boolean }) => (
        <>
          <View style={styles.headerRow}>
            {hasTitle ? (
              <Text
                style={[styles.title, { color: colors.text }]}
                numberOfLines={listMode ? 1 : 2}>
                {note.title}
              </Text>
            ) : (
              <View style={styles.titleSpacer} />
            )}

            <Pressable
              accessibilityLabel={note.isPinned ? t('Открепить') : t('Закрепить')}
              onPress={(e) => {
                e.stopPropagation();
                onTogglePin(note);
              }}
              style={[
                styles.pinBtn,
                note.isPinned
                  ? { backgroundColor: withAlpha(colors.warning, 0.18) }
                  : hovered
                    ? { backgroundColor: withAlpha(colors.text, 0.08) }
                    : styles.pinHidden,
              ]}>
              <AppIcon
                name="star"
                size={12}
                color={note.isPinned ? colors.warning : colors.muted}
              />
            </Pressable>
          </View>

          {hasBody ? (
            <Text
              style={[
                styles.body,
                !hasTitle ? styles.bodyAsLead : null,
                { color: hasTitle ? withAlpha(colors.text, 0.82) : colors.text },
              ]}
              numberOfLines={listMode ? 2 : 7}>
              {note.notes}
            </Text>
          ) : null}

          {paletteOpen ? (
            <View style={styles.paletteRow}>
              {QUICK_NOTE_COLORS.map((c) => {
                const selected = note.color === c.key;
                return (
                  <Pressable
                    key={c.key}
                    accessibilityLabel={t(c.label)}
                    onPress={(e) => {
                      e.stopPropagation();
                      onChangeColor(note, c.key);
                      setPaletteOpen(false);
                    }}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: colors.isDark ? c.darkBg : c.lightBg,
                        borderColor: selected ? colors.text : c.swatch,
                        borderWidth: selected ? 2 : 1.5,
                      },
                    ]}
                  />
                );
              })}
            </View>
          ) : null}

          <View style={styles.footerRow}>
            <View style={styles.metaLeft}>
              {folder ? (
                <View
                  style={[
                    styles.folderBadge,
                    { backgroundColor: withAlpha(colors.text, colors.isDark ? 0.08 : 0.05) },
                  ]}>
                  <AppIcon name={folder.icon} size={10} color={colors.muted} />
                  <Text style={[styles.folderText, { color: colors.muted }]} numberOfLines={1}>
                    {tStored(folder.title)}
                  </Text>
                </View>
              ) : null}
              <Text style={[styles.dateText, { color: colors.muted }]}>
                {formatNoteDate(note.updatedAt)}
              </Text>
            </View>

            <View style={[styles.actionsRow, Platform.OS === 'web' && !hovered && !paletteOpen ? styles.actionsDimmed : null]}>
              <Pressable
                accessibilityLabel={t('Цвет')}
                onPress={(e) => {
                  e.stopPropagation();
                  setPaletteOpen((v) => !v);
                }}
                style={({ hovered: h }: { hovered?: boolean }) => [
                  styles.actionBtn,
                  h ? { backgroundColor: withAlpha(colors.text, 0.1) } : null,
                ]}>
                <View style={[styles.actionColorDot, { backgroundColor: colorSpec.swatch }]} />
              </Pressable>

              <Pressable
                accessibilityLabel={note.isArchived ? t('Из архива') : t('В архив')}
                onPress={(e) => {
                  e.stopPropagation();
                  onToggleArchive(note);
                }}
                style={({ hovered: h }: { hovered?: boolean }) => [
                  styles.actionBtn,
                  h ? { backgroundColor: withAlpha(colors.text, 0.1) } : null,
                ]}>
                <AppIcon name="folder" size={12} color={colors.muted} />
              </Pressable>

              <Pressable
                accessibilityLabel={t('Удалить')}
                onPress={(e) => {
                  e.stopPropagation();
                  onDelete(note);
                }}
                style={({ hovered: h }: { hovered?: boolean }) => [
                  styles.actionBtn,
                  h ? { backgroundColor: withAlpha(colors.danger, 0.16) } : null,
                ]}>
                <AppIcon name="trash" size={12} color={colors.muted} />
              </Pressable>
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    justifyContent: 'space-between',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  cardList: {
    paddingVertical: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleSpacer: {
    flex: 1,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  pinBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinHidden: {
    opacity: Platform.OS === 'web' ? 0 : 0.45,
  },
  body: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  bodyAsLead: {
    fontSize: 14.5,
    fontWeight: '500',
    marginTop: -18,
    paddingRight: 28,
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  swatch: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  folderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    maxWidth: 110,
  },
  folderText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  dateText: {
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionsDimmed: {
    opacity: 0.35,
  },
  actionBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionColorDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
});
