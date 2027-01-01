import {
  type ComponentRef,
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { AppIcon } from '@/components/app-icon';
import { t } from '@/i18n';
import { useThemeColors } from '@/theme/colors';

const SHIFT_MS = 170;
/** Distance from the edge of the scroll area where dragging starts to scroll it. */
const EDGE = 72;
const SCROLL_STEP = 9;

type ScrollMetrics = { offset: number; content: number; viewport: number };

export type SortableScroll = {
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  metrics: RefObject<ScrollMetrics>;
  listeners: RefObject<Set<() => void>>;
};

/** Connects a ScrollView to the lists inside it, so they can scroll it while dragging. */
export function useSortableScroll() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const metrics = useRef<ScrollMetrics>({ offset: 0, content: 0, viewport: 0 });
  const listeners = useRef(new Set<() => void>());

  const scroll = useMemo<SortableScroll>(() => ({ scrollRef, metrics, listeners }), []);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    metrics.current.offset = event.nativeEvent.contentOffset.y;
    listeners.current.forEach((listener) => listener());
  }, []);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    metrics.current.viewport = event.nativeEvent.layout.height;
  }, []);
  const onContentSizeChange = useCallback((_width: number, height: number) => {
    metrics.current.content = height;
  }, []);

  return {
    scroll,
    scrollRef,
    scrollProps: { onScroll, onLayout, onContentSizeChange, scrollEventThrottle: 16 },
  };
}

type HandleApi = {
  begin: (id: string) => void;
  move: (dy: number, pageY: number) => void;
  end: (commit: boolean) => void;
  step: (id: string, direction: -1 | 1) => void;
};

const HandleContext = createContext<{ api: HandleApi; id: string } | null>(null);

type DragState = {
  id: string;
  dy: number;
  height: number;
  /** The row has been dropped and is sliding into its new place. */
  settling: boolean;
};

type Props<T extends { id: string }> = {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  onReorder: (orderedIds: string[]) => void;
  scroll?: SortableScroll;
};

