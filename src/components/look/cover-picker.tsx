import { useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

import { COVERS } from './look';
import { PickerBody, PickerButton, PickerInput, PickerTabs, UploadTab, useImageUpload } from './picker-ui';

export const COVER_PICKER_WIDTH = 420;

type Tab = 'gallery' | 'upload' | 'link';

const GROUPS = [
  { group: 'gradient', title: 'Градиенты' },
  { group: 'color', title: 'Цвета' },
] as const;

const paint = (css: string) =>
  css.startsWith('#')
    ? { backgroundColor: css }
    : Platform.OS === 'web'
      ? ({ backgroundImage: css } as object)
      : { experimental_backgroundImage: css };

export function CoverPicker({
  cover,
  onPick,
}: {
  cover: string | null;
  onPick: (cover: string | null) => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const [tab, setTab] = useState<Tab>('gallery');
  const [link, setLink] = useState('');
  const [checking, setChecking] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const { busy, error, choose } = useImageUpload('cover', onPick);

  const useLink = () => {
    const url = link.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setLinkError(t('Вставьте адрес, который начинается с https://'));
      return;
    }
    setLinkError(null);
    setChecking(true);
    Image.getSize(
      url,
      () => onPick(url),
      () => {
        setChecking(false);
        setLinkError(t('По этой ссылке нет картинки. Нужен прямой адрес файла.'));
      },
    );
  };

  return (
    <View style={{ height: isDesktop ? 356 : 440 }}>
      <PickerTabs<Tab>
        tabs={[
          { key: 'gallery', label: t('Галерея') },
          { key: 'upload', label: t('Своё фото') },
          { key: 'link', label: t('Ссылка') },
        ]}
        value={tab}
        onChange={setTab}
        onRemove={cover ? () => onPick(null) : null}
      />
      <PickerBody busy={busy} error={error ?? (tab === 'link' ? linkError : null)}>
        {tab === 'gallery' ? (
          <ScrollView contentContainerStyle={styles.gallery}>
            {GROUPS.map(({ group, title }) => (
              <View key={group}>
                <Text style={[styles.title, { color: colors.muted }]}>{t(title)}</Text>
                <View style={styles.grid}>
                  {Object.entries(COVERS)
                    .filter(([, item]) => item.group === group)
                    .map(([key, item]) => (
                      <Pressable
                        key={key}
                        role="button"
                        aria-label={t(item.label)}
                        aria-pressed={key === cover}
                        onPress={() => onPick(key)}
                        style={({ hovered }: { hovered?: boolean }) => [
                          styles.tile,
                          { borderColor: key === cover ? colors.text : hovered ? colors.muted : 'transparent' },
                        ]}>
                        <View style={[styles.paint, paint(item.css)]} />
                      </Pressable>
                    ))}
                </View>
              </View>
            ))}
          </ScrollView>
        ) : tab === 'upload' ? (
          <UploadTab hint={t('Лучше всего широкое фото, от 1500 пикселей')} onChoose={() => void choose()} />
        ) : (
          <View style={styles.link}>
            <View style={styles.linkField}>
              <PickerInput
                icon="link"
                inputMode="url"
                value={link}
                onChangeText={setLink}
                placeholder={t('Вставьте адрес картинки')}
                aria-label={t('Вставьте адрес картинки')}
                onSubmitEditing={useLink}
              />
            </View>
            <PickerButton
              label={checking ? t('Проверяю…') : t('Поставить')}
              disabled={checking || !link.trim()}
              onPress={useLink}
            />
          </View>
        )}
      </PickerBody>
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { padding: 4, paddingBottom: 8 },
  title: { fontSize: 12, fontWeight: '500', paddingHorizontal: 4, paddingTop: 10, paddingBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { width: '25%', height: 62, padding: 2, borderWidth: 2, borderRadius: 10 },
  paint: { flex: 1, borderRadius: 6 },
  link: { padding: 8, gap: 10 },
  linkField: { flexDirection: 'row' },
});
