import { type Href, router, useFocusEffect } from "expo-router";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import {
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";

import { AppIcon, type IconName } from "@/components/app-icon";
import { FadeIn as ContentFade } from "@/components/screen-loader";
import { useDatabase } from "@/db/provider";
import { useAuth } from "@/features/auth/auth-context";
import type { ControllableFeatureKey } from "@/features/auth/types";
import {
    type ActiveCinemaBannerState,
    readActiveCinemaBanner,
} from "@/features/cinema/cinema-api";
import { useFocus } from "@/features/focus/focus-context";
import { StatHexTile } from "@/features/home/components/stat-hex-tile";
import {
    type HomeDashboardData,
    loadHomeDashboard,
} from "@/features/home/home-repository";
import { FEATURES } from "@/features/registry";
import { t, useLocale } from "@/i18n";
import { useThemeColors, withAlpha } from "@/theme/colors";
import { formatDateKeyRu, todayKey } from "@/utils/date-key";

function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return t("Доброе утро");
  if (hour >= 12 && hour < 18) return t("Добрый день");
  if (hour >= 18 && hour < 23) return t("Добрый вечер");
  return t("Доброй ночи");
}

const EMPTY_DASHBOARD: HomeDashboardData = {
  planItems: [],
  completedTodayItems: [],
  overdueCount: 0,
  todayCompletedTasks: 0,
  todayTotalTasks: 0,
  defaultTodoListId: null,
  totalActiveTodos: 0,
  nextTodoItem: null,
  kanbanSummary: null,
  calendarSummary: null,
  habits: [],
  recentNotes: [],
  totalNotesCount: 0,
  languageSummary: null,
  roadmapSummary: null,
};

const DISPLAY_FONT = Platform.select({
  web: '"Unbounded", "Onest", -apple-system, BlinkMacSystemFont, sans-serif',
  ios: "Avenir Next",
  default: "sans-serif-medium",
});

const UI_FONT = Platform.select({
  web: '"Onest", -apple-system, BlinkMacSystemFont, sans-serif',
  ios: "Avenir Next",
  default: "sans-serif-medium",
});

const HEX_MODULE_ORDER: readonly ControllableFeatureKey[] = [
  "calendar",
  "todos",
  "kanban",
  "habits",
  "focus",
  "notes",
  "language",
  "roadmap",
  "goals",
  "cinema",
];

function CenterRings({
  size,
  tasksPct,
  habitsPct,
  focusPct,
  overallPct,
  tasksColor,
  habitsColor,
  focusColor,
  trackColor,
  textColor,
  mutedColor,
}: {
  size: number;
  tasksPct: number;
  habitsPct: number;
  focusPct: number;
  overallPct: number;
  tasksColor: string;
  habitsColor: string;
  focusColor: string;
  trackColor: string;
  textColor: string;
  mutedColor: string;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const strokeW = size < 110 ? 4.5 : 5.5;
  const gap = strokeW + 3.5;
  const outerR = size / 2 - strokeW;

  const rings = [
    { r: outerR, pct: tasksPct, color: tasksColor },
    { r: outerR - gap, pct: habitsPct, color: habitsColor },
    { r: outerR - gap * 2, pct: focusPct, color: focusColor },
  ];

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg width={size} height={size}>
        {rings.map((ring) => (
          <Circle
            key={`bg-${ring.r}`}
            cx={cx}
            cy={cy}
            r={ring.r}
            stroke={trackColor}
            strokeWidth={strokeW}
            fill="none"
          />
        ))}
        {rings.map((ring) => {
          const c = 2 * Math.PI * ring.r;
          const clamped = Math.max(0, Math.min(100, ring.pct));
          if (clamped <= 0) return null;
          return (
            <Circle
              key={`fg-${ring.r}`}
              cx={cx}
              cy={cy}
              r={ring.r}
              stroke={ring.color}
              strokeWidth={strokeW}
              strokeLinecap="round"
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={c * (1 - clamped / 100)}
              fill="none"
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          );
        })}
      </Svg>
      <View style={styles.ringsCenter} pointerEvents="none">
        <Text
          style={[
            styles.ringsPct,
            { color: textColor, fontSize: size < 110 ? 17 : 22 },
          ]}
        >
          {overallPct}%
        </Text>
        <Text style={[styles.ringsSub, { color: mutedColor }]}>
          {t("день")}
        </Text>
      </View>
    </View>
  );
}

