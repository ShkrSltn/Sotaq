import { type ComponentRef, forwardRef, type ReactNode, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';


type Ripple = {
  id: number;
  x: number;
  y: number;
  diameter: number;
  progress: Animated.Value;
};

type Props = Omit<PressableProps, 'android_ripple' | 'style' | 'children'> & {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  disableHover?: boolean;
};

/** Perceived lightness (0..1) of an opaque 6-digit hex fill; null for anything else. */
function fillLightness(backgroundColor: unknown): number | null {
  if (typeof backgroundColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(backgroundColor)) {
    return null;
  }
  const channel = (at: number) => parseInt(backgroundColor.slice(at, at + 2), 16) / 255;
  return channel(1) * 0.299 + channel(3) * 0.587 + channel(5) * 0.114;
}

function resolveStateLayerColors(
  backgroundColor: unknown,
): { hover: string; press: string } {
  const lightness = fillLightness(backgroundColor);

  // Filled controls (accent buttons) need the opposite overlay from the page they sit on.
  if (lightness !== null && lightness > 0.5) {
    return { hover: 'rgba(0, 0, 0, 0.08)', press: 'rgba(0, 0, 0, 0.16)' };
  }
  return { hover: 'rgba(235, 238, 236, 0.06)', press: 'rgba(235, 238, 236, 0.11)' };
}

function supportsWebHover(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

// Android uses the system ink ripple. Web draws hover/press state layers + press wave.
export const RipplePressable = forwardRef<ComponentRef<typeof Pressable>, Props>(
  function RipplePressable(
    { children, style, disabled, disableHover = false, onPress, onPressIn, onLayout, ...rest },
    ref,
  ) {
    const rippleColor = 'rgba(255,255,255,0.22)';
    const nextId = useRef(0);
    const size = useRef({ width: 48, height: 36 });
    const [ripples, setRipples] = useState<Ripple[]>([]);

    const resolvedStyle = StyleSheet.flatten(style) as ViewStyle | undefined;
    const stateColors = resolveStateLayerColors(resolvedStyle?.backgroundColor);

    function spawn(x: number, y: number) {
      const diameter = Math.ceil(Math.max(size.current.width, size.current.height) * 2.4);
      const progress = new Animated.Value(0);
      const id = nextId.current;
      nextId.current += 1;
      const ripple: Ripple = { id, x, y, diameter, progress };

      setRipples((current) => [...current, ripple]);
      Animated.timing(progress, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(() => {
        setRipples((current) => current.filter((item) => item.id !== id));
      });
    }

    const webCursorStyle =
      Platform.OS === 'web'
        ? ({
            cursor: disabled ? 'not-allowed' : 'pointer',
            userSelect: 'none',
          } as unknown as ViewStyle)
        : null;

    return (
      <Pressable
        ref={ref}
        disabled={disabled}
        android_ripple={disabled ? undefined : { color: rippleColor, foreground: true }}
        style={[styles.hit, style, webCursorStyle]}
        onLayout={(event) => {
          size.current = {
            width: event.nativeEvent.layout.width,
            height: event.nativeEvent.layout.height,
          };
          onLayout?.(event);
        }}
        onPress={(event) => {
          if (Platform.OS !== 'android' && !disabled) {
            // A press from the keyboard has no position
            const at = event.nativeEvent as typeof event.nativeEvent | undefined;
            spawn(at?.locationX || size.current.width / 2, at?.locationY || size.current.height / 2);
          }
          onPress?.(event);
        }}
        onPressIn={onPressIn}
        {...rest}>
        {(pressState) => {
          const hovered =
            supportsWebHover() &&
            !disabled &&
            !disableHover &&
            (pressState as { hovered?: boolean }).hovered === true;
          const pressed = !disabled && pressState.pressed;
          const layerBg = pressed
            ? stateColors.press
            : hovered
              ? stateColors.hover
              : 'transparent';

          return (
            <>
              {children}
              {Platform.OS === 'android' ? null : (
                <View
                  pointerEvents="none"
                  style={[styles.overlay, styles.stateLayer, { backgroundColor: layerBg }]}>
                  {ripples.map((ripple) => (
                    <Animated.View
                      key={ripple.id}
                      style={[
                        styles.wave,
                        {
                          width: ripple.diameter,
                          height: ripple.diameter,
                          borderRadius: ripple.diameter / 2,
                          backgroundColor: rippleColor,
                          left: ripple.x - ripple.diameter / 2,
                          top: ripple.y - ripple.diameter / 2,
                          opacity: ripple.progress.interpolate({
                            inputRange: [0, 0.55, 1],
                            outputRange: [0.45, 0.22, 0],
                          }),
                          transform: [
                            {
                              scale: ripple.progress.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.15, 1],
                              }),
                            },
                          ],
                        },
                      ]}
                    />
                  ))}
                </View>
              )}
            </>
          );
        }}
      </Pressable>
    );
  },
);

const styles = StyleSheet.create({
  hit: {
    overflow: 'hidden',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
  },
  stateLayer: {
    ...(Platform.OS === 'web'
      ? ({ transition: 'background-color 120ms ease' } as object)
      : null),
  },
  wave: {
    position: 'absolute',
  },
});
