import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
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
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguagePicker } from '@/components/language-picker';
import { RipplePressable } from '@/components/ripple-pressable';
import { SotaqBrandIcon } from '@/components/sotaq-brand-icon';
import { useAuth } from '@/features/auth/auth-context';
import { validatePassword, validateUsername } from '@/features/auth/auth-repository';
import { t, useLocale } from '@/i18n';
import { useThemeColors, useViewport } from '@/theme/colors';

const BRAND_GLYPH = require('../../assets/images/android-icon-monochrome.png');
const BRAND_GREEN = '#4F7262';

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
        backgroundColor: colors.surface,
        borderColor: focused ? colors.accent : colors.line,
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
      {isDesktop ? (
        <View style={styles.brandPanel}>
          <Image source={BRAND_GLYPH} resizeMode="contain" style={styles.brandGlyph} />
          <Text style={styles.brandLine}>{t('Задачи, привычки и планы в одном месте.')}</Text>
        </View>
      ) : null}

      <View style={styles.formSide}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 18),
            paddingHorizontal: isDesktop ? 28 : 18,
          },
        ]}>
        {isDesktop ? (
          <View />
        ) : (
          <View style={styles.topBrand}>
            <SotaqBrandIcon size={26} />
            <Text style={[styles.topBrandText, { color: colors.text }]}>Sotaq</Text>
          </View>
        )}

        <LanguagePicker compact />
      </View>

      <ScrollView
        contentContainerStyle={styles.centerWrap}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.cardTop}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.text }]}>
                {activeTab === 'register' ? t('Создать аккаунт') : t('С возвращением')}
              </Text>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {activeTab === 'register'
                  ? registrationMode === 'invite'
                    ? t('Создайте аккаунт по коду приглашения')
                    : t('Создайте свой аккаунт')
                  : t('Войдите в свой аккаунт')}
              </Text>
            </View>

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

          <View style={styles.cardBottom}>
            {error ? (
              <Animated.View
                entering={FadeIn.duration(150)}
                style={[
                  styles.errorBox,
                  { backgroundColor: colors.dangerBg },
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
                <Text style={[styles.submitLabel, { color: colors.accentText }]}>
                  {activeTab === 'register' ? t('Создать аккаунт') : t('Войти')}
                </Text>
              )}
            </RipplePressable>

            {canRegister ? (
              <View style={styles.footerSwitch}>
                <Text style={[styles.footerMuted, { color: colors.muted }]}>
                  {activeTab === 'login' ? t('Нет аккаунта?') : t('Уже есть аккаунт?')}
                </Text>
                <Pressable
                  hitSlop={8}
                  onPress={() => switchTab(activeTab === 'login' ? 'register' : 'login')}>
                  <Text style={[styles.footerLink, { color: colors.accent }]}>
                    {activeTab === 'login' ? t('Регистрация') : t('Войти')}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  brandPanel: {
    flex: 1,
    maxWidth: 640,
    justifyContent: 'flex-end',
    padding: 40,
    backgroundColor: BRAND_GREEN,
    overflow: 'hidden',
  },
  brandGlyph: {
    position: 'absolute',
    top: -240,
    left: -260,
    width: 1200,
    height: 1200,
    opacity: 0.14,
  },
  brandLine: {
    maxWidth: 380,
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '500',
    letterSpacing: -0.5,
  },
  formSide: {
    flex: 1,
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
  topBrandText: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  centerWrap: {
    flexGrow: 1,
    paddingVertical: 80,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    gap: 24,
  },
  cardTop: {
    gap: 24,
  },
  cardBottom: {
    gap: 14,
  },
  header: {
    gap: 5,
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  form: {
    gap: 16,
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
    fontSize: 13,
    fontWeight: '500',
  },
  togglePwdText: {
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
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
    borderRadius: 8,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 17,
  },
  submitBtn: {
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: {
    opacity: 0.4,
  },
  submitLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  footerSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 14,
  },
  footerMuted: {
    fontSize: 13,
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '500',
  },
});
