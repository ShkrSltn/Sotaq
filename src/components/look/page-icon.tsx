import { Image, Platform, Text, View } from 'react-native';

import { AppIcon, type IconName } from '@/components/app-icon';
import { themeColors } from '@/theme/colors';

import { GLYPHS } from './glyphs';
import { ICON_COLORS, parseIcon } from './look';

export const EMOJI_FONT = Platform.select({
  web: '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
});

export function Emoji({ emoji, size }: { emoji: string; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Text
        allowFontScaling={false}
        style={{
          // The drawing is wider than the font size
          width: size * 1.5,
          maxWidth: 'none' as '100%',
          flexShrink: 0,
          textAlign: 'center',
          fontFamily: EMOJI_FONT,
          fontSize: size * 0.94,
          lineHeight: size * 1.16,
          color: themeColors.text,
        }}>
        {emoji}
      </Text>
    </View>
  );
}

/** Icon the user chose, whatever it is: an emoji, a line icon or a picture. */
export function PageIcon({
  icon,
  size,
  color = themeColors.muted,
  fallback = 'notes',
}: {
  icon: string | null | undefined;
  size: number;
  color?: string;
  /** Shown when nothing is chosen. */
  fallback?: IconName;
}) {
  const parsed = parseIcon(icon);
  if (parsed.kind === 'emoji') return <Emoji emoji={parsed.emoji} size={size} />;
  if (parsed.kind === 'image') {
    return (
      <Image
        source={{ uri: parsed.url }}
        resizeMode="cover"
        style={{ width: size, height: size, borderRadius: Math.max(3, size * 0.16) }}
      />
    );
  }
  const Glyph = parsed.kind === 'glyph' ? GLYPHS[parsed.name]?.[0] : undefined;
  if (!Glyph || parsed.kind !== 'glyph') {
    return <AppIcon name={parsed.kind === 'basic' ? parsed.name : fallback} size={size} color={color} />;
  }
  return <Glyph size={size} color={ICON_COLORS[parsed.color].hex ?? color} strokeWidth={size > 40 ? 1.6 : 1.85} />;
}