/** Vertical list reordered by dragging a `SortableHandle` placed inside each row. */
export function SortableList<T extends { id: string }>({
  items,
  renderItem,
  onReorder,
  scroll,
}: Props<T>) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const heights = useRef(new Map<string, number>());
  const [drag, setDrag] = useState<DragState | null>(null);
  const [target, setTarget] = useState<number | null>(null);

  const latest = useRef({ items, onReorder });
  const session = useRef<{
    id: string;
    gestureDy: number;
    startOffset: number;
    pageY: number;
    top: number;
    bottom: number;
    dy: number;
    target: number;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    latest.current = { items, onReorder };
  });

  const api = useMemo<HandleApi>(() => {
    const heightOf = (id: string) => heights.current.get(id) ?? 0;
    const sum = (list: { id: string }[]) => list.reduce((acc, item) => acc + heightOf(item.id), 0);

    const update = () => {
      const s = session.current;
      if (!s) return;
      const list = latest.current.items;
      const from = list.findIndex((item) => item.id === s.id);
      if (from < 0) return;
      const height = heightOf(s.id);
      const top = sum(list.slice(0, from));
      const scrolled = scroll ? scroll.metrics.current.offset - s.startOffset : 0;
      s.dy = Math.max(-top, Math.min(sum(list) - top - height, s.gestureDy + scrolled));

      // A row gives way once the dragged one covers its middle.
      let next = from;
      let edge = top;
      for (let i = from - 1; i >= 0; i -= 1) {
        edge -= heightOf(list[i].id);
        if (top + s.dy < edge + heightOf(list[i].id) / 2) next = i;
      }
      edge = top + height;
      for (let i = from + 1; i < list.length; i += 1) {
        if (top + height + s.dy > edge + heightOf(list[i].id) / 2) next = i;
        edge += heightOf(list[i].id);
      }
      s.target = next;
      setTarget(next);
      setDrag({ id: s.id, dy: s.dy, height, settling: false });
    };

    const stop = () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      scroll?.listeners.current.delete(update);
    };

    const autoScroll = () => {
      const s = session.current;
      // pageY stays 0 until the finger has moved.
      if (!s || !scroll || !s.pageY || s.bottom <= s.top) return;
      const direction = s.pageY < s.top + EDGE ? -1 : s.pageY > s.bottom - EDGE ? 1 : 0;
      if (!direction) return;
      // Stop at the ends of the list rather than scrolling the whole page away.
      const scrolled = scroll.metrics.current.offset - s.startOffset;
      const wanted = s.gestureDy + scrolled;
      if (direction > 0 ? wanted > s.dy + 1 : wanted < s.dy - 1) return;
      const { offset, content, viewport } = scroll.metrics.current;
      const nextOffset = Math.max(
        0,
        Math.min(Math.max(0, content - viewport), offset + direction * SCROLL_STEP),
      );
      if (nextOffset !== offset) {
        scroll.scrollRef.current?.scrollTo({ y: nextOffset, animated: false });
      }
    };

    const moveItem = (from: number, to: number) => {
      const ids = latest.current.items.map((item) => item.id);
      const [id] = ids.splice(from, 1);
      ids.splice(to, 0, id);
      latest.current.onReorder(ids);
    };

    return {
      begin: (id) => {
        stop();
        if (settleTimer.current) clearTimeout(settleTimer.current);
        session.current = {
          id,
          gestureDy: 0,
          startOffset: scroll?.metrics.current.offset ?? 0,
          pageY: 0,
          top: 0,
          bottom: 0,
          dy: 0,
          target: latest.current.items.findIndex((item) => item.id === id),
        };
        update();
        if (scroll) {
          scroll.listeners.current.add(update);
          if (Platform.OS === 'web') {
            // The web ScrollView claims the touch on every scroll and warns when refused.
            const responder = scroll.scrollRef.current?.getScrollResponder() as
              | { isTouching?: boolean }
              | undefined;
            if (responder) responder.isTouching = false;
          }
          const node = scroll.scrollRef.current?.getNativeScrollRef?.() ?? scroll.scrollRef.current;
          (node as unknown as ComponentRef<typeof View> | null)?.measureInWindow(
            (_x, y, _width, height) => {
              if (session.current) {
                session.current.top = y;
                session.current.bottom = y + height;
              }
            },
          );
          timer.current = setInterval(autoScroll, 16);
        }
      },
      move: (dy, pageY) => {
        if (!session.current) return;
        session.current.gestureDy = dy;
        session.current.pageY = pageY;
        update();
      },
      end: (commit) => {
        const s = session.current;
        stop();
        session.current = null;
        if (!s) return;
        const list = latest.current.items;
        const from = list.findIndex((item) => item.id === s.id);
        const to = commit ? s.target : from;
        let residual = s.dy;
        if (from >= 0 && to !== from) {
          residual -=
            to > from ? sum(list.slice(from + 1, to + 1)) : -sum(list.slice(to, from));
          moveItem(from, to);
        }
        // The row already has its new slot: start from where it was let go, then slide in.
        setTarget(null);
        const height = heightOf(s.id);
        setDrag({ id: s.id, dy: residual, height, settling: false });
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (session.current) return;
            setDrag({ id: s.id, dy: 0, height, settling: true });
            settleTimer.current = setTimeout(() => setDrag(null), SHIFT_MS);
          });
        });
      },
      step: (id, direction) => {
        if (session.current) return;
        const from = latest.current.items.findIndex((item) => item.id === id);
        const to = from + direction;
        if (from >= 0 && to >= 0 && to < latest.current.items.length) moveItem(from, to);
      },
    };
  }, [scroll]);

  useEffect(
    () => () => {
      session.current = null;
      if (timer.current) clearInterval(timer.current);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    [],
  );

  const rows = items.map((item, index) => (
    <HandleContext.Provider key={item.id} value={{ api, id: item.id }}>
      {renderItem(item, index)}
    </HandleContext.Provider>
  ));

  const activeIndex = drag ? items.findIndex((item) => item.id === drag.id) : -1;

  return (
    <View>
      {items.map((item, index) => {
        const active = drag?.id === item.id;
        let shift = 0;
        if (active) {
          shift = drag.dy;
        } else if (drag && target !== null && activeIndex >= 0) {
          if (index > activeIndex && index <= target) shift = -drag.height;
          else if (index < activeIndex && index >= target) shift = drag.height;
        }
        // Rows glide only while something is held; on drop the layout itself has moved.
        const animated = !reducedMotion && (active ? drag.settling : target !== null);
        return (
          <Animated.View
            key={item.id}
            onLayout={(event) => {
              heights.current.set(item.id, event.nativeEvent.layout.height);
            }}
            style={[
              active
                ? [styles.active, { backgroundColor: colors.surfaceActive }]
                : null,
              {
                transform: [{ translateY: shift }],
                transitionProperty: 'transform',
                transitionDuration: animated ? SHIFT_MS : 0,
                transitionTimingFunction: 'ease-out',
              },
            ]}>
            {rows[index]}
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Grip that drags its row. Arrow keys and screen reader actions move it one step. */
export function SortableHandle({ compact = false }: { compact?: boolean }) {
  const colors = useThemeColors();
  const context = useContext(HandleContext);
  const contextRef = useRef(context);
  useEffect(() => {
    contextRef.current = context;
  });

  const [responder, setResponder] = useState<ReturnType<typeof PanResponder.create> | null>(null);
  useEffect(() => {
    setResponder(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => contextRef.current?.api.begin(contextRef.current.id),
        onPanResponderMove: (_event, gesture) =>
          contextRef.current?.api.move(gesture.dy, gesture.moveY),
        onPanResponderRelease: () => contextRef.current?.api.end(true),
        onPanResponderTerminate: () => contextRef.current?.api.end(false),
      }),
    );
  }, []);

  if (!context) return null;
  const { api, id } = context;

  const webProps =
    Platform.OS === 'web'
      ? ({
          tabIndex: 0,
          onKeyDown: (event: { key: string; preventDefault: () => void }) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            api.step(id, event.key === 'ArrowUp' ? -1 : 1);
          },
        } as object)
      : null;

  return (
    <View
      {...responder?.panHandlers}
      {...webProps}
      accessible
      accessibilityRole="button"
      accessibilityLabel={t('Переместить')}
      accessibilityActions={[
        { name: 'increment', label: t('Ниже') },
        { name: 'decrement', label: t('Выше') },
      ]}
      onAccessibilityAction={(event) =>
        api.step(id, event.nativeEvent.actionName === 'decrement' ? -1 : 1)
      }
      hitSlop={8}
      style={[styles.handle, compact ? styles.handleCompact : null]}>
      <AppIcon name="grip" size={15} color={colors.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  active: {
    zIndex: 10,
    borderRadius: 12,
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
  },
  handle: {
    width: 24,
    height: 28,
    marginLeft: -8,
    marginRight: -6,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.6,
    ...(Platform.OS === 'web'
      ? ({ cursor: 'grab', touchAction: 'none', userSelect: 'none' } as object)
      : null),
  },
  handleCompact: {
    height: 24,
    marginTop: -2,
  },
});
