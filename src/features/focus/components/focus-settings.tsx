import { StyleSheet, Text, View } from 'react-native';

import { MenuSurface } from '@/components/action-menu';
import type { AnchorRect } from '@/components/anchored-popover';
import { AppSwitch } from '@/components/app-switch';
import { RipplePressable } from '@/components/ripple-pressable';
import { useFocus } from '@/features/focus/focus-context';
import { FOCUS_GOAL_PRESETS } from '@/features/focus/types';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

const SHORT_BREAK_PRESETS = [3, 5, 10] as const;
const LONG_BREAK_PRESETS = [10, 15, 20, 30] as const;

function MinutesRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly number[];
  value: number;
  onChange: (minutes: number) => void;
}) {
  const colors = useThemeColors();
  return (
    <View style={styles.block}>
      <Text style={[styles.caption, { color: colors.muted }]}>{label}</Text>
      <View style={styles.chips}>
        {options.map((minutes) => {
          const active = minutes === value;
          return (
            <RipplePressable
              key={minutes}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(minutes)}
              style={[
                styles.chip,
                { backgroundColor: active ? colors.accent : colors.surfaceSubtle },
              ]}>
              <Text style={[styles.chipText, { color: active ? colors.accentText : colors.text }]}>
                {t('{n}м', { n: minutes })}
              </Text>
            </RipplePressable>
          );
        })}
      </View>
    </View>
  );
}

function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const colors = useThemeColors();
  return (
    <View style={styles.switchRow}>
      <Text style={[styles.switchLabel, { color: colors.text }]}>{label}</Text>
      <AppSwitch value={value} onValueChange={onChange} />
    </View>
  );
}

export function FocusSettingsMenu({
  anchor,
  onClose,
}: {
  anchor: AnchorRect;
  onClose: () => void;
}) {
  useLocale();

  const colors = useThemeColors();
  const { settings, updateSettings, autoLogToCalendar, setAutoLogToCalendar } = useFocus();

  return (
    <MenuSurface anchor={anchor} width={312} height={380} align="right" onClose={onClose}>
      <View style={styles.body}>
        <MinutesRow
          label={t('Дневная цель фокуса')}
          options={FOCUS_GOAL_PRESETS}
          value={settings.dailyGoalMinutes}
          onChange={(dailyGoalMinutes) => updateSettings({ dailyGoalMinutes })}
        />
        <MinutesRow
          label={t('Короткий перерыв')}
          options={SHORT_BREAK_PRESETS}
          value={settings.shortBreakMinutes}
          onChange={(shortBreakMinutes) => updateSettings({ shortBreakMinutes })}
        />
        <MinutesRow
          label={t('Длинный перерыв')}
          options={LONG_BREAK_PRESETS}
          value={settings.longBreakMinutes}
          onChange={(longBreakMinutes) => updateSettings({ longBreakMinutes })}
        />
        <View style={[styles.switches, { borderTopColor: colors.line }]}>
          <SwitchRow
            label={t('Сигнал в конце')}
            value={settings.soundEnabled}
            onChange={(soundEnabled) => updateSettings({ soundEnabled })}
          />
          <SwitchRow
            label={t('Начинать перерыв сразу')}
            value={settings.autoStartBreaks}
            onChange={(autoStartBreaks) => updateSettings({ autoStartBreaks })}
          />
          <SwitchRow
            label={t('Записывать в календарь')}
            value={autoLogToCalendar}
            onChange={setAutoLogToCalendar}
          />
        </View>
      </View>
    </MenuSurface>
  );
}

const styles = StyleSheet.create({
  body: { padding: 12, gap: 14 },
  block: { gap: 7 },
  caption: { fontSize: 12, fontWeight: '500' },
  chips: { flexDirection: 'row', gap: 6 },
  chip: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
  switches: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  switchRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchLabel: { flex: 1, fontSize: 14 },
});
