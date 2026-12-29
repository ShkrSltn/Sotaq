import { type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useFocusQuiet } from '@/features/focus/focus-quiet';

/** Part of the screen that fades away in quiet mode. Keeps its place, so nothing jumps. */
export function QuietFade({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const quiet = useFocusQuiet();
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withTiming(quiet ? 0 : 1, { duration: quiet ? 900 : 180 });
  }, [opacity, quiet]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View pointerEvents={quiet ? 'none' : 'auto'} style={[style, fade]}>
      {children}
    </Animated.View>
  );
}
