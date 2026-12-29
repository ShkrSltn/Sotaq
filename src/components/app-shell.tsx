import { router, usePathname } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingScreen, useKeyboardState } from '@/components/keyboard-context';
import { MobileSectionsSheet } from '@/components/mobile-sections-sheet';
import { RipplePressable } from '@/components/ripple-pressable';
import { SotaqBrandIcon } from '@/components/sotaq-brand-icon';
import { type WebDomDragEvent, WebDragBox } from '@/components/web-drag-box';
import { WorkspacePagesModal } from '@/components/workspace-pages-modal';
import { useAuth } from '@/features/auth/auth-context';
import {
  CONTROLLABLE_FEATURE_KEYS,
  type ControllableFeatureKey,
} from '@/features/auth/types';
import { FocusHeaderActions } from '@/features/focus/components/focus-header-actions';
import {
  FocusAbandonGuardModal,
  FocusMobileTrigger,
  FocusSidebarWidget,
} from '@/features/focus/components/focus-widget';
import { QuietFade } from '@/features/focus/components/quiet-fade';
import { useFocusQuietBlock, wakeFocusQuiet } from '@/features/focus/focus-quiet';
import {
  type FeatureDefinition,
  findFeatureByPathname,
  getActiveFeatures,
  getPlannedFeatures,
} from '@/features/registry';
import { useThemeColors, useViewport } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

const MAX_MOBILE_BAR_ITEMS = 5;
const SIDEBAR_COLLAPSED_STORAGE_KEY = 'sotaq_sidebar_collapsed';

