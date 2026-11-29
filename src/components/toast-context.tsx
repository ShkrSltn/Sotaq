import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, type IconName } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { type ThemeColors, useThemeColors, useViewport } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

export type ToastTone = 'success' | 'info' | 'warning' | 'danger' | 'undo';

export type ToastAction = {
  label: string;
  onPress: () => void | Promise<void>;
};

export type ToastPayload = {
  title: string;
  description?: string;
  tone?: ToastTone;
  icon?: IconName;
  durationMs?: number;
  action?: ToastAction;
};

type ActiveToast = ToastPayload & {
  id: number;
  tone: ToastTone;
  durationMs: number;
};

type ToastContextValue = {
  show: (payload: ToastPayload) => void;
  dismiss: () => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

function resolveToneMeta(
  tone: ToastTone,
  colors: ThemeColors,
): {
 icon: IconName; color: string; bg: string } {
  switch (tone) {
    case 'success':
      return { icon: 'checkCircle', color: colors.success, bg: colors.successBg };
    case 'warning':
      return { icon: 'clock', color: colors.warning, bg: colors.warningBg };
    case 'danger':
      return { icon: 'trash', color: colors.danger, bg: colors.dangerBg };
    case 'undo':
      return { icon: 'undo', color: colors.text, bg: colors.surfaceSubtle };
    case 'info':
    default:
      return { icon: 'sparkles', color: colors.info, bg: colors.infoBg };
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  useLocale();

  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();

  const [toast, setToast] = useState<ActiveToast | null>(null);
  const [paused, setPaused] = useState(false);
  const nextIdRef = useRef(1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    setToast(null);
    setPaused(false);
  }, [clearTimer]);

  const show = useCallback(
    (payload: ToastPayload) => {
      clearTimer();
      const id = nextIdRef.current;
      nextIdRef.current += 1;
      const defaultDuration = payload.action ? 4600 : 3000;
      const durationMs = payload.durationMs ?? defaultDuration;
      setPaused(false);
      setToast({
        ...payload,
        id,
        tone: payload.tone ?? 'info',
        durationMs,
      });
    },
    [clearTimer],
  );

  useEffect(() => {
    clearTimer();
    if (!toast || paused) {
      return;
    }
    timerRef.current = setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, toast.durationMs);
    return clearTimer;
  }, [toast, paused, clearTimer]);

  const value = useMemo<ToastContextValue>(() => ({ show, dismiss }), [show, dismiss]);

  const toneMeta = toast ? resolveToneMeta(toast.tone, colors) : null;

  return (
    <ToastContext.Provider value={value}>
      {children}

      {toast && toneMeta ? (
        <View
          pointerEvents="box-none"
          style={[
            styles.anchor,
            isDesktop
              ? styles.anchorDesktop
              : [styles.anchorMobile, { bottom: Math.max(insets.bottom, 8) + 68 }],
          ]}>
          <Animated.View
            key={toast.id}
            entering={FadeIn.duration(110)}
            exiting={FadeOut.duration(110)}
            style={styles.cardWrap}>
            <Pressable
              onHoverIn={() => {
                if (Platform.OS === 'web') setPaused(true);
              }}
              onHoverOut={() => {
                if (Platform.OS === 'web') setPaused(false);
              }}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.line,
                },
              ]}>
              <View style={[styles.iconBadge, { backgroundColor: toneMeta.bg }]}>
                <AppIcon
                  name={toast.icon ?? toneMeta.icon}
                  size="sm"
                  color={toneMeta.color}
                />
              </View>

              <View style={styles.textCol}>
                <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                  {toast.title}
                </Text>
                {toast.description ? (
                  <Text style={[styles.desc, { color: colors.muted }]} numberOfLines={2}>
                    {toast.description}
                  </Text>
                ) : null}
              </View>

              {toast.action ? (
                <RipplePressable
                  onPress={async () => {
                    const fn = toast.action?.onPress;
                    dismiss();
                    if (fn) {
                      await fn();
                    }
                  }}
                  style={StyleSheet.flatten([
                    styles.actionBtn,
                    { backgroundColor: colors.accent },
                  ])}>
                  <Text style={[styles.actionLabel, { color: colors.accentText }]}>
                    {toast.action.label}
                  </Text>
                </RipplePressable>
              ) : null}

              <RipplePressable
                accessibilityLabel={t('Закрыть уведомление')}
                hitSlop={6}
                onPress={dismiss}
                style={styles.closeBtn}>
                <AppIcon name="close" size={12} color={colors.muted} />
              </RipplePressable>
            </Pressable>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Graceful no-op fallback if ever rendered outside provider
    return {
      show: () => {},
      dismiss: () => {},
    };
  }
  return ctx;
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    zIndex: 9999,
  },
  anchorDesktop: {
    right: 22,
    bottom: 22,
    maxWidth: 400,
  },
  anchorMobile: {
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  cardWrap: {
    width: '100%',
    maxWidth: 400,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 10px 30px rgba(0, 0, 0, 0.34)' } as object)
      : {
          elevation: 10,
          shadowColor: '#000',
          shadowOpacity: 0.28,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
        }),
  },
  iconBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
  },
  desc: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    flexShrink: 0,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
