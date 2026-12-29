import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Keyboard, Platform, type StyleProp, View, type ViewStyle } from 'react-native';

export type KeyboardState = {
  /** Current on-screen keyboard height in px (0 when hidden). */
  height: number;
  /** True whenever the virtual keyboard is currently visible. */
  isVisible: boolean;
  /** Visual viewport height on Web (null on native). */
  viewportHeight: number | null;
};

const DEFAULT_STATE: KeyboardState = {
  height: 0,
  isVisible: false,
  viewportHeight: null,
};

const KeyboardContext = createContext<KeyboardState>(DEFAULT_STATE);

function isEditableDomElement(el: EventTarget | null): el is HTMLElement {
  if (!el || typeof HTMLElement === 'undefined' || !(el instanceof HTMLElement)) {
    return false;
  }
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
}

function scrollFocusedElementIntoView() {
  if (typeof document === 'undefined') {
    return;
  }
  const active = document.activeElement;
  if (!isEditableDomElement(active)) {
    return;
  }
  try {
    active.scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: 'smooth',
    });
  } catch {
    try {
      active.scrollIntoView(false);
    } catch {
      // Ignore environments where scrollIntoView is unsupported
    }
  }
}

/**
 * Global keyboard service provider:
 * - Tracks virtual keyboard height via a single listener on iOS, Android, and Mobile Web (`visualViewport`).
 * - Automatically scrolls focused inputs/textareas into the visible area above the keyboard on Mobile Web.
 */
export function KeyboardProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<KeyboardState>(DEFAULT_STATE);

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined') {
        return;
      }

      const vv = window.visualViewport;
      let scrollTimer: ReturnType<typeof setTimeout> | null = null;
      let baselineHeight = window.innerHeight;

      const scheduleScroll = (delayMs = 120) => {
        if (scrollTimer) {
          clearTimeout(scrollTimer);
        }
        scrollTimer = setTimeout(() => {
          scrollFocusedElementIntoView();
        }, delayMs);
      };

      const updateViewport = () => {
        const innerH = window.innerHeight;
        if (!vv) {
          return;
        }
        // Track largest non-keyboard height so browsers that resize innerHeight
        // along with visualViewport still report keyboard inset accurately.
        if (vv.height > baselineHeight) {
          baselineHeight = vv.height;
        }
        // Without a focused field there is no keyboard: the window itself got shorter
        // (browser toolbar, split screen). Treating that as a keyboard hides the tab bar.
        if (!isEditableDomElement(document.activeElement)) {
          baselineHeight = vv.height;
        }
        const referenceHeight = Math.max(innerH, baselineHeight);
        const raw = isEditableDomElement(document.activeElement)
          ? referenceHeight - vv.height - vv.offsetTop
          : 0;
        const nextHeight = raw > 80 ? Math.round(raw) : 0;
        const nextViewportHeight = Math.round(vv.height);

        setState((prev) =>
          prev.height === nextHeight && prev.viewportHeight === nextViewportHeight
            ? prev
            : {
                height: nextHeight,
                isVisible: nextHeight > 0,
                viewportHeight: nextViewportHeight,
              },
        );

        if (nextHeight > 0) {
          scheduleScroll(90);
        }
      };

      const handleFocusIn = (event: FocusEvent) => {
        if (!isEditableDomElement(event.target)) {
          return;
        }
        // Wait for mobile keyboard animation to settle, then ensure field is visible
        scheduleScroll(220);
      };

      const handleOrientationChange = () => {
        baselineHeight = window.innerHeight;
        updateViewport();
      };

      updateViewport();
      vv?.addEventListener('resize', updateViewport);
      vv?.addEventListener('scroll', updateViewport);
      window.addEventListener('focusin', handleFocusIn, true);
      window.addEventListener('orientationchange', handleOrientationChange);

      return () => {
        if (scrollTimer) {
          clearTimeout(scrollTimer);
        }
        vv?.removeEventListener('resize', updateViewport);
        vv?.removeEventListener('scroll', updateViewport);
        window.removeEventListener('focusin', handleFocusIn, true);
        window.removeEventListener('orientationchange', handleOrientationChange);
      };
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const height = Math.max(0, Math.round(event.endCoordinates?.height ?? 0));
      setState({ height, isVisible: height > 0, viewportHeight: null });
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setState(DEFAULT_STATE);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const value = useMemo(() => state, [state]);
  return <KeyboardContext.Provider value={value}>{children}</KeyboardContext.Provider>;
}

export function useKeyboardState(): KeyboardState {
  return useContext(KeyboardContext);
}

export function useKeyboardInset(): number {
  return useContext(KeyboardContext).height;
}

type ScreenProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Full-screen wrapper for routes rendered outside AppShell (e.g. Login / Setup).
 * Shrinks available height above the keyboard on iOS and Mobile Web
 * (Android already resizes non-modal windows via `softwareKeyboardLayoutMode: "resize"`).
 */
export function KeyboardAvoidingScreen({ children, style }: ScreenProps) {
  const { height } = useKeyboardState();
  const applyPadding = Platform.OS !== 'android' && height > 0;

  return (
    <View style={[style, applyPadding ? { paddingBottom: height } : null]}>
      {children}
    </View>
  );
}
