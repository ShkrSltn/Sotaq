import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useToast } from '@/components/toast-context';
import { NotebookDialog } from '@/features/notes/components/notebook-dialog';
import { useNotebookContext } from '@/features/notes/notebook-context';
import {
  deleteNotePageForever,
  listTrash,
  restoreNotePage,
} from '@/features/notes/notes-repository';
import { resolveNotePageIcon, type TrashedPageRecord } from '@/features/notes/types';
import { t, tStored, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';
import { formatDateKeyRu } from '@/utils/date-key';

export function TrashModal({ onClose }: { onClose: () => void }) {
  useLocale();
  const colors = useThemeColors();
  const toast = useToast();
  const { reload, openPage } = useNotebookContext();
  const [trash, setTrash] = useState<{ pages: TrashedPageRecord[]; keepDays: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState<TrashedPageRecord | null>(null);

  const load = useCallback(() => {
    listTrash().then(
      (next) => {
        setTrash(next);
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, []);
  useEffect(load, [load]);

  const titleOf = (page: TrashedPageRecord) => tStored(page.title.trim()) || t('Без названия');
  const fail = (error: unknown) => {
    toast.show({ title: error instanceof Error ? error.message : t('Не получилось'), tone: 'danger', icon: 'close' });
    load();
  };

  async function restore(page: TrashedPageRecord) {
    try {
      await restoreNotePage(page.id);
      await reload();
      onClose();
      openPage(page.id);
    } catch (error) {
      fail(error);
    }
  }

  async function deleteForever(page: TrashedPageRecord) {
    setDeleting(null);
    try {
      await deleteNotePageForever(page.id);
      load();
    } catch (error) {
      fail(error);
    }
  }

  const button = (label: string, color: string, onPress: () => void) => (
    <Pressable
      role="button"
      onPress={onPress}
      style={({ hovered }: { hovered?: boolean }) => [
        styles.button,
        hovered ? { backgroundColor: colors.surfaceActive } : null,
      ]}>
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );

  return (
    <NotebookDialog label={t('Корзина')} onClose={onClose}>
      <View style={[styles.head, { borderBottomColor: colors.line }]}>
        <View style={styles.texts}>
          <Text style={[styles.heading, { color: colors.text }]}>{t('Корзина')}</Text>
          {trash && trash.pages.length > 0 ? (
            <Text style={[styles.detail, { color: colors.muted }]}>
              {t('Страницы хранятся {n} дней', { n: trash.keepDays })}
            </Text>
          ) : null}
        </View>
        <Pressable role="button" aria-label={t('Закрыть')} hitSlop={8} onPress={onClose} style={styles.close}>
          <AppIcon name="close" size={17} color={colors.muted} />
        </Pressable>
      </View>

      {failed ? (
        <View style={styles.state}>
          <Text style={[styles.title, { color: colors.muted }]}>{t('Не удалось открыть корзину')}</Text>
          {button(t('Повторить'), colors.accent, load)}
        </View>
      ) : trash?.pages.length === 0 ? (
        <View style={styles.state}>
          <Text style={[styles.title, { color: colors.muted }]}>{t('В корзине пусто')}</Text>
        </View>
      ) : (
        <ScrollView style={styles.list}>
          {trash?.pages.map((page) => (
            <View key={page.id} style={styles.row}>
              <AppIcon name={resolveNotePageIcon(page.icon)} size={16} color={colors.muted} />
              <View style={styles.texts}>
                <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
                  {titleOf(page)}
                </Text>
                <Text numberOfLines={1} style={[styles.detail, { color: colors.muted }]}>
                  {t('Удалена {date}', { date: formatDateKeyRu(page.deletedAt.slice(0, 10)) })}
                  {page.nestedCount > 0 ? ` · ${t('вложенных: {n}', { n: page.nestedCount })}` : ''}
                </Text>
              </View>
              {button(t('Вернуть'), colors.accent, () => void restore(page))}
              <Pressable
                role="button"
                aria-label={t('Удалить навсегда')}
                onPress={() => setDeleting(page)}
                style={({ hovered }: { hovered?: boolean }) => [
                  styles.icon,
                  hovered ? { backgroundColor: colors.dangerBg } : null,
                ]}>
                <AppIcon name="trash" size={16} color={colors.danger} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}

      <ConfirmDialog
        visible={deleting !== null}
        title={t('Удалить навсегда?')}
        message={
          deleting
            ? t('Страница «{title}» и всё вложенное исчезнут без возможности вернуть.', { title: titleOf(deleting) })
            : undefined
        }
        confirmLabel={t('Удалить навсегда')}
        cancelLabel={t('Отмена')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void deleteForever(deleting);
        }}
      />
    </NotebookDialog>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 54, paddingHorizontal: 18, paddingVertical: 8, borderBottomWidth: 1 },
  heading: { fontSize: 16, fontWeight: '600' },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 8 },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 10 },
  texts: { flex: 1, minWidth: 0 },
  title: { fontSize: 14 },
  detail: { fontSize: 12, marginTop: 1 },
  state: { minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: 8 },
  button: { height: 34, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 6 },
  buttonText: { fontSize: 13, fontWeight: '500' },
  icon: { width: 34, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
});
