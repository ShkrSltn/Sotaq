import { StyleSheet, Text, View } from 'react-native';

import { RipplePressable } from '@/components/ripple-pressable';
import { updateMyLocale } from '@/features/auth/auth-repository';
import { useAuth } from '@/features/auth/auth-context';
import { APP_LOCALES, LOCALE_LABELS, type AppLocale } from '@/i18n/locale';
import { setLocale, shouldPushLocaleToAccount, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

export function LanguagePicker() {
  const colors = useThemeColors();
  const locale = useLocale();
  const { status } = useAuth();

  async function choose(next: AppLocale) {
    setLocale(next, true);
    if (status === 'authenticated' && shouldPushLocaleToAccount()) {
      try {
        await updateMyLocale(next);
      } catch {
        // The choice stays on this device even if the account update fails.
      }
    }
  }

  return (
    <View style={styles.row}>
      {APP_LOCALES.map((item) => {
        const active = item === locale;
        return (
          <RipplePressable
            key={item}
            accessibilityLabel={LOCALE_LABELS[item]}
            onPress={() => void choose(item)}
            style={StyleSheet.flatten([
              styles.chip,
              {
                backgroundColor: active ? colors.surfaceActive : colors.surface,
                borderColor: active ? colors.text : colors.line,
              },
            ])}>
            <Text style={[styles.label, { color: active ? colors.text : colors.muted }]}>
              {LOCALE_LABELS[item]}
            </Text>
          </RipplePressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
});
