import { type ReactNode, useEffect } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnchoredPopover, type AnchorRect } from '@/components/anchored-popover';
import { AppIcon, type IconName } from '@/components/app-icon';
import { useThemeColors, useViewport } from '@/theme/colors';

export type MenuAction = {
  key: string;
  label: string;
  icon: IconName;
  /** Drawn instead of `icon`. */
  image?: ReactNode;
  filled?: boolean;
  checked?: boolean;
  danger?: boolean;
  onPress: () => void;
};

/** Popover next to its button on a computer, bottom sheet on a phone. */
export function MenuSurface({
  anchor,
  height,
  width = 248,
  align = anchor.x > 600 ? 'right' : 'left',
  onClose,
  children,
}: {
  anchor: AnchorRect;
  height: number;
  width?: number;
  align?: 'left' | 'right';
  onClose: () => void;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();

  if (isDesktop) {
    return (
      <AnchoredPopover
        visible
        anchor={anchor}
        width={width}
        estimatedHeight={height}
        align={align}
        colors={colors}
        onClose={onClose}>
        {children}
      </AnchoredPopover>
    );
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function MenuList({ items }: { items: MenuAction[] }) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();

  useEffect(() => {
    if (Platform.OS !== 'web' || !isDesktop) return;
    const options = () =>
      [...document.querySelectorAll<HTMLElement>('[data-testid="action-menu"] [role="menuitem"]')];
    const frame = requestAnimationFrame(() => options()[0]?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const list = options();
      const index = list.indexOf(document.activeElement as HTMLElement);
      list[(index + step + list.length) % list.length]?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isDesktop]);

  return (
    <ScrollView testID="action-menu" style={styles.list} keyboardShouldPersistTaps="handled">
      {items.map((item) => (
        <Pressable
          key={item.key}
          role="menuitem"
          onPress={item.onPress}
          style={({ hovered, focused }: { hovered?: boolean; focused?: boolean }) => [
            styles.item,
            isDesktop ? null : styles.itemMobile,
            hovered || focused ? { backgroundColor: colors.surfaceActive } : null,
          ]}>
          {item.image ?? (
            <AppIcon
              name={item.icon}
              size={16}
              color={item.danger ? colors.danger : colors.muted}
              fill={item.filled ? colors.muted : 'none'}
            />
          )}
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              isDesktop ? null : styles.labelMobile,
              { color: item.danger ? colors.danger : colors.text },
            ]}>
            {item.label}
          </Text>
          {item.checked ? <AppIcon name="check" size={15} color={colors.accent} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 420 },
  item: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    borderRadius: 6,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  itemMobile: { height: 48, gap: 14, paddingHorizontal: 14 },
  label: { flex: 1, fontSize: 14 },
  labelMobile: { fontSize: 16 },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 12, 16, 0.5)' },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    paddingHorizontal: 6,
  },
});
