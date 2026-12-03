import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { CinemaReactionBurst } from '@/features/cinema/types';

export const QUICK_CINEMA_REACTIONS = ['❤️', '😂', '😱', '🥺', '🔥', '💋'] as const;

function FloatingBurstItem({ item }: { item: CinemaReactionBurst }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: 3100,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  const horizontalOffset = Math.round((item.xSeed - 0.5) * 90);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = -progress.value * 210;
    const opacity =
      progress.value < 0.12
        ? progress.value / 0.12
        : progress.value > 0.72
          ? Math.max(0, 1 - (progress.value - 0.72) / 0.28)
          : 1;
    const scale = 0.85 + Math.sin(Math.min(1, progress.value * 2.2) * Math.PI * 0.5) * 0.22;

    return {
      opacity,
      transform: [{ translateX: horizontalOffset }, { translateY }, { scale }],
    };
  });

  return (
    <Animated.View style={[styles.burstItem, animatedStyle]}>
      <Text style={styles.emoji}>{item.emoji}</Text>
      {item.senderName ? (
        <View style={styles.senderPill}>
          <Text style={styles.senderText} numberOfLines={1}>
            {item.senderName}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

export function FloatingReactions({ reactions }: { reactions: CinemaReactionBurst[] }) {
  if (reactions.length === 0) return null;

  return (
    <View style={styles.layer} pointerEvents="none">
      {reactions.map((item) => (
        <FloatingBurstItem key={item.id} item={item} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    right: 48,
    bottom: 92,
    width: 140,
    height: 240,
    alignItems: 'center',
    justifyContent: 'flex-end',
    zIndex: 40,
  },
  burstItem: {
    position: 'absolute',
    bottom: 0,
    alignItems: 'center',
    gap: 2,
  },
  emoji: {
    fontSize: 30,
  },
  senderPill: {
    backgroundColor: 'rgba(15, 16, 20, 0.72)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  senderText: {
    color: '#E5E7EB',
    fontSize: 10,
    fontWeight: '600',
    maxWidth: 96,
  },
});
