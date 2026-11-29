import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { updateMyLocale } from '@/features/auth/auth-repository';
import { setLocale, shouldPushLocaleToAccount, useLocale } from '@/i18n';
import { APP_LOCALES, type AppLocale, LOCALE_LABELS } from '@/i18n/locale';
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
        // Keep choice on this device even if account update fails.
      }
    }
  }

  return (
    <View
      style={[
        styles.track,
        { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
      ]}>
      {APP_LOCALES.map((item) => {
        const active = item === locale;
        return (
          <Pressable
            key={item}
            accessibilityLabel={LOCALE_LABELS[item]}
            onPress={() => void choose(item)}
            style={[
              styles.segment,
              active
                ? {
                    backgroundColor: colors.surface,
                    borderColor: colors.line,
                  }
                : null,
            ]}>
            <Text
              style={[
                styles.label,
                {
                  color: active ? colors.text : colors.muted,
                  fontWeight: active ? '600' : '500',
                },
              ]}
              numberOfLines={1}>
              {LOCALE_LABELS[item]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  label: {
    fontSize: 12,
  },
});
