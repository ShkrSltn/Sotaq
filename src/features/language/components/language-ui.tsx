import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import {
  VOCAB_STATUS_META,
  VOCAB_STATUS_ORDER,
  type VocabStatus,
} from '@/features/language/types';
import { t } from '@/i18n';
import { useThemeColors, useViewport, withAlpha } from '@/theme/colors';

export const webOnly = (style: object) => (Platform.OS === 'web' ? (style as ViewStyle) : null);

export function readFlag(key: string): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function readChoice<T extends string>(key: string, options: readonly T[]): T {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return options[0];
  try {
    const saved = window.localStorage.getItem(key);
    return options.find((option) => option === saved) ?? options[0];
  } catch {
    return options[0];
  }
}

export function saveChoice(key: string, value: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The choice lasts until the page is closed
  }
}

export function isTyping(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
}

export const isDialogOpen = () => Boolean(document.querySelector('[aria-modal="true"]'));

export function IconButton({
  icon,
  label,
  active = false,
  size,
  onPress,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  size?: number;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={({ hovered }: { hovered?: boolean }) => [
        styles.iconButton,
        isDesktop ? null : styles.iconButtonMobile,
        hovered ? { backgroundColor: colors.surfaceSubtle } : null,
      ]}>
      <AppIcon
        name={icon}
        size={size ?? (isDesktop ? 16 : 20)}
        color={active ? colors.accent : colors.muted}
      />
    </Pressable>
  );
}