function readInitialSidebarCollapsed(): boolean {

  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function AppShell({ children }: { children: ReactNode }) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardState();
  const pathname = usePathname();
  const { status, user, canAccess, orderedControllableKeys, reorderMyPage, logout } = useAuth();
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [pagesModalOpen, setPagesModalOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [draggingNavKey, setDraggingNavKey] = useState<ControllableFeatureKey | null>(null);
  const [hoveredNavKey, setHoveredNavKey] = useState<string | null>(null);
  const [navDropTarget, setNavDropTarget] = useState<{
    key: ControllableFeatureKey;
    position: 'before' | 'after';
  } | null>(null);

  useFocusQuietBlock(sectionsOpen || pagesModalOpen);

  const controllableSet = new Set<string>(CONTROLLABLE_FEATURE_KEYS);

  function handleNavDragOver(targetKey: ControllableFeatureKey, event: WebDomDragEvent) {
    if (!draggingNavKey || draggingNavKey === targetKey) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    const targetEl = event.currentTarget as HTMLElement | null;
    let position: 'before' | 'after' = 'before';
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const rect = targetEl.getBoundingClientRect();
      position = event.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
    }
    setNavDropTarget((prev) =>
      prev && prev.key === targetKey && prev.position === position
        ? prev
        : { key: targetKey, position },
    );
  }

  function handleNavDrop(targetKey: ControllableFeatureKey, event: WebDomDragEvent) {
    event.preventDefault();
    if (!draggingNavKey || draggingNavKey === targetKey) {
      setDraggingNavKey(null);
      setNavDropTarget(null);
      return;
    }
    const pos =
      navDropTarget && navDropTarget.key === targetKey ? navDropTarget.position : 'before';
    const dragged = draggingNavKey;
    setDraggingNavKey(null);
    setNavDropTarget(null);
    void reorderMyPage(dragged, targetKey, pos);
  }

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, next ? '1' : '0');
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
  }

  const isFullBleedWatchRoom = pathname === '/watch' || pathname.startsWith('/watch/');

  if (status !== 'authenticated' || !user || isFullBleedWatchRoom) {
    return (
      <KeyboardAvoidingScreen
        style={[styles.authContainer, { backgroundColor: colors.background }]}>
        {children}
      </KeyboardAvoidingScreen>
    );
  }

  const orderIndex = new Map<string, number>();
  orderIndex.set('home', -1);
  orderedControllableKeys.forEach((key, idx) => orderIndex.set(key, idx));
  orderIndex.set('admin', 999);

  const activeFeatures = getActiveFeatures()
    .filter((item) => canAccess(item.key))
    .sort((a, b) => (orderIndex.get(a.key) ?? 500) - (orderIndex.get(b.key) ?? 500));
  const plannedFeatures = getPlannedFeatures().filter((item) => canAccess(item.key));
  const currentFeature = findFeatureByPathname(pathname);

  const mobileBarCandidates = activeFeatures.filter((item) => item.showInMobileBar !== false);
  const visibleMobileTabs = mobileBarCandidates.slice(0, MAX_MOBILE_BAR_ITEMS - 1);
  const isSectionsActive = !visibleMobileTabs.some((item) => isActiveRoute(item));

  function isActiveRoute(feature: FeatureDefinition): boolean {
    if (!feature.route || typeof feature.route !== 'string') {
      return false;
    }
    if (feature.route === '/') {
      return pathname === '/';
    }
    return pathname === feature.route || pathname.startsWith(`${feature.route}/`);
  }

  function navigateTo(feature: FeatureDefinition) {
    if (!feature.route) {
      return;
    }
    router.navigate(feature.route);
  }

  /** A section always opens right above Home, so Back always leads Home, not through every visit. */
  function openMobileSection(feature: FeatureDefinition) {
    setSectionsOpen(false);
    if (!feature.route) {
      return;
    }
    // A section may have pushed screens of its own: drop them all, not only the top one
    if (pathname !== '/' && !isActiveRoute(feature)) {
      router.dismissTo('/');
    }
    if (feature.route !== '/') {
      router.navigate(feature.route);
    }
  }

  if (isDesktop) {
    return (
      <View
        style={[
          styles.desktopRoot,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}>
        <QuietFade
          style={[
            styles.sidebar,
            sidebarCollapsed ? styles.sidebarCollapsed : null,
            { backgroundColor: colors.background, borderRightColor: colors.line },
          ]}>
          <View
            style={[
              styles.brandBlock,
              sidebarCollapsed ? styles.brandBlockCollapsed : null,
            ]}>
            {!sidebarCollapsed ? (
              <View style={styles.brandTextWrap}>
                <SotaqBrandIcon size={24} />
                <Text style={[styles.brandTitle, { color: colors.text }]} numberOfLines={1}>
                  Sotaq
                </Text>
              </View>
            ) : null}

            <RipplePressable
              accessibilityLabel={sidebarCollapsed ? t('Развернуть меню') : t('Свернуть меню')}
              onPress={toggleSidebarCollapsed}
              style={styles.collapseBtn}>
              <AppIcon
                name={sidebarCollapsed ? 'chevronRight' : 'sidebar'}
                size="sm"
                color={colors.muted}
              />
            </RipplePressable>
          </View>

          <ScrollView
            style={styles.sidebarScroll}
            contentContainerStyle={[
              styles.sidebarContent,
              sidebarCollapsed ? styles.sidebarContentCollapsed : null,
            ]}>
            {!sidebarCollapsed ? (
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionCaption, { color: colors.muted }]}>{t('Разделы')}</Text>
                <RipplePressable
                  accessibilityLabel={t('Настроить страницы')}
                  onPress={() => setPagesModalOpen(true)}
                  style={styles.customizePagesBtn}>
                  <AppIcon name="filter" size={12} color={colors.muted} />
                </RipplePressable>
              </View>
            ) : null}

            {activeFeatures.map((feature) => {
              const active = isActiveRoute(feature);
              const isReorderable = controllableSet.has(feature.key);
              const featureControllableKey = isReorderable
                ? (feature.key as ControllableFeatureKey)
                : null;
              const isBeingDragged =
                featureControllableKey !== null && draggingNavKey === featureControllableKey;
              const showDropBefore =
                featureControllableKey !== null &&
                navDropTarget?.key === featureControllableKey &&
                navDropTarget.position === 'before';
              const showDropAfter =
                featureControllableKey !== null &&
                navDropTarget?.key === featureControllableKey &&
                navDropTarget.position === 'after';
              const isHovered = hoveredNavKey === feature.key;

              const rowContent = (
                <RipplePressable
                  accessibilityLabel={t(feature.title)}
                  onPress={() => navigateTo(feature)}
                  style={StyleSheet.flatten([
                    sidebarCollapsed ? styles.navItemCollapsed : styles.navItem,
                    { backgroundColor: active ? colors.surfaceActive : 'transparent' },
                  ])}>
                  <AppIcon
                    name={feature.icon}
                    size={17}
                    color={active ? colors.accent : colors.muted}
                  />
                  {!sidebarCollapsed ? (
                    <>
                      <Text
                        style={[
                          styles.navLabel,
                          { color: active ? colors.text : colors.muted },
                        ]}
                        numberOfLines={1}>
                        {t(feature.title)}
                      </Text>
                      {isReorderable && Platform.OS === 'web' && (isHovered || isBeingDragged) ? (
                        <View style={styles.navGripWrap} pointerEvents="none">
                          <AppIcon name="grip" size={12} color={colors.muted} />
                        </View>
                      ) : null}
                    </>
                  ) : null}
                </RipplePressable>
              );

              if (!featureControllableKey) {
                return <View key={feature.key}>{rowContent}</View>;
              }

              return (
                <WebDragBox
                  key={feature.key}
                  draggable
                  style={[
                    styles.navDragWrap,
                    isBeingDragged ? styles.navDragging : null,
                  ]}
                  onPointerEnter={() => setHoveredNavKey(feature.key)}
                  onPointerLeave={() =>
                    setHoveredNavKey((curr) => (curr === feature.key ? null : curr))
                  }
                  onDragStart={(e) => {
                    if (e.dataTransfer) {
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', featureControllableKey);
                    }
                    setDraggingNavKey(featureControllableKey);
                  }}
                  onDragOver={(e) => handleNavDragOver(featureControllableKey, e)}
                  onDragLeave={() => {
                    setNavDropTarget((prev) =>
                      prev?.key === featureControllableKey ? null : prev,
                    );
                  }}
                  onDrop={(e) => handleNavDrop(featureControllableKey, e)}
                  onDragEnd={() => {
                    setDraggingNavKey(null);
                    setNavDropTarget(null);
                  }}>
                  {showDropBefore ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.navDropLine,
                        styles.navDropLineTop,
                        { backgroundColor: colors.dropIndicator },
                      ]}
                    />
                  ) : null}
                  {rowContent}
                  {showDropAfter ? (
                    <View
                      pointerEvents="none"
                      style={[
                        styles.navDropLine,
                        styles.navDropLineBottom,
                        { backgroundColor: colors.dropIndicator },
                      ]}
                    />
                  ) : null}
                </WebDragBox>
              );
            })}

            {sidebarCollapsed ? (
              <RipplePressable
                accessibilityLabel={t('Настроить страницы')}
                onPress={() => setPagesModalOpen(true)}
                style={StyleSheet.flatten([
                  styles.navItemCollapsed,
                  styles.collapsedCustomizeBtn,
                  { borderTopColor: colors.line },
                ])}>
                <AppIcon name="filter" size="sm" color={colors.muted} />
              </RipplePressable>
            ) : null}

            {!sidebarCollapsed && plannedFeatures.length > 0 ? (
              <>
                <Text style={[styles.sectionCaption, styles.sectionSpacer, { color: colors.muted }]}>{t('В плане')}</Text>
                {plannedFeatures.map((feature) => (
                  <View key={feature.key} style={[styles.navItem, styles.navItemDisabled]}>
                    <AppIcon name={feature.icon} size="md" color={colors.muted} />
                    <Text style={[styles.navLabel, { color: colors.muted }]} numberOfLines={1}>
                      {t(feature.title)}
                    </Text>
                    {feature.stageLabel ? (
                      <Text style={[styles.stagePill, { color: colors.muted }]}>
                        {t(feature.stageLabel)}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </>
            ) : null}
          </ScrollView>

          {canAccess('focus') ? (
            sidebarCollapsed ? (
              <View style={[styles.collapsedFocusWrap, { borderTopColor: colors.line }]}>
                <RipplePressable
                  accessibilityLabel={t('Открыть Фокус')}
                  onPress={() => router.navigate('/focus' as never)}
                  style={StyleSheet.flatten([
                    styles.navItemCollapsed,
                    {
                      backgroundColor:
                        pathname === '/focus' ? colors.surfaceActive : 'transparent',
                    },
                  ])}>
                  <AppIcon
                    name="timer"
                    size="md"
                    color={pathname === '/focus' ? colors.accent : colors.muted}
                  />
                </RipplePressable>
              </View>
            ) : (
              <FocusSidebarWidget />
            )
          ) : null}

          <View
            style={[
              styles.sidebarFooter,
              sidebarCollapsed ? styles.sidebarFooterCollapsed : null,
              { borderTopColor: colors.line },
            ]}>
            {sidebarCollapsed ? (
              <RipplePressable
                accessibilityLabel={t('Выйти из аккаунта')}
                onPress={logout}
                style={styles.logoutBtn}>
                <AppIcon name="logout" size="sm" color={colors.muted} />
              </RipplePressable>
            ) : (
              <View style={styles.profileRow}>
                <View style={styles.profileInfo}>
                  <View style={styles.profileNameRow}>
                    <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                      {user.displayName}
                    </Text>
                  </View>
                  <Text style={[styles.profileHandle, { color: colors.muted }]} numberOfLines={1}>
                    @{user.username}
                  </Text>
                </View>

                <RipplePressable
                  accessibilityLabel={t('Выйти из аккаунта')}
                  onPress={logout}
                  style={styles.logoutBtn}>
                  <AppIcon name="logout" size="sm" color={colors.muted} />
                </RipplePressable>
              </View>
            )}
          </View>
        </QuietFade>

        <View style={styles.desktopMain}>{children}</View>
        <FocusAbandonGuardModal />
        <WorkspacePagesModal visible={pagesModalOpen} onClose={() => setPagesModalOpen(false)} />
      </View>
    );
  }

  const applyMobileKeyboardPadding = Platform.OS !== 'android' && keyboard.height > 0;

  return (
    <View
      onTouchEnd={Platform.OS === 'web' ? undefined : wakeFocusQuiet}
      style={[
        styles.mobileRoot,
        { backgroundColor: colors.background },
        applyMobileKeyboardPadding ? { paddingBottom: keyboard.height } : null,
      ]}>
      <QuietFade
        style={[
          styles.mobileHeader,
          {
            backgroundColor: colors.background,
            paddingTop: Math.max(insets.top, 4),
          },
        ]}>
        <View style={styles.mobileHeaderLeft}>
          <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={t('Разделы')}
            onPress={() => setSectionsOpen(true)}
            style={styles.mobileSwitcher}>
            {currentFeature && currentFeature.key !== 'home' ? (
              <AppIcon name={currentFeature.icon} size={21} color={colors.accent} />
            ) : (
              <SotaqBrandIcon size={24} />
            )}
            <Text style={[styles.mobileBrand, { color: colors.text }]} numberOfLines={1}>
              {currentFeature && currentFeature.key !== 'home' ? t(currentFeature.title) : 'Sotaq'}
            </Text>
            <AppIcon name="chevronDown" size={16} color={colors.muted} />
          </RipplePressable>
        </View>

        <View style={styles.mobileHeaderRight}>
          {currentFeature?.key === 'focus' ? (
            <FocusHeaderActions />
          ) : canAccess('focus') ? (
            <FocusMobileTrigger />
          ) : null}
        </View>
      </QuietFade>

      <View style={styles.mobileContent}>{children}</View>

      {!keyboard.isVisible ? (
        <QuietFade
          style={[
            styles.mobileTabBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 6),
            },
          ]}>
        {visibleMobileTabs.map((feature) => {
          const active = isActiveRoute(feature);
          return (
            <RipplePressable
              key={feature.key}
              disableHover
              accessibilityLabel={t(feature.title)}
              accessibilityState={{ selected: active }}
              onPress={() => openMobileSection(feature)}
              style={styles.mobileTab}>
              <AppIcon
                name={feature.icon}
                size={21}
                color={active ? colors.accent : colors.muted}
              />
              <Text
                style={[styles.mobileTabLabel, { color: active ? colors.accent : colors.muted }]}
                numberOfLines={1}>
                {t(feature.shortTitle)}
              </Text>
            </RipplePressable>
          );
        })}

        <RipplePressable
          disableHover
          accessibilityLabel={t('Все разделы')}
          onPress={() => setSectionsOpen(true)}
          style={styles.mobileTab}>
          <AppIcon name="grid" size={21} color={isSectionsActive ? colors.accent : colors.muted} />
          <Text
            style={[styles.mobileTabLabel, { color: isSectionsActive ? colors.accent : colors.muted }]}
            numberOfLines={1}>
            {t('Разделы')}
          </Text>
        </RipplePressable>
      </QuietFade>
      ) : null}

      <MobileSectionsSheet
        visible={sectionsOpen}
        features={activeFeatures}
        currentKey={currentFeature?.key}
        user={user}
        onSelect={openMobileSection}
        onCustomize={() => {
          setSectionsOpen(false);
          setPagesModalOpen(true);
        }}
        onLogout={() => {
          setSectionsOpen(false);
          void logout();
        }}
        onClose={() => setSectionsOpen(false)}
      />
      <FocusAbandonGuardModal />
      <WorkspacePagesModal visible={pagesModalOpen} onClose={() => setPagesModalOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  authContainer: {
    flex: 1,
  },
  desktopRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 232,
    borderRightWidth: StyleSheet.hairlineWidth,
    flexDirection: 'column',
  },
  sidebarCollapsed: {
    width: 64,
  },
  brandBlock: {
    height: 56,
    paddingLeft: 18,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandBlockCollapsed: {
    paddingHorizontal: 0,
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  collapseBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarScroll: {
    flex: 1,
  },
  sidebarContent: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 2,
  },
  sidebarContentCollapsed: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 4,
  },
  customizePagesBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCaption: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sectionSpacer: {
    marginTop: 12,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 8,
    position: 'relative',
  },
  navItemCollapsed: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapsedCustomizeBtn: {
    marginTop: 4,
  },
  collapsedFocusWrap: {
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  navItemDisabled: {
    opacity: 0.55,
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  navDragWrap: {
    position: 'relative',
  },
  navDragging: {
    opacity: 0.42,
  },
  navGripWrap: {
    opacity: 0.55,
    marginLeft: 4,
  },
  navDropLine: {
    position: 'absolute',
    left: 6,
    right: 6,
    height: 2,
    borderRadius: 2,
    zIndex: 10,
  },
  navDropLineTop: {
    top: -1,
  },
  navDropLineBottom: {
    bottom: -1,
  },
  stagePill: {
    fontSize: 11,
    fontWeight: '500',
  },
  sidebarFooter: {
    height: 60,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sidebarFooterCollapsed: {
    paddingHorizontal: 0,
    alignItems: 'center',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  profileInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  profileNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  profileName: {
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
  profileHandle: {
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  logoutBtn: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  desktopMain: {
    flex: 1,
    minWidth: 0,
  },
  mobileRoot: {
    flex: 1,
  },
  mobileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 4,
    gap: 8,
  },
  mobileHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  mobileSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
    minHeight: 44,
    marginLeft: -8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  mobileBrand: {
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  mobileHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mobileContent: {
    flex: 1,
    minHeight: 0,
  },
  mobileTabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
    paddingHorizontal: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  mobileTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 2,
    borderRadius: 8,
    gap: 3,
  },
  mobileTabLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
