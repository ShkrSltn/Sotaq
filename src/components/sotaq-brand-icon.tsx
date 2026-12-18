import { Image, type ImageStyle, type StyleProp } from 'react-native';

const BRAND_ICON_SOURCE = require('../../assets/images/icon.png');

type Props = {
  size?: number;
  rounded?: boolean;
  style?: StyleProp<ImageStyle>;
};

export function SotaqBrandIcon({ size = 26, rounded = true, style }: Props) {
  return (
    <Image
      source={BRAND_ICON_SOURCE}
      accessibilityIgnoresInvertColors
      style={[
        {
          width: size,
          height: size,
          borderRadius: rounded ? Math.round(size * 0.24) : 0,
        },
        style,
      ]}
    />
  );
}
