import { router, usePathname } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingScreen, useKeyboardState } from '@/components/keyboard-context';
import { RipplePressable } from '@/components/ripple-pressable';
import { SotaqBrandIcon } from '@/components/sotaq-brand-icon';
import { type WebDomDragEvent, WebDragBox } from '@/components/web-drag-box';
import { WorkspacePagesModal } from '@/components/workspace-pages-modal';
import { useAuth } from '@/features/auth/auth-context';
import {
  CONTROLLABLE_FEATURE_KEYS,
  type ControllableFeatureKey,
} from '@/features/auth/types';
import {
  FocusAbandonGuardModal,
  FocusMobileTrigger,
  FocusSidebarWidget,
} from '@/features/focus/components/focus-widget';
import {
  type FeatureDefinition,
  findFeatureByPathname,
  getActiveFeatures,
  getPlannedFeatures,
} from '@/features/registry';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';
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
  const [moreOpen, setMoreOpen] = useState(false);
  const [pagesModalOpen, setPagesModalOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [draggingNavKey, setDraggingNavKey] = useState<ControllableFeatureKey | null>(null);
  const [hoveredNavKey, setHoveredNavKey] = useState<string | null>(null);
  const [navDropTarget, setNavDropTarget] = useState<{
    key: ControllableFeatureKey;
    position: 'before' | 'after';
  } | null>(null);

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
  const overflowTabs = mobileBarCandidates.slice(MAX_MOBILE_BAR_ITEMS - 1);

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
    setMoreOpen(false);
    router.navigate(feature.route);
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
        <View
          style={[
            styles.sidebar,
            sidebarCollapsed ? styles.sidebarCollapsed : null,
            { backgroundColor: colors.surface, borderRightColor: colors.line },
          ]}>
          <View
            style={[
              styles.brandBlock,
              sidebarCollapsed ? styles.brandBlockCollapsed : null,
              { borderBottomColor: colors.line },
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
              style={StyleSheet.flatten([
                styles.collapseBtn,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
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
              const modColor = colors.modules[feature.key];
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
                    {
                      backgroundColor: active
                        ? withAlpha(modColor, colors.isDark ? 0.14 : 0.1)
                        : 'transparent',
                    },
                  ])}>
                  <AppIcon
                    name={feature.icon}
                    size="md"
                    color={active ? modColor : withAlpha(modColor, colors.isDark ? 0.78 : 0.8)}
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
                        pathname === '/focus'
                          ? withAlpha(colors.modules.focus, colors.isDark ? 0.16 : 0.12)
                          : colors.surfaceSubtle,
                    },
                  ])}>
                  <AppIcon
                    name="timer"
                    size="md"
                    color={
                      pathname === '/focus'
                        ? colors.modules.focus
                        : withAlpha(colors.modules.focus, 0.82)
                    }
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
                style={StyleSheet.flatten([
                  styles.logoutBtn,
                  { backgroundColor: colors.surfaceSubtle },
                ])}>
                <AppIcon name="logout" size="sm" color={colors.muted} />
              </RipplePressable>
            ) : (
              <View style={styles.profileRow}>
                <View style={styles.profileInfo}>
                  <View style={styles.profileNameRow}>
                    <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                      {user.displayName}
                    </Text>
                    <View style={[styles.roleBadge, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.roleBadgeText, { color: colors.muted }]}>
                        {user.role === 'admin' ? 'Admin' : 'User'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.profileHandle, { color: colors.muted }]} numberOfLines={1}>
                    @{user.username}
                  </Text>
                </View>

                <RipplePressable
                  accessibilityLabel={t('Выйти из аккаунта')}
                  onPress={logout}
                  style={StyleSheet.flatten([
                    styles.logoutBtn,
                    { backgroundColor: colors.surfaceSubtle },
                  ])}>
                  <AppIcon name="logout" size="sm" color={colors.muted} />
                </RipplePressable>
              </View>
            )}
          </View>
        </View>

        <View style={styles.desktopMain}>{children}</View>
        <FocusAbandonGuardModal />
        <WorkspacePagesModal visible={pagesModalOpen} onClose={() => setPagesModalOpen(false)} />
      </View>
    );
  }

  const applyMobileKeyboardPadding = Platform.OS !== 'android' && keyboard.height > 0;

  return (
    <View
      style={[
        styles.mobileRoot,
        { backgroundColor: colors.background },
        applyMobileKeyboardPadding ? { paddingBottom: keyboard.height } : null,
      ]}>
      <View
        style={[
          styles.mobileHeader,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.line,
            paddingTop: Math.max(insets.top, 8),
          },
        ]}>
        <View style={styles.mobileHeaderLeft}>
          <SotaqBrandIcon size={22} />
          <Text style={[styles.mobileBrand, { color: colors.text }]}>Sotaq</Text>
          {currentFeature && currentFeature.key !== 'home' ? (
            <>
              <Text style={[styles.mobileSeparator, { color: colors.muted }]}>/</Text>
              <Text style={[styles.mobileSection, { color: colors.muted }]} numberOfLines={1}>
                {t(currentFeature.shortTitle)}
              </Text>
            </>
          ) : null}
        </View>

        <View style={styles.mobileHeaderRight}>
          {canAccess('focus') ? <FocusMobileTrigger /> : null}
        </View>
      </View>

      <View style={styles.mobileContent}>{children}</View>

      {!keyboard.isVisible ? (
        <View
          style={[
            styles.mobileTabBar,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}>
        {visibleMobileTabs.map((feature) => {
          const active = isActiveRoute(feature);
          const modColor = colors.modules[feature.key];
          return (
            <RipplePressable
              key={feature.key}
              disableHover
              accessibilityLabel={t(feature.title)}
              onPress={() => navigateTo(feature)}
              style={StyleSheet.flatten([
                styles.mobileTab,
                {
                  backgroundColor: active
                    ? withAlpha(modColor, colors.isDark ? 0.14 : 0.1)
                    : 'transparent',
                },
              ])}>
              <AppIcon
                name={feature.icon}
                size="md"
                color={active ? modColor : colors.muted}
              />
              <Text
                style={[styles.mobileTabLabel, { color: active ? colors.text : colors.muted }]}
                numberOfLines={1}>
                {t(feature.shortTitle)}
              </Text>
            </RipplePressable>
          );
        })}

        <RipplePressable
          disableHover
          accessibilityLabel={t('Ещё разделы')}
          onPress={() => setMoreOpen(true)}
          style={StyleSheet.flatten([
            styles.mobileTab,
            { backgroundColor: moreOpen ? colors.surfaceActive : 'transparent' },
          ])}>
          <AppIcon name="more" size="md" color={moreOpen ? colors.text : colors.muted} />
          <Text style={[styles.mobileTabLabel, { color: moreOpen ? colors.text : colors.muted }]}>{t('Ещё')}</Text>
        </RipplePressable>
      </View>
      ) : null}

      <Modal
        visible={moreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setMoreOpen(false)}>
          <View
            style={[
              styles.moreSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.line,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}>
            <Text style={[styles.moreTitle, { color: colors.text }]}>{t('Ещё разделы')}</Text>
            {overflowTabs.map((feature) => {
              const active = isActiveRoute(feature);
              const modColor = colors.modules[feature.key];
              return (
                <RipplePressable
                  key={feature.key}
                  onPress={() => navigateTo(feature)}
                  style={StyleSheet.flatten([
                    styles.navItem,
                    active
                      ? { backgroundColor: withAlpha(modColor, colors.isDark ? 0.14 : 0.1) }
                      : null,
                  ])}>
                  <View
                    style={[
                      styles.moreIconBadge,
                      { backgroundColor: withAlpha(modColor, colors.isDark ? 0.16 : 0.12) },
                    ]}>
                    <AppIcon name={feature.icon} size="sm" color={modColor} />
                  </View>
                  <Text
                    style={[
                      styles.navLabel,
                      { color: active ? colors.text : colors.muted },
                    ]}>
                    {t(feature.title)}
                  </Text>
                  {active ? <AppIcon name="check" size="xs" color={modColor} /> : null}
                </RipplePressable>
              );
            })}

            <RipplePressable
              onPress={() => {
                setMoreOpen(false);
                setPagesModalOpen(true);
              }}
              style={StyleSheet.flatten([
                styles.navItem,
                styles.customizeMobileRow,
                { backgroundColor: colors.surfaceSubtle },
              ])}>
              <AppIcon name="filter" size="sm" color={colors.text} />
              <Text style={[styles.navLabel, { color: colors.text }]}>{t('Настроить страницы')}</Text>
            </RipplePressable>

            <View style={[styles.moreProfileBlock, { borderTopColor: colors.line }]}>
              <View style={styles.profileRow}>
                <View style={styles.profileInfo}>
                  <View style={styles.profileNameRow}>
                    <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                      {user.displayName}
                    </Text>
                    <View style={[styles.roleBadge, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.roleBadgeText, { color: colors.muted }]}>
                        {user.role === 'admin' ? 'Admin' : 'User'}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.profileHandle, { color: colors.muted }]} numberOfLines={1}>
                    @{user.username}
                  </Text>
                </View>

                <RipplePressable
                  accessibilityLabel={t('Выйти из аккаунта')}
                  onPress={() => {
                    setMoreOpen(false);
                    logout();
                  }}
                  style={StyleSheet.flatten([
                    styles.moreLogoutBtn,
                    { backgroundColor: colors.surfaceSubtle },
                  ])}>
                  <AppIcon name="logout" size="xs" color={colors.muted} />
                  <Text style={[styles.moreLogoutText, { color: colors.text }]}>{t('Выйти')}</Text>
                </RipplePressable>
              </View>
            </View>
          </View>
        </Pressable>
      </Modal>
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
    width: 244,
    borderRightWidth: StyleSheet.hairlineWidth,
    flexDirection: 'column',
  },
  sidebarCollapsed: {
    width: 64,
  },
  brandBlock: {
    height: 56,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.5,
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
    padding: 12,
    gap: 4,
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
  customizeMobileRow: {
    marginTop: 6,
  },
  sectionCaption: {
    fontSize: 12,
    fontWeight: '600',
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
    paddingVertical: 9,
    borderRadius: 10,
    position: 'relative',
  },
  navItemCollapsed: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreIconBadge: {
    width: 28,
    height: 28,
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
  navBadge: {
    width: 20,
    textAlign: 'center',
    fontSize: 15,
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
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
  languageRow: {
    marginBottom: 10,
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
    fontWeight: '600',
    flexShrink: 1,
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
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
  logoutLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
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
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  mobileHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  mobileBrand: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  mobileSeparator: {
    fontSize: 15,
  },
  mobileSection: {
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
  },
  mobileHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dbChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: 110,
  },
  dbChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  mobileLogoutBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  mobileLogoutText: {
    fontSize: 11,
    fontWeight: '600',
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
    paddingHorizontal: 8,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  mobileTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 10,
    gap: 2,
  },
  mobileTabBadge: {
    fontSize: 16,
    lineHeight: 18,
  },
  mobileTabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  moreSheet: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    paddingHorizontal: 14,
    gap: 6,
  },
  moreTitle: {
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingBottom: 6,
  },
  moreProfileBlock: {
    marginTop: 8,
    paddingTop: 12,
    paddingHorizontal: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  moreLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  moreLogoutText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
