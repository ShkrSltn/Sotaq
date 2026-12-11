import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { CoachTone } from '@/features/goals/coach-voice';

export type SparkBurstSignal = {
  id: number;
  x: number;
  y: number;
};

type AtmosphereProps = {
  tone: CoachTone;
  isDark: boolean;
};

type ParticleSpec = {
  id: number;
  leftPct: number;
  startYFrac: number;
  size: number;
  duration: number;
  delay: number;
  driftX: number;
  baseOpacity: number;
  colorIdx: 0 | 1;
};

const PARTICLE_SEEDS: ParticleSpec[] = [
  { id: 0, leftPct: 6, startYFrac: 0.14, size: 3.5, duration: 9200, delay: 0, driftX: 16, baseOpacity: 0.72, colorIdx: 0 },
  { id: 1, leftPct: 14, startYFrac: 0.42, size: 2.5, duration: 11400, delay: 1400, driftX: -14, baseOpacity: 0.55, colorIdx: 1 },
  { id: 2, leftPct: 23, startYFrac: 0.78, size: 4, duration: 10200, delay: 600, driftX: 20, baseOpacity: 0.65, colorIdx: 0 },
  { id: 3, leftPct: 31, startYFrac: 0.25, size: 2.5, duration: 12600, delay: 2400, driftX: -12, baseOpacity: 0.5, colorIdx: 1 },
  { id: 4, leftPct: 40, startYFrac: 0.62, size: 3, duration: 9800, delay: 900, driftX: 14, baseOpacity: 0.6, colorIdx: 0 },
  { id: 5, leftPct: 49, startYFrac: 0.18, size: 3.5, duration: 11000, delay: 3100, driftX: -18, baseOpacity: 0.55, colorIdx: 1 },
  { id: 6, leftPct: 58, startYFrac: 0.84, size: 2.5, duration: 10600, delay: 1700, driftX: 15, baseOpacity: 0.62, colorIdx: 0 },
  { id: 7, leftPct: 66, startYFrac: 0.34, size: 4, duration: 9400, delay: 400, driftX: -16, baseOpacity: 0.7, colorIdx: 1 },
  { id: 8, leftPct: 74, startYFrac: 0.56, size: 3, duration: 12000, delay: 2100, driftX: 18, baseOpacity: 0.58, colorIdx: 0 },
  { id: 9, leftPct: 82, startYFrac: 0.22, size: 3.5, duration: 10400, delay: 1200, driftX: -15, baseOpacity: 0.66, colorIdx: 1 },
  { id: 10, leftPct: 90, startYFrac: 0.72, size: 2.5, duration: 11800, delay: 2800, driftX: 12, baseOpacity: 0.54, colorIdx: 0 },
  { id: 11, leftPct: 95, startYFrac: 0.38, size: 4, duration: 9600, delay: 500, driftX: -14, baseOpacity: 0.68, colorIdx: 1 },
  { id: 12, leftPct: 18, startYFrac: 0.9, size: 3, duration: 10800, delay: 3600, driftX: 12, baseOpacity: 0.6, colorIdx: 0 },
  { id: 13, leftPct: 86, startYFrac: 0.08, size: 3, duration: 11200, delay: 1900, driftX: -16, baseOpacity: 0.62, colorIdx: 1 },
];

function getToneTheme(tone: CoachTone, isDark: boolean) {
  switch (tone) {
    case 'ahead':
      return {
        washPrimary: isDark ? '#10B981' : '#059669',
        washSecondary: isDark ? '#F59E0B' : '#D97706',
        washOpacity: isDark ? 0.19 : 0.12,
        particles: isDark ? ['#34D399', '#FBBF24'] : ['#059669', '#D97706'],
        direction: 'up' as const,
        pulse: false,
      };
    case 'behind':
      return {
        washPrimary: isDark ? '#F59E0B' : '#D97706',
        washSecondary: isDark ? '#EA580C' : '#C2410C',
        washOpacity: isDark ? 0.18 : 0.11,
        particles: isDark ? ['#FBBF24', '#FDE68A'] : ['#D97706', '#EA580C'],
        direction: 'down' as const,
        pulse: false,
      };
    case 'critical':
      return {
        washPrimary: isDark ? '#EF4444' : '#DC2626',
        washSecondary: isDark ? '#B91C1C' : '#991B1B',
        washOpacity: isDark ? 0.24 : 0.13,
        particles: isDark ? ['#F87171', '#FB923C'] : ['#DC2626', '#EA580C'],
        direction: 'down' as const,
        pulse: true,
      };
    case 'prep':
      return {
        washPrimary: isDark ? '#F59E0B' : '#D97706',
        washSecondary: isDark ? '#6366F1' : '#4F46E5',
        washOpacity: isDark ? 0.16 : 0.1,
        particles: isDark ? ['#FDE68A', '#C7D2FE'] : ['#D97706', '#4F46E5'],
        direction: 'twinkle' as const,
        pulse: false,
      };
    default:
      return {
        washPrimary: isDark ? '#94A3B8' : '#64748B',
        washSecondary: isDark ? '#64748B' : '#94A3B8',
        washOpacity: isDark ? 0.12 : 0.08,
        particles: isDark ? ['#CBD5E1', '#94A3B8'] : ['#64748B', '#94A3B8'],
        direction: 'drift' as const,
        pulse: false,
      };
  }
}

