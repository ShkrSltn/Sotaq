import { memo, useEffect, useId, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, {
    Circle,
    ClipPath,
    Defs,
    G,
    Line,
    LinearGradient,
    Path,
    RadialGradient,
    Rect,
    Stop,
} from "react-native-svg";

import { t, useLocale } from "@/i18n";
import { type ThemeColors, useViewport, withAlpha } from "@/theme/colors";

type Props = {
  year: number;
  themeLine: string;
  elapsedPercent: number;
  daysPassed: number;
  daysLeft: number;
  goalsProgressPercent: number;
  colors: ThemeColors;
  compact?: boolean;
  simulatedDate?: Date | null;
};

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

/** Quadratic Bezier point at t in [0..1] */
function quadPoint(
  t: number,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
    mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
  ];
}

/** Sub-curve of a quadratic Bezier from 0 to t (de Casteljau) */
function quadSubPath(
  t: number,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
): string {
  const q0: [number, number] = [
    p0[0] + (p1[0] - p0[0]) * t,
    p0[1] + (p1[1] - p0[1]) * t,
  ];
  const end = quadPoint(t, p0, p1, p2);
  return `M ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} Q ${q0[0].toFixed(1)} ${q0[1].toFixed(1)} ${end[0].toFixed(1)} ${end[1].toFixed(1)}`;
}