export function TextButton({
  label,
  icon,
  primary = false,
  onPress,
}: {
  label: string;
  icon?: IconName;
  primary?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const color = primary ? colors.accentText : colors.text;
  return (
    <Pressable
      role="button"
      onPress={onPress}
      style={({ hovered }: { hovered?: boolean }) => [
        styles.textButton,
        isDesktop ? null : styles.textButtonMobile,
        {
          backgroundColor: primary
            ? withAlpha(colors.accent, hovered ? 0.88 : 1)
            : hovered
              ? colors.surfaceActive
              : colors.surfaceSubtle,
        },
      ]}>
      {icon ? <AppIcon name={icon} size={15} color={color} /> : null}
      <Text numberOfLines={1} style={[styles.textButtonLabel, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A quiet switch between a few options. */
export function Segments<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { key: T; label: string; count?: number; color?: string; dot?: string }[];
  value: T | null;
  onChange: (key: T) => void;
  label: string;
}) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  return (
    <View role="radiogroup" aria-label={label} style={styles.segments}>
      {options.map((option) => {
        const active = option.key === value;
        return (
          <Pressable
            key={option.key}
            role="radio"
            aria-checked={active}
            onPress={() => onChange(option.key)}
            style={({ hovered }: { hovered?: boolean }) => [
              styles.segment,
              isDesktop ? null : styles.segmentMobile,
              active
                ? {
                    backgroundColor: option.color
                      ? withAlpha(option.color, 0.24)
                      : colors.surfaceActive,
                  }
                : hovered
                  ? { backgroundColor: colors.surfaceSubtle }
                  : null,
            ]}>
            {option.dot ? <View style={[styles.dot, { backgroundColor: option.dot }]} /> : null}
            <Text style={[styles.segmentLabel, { color: active ? colors.text : colors.muted }]}>
              {option.label}
              {option.count !== undefined ? (
                <Text style={{ color: colors.muted }}>{`  ${option.count}`}</Text>
              ) : null}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function StatusPicker({
  status,
  onChange,
}: {
  status: VocabStatus;
  onChange: (status: VocabStatus) => void;
}) {
  return (
    <Segments
      label={t('Статус слова')}
      value={status}
      onChange={onChange}
      options={VOCAB_STATUS_ORDER.map((key) => ({
        key,
        label: t(VOCAB_STATUS_META[key].label),
        color: VOCAB_STATUS_META[key].dotColor,
      }))}
    />
  );
}

export function StatusDot({ status }: { status: VocabStatus }) {
  return <View style={[styles.dot, { backgroundColor: VOCAB_STATUS_META[status].dotColor }]} />;
}

/** Looks like plain text; a click puts the caret in it, leaving it saves. */
export function EditableText({
  value,
  label,
  placeholder,
  style,
  required = false,
  autoFocus = false,
  onSave,
}: {
  value: string;
  label: string;
  placeholder: string;
  style?: StyleProp<TextStyle>;
  required?: boolean;
  autoFocus?: boolean;
  onSave: (value: string) => void;
}) {
  const colors = useThemeColors();
  const [draft, setDraft] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);

  const save = () => {
    const next = draft?.trim();
    if (next !== undefined && next !== value && (next || !required)) onSave(next);
  };
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  // The field may disappear without losing focus first, for example on "Back"
  useEffect(() => () => latest.current(), []);

  return (
    <TextInput
      multiline
      aria-label={label}
      value={draft ?? value}
      placeholder={placeholder}
      placeholderTextColor={withAlpha(colors.muted, 0.7)}
      autoFocus={autoFocus}
      onFocus={() => setDraft(value)}
      onChangeText={(text) => setDraft(text.replace(/\n/g, ' '))}
      onBlur={() => {
        save();
        setDraft(null);
      }}
      onKeyPress={(event) => {
        if (Platform.OS !== 'web') return;
        const native = event.nativeEvent as unknown as KeyboardEvent;
        if (native.isComposing) return;
        if (native.key === 'Enter') {
          event.preventDefault();
          (event.target as unknown as HTMLElement).blur();
        } else if (native.key === 'Escape') {
          const field = event.target as unknown as HTMLElement;
          setDraft(null);
          latest.current = () => {};
          setTimeout(() => field.blur(), 0);
        }
      }}
      {...(Platform.OS === 'web'
        ? { onPointerEnter: () => setHovered(true), onPointerLeave: () => setHovered(false) }
        : null)}
      style={[
        styles.editable,
        { color: colors.text },
        style,
        draft !== null || hovered ? { backgroundColor: colors.surfaceSubtle } : null,
      ]}
    />
  );
}

/** Shows its content only when the wait becomes noticeable. */
export function Delayed({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 200);
    return () => clearTimeout(timer);
  }, []);
  return visible ? children : null;
}

export function ListSkeleton() {
  const colors = useThemeColors();
  return (
    <Delayed>
      <View aria-label={t('Загрузка…')} style={styles.skeleton}>
        {(['62%', '48%', '70%', '55%', '64%', '40%'] as const).map((width, index) => (
          <View
            key={index}
            style={[styles.skeletonLine, { width, backgroundColor: colors.surfaceSubtle }]}
          />
        ))}
      </View>
    </Delayed>
  );
}

export function Message({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  const colors = useThemeColors();
  return (
    <View style={styles.message}>
      <Text style={[styles.messageTitle, { color: colors.text }]}>{title}</Text>
      {text ? <Text style={[styles.messageText, { color: colors.muted }]}>{text}</Text> : null}
      {children ? <View style={styles.messageActions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: { width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  iconButtonMobile: { width: 44, height: 44 },
  textButton: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  textButtonMobile: { height: 44, paddingHorizontal: 16 },
  textButtonLabel: { fontSize: 13, fontWeight: '500' },
  segments: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  segment: { height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10, borderRadius: 6 },
  segmentMobile: { height: 44 },
  segmentLabel: { fontSize: 13, fontWeight: '500' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  editable: {
    marginHorizontal: -8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 0,
    fontSize: 14,
    ...(Platform.OS === 'web'
      ? ({ outlineStyle: 'none', resize: 'none', fieldSizing: 'content' } as object)
      : null),
  },
  skeleton: { padding: 18, gap: 24 },
  skeletonLine: { height: 14, borderRadius: 4 },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 28 },
  messageTitle: { fontSize: 15, fontWeight: '500', textAlign: 'center' },
  messageText: { fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 380 },
  messageActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
});
