import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import {
  type AiSettingsState,
  deleteAiKey,
  getAiSettings,
  saveAiSettings,
  testAiConnection,
} from '@/services/ai/ai-settings';
import { useThemeColors } from '@/theme/colors';

export function AiSettingsSection() {
  const colors = useThemeColors();

  const [state, setState] = useState<AiSettingsState | null>(null);
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [modelDraft, setModelDraft] = useState('gpt-6-luna');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'danger'; text: string } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    getAiSettings()
      .then((res) => {
        if (!cancelled) {
          setState(res);
          setModelDraft(res.model || 'gpt-6-luna');
        }
      })
      .catch(() => {
        // Ignore initial fetch errors
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave() {
    if (saving) return;
    const cleanKey = apiKeyDraft.trim();
    const cleanModel = modelDraft.trim() || 'gpt-6-luna';
    if (!cleanKey && !state?.configured && cleanModel === state?.model) {
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const updated = await saveAiSettings({
        apiKey: cleanKey || undefined,
        model: cleanModel,
      });
      setState(updated);
      setApiKeyDraft('');
      setFeedback({ tone: 'success', text: 'Настройки ИИ сохранены (ключ зашифрован).' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Не удалось сохранить ключ.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    if (testing) return;
    setTesting(true);
    setFeedback(null);
    try {
      const res = await testAiConnection();
      setFeedback({ tone: 'success', text: `Подключение работает (${res.model}).` });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Проверка не прошла.',
      });
    } finally {
      setTesting(false);
    }
  }

  async function handleDeleteKey() {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      await deleteAiKey();
      setState((prev) => (prev ? { ...prev, configured: false, maskedKey: null } : prev));
      setFeedback({ tone: 'success', text: 'API-ключ удалён с сервера.' });
    } catch (err) {
      setFeedback({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Не удалось удалить ключ.',
      });
    } finally {
      setSaving(false);
    }
  }

  const isConfigured = Boolean(state?.configured);
  const canSave =
    !saving &&
    (apiKeyDraft.trim().length >= 10 ||
      (modelDraft.trim().length >= 2 && modelDraft.trim() !== (state?.model ?? 'gpt-6-luna')));

  return (
    <View style={[styles.section, { borderTopColor: colors.line }]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <AppIcon name="sparkles" size={13} color={colors.modules.language} />
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>ИИ (OpenAI)</Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: isConfigured ? colors.successBg : colors.surfaceSubtle },
          ]}>
          <Text
            style={[
              styles.statusText,
              { color: isConfigured ? colors.success : colors.muted },
            ]}>
            {isConfigured ? state?.maskedKey ?? 'Подключён' : 'Не настроен'}
          </Text>
        </View>
      </View>

      <View style={styles.fieldGroup}>
        <TextInput
          value={apiKeyDraft}
          onChangeText={setApiKeyDraft}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={
            isConfigured ? 'Вставьте новый ключ, чтобы заменить…' : 'OpenAI API-ключ (sk-...)'
          }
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

        <View style={styles.modelRow}>
          <Text style={[styles.modelLabel, { color: colors.muted }]}>Модель</Text>
          <TextInput
            value={modelDraft}
            onChangeText={setModelDraft}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="gpt-6-luna"
            placeholderTextColor={colors.muted}
            style={[
              styles.modelInput,
              {
                color: colors.text,
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.line,
              },
            ]}
          />
        </View>
      </View>

      <View style={styles.actionsRow}>
        <RipplePressable
          disabled={!canSave}
          onPress={() => void handleSave()}
          style={StyleSheet.flatten([
            styles.primaryBtn,
            { backgroundColor: colors.accent },
            !canSave ? styles.disabled : null,
          ])}>
          {saving ? (
            <ActivityIndicator size="small" color={colors.accentText} />
          ) : (
            <Text style={[styles.primaryBtnText, { color: colors.accentText }]}>Сохранить</Text>
          )}
        </RipplePressable>

        {isConfigured ? (
          <>
            <RipplePressable
              disabled={testing}
              onPress={() => void handleTest()}
              style={StyleSheet.flatten([
                styles.secondaryBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
              ])}>
              {testing ? (
                <ActivityIndicator size="small" color={colors.text} />
              ) : (
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Проверить</Text>
              )}
            </RipplePressable>

            <RipplePressable
              disabled={saving}
              onPress={() => void handleDeleteKey()}
              style={StyleSheet.flatten([
                styles.dangerBtn,
                { backgroundColor: colors.dangerBg },
              ])}>
              <Text style={[styles.dangerBtnText, { color: colors.danger }]}>Удалить ключ</Text>
            </RipplePressable>
          </>
        ) : null}
      </View>

      {feedback ? (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor:
                feedback.tone === 'success' ? colors.successBg : colors.dangerBg,
            },
          ]}>
          <Text
            style={[
              styles.feedbackText,
              { color: feedback.tone === 'success' ? colors.success : colors.danger },
            ]}>
            {feedback.text}
          </Text>
        </View>
      ) : null}

      <Text style={[styles.securityNote, { color: colors.muted }]}>
        Ключ шифруется AES-256-GCM на сервере, используется только в серверных запросах к OpenAI и
        никогда не возвращается в браузер.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  fieldGroup: {
    gap: 8,
  },
  input: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modelLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  modelInput: {
    flex: 1,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  primaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 88,
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  secondaryBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dangerBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.4,
  },
  feedbackBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '600',
  },
  securityNote: {
    fontSize: 11,
    lineHeight: 15,
  },
});
