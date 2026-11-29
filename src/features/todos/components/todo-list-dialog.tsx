import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AppIcon, type IconName } from '@/components/app-icon';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { RipplePressable } from '@/components/ripple-pressable';
import { resolveTodoListIcon, TODO_LIST_ICONS } from '@/features/todos/types';
import { useThemeColors } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type Props = {
  visible: boolean;
  mode: 'create' | 'edit';
  initialTitle: string;
  initialIcon?: IconName;
  canDelete: boolean;
  onClose: () => void;
  onSubmit: (title: string, icon: IconName) => Promise<void>;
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
  initialIcon = 'list',
  canDelete,
  onClose,
  onSubmit,
  onDelete,
}: Props) {
  useLocale();

  const colors = useThemeColors();
  const [title, setTitle] = useState(initialTitle);
  const [icon, setIcon] = useState<IconName>(() => resolveTodoListIcon(initialIcon));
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
            {mode === 'create' ? t('Новый список') : t('Настройки списка')}
          </Text>

          <View
            style={[
              styles.inputRow,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
            ]}>
            <View style={[styles.previewIconBox, { backgroundColor: colors.surface }]}>
              <AppIcon name={icon} size="sm" color={colors.text} />
            </View>
            <TextInput
              value={title}
              onChangeText={setTitle}
              onSubmitEditing={handleSubmit}
              autoFocus
              placeholder={t('Например: Работа, Покупки…')}
              placeholderTextColor={colors.muted}
              style={[styles.input, { color: colors.text }]}
            />
          </View>

          <View style={styles.iconSection}>
            <Text style={[styles.iconLabel, { color: colors.muted }]}>{t('Иконка')}</Text>
            <View style={styles.iconGrid}>
              {TODO_LIST_ICONS.map((iconName) => {
                const selected = icon === iconName;
                return (
                  <RipplePressable
                    key={iconName}
                    accessibilityLabel={`${t('Иконка {name}', { name: iconName })}`}
                    onPress={() => setIcon(iconName)}
                    style={StyleSheet.flatten([
                      styles.iconCell,
                      {
                        backgroundColor: selected ? colors.accent : colors.surfaceSubtle,
                        borderColor: selected ? colors.accent : 'transparent',
                      },
                    ])}>
                    <AppIcon
                      name={iconName}
                      size="sm"
                      color={selected ? colors.accentText : colors.muted}
                    />
                  </RipplePressable>
                );
              })}
            </View>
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
                    { color: confirmDelete ? '#FFFFFF' : colors.danger },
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
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 7,
    paddingRight: 12,
    paddingVertical: 6,
  },
  previewIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 4,
  },
  iconSection: {
    gap: 8,
  },
  iconLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  iconCell: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 10,
  },
  btnLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
  },
});
