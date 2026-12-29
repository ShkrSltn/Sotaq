import { type Href, router, useGlobalSearchParams } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type AnchorRect, measureAnchor } from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { FocusSettingsMenu } from '@/features/focus/components/focus-settings';
import { useFocusQuietBlock } from '@/features/focus/focus-quiet';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

export const FOCUS_STATS_HREF = '/focus?view=stats' as Href;

/** Statistics and settings of the focus page: in its own header or in the phone's app bar. */
export function FocusHeaderActions() {
  useLocale();

  const colors = useThemeColors();
  const { view } = useGlobalSearchParams<{ view?: string }>();
  const settingsRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<AnchorRect | null>(null);
  useFocusQuietBlock(anchor !== null);

  return (
    <View style={styles.row}>
      {view ? null : (
        <RipplePressable
          accessibilityRole="button"
          accessibilityLabel={t('Статистика')}
          onPress={() => router.push(FOCUS_STATS_HREF)}
          style={styles.button}>
          <AppIcon name="chart" size={19} color={colors.muted} />
        </RipplePressable>
      )}
      <View ref={settingsRef} collapsable={false}>
        <RipplePressable
          accessibilityRole="button"
          accessibilityLabel={t('Настройки фокуса')}
          onPress={() => measureAnchor(settingsRef.current, setAnchor)}
          style={styles.button}>
          <AppIcon name="filter" size={18} color={colors.muted} />
        </RipplePressable>
      </View>
      {anchor ? <FocusSettingsMenu anchor={anchor} onClose={() => setAnchor(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  button: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
