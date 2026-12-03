import { type Href, router, useFocusEffect } from "expo-router";
import { type ReactNode, useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Line } from "react-native-svg";

import { AppIcon, type IconName } from "@/components/app-icon";
import {
  FadeIn as ContentFade,
  ScreenLoader,
} from "@/components/screen-loader";
import { useDatabase } from "@/db/provider";
import { useAuth } from "@/features/auth/auth-context";
import type { ControllableFeatureKey } from "@/features/auth/types";
import {
  type ActiveCinemaBannerState,
  readActiveCinemaBanner,
} from "@/features/cinema/cinema-api";
import { useFocus } from "@/features/focus/focus-context";
import { formatDurationCompact } from "@/features/focus/types";
import { StatHexTile } from "@/features/home/components/stat-hex-tile";
import {
  type HomeDashboardData,
  loadHomeDashboard,
} from "@/features/home/home-repository";
import { FEATURES } from "@/features/registry";
import { t, tStored, useLocale } from "@/i18n";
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

const HEX_MODULE_ORDER: readonly ControllableFeatureKey[] = [
  "calendar",
  "todos",
  "kanban",
  "habits",
  "focus",
  "notes",
  "language",
  "roadmap",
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
            { color: textColor, fontSize: size < 110 ? 15 : 19 },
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

function MiniPathGlyph({
  pct,
  color,
  mutedColor,
}: {
  pct: number;
  color: string;
  mutedColor: string;
}) {
  const s1 = pct >= 25;
  const s2 = pct >= 60;
  const s3 = pct >= 95;
  return (
    <Svg width={66} height={14}>
      <Line
        x1={7}
        y1={7}
        x2={33}
        y2={7}
        stroke={s1 ? color : mutedColor}
        strokeWidth={1.5}
      />
      <Line
        x1={33}
        y1={7}
        x2={59}
        y2={7}
        stroke={s2 ? color : mutedColor}
        strokeWidth={1.5}
      />
      <Circle cx={7} cy={7} r={3.2} fill={color} />
      <Circle
        cx={33}
        cy={7}
        r={3.2}
        fill={s2 ? color : "none"}
        stroke={s1 ? color : mutedColor}
        strokeWidth={1.5}
      />
      <Circle
        cx={59}
        cy={7}
        r={3.2}
        fill={s3 ? color : "none"}
        stroke={s3 ? color : mutedColor}
        strokeWidth={1.5}
      />
    </Svg>
  );
}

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
  const [data, setData] = useState<HomeDashboardData>(EMPTY_DASHBOARD);
  const [homeReady, setHomeReady] = useState(false);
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

  const refreshHome = useCallback(async () => {
    if (!userId) {
      setData(EMPTY_DASHBOARD);
      setHomeReady(true);
      return;
    }
    const next = await loadHomeDashboard(db, userId, {
      todos: canTodos,
      kanban: canKanban,
      habits: canHabits,
      notes: canNotes,
      language: canLanguage,
      calendar: canCalendar,
      roadmap: canRoadmap,
    });
    setData(next);
    setHomeReady(true);
  }, [
    db,
    userId,
    canTodos,
    canKanban,
    canHabits,
    canNotes,
    canLanguage,
    canCalendar,
    canRoadmap,
  ]);

  useFocusEffect(
    useCallback(() => {
      void refreshHome();
      focus.refreshStats();
      setActiveCinema(readActiveCinemaBanner());
    }, [refreshHome, focus]),
  );

  const todayDate = useMemo(() => new Date(), []);
  const greeting = getGreetingByHour(todayDate.getHours());
  const dateLabel = formatDateKeyRu(todayKey());
  const dayPadded = String(todayDate.getDate()).padStart(2, "0");

  const featureMap = useMemo(
    () => new Map(FEATURES.map((f) => [f.key, f])),
    [],
  );

  const doneHabits = data.habits.filter((h) => h.completedToday).length;
  const totalHabits = data.habits.length;
  const bestStreak = data.habits.reduce(
    (acc, h) => Math.max(acc, h.currentStreak),
    0,
  );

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
          const small = w < 180;
          let statText = "—";
          let subText = "";
          let visual: ReactNode = null;

          if (key === "calendar") {
            statText = dayPadded;
            const todayCnt = data.calendarSummary?.todayCount ?? 0;
            const weekCnt = data.calendarSummary?.upcomingWeekCount ?? 0;
            subText =
              todayCnt > 0
                ? t("Сегодня: {n}", { n: todayCnt })
                : t("Неделя: {n}", { n: weekCnt });
          } else if (key === "todos") {
            statText = `${data.totalActiveTodos}`;
            const pinnedCnt = data.pinnedQuickNotes ?? 0;
            subText =
              pinnedCnt > 0
                ? t('Закреплено: {n}', { n: pinnedCnt })
                : t('Заметок');
          } else if (key === 'kanban') {
            statText = `${data.kanbanSummary?.activeCardsCount ?? 0}`;
            subText = data.kanbanSummary?.activeBoardName
              ? tStored(data.kanbanSummary.activeBoardName)
              : t("Досок нет");
          } else if (key === "habits") {
            statText = `${doneHabits}/${totalHabits}`;
            subText =
              bestStreak > 0
                ? t("Серия {n}д", { n: bestStreak })
                : t("{n}% сегодня", { n: habitsPct });
            if (data.habits.length > 0) {
              visual = (
                <View style={styles.dotsRow}>
                  {data.habits.slice(0, 7).map((hb) => (
                    <View
                      key={hb.id}
                      style={[
                        styles.miniDot,
                        {
                          backgroundColor: hb.completedToday
                            ? hb.color || accent
                            : colors.surfaceSubtle,
                          borderColor: hb.completedToday
                            ? hb.color || accent
                            : colors.line,
                        },
                      ]}
                    />
                  ))}
                </View>
              );
            }
          } else if (key === "focus") {
            statText = formatDurationCompact(focus.stats.todayMinutes);
            subText = focus.isRunning
              ? t("Сессия идёт")
              : t("Цель {n}м", { n: focusGoalMin });
          } else if (key === "notes") {
            statText = `${data.totalNotesCount}`;
            subText = data.recentNotes[0]?.title
              ? tStored(data.recentNotes[0].title)
              : t("Страниц");
          } else if (key === "language") {
            const lang = data.languageSummary;
            statText = lang ? `${lang.totalWords}` : "0";
            subText = lang
              ? `${lang.languageCode ? `${lang.languageCode.toUpperCase()} · ` : ""}${t("повтор {n}", { n: lang.dueReviewCount })}`
              : t("Словарь");
          } else if (key === "roadmap") {
            const rm = data.roadmapSummary;
            statText = rm?.activeTitle ? `${rm.progressPct}%` : "—";
            subText = rm?.activeTitle ?? t("Цели");
            if (rm?.activeTitle) {
              visual = (
                <MiniPathGlyph
                  pct={rm.progressPct}
                  color={accent}
                  mutedColor={colors.line}
                />
              );
            }
          }

          return (
            <StatHexTile
              width={w}
              height={h}
              accentColor={accent}
              colors={colors}
              onPress={() => router.push(route)}
            >
              {/* Top: Module Title */}
              <Text
                style={[
                  styles.hexTitle,
                  small ? styles.hexTitleSmall : null,
                  { color: colors.muted },
                ]}
                numberOfLines={1}
              >
                {title}
              </Text>

              {/* Center: Oversized Clean Module Icon */}
              <View style={styles.hexCenter}>
                <AppIcon
                  name={icon}
                  size={small ? 36 : 48}
                  strokeWidth={1.65}
                  color={accent}
                />
                {visual}
              </View>

              {/* Bottom: Stat Value + Context */}
              <View style={styles.hexBottom}>
                <Text
                  style={[
                    styles.hexStat,
                    small ? styles.hexStatSmall : null,
                    { color: colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {statText}
                </Text>
                <Text
                  style={[styles.hexSub, { color: colors.muted }]}
                  numberOfLines={1}
                >
                  {subText}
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
    featureMap,
    colors,
    dayPadded,
    data,
    doneHabits,
    totalHabits,
    bestStreak,
    habitsPct,
    focus,
    focusGoalMin,
    tasksPct,
    focusPct,
    overallPct,
    isCompact,
  ]);

  if (!homeReady) {
    return <ScreenLoader />;
  }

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
          {/* Minimal Swiss Eyebrow Header */}
          <View style={styles.topHeader}>
            <Text style={[styles.eyebrow, { color: colors.muted }]}>
              {dateLabel.toUpperCase()}
            </Text>
            <Text style={[styles.greeting, { color: colors.text }]}>
              {greeting}
              {user?.displayName ? `, ${user.displayName}` : ""}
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
              <AppIcon
                name="cinema"
                size={15}
                color={colors.modules.cinema}
              />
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
    gap: 4,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 2,
  },
  greeting: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  stage: {
    position: "relative",
  },
  cell: {
    position: "absolute",
  },
  hexCenter: {
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  hexStat: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.5,
    fontVariant: ["tabular-nums"],
  },
  hexStatSmall: {
    fontSize: 16,
    letterSpacing: -0.3,
  },
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    borderWidth: 1,
  },
  hexBottom: {
    alignItems: "center",
    gap: 2,
    width: "100%",
  },
  hexTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    letterSpacing: -0.1,
    textAlign: "center",
  },
  hexTitleSmall: {
    fontSize: 11,
  },
  hexSub: {
    fontSize: 10.5,
    fontWeight: "500",
    textAlign: "center",
  },
  centerLabel: {
    fontSize: 9.5,
    fontWeight: "700",
    letterSpacing: 2,
  },
  ringsCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  ringsPct: {
    fontWeight: "700",
    letterSpacing: -0.6,
    fontVariant: ["tabular-nums"],
  },
  ringsSub: {
    fontSize: 8.5,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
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
