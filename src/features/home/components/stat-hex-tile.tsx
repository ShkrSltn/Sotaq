import { type ReactNode, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { type ThemeColors, withAlpha } from '@/theme/colors';

type Props = {
  width: number;
  height: number;
  accentColor: string;
  colors: ThemeColors;
  isCenter?: boolean;
  onPress?: () => void;
  children: ReactNode;
};

function buildRoundedHexPath(w: number, h: number, inset = 2.5, cornerRadius = 18): string {
  const pts: [number, number][] = [
    [w / 2, inset],
    [w - inset, h * 0.25],
    [w - inset, h * 0.75],
    [w / 2, h - inset],
    [inset, h * 0.75],
    [inset, h * 0.25],
  ];

  const segs: string[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];

    const dx1 = prev[0] - curr[0];
    const dy1 = prev[1] - curr[1];
    const len1 = Math.hypot(dx1, dy1) || 1;

    const dx2 = next[0] - curr[0];
    const dy2 = next[1] - curr[1];
    const len2 = Math.hypot(dx2, dy2) || 1;

    const r = Math.min(cornerRadius, len1 * 0.3, len2 * 0.3);
    const sx = curr[0] + (dx1 / len1) * r;
    const sy = curr[1] + (dy1 / len1) * r;
    const ex = curr[0] + (dx2 / len2) * r;
    const ey = curr[1] + (dy2 / len2) * r;

    segs.push(i === 0 ? `M ${sx.toFixed(2)} ${sy.toFixed(2)}` : `L ${sx.toFixed(2)} ${sy.toFixed(2)}`);
    segs.push(`Q ${curr[0].toFixed(2)} ${curr[1].toFixed(2)} ${ex.toFixed(2)} ${ey.toFixed(2)}`);
  }
  segs.push('Z');
  return segs.join(' ');
}

export function StatHexTile({
  width,
  height,
  accentColor,
  colors,
  isCenter = false,
  onPress,
  children,
}: Props) {
  const [hovered, setHovered] = useState(false);

  const hexPath = useMemo(
    () => buildRoundedHexPath(width, height, 2.5, Math.min(20, width * 0.095)),
    [width, height],
  );

  const strokeColor = isCenter
    ? withAlpha(colors.text, hovered ? 0.45 : colors.isDark ? 0.22 : 0.2)
    : withAlpha(accentColor, hovered ? 0.98 : colors.isDark ? 0.45 : 0.5);

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.wrap,
        {
          width,
          height,
          zIndex: hovered ? 15 : 1,
          transform: [{ scale: pressed ? 0.97 : hovered ? 1.04 : 1 }],
        },
        Platform.OS === 'web'
          ? ({
              cursor: onPress ? 'pointer' : 'default',
              transition: 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1), filter 170ms ease',
              filter: hovered
                ? `drop-shadow(0 10px 26px ${withAlpha(accentColor, colors.isDark ? 0.28 : 0.2)})`
                : 'none',
            } as object)
          : null,
      ]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path
          d={hexPath}
          fill={isCenter ? colors.surfaceSubtle : colors.surface}
          stroke={strokeColor}
          strokeWidth={hovered ? 2.1 : 1.35}
          strokeLinejoin="round"
        />
      </Svg>

      <View
        style={[
          styles.inner,
          {
            paddingHorizontal: Math.round(width * 0.13),
            paddingVertical: Math.round(height * 0.17),
          },
        ]}>
        {children}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
