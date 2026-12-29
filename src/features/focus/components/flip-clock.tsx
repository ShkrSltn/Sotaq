import { useEffect } from "react";
import {
    Platform,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import Svg, {
    Circle,
    Line,
} from "react-native-svg";

import { type ThemeColors, withAlpha } from "@/theme/colors";

const TICK_COUNT = 60;
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

function RollingDigit({
  char,
  fontSize,
  color,
}: {
  char: string;
  fontSize: number;
  color: string;
}) {
  const digitHeight = Math.round(fontSize * 1.14);
  const digitWidth = Math.round(fontSize * 0.6);
  const numeric = Number(char);
  const targetIndex = Number.isNaN(numeric)
    ? 0
    : Math.max(0, Math.min(9, numeric));

  const translateY = useSharedValue(-targetIndex * digitHeight);

  useEffect(() => {
    translateY.value = withSpring(-targetIndex * digitHeight, {
      damping: 24,
      stiffness: 210,
      mass: 0.78,
    });
  }, [targetIndex, digitHeight, translateY]);

  const reelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <View
      style={[
        styles.digitWindow,
        { width: digitWidth, height: digitHeight },
        Platform.OS === "web"
          ? ({
              maskImage:
                "linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, black 16%, black 84%, transparent 100%)",
            } as object)
          : null,
      ]}
    >
      <Animated.View style={reelStyle}>
        {DIGITS.map((d) => (
          <View
            key={d}
            style={[
              styles.digitCell,
              { width: digitWidth, height: digitHeight },
            ]}
          >
            <Text
              style={[
                styles.digitText,
                { fontSize, lineHeight: digitHeight, color },
              ]}
            >
              {d}
            </Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

function RollingDigitPair({
  value,
  fontSize,
  color,
}: {
  value: string;
  fontSize: number;
  color: string;
}) {
  const chars = value.split("");
  return (
    <View style={styles.pairRow}>
      {chars.map((ch, idx) => (
        <RollingDigit key={idx} char={ch} fontSize={fontSize} color={color} />
      ))}
    </View>
  );
}

type Props = {
  clockText: string; // "MM:SS"
  progress: number; // 0..1
  modeLabel: string;
  isDesktop: boolean;
  colors: ThemeColors;
  accentColor: string;
};

export function FlipClock({
  clockText,
  progress,
  modeLabel,
  isDesktop,
  colors,
  accentColor,
}: Props) {
  const { width: winW, height: winH } = useWindowDimensions();
  const [minutes, seconds] = clockText.split(":");
  const mm = minutes ?? "00";
  const ss = seconds ?? "00";

  const mobileDialSize = Math.min(
    308,
    Math.max(244, Math.round(Math.min(winW - 40, winH * 0.39))),
  );
  const dialSize = isDesktop ? 356 : mobileDialSize;
  const center = dialSize / 2;
  const outerR = center - 8;
  const fontSize = isDesktop ? 98 : Math.round(dialSize * 0.27);

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const litTicks = Math.round(clampedProgress * TICK_COUNT);

  // Head indicator angle (-90deg starts at 12 o'clock)
  const headAngleRad = ((clampedProgress * 360 - 90) * Math.PI) / 180;
  const headX = center + (outerR - 4) * Math.cos(headAngleRad);
  const headY = center + (outerR - 4) * Math.sin(headAngleRad);

  const inactiveTickColor = "rgba(255, 255, 255, 0.11)";
  const majorInactiveTickColor = "rgba(255, 255, 255, 0.24)";

  return (
    <View style={[styles.dialContainer, { width: dialSize, height: dialSize }]}>
      {/* Precision 60-Tick Halo Dial */}
      <Svg
        width={dialSize}
        height={dialSize}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        {/* Hairline inner guide ring */}
        <Circle
          cx={center}
          cy={center}
          r={outerR - 16}
          fill="none"
          stroke={withAlpha(colors.line, 0.45)}
          strokeWidth={0.75}
        />

        {Array.from({ length: TICK_COUNT }, (_, i) => {
          const isMajor = i % 5 === 0;
          const isLit = i < litTicks;
          const angle = ((i * 6 - 90) * Math.PI) / 180;
          const tickLen = isMajor ? 10 : 5.5;
          const r1 = outerR;
          const r2 = outerR - tickLen;
          const x1 = center + r1 * Math.cos(angle);
          const y1 = center + r1 * Math.sin(angle);
          const x2 = center + r2 * Math.cos(angle);
          const y2 = center + r2 * Math.sin(angle);

          return (
            <Line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={
                isLit
                  ? accentColor
                  : isMajor
                    ? majorInactiveTickColor
                    : inactiveTickColor
              }
              strokeWidth={isLit ? (isMajor ? 2.2 : 1.7) : isMajor ? 1.5 : 1.1}
              strokeLinecap="round"
            />
          );
        })}

        {/* Glowing progress head dot */}
        {clampedProgress > 0 ? (
          <>
            <Circle
              cx={headX}
              cy={headY}
              r={6.5}
              fill={withAlpha(accentColor, 0.28)}
            />
            <Circle cx={headX} cy={headY} r={3} fill={accentColor} />
          </>
        ) : null}
      </Svg>

      {/* Center Modern Typography */}
      <View style={styles.centerContent}>
        <Text style={[styles.microTag, { color: accentColor }]}>
          {modeLabel}
        </Text>

        <View style={styles.digitsRow}>
          <RollingDigitPair
            value={mm}
            fontSize={fontSize}
            color={colors.text}
          />
          <Text
            style={[
              styles.colonText,
              {
                fontSize: Math.round(fontSize * 0.84),
                lineHeight: Math.round(fontSize * 0.96),
                color: colors.muted,
              },
            ]}
          >
            :
          </Text>
          <RollingDigitPair
            value={ss}
            fontSize={fontSize}
            color={colors.text}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dialContainer: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  microTag: {
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 2,
  },
  digitsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  pairRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  digitWindow: {
    overflow: "hidden",
    alignItems: "center",
  },
  digitCell: {
    alignItems: "center",
    justifyContent: "center",
  },
  digitText: {
    fontWeight: "200",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
    includeFontPadding: false,
    ...(Platform.OS === "web"
      ? ({
          fontFamily:
            '"SF Pro Display", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          userSelect: "none",
        } as object)
      : null),
  },
  colonText: {
    fontWeight: "200",
    marginHorizontal: 2,
    marginTop: -6,
    includeFontPadding: false,
    ...(Platform.OS === "web" ? ({ userSelect: "none" } as object) : null),
  },
});
