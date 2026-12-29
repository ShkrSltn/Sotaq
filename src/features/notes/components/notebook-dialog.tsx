import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyboardAvoidingModalView } from '@/components/keyboard-avoiding-modal-view';
import { useThemeColors, useViewport } from '@/theme/colors';

/** Window for the search and the trash. Appears at once: an animated field would miss the first keys. */
export function NotebookDialog({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingModalView
        style={[styles.root, isDesktop ? null : { paddingTop: Math.max(insets.top + 8, 12), paddingHorizontal: 10 }]}>
        <Pressable tabIndex={-1} style={styles.backdrop} onPress={onClose} />
        <View
          role="dialog"
          aria-label={label}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          {children}
        </View>
      </KeyboardAvoidingModalView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', paddingTop: 88, paddingHorizontal: 16 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 12, 16, 0.5)' },
  card: { width: '100%', maxWidth: 560, maxHeight: '76%', borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
});
