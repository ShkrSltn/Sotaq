import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/app-icon';
import { RipplePressable } from '@/components/ripple-pressable';
import { FEATURE_GROUPS, type FeatureDefinition, type FeatureKey } from '@/features/registry';
import { t, useLocale } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

type Props = {
  visible: boolean;
  /** Every section the user can open, in the user's own order. */
  features: readonly FeatureDefinition[];
  currentKey?: FeatureKey;
  user: { displayName: string; username: string };
  onSelect: (feature: FeatureDefinition) => void;
  onCustomize: () => void;
  onLogout: () => void;
  onClose: () => void;
};

/** Map of the whole app: all sections by meaning, with the open one marked. */
export function MobileSectionsSheet({
  visible,
  features,
  currentKey,
  user,
  onSelect,
  onCustomize,
  onLogout,
  onClose,
}: Props) {
  useLocale();

  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top + 24 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Закрыть')}
          style={styles.backdrop}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{t('Разделы')}</Text>
            <RipplePressable
              accessibilityRole="button"
              accessibilityLabel={t('Закрыть')}
              onPress={onClose}
              style={styles.closeBtn}>
              <AppIcon name="close" size="md" color={colors.muted} />
            </RipplePressable>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            {FEATURE_GROUPS.map((group) => {
              const items = features.filter((feature) => feature.group === group.key);
              if (items.length === 0) return null;
              return (
                <View key={group.key} style={styles.group}>
                  <Text style={[styles.caption, { color: colors.muted }]}>{t(group.title)}</Text>
                  <View style={styles.grid}>
                    {items.map((feature) => {
                      const active = feature.key === currentKey;
                      return (
                        <RipplePressable
                          key={feature.key}
                          accessibilityRole="button"
                          accessibilityLabel={t(feature.title)}
                          accessibilityState={{ selected: active }}
                          onPress={() => onSelect(feature)}
                          style={[
                            styles.tile,
                            {
                              backgroundColor: active ? colors.surfaceActive : colors.surfaceSubtle,
                              borderColor: active ? colors.accent : 'transparent',
                            },
                          ]}>
                          <AppIcon
                            name={feature.icon}
                            size={19}
                            color={active ? colors.accent : colors.muted}
                          />
                          <Text style={[styles.tileLabel, { color: colors.text }]} numberOfLines={2}>
                            {t(feature.title)}
                          </Text>
                        </RipplePressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.line }]}>
            <View style={styles.profile}>
              <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                {user.displayName}
              </Text>
              <Text style={[styles.profileHandle, { color: colors.muted }]} numberOfLines={1}>
                @{user.username}
              </Text>
            </View>
            <RipplePressable
              accessibilityRole="button"
              accessibilityLabel={t('Настроить страницы')}
              onPress={onCustomize}
              style={[styles.footerBtn, { backgroundColor: colors.surfaceSubtle }]}>
              <AppIcon name="filter" size="sm" color={colors.muted} />
              <Text style={[styles.footerBtnText, { color: colors.text }]}>{t('Настроить')}</Text>
            </RipplePressable>
            <RipplePressable
              accessibilityRole="button"
              accessibilityLabel={t('Выйти из аккаунта')}
              onPress={onLogout}
              style={[styles.footerBtn, { backgroundColor: colors.surfaceSubtle }]}>
              <AppIcon name="logout" size="sm" color={colors.muted} />
            </RipplePressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(10, 12, 16, 0.52)',
  },
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 18,
    paddingRight: 8,
    paddingTop: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    gap: 14,
  },
  group: {
    gap: 6,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  tileLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  profile: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  profileName: {
    fontSize: 13,
    fontWeight: '500',
  },
  profileHandle: {
    fontSize: 11,
  },
  footerBtn: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  footerBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
