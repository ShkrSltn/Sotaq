import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useFocus } from '@/features/focus/focus-context';
import { FOCUS_STAGES } from '@/features/focus/types';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

/** The one place to choose what the timer does: focus, open-ended flow or a break. */
export function FocusModeSwitch({ compact }: { compact?: boolean }) {
  useLocale();

  const colors = useThemeColors();
  const { stage, setStage } = useFocus();

  return (
    <View role="tablist" style={[styles.track, { backgroundColor: colors.surface }]}>
      {FOCUS_STAGES.map((item) => {
        const active = item.key === stage;
        return (
          <Pressable
            key={item.key}
            role="tab"
            aria-selected={active}
            onPress={() => setStage(item.key)}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.tab,
              compact ? styles.tabCompact : null,
              active
                ? { backgroundColor: colors.surfaceActive }
                : hovered
                  ? { backgroundColor: colors.surfaceSubtle }
                  : null,
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                compact ? styles.labelCompact : null,
                { color: active ? colors.text : colors.muted },
              ]}>
              {t(item.label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 3, gap: 2, borderRadius: 12 },
  tab: {
    flexGrow: 1,
    minWidth: 92,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCompact: { minWidth: 0, height: 28, paddingHorizontal: 6, borderRadius: 8 },
  label: { fontSize: 14, fontWeight: '500' },
  labelCompact: { fontSize: 12 },
});
