import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { IconField } from '@/components/look/icon-field';
import { RipplePressable } from '@/components/ripple-pressable';
import { useAutoFocus } from '@/hooks/use-auto-focus';
import { useThemeColors } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  initialTitle: string;
  initialIcon?: string;
  canDelete: boolean;
  onClose: () => void;
  onSubmit: (title: string, icon: string) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function TodoListDialog(props: Props) {

  if (!props.visible) {
    return null;
  }
  return <TodoListDialogContent {...props} />;
}

function TodoListDialogContent({
  mode,
  initialTitle,
  initialIcon = 'folder',
  canDelete,
  onClose,
  onSubmit,
  onDelete,
}: Props) {
  useLocale();

  const colors = useThemeColors();
  const [title, setTitle] = useState(initialTitle);
  const [icon, setIcon] = useState(initialIcon);
  const titleInput = useRef<ComponentRef<typeof TextInput>>(null);
  useAutoFocus(titleInput);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleSubmit() {
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    await onSubmit(trimmed, icon);
    onClose();
  }

  async function handleDelete() {
    if (!onDelete) {
      return;
    }
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await onDelete();
    onClose();
  }

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingModalView style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={FadeIn.duration(110)}
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            {mode === 'create' ? t('Новая папка') : t('Настройки папки')}
          </Text>

          <View style={styles.inputRow}>
            <IconField icon={icon} standard="folder" onChange={setIcon} />
            <TextInput
              value={title}
              onChangeText={setTitle}
              onSubmitEditing={handleSubmit}
              ref={titleInput}
              placeholder={t('Например: Работа, Покупки…')}
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ]}
            />
          </View>

          <View style={styles.actions}>
            {mode === 'edit' && canDelete && onDelete ? (
              <RipplePressable
                onPress={handleDelete}
                style={StyleSheet.flatten([
                  styles.btn,
                  { backgroundColor: confirmDelete ? colors.danger : colors.dangerBg },
                ])}>
                <Text
                  style={[
                    styles.btnLabel,
                    { color: confirmDelete ? colors.accentText : colors.danger },
                  ]}>
                  {confirmDelete ? t('Точно удалить?') : t('Удалить')}
                </Text>
              </RipplePressable>
            ) : (
              <View />
            )}

            <View style={styles.rightActions}>
              <RipplePressable
                onPress={onClose}
                style={StyleSheet.flatten([
                  styles.btn,
                  { backgroundColor: colors.surfaceSubtle },
                ])}>
                <Text style={[styles.btnLabel, { color: colors.muted }]}>{t('Отмена')}</Text>
              </RipplePressable>
              <RipplePressable
                disabled={title.trim().length === 0}
                onPress={handleSubmit}
                style={StyleSheet.flatten([
                  styles.btn,
                  { backgroundColor: colors.accent },
                  title.trim().length === 0 ? styles.disabled : null,
                ])}>
                <Text style={[styles.btnLabel, { color: colors.accentText }]}>
                  {mode === 'create' ? t('Создать') : t('Сохранить')}
                </Text>
              </RipplePressable>
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingModalView>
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
    backgroundColor: 'rgba(10, 12, 16, 0.45)',
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 42,
    fontSize: 15,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btn: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 8,
  },
  btnLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  disabled: {
    opacity: 0.4,
  },
});
