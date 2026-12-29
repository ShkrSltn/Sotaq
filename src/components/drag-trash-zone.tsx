import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { WebDragBox, type WebDomDragEvent } from '@/components/web-drag-box';
import type { ThemeColors } from '@/theme/colors';
import { t, useLocale } from '@/i18n';

type Props = {
  visible: boolean;
  label?: string;
  colors: ThemeColors;
  onDropDelete: (event: WebDomDragEvent) => void;
};

export function DragTrashZone({ visible, label = t('Удалить'), colors, onDropDelete }: Props) {
  if (Platform.OS !== 'web' || !visible) {
    return null;
  }
  return <DragTrashZoneInner label={label} colors={colors} onDropDelete={onDropDelete} />;
}

function DragTrashZoneInner({
  label,
  colors,
  onDropDelete,
}: Omit<Props, 'visible'> & { label: string }) {
  useLocale();

  const [isOver, setIsOver] = useState(false);

  return (
    <Animated.View
      pointerEvents="box-none"
      entering={FadeInUp.duration(130)}
      exiting={FadeOutDown.duration(110)}
      style={styles.anchor}>
      <WebDragBox
        onDragOver={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
          }
          if (!isOver) {
            setIsOver(true);
          }
        }}
        onDragLeave={() => {
          setIsOver(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsOver(false);
          onDropDelete(event);
        }}
        style={[
          styles.zone,
          {
            backgroundColor: isOver ? colors.danger : colors.dangerBg,
            borderColor: colors.danger,
          },
          isOver ? styles.zoneActive : null,
        ]}>
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: isOver
                ? 'rgba(255, 255, 255, 0.22)'
                : 'rgba(240, 106, 96, 0.16)',
            },
          ]}>
          <AppIcon name="trash" size="sm" color={isOver ? colors.accentText : colors.danger} />
        </View>
        <Text
          style={[styles.title, { color: isOver ? colors.accentText : colors.danger }]}
          numberOfLines={1}>
          {isOver ? t('Отпустите для удаления') : label}
        </Text>
        {!isOver ? (
          <Text style={[styles.hint, { color: colors.muted }]} numberOfLines={1}>{t('· перетащите сюда')}</Text>
        ) : null}
      </WebDragBox>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 12,
    alignItems: 'center',
    zIndex: 999,
  },
  zone: {
    width: '100%',
    maxWidth: 960,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px)',
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.32)',
          transition: 'background-color 120ms ease, transform 120ms ease, border-style 120ms ease',
        } as object)
      : null),
  },
  zoneActive: {
    borderStyle: 'solid',
    transform: [{ scale: 1.015 }],
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
  },
  hint: {
    fontSize: 12,
    fontWeight: '500',
  },
});
