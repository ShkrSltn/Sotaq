import { useEffect, useId } from "react";
import {
    Platform,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withSpring,
    withTiming,
} from "react-native-reanimated";
import Svg, {
    Circle,
    Defs,
    Line,
    RadialGradient,
    Stop,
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
  isRunning: boolean;
  isDesktop: boolean;
  colors: ThemeColors;
  accentColor: string;
};

export function FlipClock({
  clockText,
  progress,
  modeLabel,
  isRunning,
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

  const glowScale = useSharedValue(1);

  useEffect(() => {
    if (isRunning) {
      glowScale.value = withRepeat(
        withSequence(
          withTiming(1.06, {
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(0.96, {
            duration: 2400,
            easing: Easing.inOut(Easing.sin),
          }),
        ),
        -1,
        false,
      );
    } else {
      glowScale.value = withTiming(1, { duration: 400 });
    }
  }, [isRunning, glowScale]);

  const glowAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
  }));

  // Head indicator angle (-90deg starts at 12 o'clock)
  const headAngleRad = ((clampedProgress * 360 - 90) * Math.PI) / 180;
  const headX = center + (outerR - 4) * Math.cos(headAngleRad);
  const headY = center + (outerR - 4) * Math.sin(headAngleRad);

  const inactiveTickColor = colors.isDark
    ? "rgba(255, 255, 255, 0.11)"
    : "rgba(15, 23, 42, 0.11)";
  const majorInactiveTickColor = colors.isDark
    ? "rgba(255, 255, 255, 0.24)"
    : "rgba(15, 23, 42, 0.22)";

  const rawId = useId();
  const glowGradId = `focusGlow-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const glowCenterOpacity = isRunning
    ? colors.isDark
      ? 0.22
      : 0.15
    : colors.isDark
      ? 0.13
      : 0.08;
  const glowMidOpacity = isRunning
    ? colors.isDark
      ? 0.07
      : 0.045
    : colors.isDark
      ? 0.035
      : 0.02;

  return (
    <View style={[styles.dialContainer, { width: dialSize, height: dialSize }]}>
      {/* Breathing Ambient Radial Glow (CSS radial-gradient on web avoids SVG url(#id) tab-switch disappearing bug) */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: dialSize / 2 },
          Platform.OS === "web"
            ? ({
                backgroundImage: `radial-gradient(circle at 50% 50%, ${withAlpha(accentColor, glowCenterOpacity)} 0%, ${withAlpha(accentColor, glowMidOpacity)} 56%, rgba(0, 0, 0, 0) 74%)`,
              } as object)
            : null,
          glowAnimStyle,
        ]}
      >
        {Platform.OS !== "web" ? (
          <Svg width={dialSize} height={dialSize}>
            <Defs>
              <RadialGradient id={glowGradId} cx="50%" cy="50%" r="50%">
                <Stop
                  offset="0%"
                  stopColor={accentColor}
                  stopOpacity={glowCenterOpacity}
                />
                <Stop
                  offset="58%"
                  stopColor={accentColor}
                  stopOpacity={glowMidOpacity}
                />
                <Stop offset="100%" stopColor={accentColor} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle
              cx={center}
              cy={center}
              r={center}
              fill={`url(#${glowGradId})`}
            />
          </Svg>
        ) : null}
      </Animated.View>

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
          stroke={withAlpha(colors.line, colors.isDark ? 0.45 : 0.6)}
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
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 3,
    textTransform: "uppercase",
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
