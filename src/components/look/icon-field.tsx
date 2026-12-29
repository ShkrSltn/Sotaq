import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MenuSurface } from '@/components/action-menu';
import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon, type IconName } from '@/components/app-icon';
import { t } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

import { ICON_PICKER_WIDTH, IconPicker } from './icon-picker';
import { PageIcon } from './page-icon';

/** Button with the current icon, opens the picker. Stands before the name in dialogs. */
export function IconField({
  icon,
  standard,
  color,
  background,
  onChange,
}: {
  icon: string;
  standard: IconName;
  color?: string;
  background?: string;
  onChange: (icon: string) => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const button = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<AnchorRect | null>(null);

  return (
    <View ref={button} collapsable={false}>
      <Pressable
        role="button"
        aria-label={t('Сменить иконку')}
        aria-haspopup="dialog"
        onPress={() => measureAnchor(button.current, setAnchor)}
        style={({ hovered }: { hovered?: boolean }) => [
          styles.button,
          isDesktop ? null : styles.buttonMobile,
          {
            backgroundColor: background ?? colors.surfaceSubtle,
            borderColor: hovered || anchor ? colors.muted : colors.line,
          },
        ]}>
        <PageIcon icon={icon} fallback={standard} size={20} color={color ?? colors.text} />
        <AppIcon name="chevronDown" size={12} color={colors.muted} />
      </Pressable>
      {anchor ? (
        <MenuSurface
          anchor={anchor}
          height={430}
          width={ICON_PICKER_WIDTH}
          align="left"
          onClose={() => setAnchor(null)}>
          <IconPicker
            icon={icon}
            standard={standard}
            onPick={(next) => {
              setAnchor(null);
              onChange(next);
            }}
          />
        </MenuSurface>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 42,
    minWidth: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: 8,
    borderWidth: 1,
  },
  buttonMobile: { height: 46 },
});