const AmbientParticle = memo(function AmbientParticle({
  spec,
  color,
  direction,
  viewportHeight,
  isDark,
}: {
  spec: ParticleSpec;
  color: string;
  direction: 'up' | 'down' | 'drift' | 'twinkle';
  viewportHeight: number;
  isDark: boolean;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    const useNativeDriver = Platform.OS !== 'web';
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(spec.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: spec.duration,
          easing:
            direction === 'twinkle' || direction === 'drift'
              ? Easing.inOut(Easing.sin)
              : Easing.linear,
          useNativeDriver,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [direction, progress, spec.delay, spec.duration]);

  const travel = Math.max(220, Math.min(440, viewportHeight * 0.45));
  const translateY =
    direction === 'up'
      ? progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -travel],
        })
      : direction === 'down'
        ? progress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, travel],
          })
        : progress.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0, -14, 0],
          });

  const translateX =
    direction === 'drift'
      ? progress.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, spec.driftX * 1.6, 0],
        })
      : progress.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, spec.driftX, -spec.driftX * 0.4],
        });

  const maxOp = isDark ? spec.baseOpacity : spec.baseOpacity * 0.85;
  const opacity =
    direction === 'twinkle'
      ? progress.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0.12, maxOp, 0.12],
        })
      : progress.interpolate({
          inputRange: [0, 0.16, 0.78, 1],
          outputRange: [0, maxOp, maxOp * 0.75, 0],
        });

  const startTopPct =
    direction === 'up'
      ? 22 + spec.startYFrac * 74
      : direction === 'down'
        ? spec.startYFrac * 60
        : 6 + spec.startYFrac * 86;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        {
          left: `${spec.leftPct}%`,
          top: `${startTopPct}%`,
          width: spec.size,
          height: spec.size,
          borderRadius: spec.size,
          backgroundColor: color,
          opacity,
          transform: [{ translateX }, { translateY }],
        },
      ]}
    />
  );
});

export const GoalsAtmosphere = memo(function GoalsAtmosphere({
  tone,
  isDark,
}: AtmosphereProps) {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 900;
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const theme = useMemo(() => getToneTheme(tone, isDark), [tone, isDark]);
  const particles = useMemo(
    () => (isCompact ? PARTICLE_SEEDS.slice(0, 8) : PARTICLE_SEEDS),
    [isCompact],
  );
  const breath = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!theme.pulse) {
      breath.setValue(0);
      return;
    }
    const useNativeDriver = Platform.OS !== 'web';
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [breath, theme.pulse]);

  const washOpacityAnim = theme.pulse
    ? breath.interpolate({
        inputRange: [0, 1],
        outputRange: [0.78, 1],
      })
    : 1;

  const topWashId = `${uid}-wash-top`;
  const sideWashId = `${uid}-wash-side`;

  return (
    <View pointerEvents="none" style={styles.layer}>
      {/* Atmospheric full-width upper glow */}
      <Animated.View
        style={[
          styles.washWrap,
          isCompact ? styles.washWrapCompact : null,
          { opacity: washOpacityAnim },
        ]}>
        <Svg width="100%" height="100%" viewBox="0 0 1200 720" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id={topWashId} cx="50%" cy="0%" rx="72%" ry="56%">
              <Stop offset="0%" stopColor={theme.washPrimary} stopOpacity={theme.washOpacity} />
              <Stop offset="55%" stopColor={theme.washSecondary} stopOpacity={theme.washOpacity * 0.35} />
              <Stop offset="100%" stopColor={theme.washPrimary} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={sideWashId} cx="88%" cy="18%" rx="38%" ry="42%">
              <Stop offset="0%" stopColor={theme.washSecondary} stopOpacity={theme.washOpacity * 0.55} />
              <Stop offset="100%" stopColor={theme.washSecondary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={1200} height={720} fill={`url(#${topWashId})`} />
          <Rect x={0} y={0} width={1200} height={720} fill={`url(#${sideWashId})`} />
        </Svg>
      </Animated.View>

      {/* Lightweight ambient floating particles */}
      {particles.map((spec) => (
        <AmbientParticle
          key={`${tone}-${spec.id}`}
          spec={spec}
          color={theme.particles[spec.colorIdx]}
          direction={theme.direction}
          viewportHeight={height}
          isDark={isDark}
        />
      ))}
    </View>
  );
});

const SPARK_OFFSETS = [
  { dx: -26, dy: -66, size: 5, color: '#34D399' },
  { dx: -12, dy: -84, size: 4, color: '#FBBF24' },
  { dx: 0, dy: -92, size: 5.5, color: '#6EE7B7' },
  { dx: 14, dy: -78, size: 4, color: '#FDE68A' },
  { dx: 28, dy: -62, size: 4.5, color: '#34D399' },
  { dx: -6, dy: -52, size: 3.5, color: '#FBBF24' },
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
  layer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  washWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 540,
  },
  washWrapCompact: {
    height: 380,
  },
  particle: {
    position: 'absolute',
  },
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