/** Isolated 1-second ticker so SVG sky/sun/moon never re-renders every second */
const LiveCountdownPill = memo(function LiveCountdownPill({
  year,
  colors,
  isDesktop,
  simulatedDate = null,
}: {
  year: number;
  colors: ThemeColors;
  isDesktop: boolean;
  simulatedDate?: Date | null;
}) {
  const [tickNow, setTickNow] = useState(() => new Date());
  useLocale();

  useEffect(() => {
    const id = setInterval(() => setTickNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const effectiveNow = simulatedDate
    ? new Date(
        simulatedDate.getFullYear(),
        simulatedDate.getMonth(),
        simulatedDate.getDate(),
        tickNow.getHours(),
        tickNow.getMinutes(),
        tickNow.getSeconds(),
      )
    : tickNow;

  const currentYear = effectiveNow.getFullYear();
  const yearStatus: "past" | "current" | "future" =
    year < currentYear ? "past" : year > currentYear ? "future" : "current";

  const targetMs =
    yearStatus === "future"
      ? new Date(year, 0, 1, 0, 0, 0).getTime()
      : yearStatus === "current"
        ? new Date(year + 1, 0, 1, 0, 0, 0).getTime()
        : effectiveNow.getTime();

  const diffSec = Math.max(
    0,
    Math.floor((targetMs - effectiveNow.getTime()) / 1000),
  );
  const cdDays = Math.floor(diffSec / 86_400);
  const h = Math.floor((diffSec % 86_400) / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;

  const countdownLabel =
    yearStatus === "future"
      ? t("До старта {year}", { year })
      : yearStatus === "past"
        ? t("{year} завершён", { year })
        : t("У тебя осталось");

  return (
    <View
      style={[
        styles.countdownWrap,
        !isDesktop ? styles.countdownWrapMobile : null,
      ]}
    >
      <Text style={[styles.countdownLead, { color: colors.muted }]}>
        {countdownLabel}
      </Text>
      <View
        style={[
          styles.countdownPill,
          !isDesktop ? styles.countdownPillMobile : null,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
        ]}
      >
        <View style={styles.countdownUnit}>
          <Text
            style={[
              styles.countdownNum,
              !isDesktop ? styles.countdownNumMobile : null,
              { color: colors.text },
            ]}
          >
            {cdDays}
          </Text>
          <Text style={[styles.countdownLbl, { color: colors.muted }]}>
            {t("дн")}
          </Text>
        </View>
        <Text style={[styles.countdownSep, { color: colors.muted }]}>:</Text>
        <View style={styles.countdownUnit}>
          <Text
            style={[
              styles.countdownNum,
              !isDesktop ? styles.countdownNumMobile : null,
              { color: colors.text },
            ]}
          >
            {pad2(h)}
          </Text>
          <Text style={[styles.countdownLbl, { color: colors.muted }]}>
            {t("ч")}
          </Text>
        </View>
        <Text style={[styles.countdownSep, { color: colors.muted }]}>:</Text>
        <View style={styles.countdownUnit}>
          <Text
            style={[
              styles.countdownNum,
              !isDesktop ? styles.countdownNumMobile : null,
              { color: colors.text },
            ]}
          >
            {pad2(m)}
          </Text>
          <Text style={[styles.countdownLbl, { color: colors.muted }]}>
            {t("м")}
          </Text>
        </View>
        <Text style={[styles.countdownSep, { color: colors.muted }]}>:</Text>
        <View style={styles.countdownUnit}>
          <Text
            style={[
              styles.countdownNum,
              !isDesktop ? styles.countdownNumMobile : null,
              { color: colors.text },
            ]}
          >
            {pad2(s)}
          </Text>
          <Text style={[styles.countdownLbl, { color: colors.muted }]}>
            {t("с")}
          </Text>
        </View>
      </View>
    </View>
  );
});

export function YearChronometer({
  year,
  elapsedPercent,
  goalsProgressPercent,
  colors,
  compact = false,
  simulatedDate = null,
}: Props) {
  useLocale();
  const { isDesktop } = useViewport();
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");

  const [overrideNight, setOverrideNight] = useState<boolean | null>(null);
  const [hourNow, setHourNow] = useState(() => new Date().getHours());

  // Re-check hour once per minute (no per-second SVG churn)
  useEffect(() => {
    const id = setInterval(() => {
      const h = new Date().getHours();
      setHourNow((prev) => (prev === h ? prev : h));
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  const currentYear = (simulatedDate ?? new Date()).getFullYear();
  const yearStatus: "past" | "current" | "future" =
    year < currentYear ? "past" : year > currentYear ? "future" : "current";

  const autoIsNight = hourNow >= 20 || hourNow < 6;
  const isNight = overrideNight ?? autoIsNight;

  const tTime =
    yearStatus === "future"
      ? 0.005
      : yearStatus === "past"
        ? 1
        : Math.min(1, Math.max(0.005, elapsedPercent / 100));
  const tGoals = Math.min(1, Math.max(0.01, goalsProgressPercent / 100));
  const inFlow = goalsProgressPercent - elapsedPercent >= 0;

  // Clean wide arc geometry
  const W = 760;
  const H = 152;
  const horizonY = 138;

  const p0: [number, number] = [24, horizonY];
  const p1: [number, number] = [W / 2, -62];
  const p2: [number, number] = [W - 24, horizonY];

  const fullArc = `M ${p0[0]} ${p0[1]} Q ${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`;
  const livedArc = quadSubPath(tTime, p0, p1, p2);
  const [bodyX, bodyY] = quadPoint(tTime, p0, p1, p2);

  // Subtle inner goals arc
  const g0: [number, number] = [56, horizonY];
  const g1: [number, number] = [W / 2, -26];
  const g2: [number, number] = [W - 56, horizonY];
  const goalsArc = quadSubPath(tGoals, g0, g1, g2);
  const [goalX, goalY] = quadPoint(tGoals, g0, g1, g2);

  const celestialStroke = isNight ? "#CBD5E1" : "#F59E0B";
  const goalColor = inFlow ? colors.success : colors.warning;
  const surfaceBg = colors.isDark ? "#141519" : "#FFFFFF";

  // Unique per-instance & per-mode SVG defs IDs prevent browser url(#id) collisions across routes
  const modeTag = isNight ? "n" : "d";
  const atmId = `${uid}-atm-${modeTag}`;
  const sunCoreId = `${uid}-sun-core`;
  const sunCoronaId = `${uid}-sun-corona`;
  const moonSphereId = `${uid}-moon-sphere`;
  const moonHaloId = `${uid}-moon-halo`;
  const moonClipId = `${uid}-moon-clip`;
  const livedStrokeId = `${uid}-lived-${modeTag}`;

  return (
    <View
      style={[
        styles.surface,
        !isDesktop ? styles.surfaceMobile : null,
        {
          backgroundColor: surfaceBg,
          borderColor: colors.line,
        },
      ]}
    >
      {/* Seamless atmospheric ambient glow behind the entire card */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 800 300"
          preserveAspectRatio="none"
        >
          <Defs>
            <RadialGradient
              id={atmId}
              cx={`${Math.round(12 + tTime * 76)}%`}
              cy="68%"
              rx="42%"
              ry="65%"
            >
              <Stop
                offset="0%"
                stopColor={isNight ? "#60A5FA" : "#F59E0B"}
                stopOpacity={colors.isDark ? "0.14" : "0.11"}
              />
              <Stop
                offset="55%"
                stopColor={isNight ? "#60A5FA" : "#F59E0B"}
                stopOpacity={colors.isDark ? "0.03" : "0.02"}
              />
              <Stop
                offset="100%"
                stopColor={isNight ? "#60A5FA" : "#F59E0B"}
                stopOpacity="0"
              />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="800" height="300" fill={`url(#${atmId})`} />
        </Svg>
      </View>

      {/* Editorial Top Header */}
      {isDesktop ? (
        <View style={styles.headerRow}>
          <View style={styles.statementCol}>
            <Text
              style={[
                styles.headline,
                {
                  color: colors.text,
                  fontSize: 28,
                  lineHeight: 34,
                },
              ]}
            >
              {t("Не проведи жизнь")}
              {"\n"}
              <Text
                style={{
                  color: withAlpha(colors.text, colors.isDark ? 0.56 : 0.52),
                }}
              >
                {t("в ожидании.")}
              </Text>
            </Text>
          </View>

          <View style={styles.rightCol}>
            <Pressable
              onPress={() => setOverrideNight(!isNight)}
              style={({ hovered }: { hovered?: boolean }) => [
                styles.skyToggle,
                hovered ? { backgroundColor: colors.surfaceSubtle } : null,
              ]}
            >
              <Text style={[styles.skyToggleText, { color: colors.muted }]}>
                {isNight ? t("Ночь · Луна") : t("День · Солнце")}
              </Text>
            </Pressable>

            <LiveCountdownPill
              year={year}
              colors={colors}
              isDesktop
              simulatedDate={simulatedDate}
            />
          </View>
        </View>
      ) : (
        <View style={styles.headerMobile}>
          <View style={styles.headerMobileTop}>
            <Text
              style={[
                styles.headline,
                {
                  color: colors.text,
                  fontSize: 20,
                  lineHeight: 25,
                  flex: 1,
                },
              ]}
            >
              {t("Не проведи жизнь")}
              {"\n"}
              <Text
                style={{
                  color: withAlpha(colors.text, colors.isDark ? 0.56 : 0.52),
                }}
              >
                {t("в ожидании.")}
              </Text>
            </Text>
            <Pressable
              onPress={() => setOverrideNight(!isNight)}
              style={[
                styles.skyToggle,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <Text style={[styles.skyToggleText, { color: colors.muted }]}>
                {isNight ? t("Ночь · Луна") : t("День · Солнце")}
              </Text>
            </Pressable>
          </View>

          <LiveCountdownPill
            year={year}
            colors={colors}
            isDesktop={false}
            simulatedDate={simulatedDate}
          />
        </View>
      )}

      {/* Unobstructed Sweeping Celestial Horizon Arc */}
      <View
        style={[
          styles.arcBox,
          { height: !isDesktop ? 104 : compact ? 124 : 144 },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="xMidYMax meet"
        >
          <Defs>
            <RadialGradient id={sunCoreId} cx="38%" cy="35%" r="65%">
              <Stop offset="0%" stopColor="#FFFDF5" />
              <Stop offset="45%" stopColor="#FDE68A" />
              <Stop offset="82%" stopColor="#F59E0B" />
              <Stop offset="100%" stopColor="#EA580C" />
            </RadialGradient>

            <RadialGradient id={sunCoronaId} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#FDE68A" stopOpacity="0.6" />
              <Stop offset="45%" stopColor="#F59E0B" stopOpacity="0.16" />
              <Stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </RadialGradient>

            <RadialGradient id={moonSphereId} cx="30%" cy="28%" r="72%">
              <Stop offset="0%" stopColor="#FFFFFF" />
              <Stop offset="48%" stopColor="#E2E8F0" />
              <Stop offset="86%" stopColor="#94A3B8" />
              <Stop offset="100%" stopColor="#64748B" />
            </RadialGradient>

            <RadialGradient id={moonHaloId} cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.4" />
              <Stop offset="45%" stopColor="#93C5FD" stopOpacity="0.12" />
              <Stop offset="100%" stopColor="#93C5FD" stopOpacity="0" />
            </RadialGradient>

            <ClipPath id={moonClipId}>
              <Circle cx={0} cy={0} r={12.5} />
            </ClipPath>

            <LinearGradient id={livedStrokeId} x1="0" y1="0" x2="1" y2="0">
              <Stop
                offset="0%"
                stopColor={celestialStroke}
                stopOpacity="0.18"
              />
              <Stop offset="100%" stopColor={celestialStroke} stopOpacity="1" />
            </LinearGradient>
          </Defs>

          {/* Subtle night stars */}
          {isNight ? (
            <G>
              <Circle cx={116} cy={34} r={1} fill="#E2E8F0" opacity={0.42} />
              <Circle cx={286} cy={18} r={1.2} fill="#F8FAFC" opacity={0.48} />
              <Circle cx={472} cy={22} r={1.1} fill="#F8FAFC" opacity={0.42} />
              <Circle cx={612} cy={42} r={1.3} fill="#E2E8F0" opacity={0.45} />
              <Circle cx={692} cy={78} r={0.9} fill="#CBD5E1" opacity={0.32} />
            </G>
          ) : null}

          {/* Horizon baseline */}
          <Line
            x1={12}
            y1={horizonY}
            x2={W - 12}
            y2={horizonY}
            stroke={withAlpha(colors.muted, colors.isDark ? 0.2 : 0.18)}
            strokeWidth={1}
          />

          {/* Unlived future arc */}
          <Path
            d={fullArc}
            stroke={withAlpha(colors.muted, colors.isDark ? 0.22 : 0.2)}
            strokeWidth={2.2}
            strokeDasharray="4 6"
            fill="none"
          />

          {/* Inner goals progress arc */}
          <Path
            d={goalsArc}
            stroke={withAlpha(goalColor, 0.88)}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
          />
          <Circle cx={goalX} cy={goalY} r={3.5} fill={goalColor} />

          {/* Lived time arc */}
          <Path
            d={livedArc}
            stroke={`url(#${livedStrokeId})`}
            strokeWidth={3.2}
            fill="none"
            strokeLinecap="round"
          />

          {/* Subtle vertical drop line */}
          <Line
            x1={bodyX}
            y1={bodyY + 16}
            x2={bodyX}
            y2={horizonY}
            stroke={withAlpha(celestialStroke, 0.2)}
            strokeWidth={1}
            strokeDasharray="2 4"
          />

          {/* Volumetric Moon or Sun */}
          {isNight ? (
            <G transform={`translate(${bodyX}, ${bodyY})`}>
              <Circle cx={0} cy={0} r={30} fill={`url(#${moonHaloId})`} />
              <G clipPath={`url(#${moonClipId})`}>
                <Circle cx={0} cy={0} r={12.5} fill={`url(#${moonSphereId})`} />
                <Circle
                  cx={-5.2}
                  cy={-3.2}
                  r={2.4}
                  fill="#94A3B8"
                  opacity={0.32}
                />
                <Circle
                  cx={-3.2}
                  cy={4.5}
                  r={3}
                  fill="#64748B"
                  opacity={0.28}
                />
                <Circle cx={-7.8} cy={2} r={1.6} fill="#94A3B8" opacity={0.3} />
                <Circle
                  cx={6.6}
                  cy={-2.2}
                  r={11.4}
                  fill={surfaceBg}
                  opacity={colors.isDark ? 0.94 : 0.9}
                />
              </G>
              <Circle
                cx={0}
                cy={0}
                r={12.5}
                stroke="rgba(248, 250, 252, 0.3)"
                strokeWidth={0.8}
                fill="none"
              />
            </G>
          ) : (
            <G transform={`translate(${bodyX}, ${bodyY})`}>
              <Circle cx={0} cy={0} r={32} fill={`url(#${sunCoronaId})`} />
              <Circle cx={0} cy={0} r={12} fill={`url(#${sunCoreId})`} />
              <Circle
                cx={-2.8}
                cy={-2.8}
                r={4.2}
                fill="#FFFFFF"
                opacity={0.45}
              />
            </G>
          )}
        </Svg>
      </View>

      <View style={styles.horizonScale}>
        <Text
          style={[styles.endpoint, { color: withAlpha(colors.muted, 0.72) }]}
        >
          {t("Янв")}
        </Text>
        <Text
          style={[styles.endpoint, { color: withAlpha(colors.muted, 0.72) }]}
        >
          {t("Дек")}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 16,
    gap: 8,
    overflow: "hidden",
    position: "relative",
  },
  surfaceMobile: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    gap: 6,
  },
  headerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
    zIndex: 2,
  },
  headerMobile: {
    gap: 12,
    zIndex: 2,
  },
  headerMobileTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  statementCol: {
    flex: 1,
    minWidth: 220,
  },
  headline: {
    fontWeight: "800",
    letterSpacing: -0.9,
  },
  rightCol: {
    alignItems: "flex-end",
    gap: 6,
  },
  skyToggle: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as object) : null),
  },
  skyToggleText: {
    fontSize: 12,
    fontWeight: "500",
  },
  countdownWrap: {
    alignItems: "flex-end",
    gap: 4,
  },
  countdownWrapMobile: {
    alignItems: "stretch",
    width: "100%",
    gap: 5,
  },
  countdownLead: {
    fontSize: 12,
    fontWeight: "500",
  },
  countdownPill: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
  },
  countdownPillMobile: {
    justifyContent: "space-evenly",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  countdownUnit: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 3,
  },
  countdownNum: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  countdownNumMobile: {
    fontSize: 15,
  },
  countdownLbl: {
    fontSize: 11.5,
    fontWeight: "500",
  },
  countdownSep: {
    fontSize: 13,
    fontWeight: "600",
    opacity: 0.45,
  },
  arcBox: {
    width: "100%",
    zIndex: 1,
  },
  horizonScale: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 6,
    marginTop: -4,
    zIndex: 2,
  },
  endpoint: {
    fontSize: 11.5,
    fontWeight: "500",
  },
});
