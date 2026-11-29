import { type ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import {
  useKeyboardInset,
  useKeyboardState,
} from '@/components/keyboard-context';

export { useKeyboardInset, useKeyboardState };

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Modal root container that keeps dialogs and bottom sheets above the
 * virtual keyboard across iOS, Android (including transparent Modals),
 * and Mobile Web (`visualViewport`).
 *
 * Important: child sheets must use normal flex layout (e.g. parent
 * `justifyContent: 'flex-end'` on mobile) rather than `position: 'absolute', bottom: 0`
 * so `paddingBottom` lifts them cleanly above the keyboard.
 */
export function KeyboardAvoidingModalView({ children, style }: Props) {
  const { height } = useKeyboardState();

  return (
    <View
      style={[
        style,
        height > 0 ? { paddingBottom: height } : null,
      ]}>
      {children}
    </View>
  );
}
