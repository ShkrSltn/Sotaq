import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';

import { SotaqBrandIcon } from '@/components/sotaq-brand-icon';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

type BootPhase = 'database' | 'session';

export function BootScreen({ phase }: { phase: BootPhase }) {
  useLocale();
  const colors = useThemeColors();
  const [pulse] = useState(() => new Animated.Value(0.45));
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [enter, pulse]);

  return (
    <Animated.View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          opacity: enter,
        },
      ]}>
      <Animated.View
        style={[
          styles.markWrap,
          {
            opacity: pulse,
            transform: [
              {
                scale: pulse.interpolate({
                  inputRange: [0.45, 1],
                  outputRange: [0.97, 1],
                }),
              },
            ],
          },
        ]}>
        <SotaqBrandIcon size={56} />
        <Text style={[styles.mark, { color: colors.text }]}>Sotaq</Text>
      </Animated.View>
      <Text style={[styles.status, { color: colors.muted }]}>
        {phase === 'database' ? t('Открываем базу') : t('Входим')}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  markWrap: {
    alignItems: 'center',
    gap: 12,
  },
  mark: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  status: {
    fontSize: 14,
  },
});
