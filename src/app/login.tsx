import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { LanguagePicker } from '@/components/language-picker';
import { RipplePressable } from '@/components/ripple-pressable';
import { useAuth } from '@/features/auth/auth-context';
import { validatePassword, validateUsername } from '@/features/auth/auth-repository';
import { t, useLocale } from '@/i18n';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

type AuthTab = 'login' | 'register';
type FieldName = 'displayName' | 'username' | 'password' | 'inviteCode';

export default function LoginScreen() {
  const locale = useLocale();
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();
  const { login, register, registrationMode } = useAuth();

  const canRegister = registrationMode !== 'closed';
  const [tab, setTab] = useState<AuthTab>('login');
  const [hasSwitched, setHasSwitched] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldName | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usernameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const inviteRef = useRef<ComponentRef<typeof TextInput>>(null);

  const activeTab: AuthTab = canRegister ? tab : 'login';

  // Sliding pill indicator for Login / Register segmented control
  const [tabsWidth, setTabsWidth] = useState(0);
  const tabIndex = useSharedValue(activeTab === 'register' ? 1 : 0);

  useEffect(() => {
    tabIndex.value = withTiming(activeTab === 'register' ? 1 : 0, {
      duration: 210,
      easing: Easing.out(Easing.cubic),
    });
  }, [activeTab, tabIndex]);

  const tabIndicatorStyle = useAnimatedStyle(() => {
    const innerWidth = Math.max(0, tabsWidth - 6);
    const pillWidth = innerWidth / 2;
    return {
      width: pillWidth,
      transform: [{ translateX: tabIndex.value * pillWidth }],
    };
  }, [tabsWidth]);

  function switchTab(next: AuthTab) {
    if (next === activeTab) {
      return;
    }
    setHasSwitched(true);
    setTab(next);
    setError(null);
  }

  async function handleSubmit() {
    if (submitting) {
      return;
    }
    setError(null);

    if (activeTab === 'register') {
      if (!displayName.trim()) {
        setError(t('Укажите имя.'));
        return;
      }
      const userErr = validateUsername(username);
      if (userErr) {
        setError(userErr);
        return;
      }
      const passErr = validatePassword(password);
      if (passErr) {
        setError(passErr);
        return;
      }
      if (registrationMode === 'invite' && !inviteCode.trim()) {
        setError(t('Введите код приглашения.'));
        return;
      }
    }

    setSubmitting(true);
    try {
      if (activeTab === 'register') {
        await register({
          displayName: displayName.trim(),
          username: username.trim(),
          password,
          inviteCode: registrationMode === 'invite' ? inviteCode.trim() : undefined,
          locale,
        });
      } else {
        await login(username.trim(), password);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : activeTab === 'register'
            ? t('Ошибка регистрации')
            : t('Ошибка входа'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    !submitting &&
    username.trim().length > 0 &&
    password.length > 0 &&
    (activeTab === 'login' ||
      (displayName.trim().length > 0 &&
        (registrationMode !== 'invite' || inviteCode.trim().length > 0)));

  function inputBoxStyle(field: FieldName) {
    const focused = focusedField === field;
    return [
      styles.input,
      {
        color: colors.text,
        backgroundColor: focused ? colors.surface : colors.surfaceSubtle,
        borderColor: focused ? colors.text : colors.line,
      },
    ];
  }

  const contentEntering = !hasSwitched
    ? FadeIn.duration(180)
    : activeTab === 'register'
      ? FadeInRight.duration(220).easing(Easing.out(Easing.cubic))
      : FadeInLeft.duration(220).easing(Easing.out(Easing.cubic));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Floating Top Bar: outside the centered card so the card sits dead-center */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 18),
            paddingHorizontal: isDesktop ? 28 : 18,
          },
        ]}>
        <View style={styles.topBrand}>
          <View style={[styles.brandDot, { backgroundColor: colors.accent }]} />
          <Text style={[styles.topBrandText, { color: colors.text }]}>Sotaq</Text>
        </View>

        <LanguagePicker compact />
      </View>

      {/* Dead-center auth card, zero scrollbars, fixed minHeight so switching never jumps */}
      <View style={styles.centerWrap}>
        <View
          style={[
            styles.card,
            canRegister ? styles.cardFixedHeight : null,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              shadowColor: colors.isDark ? '#000000' : '#0F172A',
            },
          ]}>
          <View style={styles.cardTop}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.text }]}>
                {activeTab === 'register' ? t('Создать аккаунт') : t('Добро пожаловать')}
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {activeTab === 'register'
                  ? registrationMode === 'invite'
                    ? t('Создайте аккаунт по коду приглашения')
                    : t('Создайте свой аккаунт')
                  : t('Войдите в свой аккаунт')}
              </Text>
            </View>

            {/* Animated Sliding Mode Tabs */}
            {canRegister ? (
              <View
                onLayout={(e) => setTabsWidth(e.nativeEvent.layout.width)}
                style={[
                  styles.modeTabs,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                ]}>
                {tabsWidth > 0 ? (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.modeTabIndicator,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.line,
                      },
                      tabIndicatorStyle,
                    ]}
                  />
                ) : null}

                <Pressable onPress={() => switchTab('login')} style={styles.modeTab}>
                  <Text
                    style={[
                      styles.modeTabText,
                      { color: activeTab === 'login' ? colors.text : colors.muted },
                    ]}>
                    {t('Вход')}
                  </Text>
                </Pressable>

                <Pressable onPress={() => switchTab('register')} style={styles.modeTab}>
                  <Text
                    style={[
                      styles.modeTabText,
                      { color: activeTab === 'register' ? colors.text : colors.muted },
                    ]}>
                    {t('Регистрация')}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Form fields with distinct directional transitions */}
            <Animated.View key={activeTab} entering={contentEntering} style={styles.form}>
              {activeTab === 'register' ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.muted }]}>{t('Имя')}</Text>
                  <TextInput
                    value={displayName}
                    onChangeText={setDisplayName}
                    onFocus={() => setFocusedField('displayName')}
                    onBlur={() =>
                      setFocusedField((prev) => (prev === 'displayName' ? null : prev))
                    }
                    onSubmitEditing={() => usernameRef.current?.focus()}
                    returnKeyType="next"
                    placeholder={t('Ваше имя')}
                    placeholderTextColor={colors.muted}
                    style={inputBoxStyle('displayName')}
                  />
                </View>
              ) : null}

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Логин')}</Text>
                <TextInput
                  ref={usernameRef}
                  value={username}
                  onChangeText={setUsername}
                  onFocus={() => setFocusedField('username')}
                  onBlur={() => setFocusedField((prev) => (prev === 'username' ? null : prev))}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  returnKeyType="next"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username"
                  placeholder={t('Логин')}
                  placeholderTextColor={colors.muted}
                  style={inputBoxStyle('username')}
                />
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: colors.muted }]}>{t('Пароль')}</Text>
                  <Pressable hitSlop={8} onPress={() => setShowPassword((prev) => !prev)}>
                    <Text style={[styles.togglePwdText, { color: colors.muted }]}>
                      {showPassword ? t('Скрыть') : t('Показать')}
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField((prev) => (prev === 'password' ? null : prev))}
                  onSubmitEditing={
                    activeTab === 'register' && registrationMode === 'invite'
                      ? () => inviteRef.current?.focus()
                      : handleSubmit
                  }
                  secureTextEntry={!showPassword}
                  autoComplete={activeTab === 'register' ? 'new-password' : 'password'}
                  placeholder={activeTab === 'register' ? t('Минимум 8 символов') : t('Пароль')}
                  placeholderTextColor={colors.muted}
                  returnKeyType={
                    activeTab === 'register' && registrationMode === 'invite' ? 'next' : 'done'
                  }
                  style={inputBoxStyle('password')}
                />
              </View>

              {activeTab === 'register' && registrationMode === 'invite' ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.muted }]}>
                    {t('Код приглашения')}
                  </Text>
                  <TextInput
                    ref={inviteRef}
                    value={inviteCode}
                    onChangeText={setInviteCode}
                    onFocus={() => setFocusedField('inviteCode')}
                    onBlur={() =>
                      setFocusedField((prev) => (prev === 'inviteCode' ? null : prev))
                    }
                    onSubmitEditing={handleSubmit}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={t('Введите код')}
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    style={inputBoxStyle('inviteCode')}
                  />
                </View>
              ) : null}
            </Animated.View>
          </View>

          {/* Bottom actions anchored cleanly at card bottom */}
          <View style={styles.cardBottom}>
            {error ? (
              <Animated.View
                entering={FadeIn.duration(150)}
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: colors.dangerBg,
                    borderColor: withAlpha(colors.danger, 0.28),
                  },
                ]}>
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </Animated.View>
            ) : null}

            <RipplePressable
              disabled={!canSubmit}
              onPress={handleSubmit}
              style={StyleSheet.flatten([
                styles.submitBtn,
                { backgroundColor: colors.accent },
                !canSubmit ? styles.submitDisabled : null,
              ])}>
              {submitting ? (
                <ActivityIndicator size="small" color={colors.accentText} />
              ) : (
                <View style={styles.submitInner}>
                  <Text style={[styles.submitLabel, { color: colors.accentText }]}>
                    {activeTab === 'register' ? t('Создать аккаунт') : t('Войти')}
                  </Text>
                  <AppIcon name="arrowRight" size="xs" color={colors.accentText} />
                </View>
              )}
            </RipplePressable>

            {canRegister ? (
              <View style={[styles.footerSwitch, { borderTopColor: colors.line }]}>
                <Text style={[styles.footerMuted, { color: colors.muted }]}>
                  {activeTab === 'login' ? t('Нет аккаунта?') : t('Уже есть аккаунт?')}
                </Text>
                <Pressable
                  hitSlop={8}
                  onPress={() => switchTab(activeTab === 'login' ? 'register' : 'login')}>
                  <Text style={[styles.footerLink, { color: colors.text }]}>
                    {activeTab === 'login' ? t('Регистрация') : t('Войти')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  topBrandText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 26,
    justifyContent: 'space-between',
    gap: 18,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 4,
  },
  cardFixedHeight: {
    minHeight: 560,
  },
  cardTop: {
    gap: 18,
  },
  cardBottom: {
    gap: 14,
  },
  header: {
    gap: 5,
  },
  title: {
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  modeTabs: {
    position: 'relative',
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modeTabIndicator: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modeTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    zIndex: 1,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  modeTabText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  form: {
    gap: 12,
  },
  field: {
    gap: 5,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  togglePwdText: {
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 13,
    fontSize: 14.5,
    ...(Platform.OS === 'web'
      ? ({
          outlineStyle: 'none',
          transition: 'border-color 140ms ease, background-color 140ms ease',
        } as object)
      : null),
  },
  errorBox: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  submitBtn: {
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitDisabled: {
    opacity: 0.4,
  },
  submitLabel: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  footerSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerMuted: {
    fontSize: 13,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '600',
  },
});
