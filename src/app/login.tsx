import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { LanguagePicker } from '@/components/language-picker';
import { RipplePressable } from '@/components/ripple-pressable';
import { useAuth } from '@/features/auth/auth-context';
import { validatePassword, validateUsername } from '@/features/auth/auth-repository';
import { useThemeColors } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type AuthTab = 'login' | 'register';

export default function LoginScreen() {
  const locale = useLocale();


  const colors = useThemeColors();
  const { login, register, registrationMode } = useAuth();

  const canRegister = registrationMode !== 'closed';
  const [tab, setTab] = useState<AuthTab>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTab: AuthTab = canRegister ? tab : 'login';

  function switchTab(next: AuthTab) {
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

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Sotaq</Text>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              {activeTab === 'register'
                ? registrationMode === 'invite'
                  ? t('Создайте аккаунт по коду приглашения')
                  : t('Создайте свой аккаунт')
                : t('Войдите в свой аккаунт')}
            </Text>
          </View>

          <LanguagePicker />

          {canRegister ? (
            <View
              style={[
                styles.modeTabs,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ]}>
              <Pressable
                onPress={() => switchTab('login')}
                style={[
                  styles.modeTab,
                  activeTab === 'login'
                    ? { backgroundColor: colors.surface, borderColor: colors.line }
                    : null,
                ]}>
                <Text
                  style={[
                    styles.modeTabText,
                    { color: activeTab === 'login' ? colors.text : colors.muted },
                  ]}>
                  Вход
                </Text>
              </Pressable>
              <Pressable
                onPress={() => switchTab('register')}
                style={[
                  styles.modeTab,
                  activeTab === 'register'
                    ? { backgroundColor: colors.surface, borderColor: colors.line }
                    : null,
                ]}>
                <Text
                  style={[
                    styles.modeTabText,
                    { color: activeTab === 'register' ? colors.text : colors.muted },
                  ]}>
                  Регистрация
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.form}>
            {activeTab === 'register' ? (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Имя')}</Text>
                <TextInput
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder={t('Ваше имя')}
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.line,
                    },
                  ]}
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>{t('Логин')}</Text>
              <TextInput
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                placeholder={t('Логин')}
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                  },
                ]}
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
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={
                  activeTab === 'register' && registrationMode === 'invite'
                    ? undefined
                    : handleSubmit
                }
                secureTextEntry={!showPassword}
                autoComplete={activeTab === 'register' ? 'new-password' : 'password'}
                placeholder={activeTab === 'register' ? t('Минимум 8 символов') : t('Пароль')}
                placeholderTextColor={colors.muted}
                returnKeyType={
                  activeTab === 'register' && registrationMode === 'invite' ? 'next' : 'done'
                }
                style={[
                  styles.input,
                  {
                    color: colors.text,
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.line,
                  },
                ]}
              />
            </View>

            {activeTab === 'register' && registrationMode === 'invite' ? (
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Код приглашения')}</Text>
                <TextInput
                  value={inviteCode}
                  onChangeText={setInviteCode}
                  onSubmitEditing={handleSubmit}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder={t('Введите код')}
                  placeholderTextColor={colors.muted}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.line,
                    },
                  ]}
                />
              </View>
            ) : null}

            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerBg }]}>
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </View>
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
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    gap: 18,
  },
  header: {
    gap: 6,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  modeTabs: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  modeTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  form: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  togglePwdText: {
    fontSize: 12,
    fontWeight: '500',
  },
  input: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
  },
  errorBox: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: 4,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: {
    opacity: 0.4,
  },
  submitLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
