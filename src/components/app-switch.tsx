import { Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { useThemeColors } from '@/theme/colors';

type Props = {
  value: boolean;
  onValueChange?: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const WIDTH = 36;
const HEIGHT = 20;
const KNOB = 14;
const INSET = (HEIGHT - KNOB) / 2;

/** The one switch used in the app: a small flat pill, grey when off and accent when on. */
export function AppSwitch({ value, onValueChange, disabled, accessibilityLabel }: Props) {
  const colors = useThemeColors();
  const duration = useReducedMotion() ? 0 : 160;

  // react-native-web presses only buttons with the space bar; Enter already works.
  const webProps =
    Platform.OS === 'web'
      ? ({
          onKeyUp: (event: { key: string }) => {
            if (event.key === ' ' && !disabled) onValueChange?.(!value);
          },
          onKeyDownCapture: (event: { key: string; preventDefault: () => void }) => {
            if (event.key === ' ') event.preventDefault();
          },
        } as object)
      : null;

  return (
    <Pressable
      {...webProps}
      role="switch"
      aria-checked={value}
      aria-disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
      onPress={() => onValueChange?.(!value)}
      style={[styles.root, disabled ? styles.disabled : null]}>
      <Animated.View
        style={[
          styles.track,
          {
            backgroundColor: value ? colors.accent : colors.surfaceActive,
            transitionProperty: 'backgroundColor',
            transitionDuration: duration,
          },
        ]}>
        <Animated.View
          style={[
            styles.knob,
            {
              backgroundColor: value ? colors.accentText : colors.muted,
              transform: [{ translateX: value ? WIDTH - KNOB - INSET * 2 : 0 }],
              transitionProperty: ['transform', 'backgroundColor'],
              transitionDuration: duration,
              transitionTimingFunction: 'ease-out',
            },
          ]}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    borderRadius: HEIGHT / 2,
    flexShrink: 0,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  disabled: { opacity: 0.4 },
  track: {
    width: WIDTH,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    padding: INSET,
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
  },
});
