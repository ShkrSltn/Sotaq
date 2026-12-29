import { Platform, Switch, type SwitchProps } from 'react-native';

import { useThemeColors } from '@/theme/colors';

/** The one switch used in the app: react-native-web needs its own prop to drop the default teal thumb. */
export function AppSwitch(props: SwitchProps) {
  const colors = useThemeColors();
  const webThumb =
    Platform.OS === 'web'
      ? ({ thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' } as Partial<SwitchProps>)
      : null;

  return (
    <Switch trackColor={{ false: colors.line, true: colors.accent }} {...webThumb} {...props} />
  );
}
