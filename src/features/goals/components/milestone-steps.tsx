import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import type { GoalMilestone } from '@/features/goals/types';
import { useThemeColors, withAlpha } from '@/theme/colors';

const NODE = 22;
const LINE = 2;

/** Narrowest column that keeps the label readable; longer labels wrap inside it. */
function minColumn(milestones: GoalMilestone[]): number {
  const longest = Math.max(...milestones.map((m) => m.label.length));
  return Math.max(52, Math.min(104, longest * 7 + 10));
}

/**
 * Milestones as stops on one line, always in a single row.
 * When they do not fit, the row scrolls sideways and opens at the current stop.
 */
export function MilestoneSteps({
  milestones,
  onToggle,
}: {
  milestones: GoalMilestone[];
  onToggle: (milestoneId: string, event: GestureResponderEvent) => void;
}) {
  const colors = useThemeColors();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);

  const count = milestones.length;
  const min = minColumn(milestones);
  const scrolls = width > 0 && min * count > width;
  // The half column at the edge shows that the row goes on.
  const column = scrolls ? width / (Math.max(1, Math.floor(width / min - 0.5)) + 0.5) : 0;
  const upcoming = withAlpha(colors.muted, 0.4);
  const nextIndex = milestones.findIndex((m) => !m.done);

  useEffect(() => {
    if (!scrolls) return;
    const index = nextIndex < 0 ? count - 1 : nextIndex;
    scrollRef.current?.scrollTo({
      x: Math.max(0, column * (index + 0.5) - width / 2),
      animated: false,
    });
  }, [scrolls, column, width, nextIndex, count]);

  /** Colour of the line between a stop and the one after it. */
  function lineColor(index: number): string {
    if (index < 0 || index >= count - 1) return 'transparent';
    if (!milestones[index].done) return upcoming;
    if (milestones[index + 1].done) return colors.success;
    return withAlpha(colors.success, 0.4);
  }

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      scrollEnabled={scrolls}
      showsHorizontalScrollIndicator={scrolls && Platform.OS === 'web'}
      keyboardShouldPersistTaps="handled"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.scroll,
        Platform.OS === 'web'
          ? ({
              scrollbarWidth: 'thin',
              scrollbarColor: `${colors.surfaceActive} transparent`,
            } as object)
          : null,
      ]}
      contentContainerStyle={styles.row}>
      {milestones.map((m, index) => {
        const isNext = index === nextIndex;
        return (
          <Pressable
            key={m.id}
            role="checkbox"
            aria-checked={m.done}
            accessibilityLabel={m.label}
            onPress={(event) => onToggle(m.id, event)}
            style={[styles.step, scrolls ? { width: column } : styles.stepFluid]}>
            {({ hovered }: { hovered?: boolean }) => (
              <>
                <View style={styles.rail}>
                  <View style={[styles.line, { backgroundColor: lineColor(index - 1) }]} />
                  <View
                    style={[
                      styles.node,
                      {
                        backgroundColor: m.done
                          ? colors.success
                          : hovered
                            ? colors.surfaceActive
                            : 'transparent',
                        borderColor: m.done || isNext ? colors.success : upcoming,
                      },
                    ]}>
                    {m.done ? (
                      <AppIcon name="check" size={13} color={colors.accentText} />
                    ) : isNext ? (
                      <View style={[styles.core, { backgroundColor: colors.success }]} />
                    ) : null}
                  </View>
                  <View style={[styles.line, { backgroundColor: lineColor(index) }]} />
                </View>
                <Text
                  style={[
                    styles.label,
                    { color: isNext || hovered ? colors.text : colors.muted },
                  ]}>
                  {m.label}
                </Text>
              </>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { minWidth: '100%', alignItems: 'flex-start', paddingTop: 4 },
  step: {
    flexShrink: 0,
    gap: 6,
    paddingBottom: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  stepFluid: { flex: 1, minWidth: 0 },
  rail: { flexDirection: 'row', alignItems: 'center' },
  line: { flex: 1, height: LINE },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: LINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  core: { width: 8, height: 8, borderRadius: 4 },
  label: {
    paddingHorizontal: 4,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    textAlign: 'center',
  },
});
