import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/auth-context';
import { updateMyLocale } from '@/features/auth/auth-repository';
import { setLocale, shouldPushLocaleToAccount, useLocale } from '@/i18n';
import { APP_LOCALES, type AppLocale, LOCALE_LABELS } from '@/i18n/locale';
import { useThemeColors } from '@/theme/colors';

type Props = {
  compact?: boolean;
};

export function LanguagePicker({ compact = false }: Props) {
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
        compact ? styles.trackCompact : null,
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
              compact ? styles.segmentCompact : styles.segmentFill,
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
                compact ? styles.labelCompact : null,
                {
                  color: active ? colors.text : colors.muted,
                  fontWeight: active ? '600' : '500',
                },
              ]}
              numberOfLines={1}>
              {compact ? item.toUpperCase() : LOCALE_LABELS[item]}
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
  trackCompact: {
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  segment: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  segmentFill: {
    flex: 1,
  },
  segmentCompact: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    minWidth: 34,
    borderRadius: 7,
  },
  label: {
    fontSize: 12,
  },
  labelCompact: {
    fontSize: 11,
    letterSpacing: 0.4,
  },
});