const cachedHomeByUser = new Map<string, HomeDashboardData>();

type HexSlot = {
  key: string;
  render: (w: number, h: number) => ReactNode;
};

export default function HomeScreen() {
  useLocale();

  const db = useDatabase();
  const colors = useThemeColors();
  const { width: windowWidth } = useWindowDimensions();
  const { user, canAccess } = useAuth();
  const focus = useFocus();

  const userId = user?.id ?? "";
  const [data, setData] = useState<HomeDashboardData>(
    () =>
      (userId ? cachedHomeByUser.get(userId) : undefined) ?? EMPTY_DASHBOARD,
  );
  const [containerWidth, setContainerWidth] = useState(0);
  const [activeCinema, setActiveCinema] =
    useState<ActiveCinemaBannerState | null>(() => readActiveCinemaBanner());

  const canTodos = canAccess("todos");
  const canKanban = canAccess("kanban");
  const canHabits = canAccess("habits");
  const canFocus = canAccess("focus");
  const canNotes = canAccess("notes");
  const canLanguage = canAccess("language");
  const canCalendar = canAccess("calendar");
  const canRoadmap = canAccess("roadmap");
  const canGoals = canAccess("goals");
  const canCinema = canAccess("cinema");

  const refreshHome = useCallback(async () => {
    if (!userId) {
      setData(EMPTY_DASHBOARD);
      return;
    }
    try {
      const next = await loadHomeDashboard(db, userId, {
        todos: false,
        kanban: canKanban,
        habits: canHabits,
        notes: false,
        language: false,
        calendar: false,
        roadmap: false,
      });
      cachedHomeByUser.set(userId, next);
      setData(next);
    } catch {
      // Keep cached/fallback ring state without blocking navigation
    }
  }, [db, userId, canKanban, canHabits]);

  const refreshFocusStats = focus.refreshStats;

  useFocusEffect(
    useCallback(() => {
      void refreshHome();
      refreshFocusStats();
      setActiveCinema(readActiveCinemaBanner());
    }, [refreshHome, refreshFocusStats]),
  );

  const todayDate = useMemo(() => new Date(), []);
  const greeting = getGreetingByHour(todayDate.getHours());
  const dateLabel = formatDateKeyRu(todayKey());

  const featureMap = useMemo(
    () => new Map(FEATURES.map((f) => [f.key, f])),
    [],
  );

  const doneHabits = data.habits.filter((h) => h.completedToday).length;
  const totalHabits = data.habits.length;

  const tasksPct =
    data.todayTotalTasks > 0
      ? Math.round((data.todayCompletedTasks / data.todayTotalTasks) * 100)
      : 0;
  const habitsPct =
    totalHabits > 0 ? Math.round((doneHabits / totalHabits) * 100) : 0;
  const focusGoalMin = Math.max(1, focus.settings.dailyGoalMinutes || 100);
  const focusPct = Math.min(
    100,
    Math.round((focus.stats.todayMinutes / focusGoalMin) * 100),
  );

  const ringInputs = [
    canKanban && data.todayTotalTasks > 0 ? tasksPct : null,
    canHabits && totalHabits > 0 ? habitsPct : null,
    canFocus ? focusPct : null,
  ].filter((v): v is number => v !== null);
  const overallPct =
    ringInputs.length > 0
      ? Math.round(ringInputs.reduce((a, b) => a + b, 0) / ringInputs.length)
      : 0;

  const effectiveW = containerWidth > 0 ? containerWidth : windowWidth;
  const isCompact = effectiveW < 640;

  const slots = useMemo<HexSlot[]>(() => {
    const visibleModules = HEX_MODULE_ORDER.filter((key) => {
      if (key === "calendar") return canCalendar;
      if (key === "todos") return canTodos;
      if (key === "kanban") return canKanban;
      if (key === "habits") return canHabits;
      if (key === "focus") return canFocus;
      if (key === "notes") return canNotes;
      if (key === "language") return canLanguage;
      if (key === "roadmap") return canRoadmap;
      if (key === "goals") return canGoals;
      if (key === "cinema") return canCinema;
      return false;
    });

    const moduleSlots: HexSlot[] = visibleModules.map((key) => {
      const def = featureMap.get(key);
      const accent = colors.modules[key];
      const icon: IconName = def?.icon ?? "home";
      const title = t(def?.shortTitle ?? def?.title ?? key);
      const route = def?.route ?? ("/" as Href);

      return {
        key,
        render: (w, h) => {
          const iconSize = w >= 195 ? 52 : w >= 162 ? 44 : 38;
          const titleSize = w >= 195 ? 17 : w >= 162 ? 15.5 : 14;
          return (
            <StatHexTile
              width={w}
              height={h}
              accentColor={accent}
              colors={colors}
              onPress={() => router.push(route)}
            >
              <View style={[styles.hexContent, { gap: w >= 195 ? 14 : 10 }]}>
                <AppIcon
                  name={icon}
                  size={iconSize}
                  strokeWidth={1.7}
                  color={accent}
                />
                <Text
                  style={[
                    styles.hexTitle,
                    { color: colors.text, fontSize: titleSize },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                >
                  {title}
                </Text>
              </View>
            </StatHexTile>
          );
        },
      };
    });

    const centerRingsSlot: HexSlot = {
      key: "__center_pulse__",
      render: (w, h) => {
        const ringSize = Math.round(Math.min(w, h) * 0.56);
        return (
          <StatHexTile
            width={w}
            height={h}
            accentColor={colors.text}
            colors={colors}
            isCenter
          >
            <Text style={[styles.centerLabel, { color: colors.muted }]}>
              SOTAQ
            </Text>
            <CenterRings
              size={ringSize}
              tasksPct={tasksPct}
              habitsPct={habitsPct}
              focusPct={focusPct}
              overallPct={overallPct}
              tasksColor={colors.modules.todos}
              habitsColor={colors.modules.habits}
              focusColor={colors.modules.focus}
              trackColor={colors.surface}
              textColor={colors.text}
              mutedColor={colors.muted}
            />
            <View style={styles.centerLegendDots}>
              <View
                style={[
                  styles.tinyDot,
                  { backgroundColor: colors.modules.todos },
                ]}
              />
              <View
                style={[
                  styles.tinyDot,
                  { backgroundColor: colors.modules.habits },
                ]}
              />
              <View
                style={[
                  styles.tinyDot,
                  { backgroundColor: colors.modules.focus },
                ]}
              />
            </View>
          </StatHexTile>
        );
      },
    };

    if (isCompact) {
      return [centerRingsSlot, ...moduleSlots];
    }
    const centerIdx = Math.min(4, Math.floor(moduleSlots.length / 2));
    return [
      ...moduleSlots.slice(0, centerIdx),
      centerRingsSlot,
      ...moduleSlots.slice(centerIdx),
    ];
  }, [
    canCalendar,
    canTodos,
    canKanban,
    canHabits,
    canFocus,
    canNotes,
    canLanguage,
    canRoadmap,
    canGoals,
    canCinema,
    featureMap,
    colors,
    habitsPct,
    tasksPct,
    focusPct,
    overallPct,
    isCompact,
  ]);

  // Exact symmetric honeycomb geometry (3x3 staggered on desktop, 2-col on mobile)
  const cols = isCompact ? 2 : 3;
  const gap = isCompact ? 10 : 14;
  const usableW = Math.max(300, effectiveW - (isCompact ? 24 : 56));
  const maxHexW = isCompact ? 168 : 216;
  const hexW = Math.max(
    140,
    Math.min(maxHexW, Math.floor((usableW - gap * cols) / (cols + 0.5))),
  );
  const hexH = Math.round(hexW * 1.135);
  const stepX = hexW + gap;
  const stepY = Math.round(hexH * 0.75 + gap * 0.866);

  const totalRows = Math.ceil(slots.length / cols);
  const hasOffsetRow = totalRows > 1;
  const usedCols = Math.min(slots.length, cols);
  const stageW =
    usedCols * hexW +
    Math.max(0, usedCols - 1) * gap +
    (hasOffsetRow ? stepX / 2 : 0);
  const stageH = totalRows > 0 ? (totalRows - 1) * stepY + hexH : 0;

  return (
    <ContentFade>
      <View
        style={[styles.screen, { backgroundColor: colors.background }]}
        onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topHeader}>
            <Text
              style={[
                styles.greeting,
                {
                  color: colors.text,
                  fontSize:
                    effectiveW >= 900
                      ? 34
                      : effectiveW >= 640
                        ? 28
                        : effectiveW >= 390
                          ? 23
                          : 20,
                  lineHeight:
                    effectiveW >= 900
                      ? 42
                      : effectiveW >= 640
                        ? 35
                        : effectiveW >= 390
                          ? 30
                          : 26,
                },
              ]}
            >
              {greeting}
              {user?.displayName ? `, ${user.displayName}` : ""}
            </Text>
            <Text
              style={[
                styles.dateSubtitle,
                {
                  color: colors.muted,
                  fontSize: isCompact ? 14 : 15.5,
                },
              ]}
            >
              {dateLabel}
            </Text>
          </View>

          {activeCinema && canAccess("cinema") ? (
            <Pressable
              onPress={() => {
                const qs = activeCinema.inviteKey
                  ? `?k=${encodeURIComponent(activeCinema.inviteKey)}`
                  : "";
                router.push(
                  `/watch/${encodeURIComponent(activeCinema.code)}${qs}` as Href,
                );
              }}
              style={[
                styles.cinemaLivePill,
                {
                  backgroundColor: withAlpha(colors.modules.cinema, 0.12),
                  borderColor: withAlpha(colors.modules.cinema, 0.35),
                },
              ]}
            >
              <AppIcon name="cinema" size={15} color={colors.modules.cinema} />
              <Text
                style={[styles.cinemaLiveText, { color: colors.text }]}
                numberOfLines={1}
              >
                {t("Кинозал активен: «{title}» → Вернуться", {
                  title: activeCinema.title,
                })}
              </Text>
            </Pressable>
          ) : null}

          {/* Pure Designer Honeycomb Navigation Cluster */}
          <View style={[styles.stage, { width: stageW, height: stageH }]}>
            {slots.map((slot, idx) => {
              const row = Math.floor(idx / cols);
              const col = idx % cols;
              const isOffsetRow = row % 2 === 1;
              const x = col * stepX + (isOffsetRow ? stepX / 2 : 0);
              const y = row * stepY;

              return (
                <View
                  key={slot.key}
                  style={[
                    styles.cell,
                    { left: x, top: y, width: hexW, height: hexH },
                  ]}
                >
                  {slot.render(hexW, hexH)}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </ContentFade>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 26,
    paddingHorizontal: 14,
    gap: 22,
  },
  topHeader: {
    alignItems: "center",
    gap: 5,
  },
  dateSubtitle: {
    fontFamily: UI_FONT,
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
  },
  greeting: {
    fontFamily: DISPLAY_FONT,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -0.8,
    textAlign: "center",
  },
  stage: {
    position: "relative",
  },
  cell: {
    position: "absolute",
  },
  hexContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    width: "100%",
  },
  hexTitle: {
    fontFamily: UI_FONT,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
    textAlign: "center",
  },
  centerLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 2.2,
  },
  ringsCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ringsPct: {
    fontFamily: UI_FONT,
    fontWeight: "800",
    letterSpacing: -0.6,
    fontVariant: ["tabular-nums"],
  },
  ringsSub: {
    fontFamily: UI_FONT,
    fontSize: 9.5,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  centerLegendDots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tinyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  cinemaLivePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 8,
    maxWidth: 420,
  },
  cinemaLiveText: {
    fontSize: 12.5,
    fontWeight: "600",
    flexShrink: 1,
  },
});
