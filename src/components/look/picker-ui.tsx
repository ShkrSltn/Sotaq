import { type ComponentRef, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { useAutoFocus } from '@/hooks/use-auto-focus';
import { t } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

import { chooseImage, type ImageUse, uploadImage } from './upload-image';

type Hover = { hovered?: boolean };

/** Uploads a picture chosen in a dialog, pasted or dropped anywhere while the picker is open. */
export function useImageUpload(use: ImageUse, onReady: (value: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  const upload = async (uri: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      onReady(await uploadImage(uri, use));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('Не удалось загрузить изображение'));
    }
    running.current = false;
    setBusy(false);
  };

  const choose = async () => {
    try {
      const uri = await chooseImage();
      if (uri) await upload(uri);
    } catch {
      setError(t('Не удалось открыть это изображение'));
    }
  };

  const onFiles = useEffectEvent((event: Event, data: DataTransfer | null) => {
    const file = [...(data?.files ?? [])].find((item) => item.type.startsWith('image/'));
    if (event.type === 'drop' || file) event.preventDefault();
    if (file) void upload(URL.createObjectURL(file));
  });

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const paste = (event: ClipboardEvent) => onFiles(event, event.clipboardData);
    const drop = (event: DragEvent) => onFiles(event, event.dataTransfer);
    const over = (event: DragEvent) => event.preventDefault();
    document.addEventListener('paste', paste);
    document.addEventListener('drop', drop);
    document.addEventListener('dragover', over);
    return () => {
      document.removeEventListener('paste', paste);
      document.removeEventListener('drop', drop);
      document.removeEventListener('dragover', over);
    };
  }, []);

  return { busy, error, choose };
}

export function PickerTabs<K extends string>({
  tabs,
  value,
  onChange,
  onRemove,
}: {
  tabs: readonly { key: K; label: string }[];
  value: K;
  onChange: (key: K) => void;
  onRemove: (() => void) | null;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const text = isDesktop ? styles.tabText : styles.tabTextMobile;
  return (
    <View style={[styles.tabs, { borderColor: colors.line }]}>
      <View role="tablist" style={styles.tabList}>
        {tabs.map(({ key, label }) => (
          <Pressable
            key={key}
            role="tab"
            aria-selected={key === value}
            onPress={() => onChange(key)}
            style={[styles.tab, isDesktop ? null : styles.tabMobile, { borderColor: key === value ? colors.text : 'transparent' }]}>
            {({ hovered }: Hover) => (
              <Text style={[text, { color: key === value || hovered ? colors.text : colors.muted }]}>{label}</Text>
            )}
          </Pressable>
        ))}
      </View>
      {onRemove ? (
        <Pressable role="button" onPress={onRemove} style={[styles.tab, isDesktop ? null : styles.tabMobile, styles.remove]}>
          {({ hovered }: Hover) => (
            <Text style={[text, { color: hovered ? colors.text : colors.muted }]}>{t('Убрать')}</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

export function PickerInput({ icon, ...props }: TextInputProps & { icon: 'search' | 'link' }) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useAutoFocus(input, isDesktop);
  return (
    <View style={[styles.field, isDesktop ? null : styles.fieldMobile, { backgroundColor: colors.background, borderColor: colors.line }]}>
      <AppIcon name={icon} size={15} color={colors.muted} />
      <TextInput
        ref={input}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, isDesktop ? null : styles.inputMobile, { color: colors.text }]}
      />
    </View>
  );
}

export function PickerButton({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable
      role="button"
      disabled={disabled}
      onPress={onPress}
      style={({ hovered }: Hover) => [
        styles.button,
        { backgroundColor: colors.accent, opacity: disabled ? 0.4 : hovered ? 0.9 : 1 },
      ]}>
      <Text style={[styles.buttonText, { color: colors.accentText }]}>{label}</Text>
    </Pressable>
  );
}

export function UploadTab({ hint, onChoose }: { hint: string; onChoose: () => void }) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  return (
    <Pressable
      role="button"
      aria-label={t('Выбрать картинку')}
      onPress={onChoose}
      style={({ hovered }: Hover) => [
        styles.drop,
        { borderColor: hovered ? colors.muted : colors.surfaceActive, backgroundColor: hovered ? colors.surfaceSubtle : 'transparent' },
      ]}>
      <AppIcon name="cover" size={26} color={colors.muted} />
      <Text style={[styles.dropTitle, { color: colors.text }]}>{t('Выбрать картинку')}</Text>
      {isDesktop && Platform.OS === 'web' ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{t('Или перетащите её сюда, или вставьте через Ctrl+V')}</Text>
      ) : null}
      <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>
    </Pressable>
  );
}

/** Body of a picker: the tab, and over it the upload in progress. */
export function PickerBody({ busy, error, children }: { busy: boolean; error: string | null; children: ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={styles.body}>
      {error ? (
        <Text role="alert" style={[styles.error, { color: colors.danger, backgroundColor: colors.dangerBg }]}>
          {error}
        </Text>
      ) : null}
      {children}
      {busy ? (
        <View role="status" style={[styles.busy, { backgroundColor: colors.surface }]}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.hint, { color: colors.muted }]}>{t('Загружаю картинку…')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, marginHorizontal: -5, paddingHorizontal: 9 },
  tabList: { flexDirection: 'row', gap: 4 },
  tab: { height: 36, justifyContent: 'center', paddingHorizontal: 6, borderBottomWidth: 2, marginBottom: -1 },
  tabMobile: { height: 46, paddingHorizontal: 7 },
  remove: { borderColor: 'transparent' },
  tabText: { fontSize: 14, fontWeight: '500' },
  tabTextMobile: { fontSize: 15, fontWeight: '500' },
  field: { flex: 1, height: 34, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1 },
  fieldMobile: { height: 44 },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 14,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  inputMobile: { fontSize: 16 },
  button: { height: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8 },
  buttonText: { fontSize: 14, fontWeight: '600' },
  drop: { flex: 1, margin: 8, borderWidth: 1, borderStyle: 'dashed', borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20 },
  dropTitle: { fontSize: 15, fontWeight: '500' },
  hint: { fontSize: 13, textAlign: 'center' },
  body: { flex: 1, minHeight: 0 },
  error: { fontSize: 13, margin: 6, marginBottom: 0, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, overflow: 'hidden' },
  busy: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
