import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { RipplePressable } from '@/components/ripple-pressable';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onConfirm,
  onCancel,
}: Props) {
  useLocale();
  const colors = useThemeColors();

  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onCancel} />
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {message ? (
            <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.btn,
                {
                  backgroundColor: hovered ? colors.surfaceActive : colors.surfaceSubtle,
                  borderColor: colors.line,
                  borderWidth: StyleSheet.hairlineWidth,
                },
              ]}>
              <Text style={[styles.btnText, { color: colors.text }]}>
                {cancelLabel ?? t('Нет')}
              </Text>
            </Pressable>

            <RipplePressable
              onPress={onConfirm}
              style={StyleSheet.flatten([
                styles.btn,
                { backgroundColor: destructive ? colors.danger : colors.accent },
              ])}>
              <Text
                style={[
                  styles.btnText,
                  { color: destructive ? colors.accentText : colors.accentText },
                ]}>
                {confirmLabel ?? t('Да, удалить')}
              </Text>
            </RipplePressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  message: {
    fontSize: 14,
    lineHeight: 19,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
  btn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  btnText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
