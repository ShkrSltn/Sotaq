import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppIcon } from '@/components/app-icon';
import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import type {
  GoalLinkedModule,
  GoalLinkOptions,
  GoalMilestone,
  YearlyGoalRecord,
  YearlyGoalType,
} from '@/features/goals/types';
import { t, useLocale } from '@/i18n';
import { type ThemeColors, useViewport, withAlpha } from '@/theme/colors';

type GoalFormPayload = {
  title: string;
  type: YearlyGoalType;
  currentValue: number;
  targetValue: number;
  unit: string;
  milestones: GoalMilestone[];
  linkedModule: GoalLinkedModule;
  linkedRefId: string | null;
  linkedLabel: string;
};

type Props = {
  visible: boolean;
  editingGoal: YearlyGoalRecord | null;
  linkOptions: GoalLinkOptions;
  colors: ThemeColors;
  onClose: () => void;
  onSubmit: (payload: GoalFormPayload) => Promise<void>;
};

export function GoalEditorModal({
  visible,
  editingGoal,
  linkOptions,
  colors,
  onClose,
  onSubmit,
}: Props) {
  useLocale();
  const { isDesktop } = useViewport();

  const [title, setTitle] = useState('');
  const [type, setType] = useState<YearlyGoalType>('counter');
  const [targetStr, setTargetStr] = useState('100');
  const [currentStr, setCurrentStr] = useState('0');
  const [unit, setUnit] = useState('');
  const [milestonesText, setMilestonesText] = useState('');
  const [linkedModule, setLinkedModule] = useState<GoalLinkedModule>(null);
  const [linkedRefId, setLinkedRefId] = useState<string | null>(null);
  const [linkedLabel, setLinkedLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const syncKey = visible ? (editingGoal?.id ?? '__new__') : null;
  const [prevSyncKey, setPrevSyncKey] = useState<string | null>(null);

  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (visible) {
      if (editingGoal) {
        setTitle(editingGoal.title);
        setType(editingGoal.type);
        setTargetStr(String(editingGoal.targetValue));
        setCurrentStr(String(editingGoal.currentValue));
        setUnit(editingGoal.unit);
        setMilestonesText(editingGoal.milestones.map((m) => m.label).join('\n'));
        setLinkedModule(editingGoal.linkedModule);
        setLinkedRefId(editingGoal.linkedRefId);
        setLinkedLabel(editingGoal.linkedLabel);
      } else {
        setTitle('');
        setType('counter');
        setTargetStr('100');
        setCurrentStr('0');
        setUnit('');
        setMilestonesText('');
        setLinkedModule(null);
        setLinkedRefId(null);
        setLinkedLabel('');
      }
    }
  }

  async function handleSave() {
    const trimmed = title.trim();
    if (!trimmed || saving) return;

    const targetValue = Math.max(1, parseInt(targetStr, 10) || 1);
    const currentValue = Math.max(0, parseInt(currentStr, 10) || 0);

    let milestones: GoalMilestone[] = [];
    if (type === 'milestones') {
      const existingByLabel = new Map(
        (editingGoal?.milestones ?? []).map((m) => [m.label.trim().toLowerCase(), m]),
      );
      milestones = milestonesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((label, idx) => {
          const prev = existingByLabel.get(label.toLowerCase());
          return {
            id: prev?.id ?? `ms-${Date.now()}-${idx}`,
            label,
            done: prev?.done ?? false,
          };
        });
    }

    setSaving(true);
    try {
      await onSubmit({
        title: trimmed,
        type,
        currentValue,
        targetValue: type === 'milestones' ? Math.max(1, milestones.length) : targetValue,
        unit: unit.trim(),
        milestones,
        linkedModule: type === 'counter' ? linkedModule : null,
        linkedRefId: type === 'counter' ? linkedRefId : null,
        linkedLabel: type === 'counter' ? linkedLabel : '',
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingModalView
        style={[styles.modalRoot, !isDesktop ? styles.modalRootSheet : null]}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.card,
            !isDesktop ? styles.cardSheet : null,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}>
          {!isDesktop ? (
            <View style={styles.sheetHandleWrap}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.line }]} />
            </View>
          ) : null}
          <View style={styles.header}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {editingGoal ? t('Редактировать цель') : t('Новая цель года')}
              </Text>
              <Pressable onPress={onClose} hitSlop={8}>
                <AppIcon name="close" size={16} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled">
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Название цели')}</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder={t('Например: 150 тренировок в зале')}
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    { backgroundColor: colors.surfaceSubtle, color: colors.text },
                    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.muted }]}>{t('Тип цели')}</Text>
                <View
                  style={[
                    styles.typeTrack,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.line },
                  ]}>
                  {(
                    [
                      { key: 'counter', label: t('Счётчик') },
                      { key: 'milestones', label: t('Этапы') },
                      { key: 'binary', label: t('Разовая цель') },
                    ] as const
                  ).map((item) => {
                    const active = type === item.key;
                    return (
                      <Pressable
                        key={item.key}
                        onPress={() => setType(item.key)}
                        style={[
                          styles.typeBtn,
                          active ? { backgroundColor: colors.surfaceActive } : null,
                        ]}>
                        <Text
                          style={[
                            styles.typeText,
                            { color: active ? colors.text : colors.muted },
                          ]}>
                          {item.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.typeHint, { color: colors.muted }]}>
                  {type === 'counter'
                    ? t('Накапливается числом за год: 150 тренировок, 24 книги, 100 часов.')
                    : type === 'milestones'
                      ? t('Большая цель из конкретных шагов: A1 → A2 → B1 → экзамен.')
                      : t('Сделать один раз за год: пробежать 10 км, получить права, поехать в отпуск.')}
                </Text>
              </View>

              {type === 'counter' ? (
                <>
                  <View style={styles.twoCols}>
                    <View style={[styles.field, styles.flex1]}>
                      <Text style={[styles.label, { color: colors.muted }]}>{t('Цель (число)')}</Text>
                      <TextInput
                        value={targetStr}
                        onChangeText={setTargetStr}
                        keyboardType="numeric"
                        placeholder="150"
                        placeholderTextColor={colors.muted}
                        style={[
                          styles.input,
                          { backgroundColor: colors.surfaceSubtle, color: colors.text },
                          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                        ]}
                      />
                    </View>
                    <View style={[styles.field, styles.flex1]}>
                      <Text style={[styles.label, { color: colors.muted }]}>{t('Единица')}</Text>
                      <TextInput
                        value={unit}
                        onChangeText={setUnit}
                        placeholder={t('трен. / книг / ч')}
                        placeholderTextColor={colors.muted}
                        style={[
                          styles.input,
                          { backgroundColor: colors.surfaceSubtle, color: colors.text },
                          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                        ]}
                      />
                    </View>
                  </View>

                  {!linkedModule ? (
                    <View style={styles.field}>
                      <Text style={[styles.label, { color: colors.muted }]}>
                        {t('Текущее значение')}
                      </Text>
                      <TextInput
                        value={currentStr}
                        onChangeText={setCurrentStr}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={colors.muted}
                        style={[
                          styles.input,
                          { backgroundColor: colors.surfaceSubtle, color: colors.text },
                          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                        ]}
                      />
                    </View>
                  ) : null}

                  {/* Auto-link with Habits / Languages / Focus */}
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.muted }]}>
                      {t('Авто-подтяжка прогресса (по желанию)')}
                    </Text>
                    <View style={styles.linkChips}>
                      <Pressable
                        onPress={() => {
                          setLinkedModule(null);
                          setLinkedRefId(null);
                          setLinkedLabel('');
                        }}
                        style={[
                          styles.linkChip,
                          {
                            backgroundColor:
                              linkedModule === null
                                ? withAlpha(colors.modules.goals, colors.isDark ? 0.22 : 0.14)
                                : colors.surfaceSubtle,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.linkChipText,
                            {
                              color:
                                linkedModule === null ? colors.modules.goals : colors.muted,
                            },
                          ]}>
                          {t('Вручную')}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          setLinkedModule('focus');
                          setLinkedRefId(null);
                          setLinkedLabel(t('Фокус · Часы'));
                          if (!unit) setUnit('ч');
                        }}
                        style={[
                          styles.linkChip,
                          {
                            backgroundColor:
                              linkedModule === 'focus'
                                ? withAlpha(colors.modules.focus, colors.isDark ? 0.22 : 0.14)
                                : colors.surfaceSubtle,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.linkChipText,
                            {
                              color:
                                linkedModule === 'focus' ? colors.modules.focus : colors.muted,
                            },
                          ]}>
                          {t('Фокус (часы за год)')}
                        </Text>
                      </Pressable>

                      {linkOptions.habits.map((h) => {
                        const active = linkedModule === 'habits' && linkedRefId === h.id;
                        return (
                          <Pressable
                            key={h.id}
                            onPress={() => {
                              setLinkedModule('habits');
                              setLinkedRefId(h.id);
                              setLinkedLabel(`${t('Привычки')} · ${h.title}`);
                            }}
                            style={[
                              styles.linkChip,
                              {
                                backgroundColor: active
                                  ? withAlpha(colors.modules.habits, colors.isDark ? 0.22 : 0.14)
                                  : colors.surfaceSubtle,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.linkChipText,
                                { color: active ? colors.modules.habits : colors.muted },
                              ]}>
                              {t('Привычка')}: {h.title}
                            </Text>
                          </Pressable>
                        );
                      })}

                      {linkOptions.languages.map((lang) => {
                        const active = linkedModule === 'language' && linkedRefId === lang.id;
                        return (
                          <Pressable
                            key={lang.id}
                            onPress={() => {
                              setLinkedModule('language');
                              setLinkedRefId(lang.id);
                              setLinkedLabel(`${t('Языки')} · ${lang.name}`);
                              if (!unit) setUnit(t('слов'));
                            }}
                            style={[
                              styles.linkChip,
                              {
                                backgroundColor: active
                                  ? withAlpha(colors.modules.language, colors.isDark ? 0.22 : 0.14)
                                  : colors.surfaceSubtle,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.linkChipText,
                                { color: active ? colors.modules.language : colors.muted },
                              ]}>
                              {t('Словарь')}: {lang.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </>
              ) : null}

              {type === 'milestones' ? (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.muted }]}>
                    {t('Шаги (каждый с новой строки)')}
                  </Text>
                  <TextInput
                    value={milestonesText}
                    onChangeText={setMilestonesText}
                    multiline
                    placeholder={t('Закрыть базу A1\nВыучить 1000 слов\nСдать пробный B1')}
                    placeholderTextColor={colors.muted}
                    style={[
                      styles.textarea,
                      { backgroundColor: colors.surfaceSubtle, color: colors.text },
                      Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                    ]}
                  />
                </View>
              ) : null}
            </ScrollView>

            <View
              style={[
                styles.footer,
                !isDesktop ? styles.footerMobile : null,
              ]}>
              <Pressable
                onPress={onClose}
                style={[styles.cancelBtn, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.cancelText, { color: colors.text }]}>{t('Отмена')}</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSave()}
                disabled={!title.trim() || saving}
                style={[
                  styles.submitBtn,
                  {
                    backgroundColor: colors.accent,
                    opacity: !title.trim() || saving ? 0.45 : 1,
                  },
                ]}>
                <Text style={[styles.submitText, { color: colors.accentText }]}>
                  {editingGoal ? t('Сохранить') : t('Добавить цель')}
                </Text>
              </Pressable>
            </View>
          </View>
      </KeyboardAvoidingModalView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalRootSheet: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '86%',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardSheet: {
    maxWidth: '100%',
    maxHeight: '90%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 2,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  input: {
    height: 40,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textarea: {
    minHeight: 100,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  twoCols: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  typeTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  typeBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  typeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  typeHint: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2,
  },
  linkChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  linkChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  linkChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  footerMobile: {
    paddingBottom: 24,
  },
  cancelBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  cancelText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  submitBtn: {
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : null),
  },
  submitText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
