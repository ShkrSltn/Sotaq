import { memo, useEffect, useId, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

export type SparkBurstSignal = {
  id: number;
  x: number;
  y: number;
};

const SPARK_OFFSETS = [
  { dx: -26, dy: -66, size: 5, color: '#4F9B77' },
  { dx: -12, dy: -84, size: 4, color: '#C98F35' },
  { dx: 0, dy: -92, size: 5.5, color: '#8CC4A8' },
  { dx: 14, dy: -78, size: 4, color: '#DDB36A' },
  { dx: 28, dy: -62, size: 4.5, color: '#4F9B77' },
  { dx: -6, dy: -52, size: 3.5, color: '#C98F35' },
];

export const GoalsFeedbackOverlay = memo(function GoalsFeedbackOverlay({
  burstSignal,
  slipSignal,
}: {
  burstSignal: SparkBurstSignal | null;
  slipSignal: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [activeBurst, setActiveBurst] = useState<SparkBurstSignal | null>(null);
  const burstAnim = useRef(new Animated.Value(0)).current;
  const slipAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!burstSignal) return;
    setActiveBurst(burstSignal);
    burstAnim.setValue(0);
    const useNativeDriver = Platform.OS !== 'web';
    const anim = Animated.timing(burstAnim, {
      toValue: 1,
      duration: 680,
      easing: Easing.out(Easing.cubic),
      useNativeDriver,
    });
    anim.start(({ finished }) => {
      if (finished) {
        setActiveBurst((curr) => (curr?.id === burstSignal.id ? null : curr));
      }
    });
    return () => anim.stop();
  }, [burstAnim, burstSignal]);

  useEffect(() => {
    if (slipSignal <= 0) return;
    slipAnim.setValue(0);
    const useNativeDriver = Platform.OS !== 'web';
    const anim = Animated.sequence([
      Animated.timing(slipAnim, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver,
      }),
      Animated.timing(slipAnim, {
        toValue: 0,
        duration: 920,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [slipAnim, slipSignal]);

  const vignetteId = `${uid}-slip-vignette`;

  return (
    <View pointerEvents="none" style={styles.overlayLayer}>
      {/* Red edge vignette pulse on slip */}
      <Animated.View
        pointerEvents="none"
        style={[styles.vignetteWrap, { opacity: slipAnim }]}>
        <Svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={vignetteId} cx="50%" cy="50%" rx="62%" ry="62%">
              <Stop offset="48%" stopColor="#DC2626" stopOpacity={0} />
              <Stop offset="85%" stopColor="#B91C1C" stopOpacity={0.28} />
              <Stop offset="100%" stopColor="#991B1B" stopOpacity={0.55} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={1000} height={1000} fill={`url(#${vignetteId})`} />
        </Svg>
      </Animated.View>

      {/* Rising spark burst on +1 / milestone / goal done */}
      {activeBurst ? (
        <View
          pointerEvents="none"
          style={[
            styles.burstOrigin,
            {
              left: activeBurst.x,
              top: activeBurst.y,
            },
          ]}>
          {SPARK_OFFSETS.map((sp, i) => {
            const tx = burstAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, sp.dx],
            });
            const ty = burstAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, sp.dy],
            });
            const op = burstAnim.interpolate({
              inputRange: [0, 0.15, 0.72, 1],
              outputRange: [0, 1, 0.85, 0],
            });
            const sc = burstAnim.interpolate({
              inputRange: [0, 0.25, 1],
              outputRange: [0.5, 1.15, 0.3],
            });
            return (
              <Animated.View
                key={i}
                style={[
                  styles.sparkDot,
                  {
                    width: sp.size,
                    height: sp.size,
                    borderRadius: sp.size,
                    backgroundColor: sp.color,
                    opacity: op,
                    transform: [
                      { translateX: tx },
                      { translateY: ty },
                      { scale: sc },
                    ],
                  },
                ]}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  overlayLayer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    zIndex: 50,
  },
  vignetteWrap: {
    ...StyleSheet.absoluteFill,
  },
  burstOrigin: {
    position: 'absolute',
    width: 1,
    height: 1,
  },
  sparkDot: {
    position: 'absolute',
  },
});
