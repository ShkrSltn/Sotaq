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
import { detectCinemaUrlSource } from '@/features/cinema/types';
import { t, useLocale } from '@/i18n';
import { withAlpha } from '@/theme/colors';

type Props = {
  visible: boolean;
  accentColor: string;
  onClose: () => void;
  onStartScreenShare: () => void;
  onSelectUrl: (
    sourceType: 'youtube' | 'direct_url' | 'embed',
    normalizedUrl: string,
    title: string,
  ) => void;
  onPickLocalFile: (file: File, mode: 'local_stream' | 'local_sync') => void;
};

export function SourcePickerModal({
  visible,
  accentColor,
  onClose,
  onStartScreenShare,
  onSelectUrl,
  onPickLocalFile,
}: Props) {
  useLocale();

  const [urlInput, setUrlInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  if (!visible) return null;

  const detected = detectCinemaUrlSource(urlInput);

  function handleApplyUrl() {
    const res = detectCinemaUrlSource(urlInput);
    if (!res) {
      setUrlError(t('Введите корректную ссылку на видео или сайт'));
      return;
    }
    setUrlError(null);
    onSelectUrl(
      res.sourceType,
      res.normalizedUrl,
      customTitle.trim() || res.suggestedTitle,
    );
    setUrlInput('');
    setCustomTitle('');
    onClose();
  }

  function triggerBrowserFilePicker(mode: 'local_stream' | 'local_sync') {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*,.mkv,.mp4,.webm,.mov';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) {
        onPickLocalFile(file, mode);
        onClose();
      }
    };
    input.click();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.modalCard}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>{t('Выбрать что смотрим')}</Text>
              <Text style={styles.subtitle}>
                {t('Любой сайт через демонстрацию вкладки, прямая ссылка или скачанный фильм')}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <AppIcon name="close" size={17} color="#9CA3AF" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Option 1: Screen / Tab Share with Audio */}
            <View
              style={[
                styles.sectionCard,
                { borderColor: withAlpha(accentColor, 0.4), backgroundColor: withAlpha(accentColor, 0.08) },
              ]}>
              <View style={styles.sectionTop}>
                <View style={[styles.iconWrap, { backgroundColor: withAlpha(accentColor, 0.2) }]}>
                  <AppIcon name="screenShare" size={20} color={accentColor} />
                </View>
                <View style={styles.sectionTexts}>
                  <View style={styles.badgeRow}>
                    <Text style={styles.sectionTitle}>
                      {t('Демонстрация вкладки или экрана со звуком')}
                    </Text>
                    <View style={[styles.recBadge, { backgroundColor: accentColor }]}>
                      <Text style={styles.recBadgeText}>{t('Для любых сайтов')}</Text>
                    </View>
                  </View>
                  <Text style={styles.sectionDesc}>
                    {t(
                      'Откройте Кинопоиск, Netflix, Rezka или любой плеер в соседней вкладке браузера. Не забудьте отметить галочку «Поделиться аудио вкладки»!',
                    )}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => {
                  onClose();
                  onStartScreenShare();
                }}
                style={[styles.primaryBtn, { backgroundColor: accentColor }]}>
                <AppIcon name="screenShare" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  {t('Начать трансляцию вкладки / экрана')}
                </Text>
              </Pressable>
            </View>

            {/* Option 2: Paste URL (YouTube / MP4 / M3U8 / Website) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTop}>
                <View style={styles.iconWrapNeutral}>
                  <AppIcon name="globe" size={20} color="#60A5FA" />
                </View>
                <View style={styles.sectionTexts}>
                  <Text style={styles.sectionTitle}>
                    {t('Вставить ссылку на видео или сайт')}
                  </Text>
                  <Text style={styles.sectionDesc}>
                    {t(
                      'Поддерживаются YouTube (полный синк паузы и перемотки), прямые ссылки .mp4 / .m3u8 (HLS), Rutube, Vimeo и открытые плееры.',
                    )}
                  </Text>
                </View>
              </View>

              <TextInput
                value={urlInput}
                onChangeText={(val) => {
                  setUrlInput(val);
                  if (urlError) setUrlError(null);
                }}
                placeholder="https://youtube.com/watch?v=... или https://.../movie.mp4"
                placeholderTextColor="#6B7280"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                onSubmitEditing={handleApplyUrl}
              />

              {detected ? (
                <View style={styles.detectedRow}>
                  <AppIcon name="sparkles" size={13} color="#34D399" />
                  <Text style={styles.detectedText}>
                    {detected.sourceType === 'youtube'
                      ? t('Распознан YouTube · двусторонняя синхронизация таймкода')
                      : detected.sourceType === 'direct_url'
                        ? t('Прямой видеопоток · точная синхронизация у обоих')
                        : t('Внешний сайт · откроется во встроенном окне зала')}
                  </Text>
                </View>
              ) : null}

              <TextInput
                value={customTitle}
                onChangeText={setCustomTitle}
                placeholder={t('Название фильма (необязательно)')}
                placeholderTextColor="#6B7280"
                style={styles.input}
              />

              {urlError ? <Text style={styles.errorText}>{urlError}</Text> : null}

              <Pressable
                onPress={handleApplyUrl}
                style={[
                  styles.secondaryBtn,
                  urlInput.trim()
                    ? { backgroundColor: '#2563EB', borderColor: '#3B82F6' }
                    : null,
                ]}>
                <AppIcon name="play" size={15} color="#FFFFFF" />
                <Text style={styles.secondaryBtnText}>{t('Включить по ссылке для двоих')}</Text>
              </Pressable>
            </View>

            {/* Option 3: Local Video File */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionTop}>
                <View style={styles.iconWrapNeutral}>
                  <AppIcon name="upload" size={20} color="#34D399" />
                </View>
                <View style={styles.sectionTexts}>
                  <Text style={styles.sectionTitle}>{t('Видеофайл с компьютера')}</Text>
                  <Text style={styles.sectionDesc}>
                    {t(
                      'Можно стримить ваш скачанный файл напрямую партнёру ИЛИ открыть одинаковый файл у обоих для 4K-качества без нагрузки на сеть.',
                    )}
                  </Text>
                </View>
              </View>

              <View style={styles.dualRow}>
                <Pressable
                  onPress={() => triggerBrowserFilePicker('local_stream')}
                  style={styles.outlineBtn}>
                  <AppIcon name="radio" size={15} color="#34D399" />
                  <Text style={styles.outlineBtnText}>{t('Стримить мой файл партнёру')}</Text>
                </Pressable>

                <Pressable
                  onPress={() => triggerBrowserFilePicker('local_sync')}
                  style={styles.outlineBtn}>
                  <AppIcon name="checkCircle" size={15} color="#A78BFA" />
                  <Text style={styles.outlineBtnText}>{t('Файл у обоих (4K синк)')}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.76)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 600,
    maxHeight: '90%',
    borderRadius: 20,
    backgroundColor: '#15171E',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  title: {
    color: '#F9FAFB',
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 12.5,
    marginTop: 3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  body: {
    padding: 18,
    gap: 14,
  },
  sectionCard: {
    borderRadius: 14,
    padding: 15,
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  sectionTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapNeutral: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  sectionTexts: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionTitle: {
    color: '#F3F4F6',
    fontSize: 14.5,
    fontWeight: '700',
  },
  recBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  recBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  sectionDesc: {
    color: '#9CA3AF',
    fontSize: 12.5,
    lineHeight: 18,
  },
  primaryBtn: {
    height: 42,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  input: {
    height: 40,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    color: '#F9FAFB',
    fontSize: 13.5,
  },
  detectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detectedText: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    color: '#F87171',
    fontSize: 12,
  },
  secondaryBtn: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  dualRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  outlineBtn: {
    flex: 1,
    minWidth: 200,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  outlineBtnText: {
    color: '#F3F4F6',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
