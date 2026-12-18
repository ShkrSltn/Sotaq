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

import { AppIcon, type IconName } from "@/components/app-icon";
import { FadeIn as ContentFade } from "@/components/screen-loader";
import { SotaqBrandIcon } from "@/components/sotaq-brand-icon";
import { useAuth } from "@/features/auth/auth-context";
import type { ControllableFeatureKey } from "@/features/auth/types";
import {
  type ActiveCinemaBannerState,
  fetchCinemaRoomPreview,
  readActiveCinemaBanner,
  saveActiveCinemaBanner,
} from "@/features/cinema/cinema-api";
import { StatHexTile } from "@/features/home/components/stat-hex-tile";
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

type HexSlot = {
  key: string;
  render: (w: number, h: number) => ReactNode;
};

export default function HomeScreen() {
  useLocale();

  const colors = useThemeColors();
  const { width: windowWidth } = useWindowDimensions();
  const { user, canAccess, orderedControllableKeys } = useAuth();

  const [containerWidth, setContainerWidth] = useState(0);
  const [activeCinema, setActiveCinema] =
  useState<ActiveCinemaBannerState | null>(null);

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

  useFocusEffect(
    useCallback(() => {
      setActiveCinema(readActiveCinemaBanner());
      const stored = readActiveCinemaBanner();
      if (!stored) {
        setActiveCinema(null);
        return;
      }
      let cancelled = false;
      fetchCinemaRoomPreview(stored.code, stored.inviteKey)
        .then((preview) => {
          if (cancelled) return;
          if (preview.onlineCount > 0) {
            setActiveCinema({
              code: preview.code,
              inviteKey: stored.inviteKey,
              title: preview.title,
            });
          } else {
            saveActiveCinemaBanner(null);
            setActiveCinema(null);
          }
        })
        .catch(() => {
          if (cancelled) return;
          saveActiveCinemaBanner(null);
          setActiveCinema(null);
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const todayDate = useMemo(() => new Date(), []);
  const greeting = getGreetingByHour(todayDate.getHours());
  const dateLabel = formatDateKeyRu(todayKey());

  const featureMap = useMemo(
    () => new Map(FEATURES.map((f) => [f.key, f])),
    [],
  );

  const effectiveW = containerWidth > 0 ? containerWidth : windowWidth;
  const isCompact = effectiveW < 640;

  const slots = useMemo<HexSlot[]>(() => {
    const orderSource =
      orderedControllableKeys.length > 0
        ? orderedControllableKeys
        : HEX_MODULE_ORDER;
    const visibleModules = orderSource.filter((key) => {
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

    const centerBrandSlot: HexSlot = {
      key: "__center_brand__",
      render: (w, h) => {
        const iconSize = w >= 195 ? 56 : w >= 162 ? 48 : 42;
        const brandSize = w >= 195 ? 16 : w >= 162 ? 14.5 : 13;
        return (
          <StatHexTile
            width={w}
            height={h}
            accentColor="#4F7262"
            colors={colors}
            isCenter
          >
            <View style={[styles.brandCenter, { gap: w >= 195 ? 12 : 9 }]}>
              <SotaqBrandIcon size={iconSize} />
              <Text
                style={[
                  styles.brandWordmark,
                  { color: colors.text, fontSize: brandSize },
                ]}
                numberOfLines={1}
              >
                SOTAQ
              </Text>
            </View>
          </StatHexTile>
        );
      },
    };

    const centerIdx = isCompact
      ? Math.floor(moduleSlots.length / 2)
      : Math.min(4, Math.floor(moduleSlots.length / 2));

    return [
      ...moduleSlots.slice(0, centerIdx),
      centerBrandSlot,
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
    orderedControllableKeys,
    featureMap,
    colors,
    isCompact,
  ]);

  // Symmetric honeycomb geometry (3-col staggered on desktop, 2-col on mobile)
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

          {/* Pure Honeycomb Navigation Cluster */}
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
  brandCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  brandWordmark: {
    fontFamily: DISPLAY_FONT,
    fontWeight: "700",
    letterSpacing: 3.2,
    textAlign: "center",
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
