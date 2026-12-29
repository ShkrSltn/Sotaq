import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { AppIcon, type IconName } from '@/components/app-icon';
import { BLOCK_TYPE_CATALOG, type NoteBlockType } from '@/features/notes/types';
import { themeColors } from '@/theme/colors';

import type { EditorLabels } from './labels';

/** Viewport coordinates of what a popup belongs to. */
export type Anchor = { left: number; right: number; top: number; bottom: number };
export type KeyHandlerRef = RefObject<((event: KeyboardEvent) => boolean) | null>;

export type MenuItem = {
  key: string;
  label: string;
  icon?: IconName;
  swatch?: string;
  hint?: string;
  danger?: boolean;
  checked?: boolean;
  onSelect: () => void;
};

const GAP = 6;
const EDGE = 8;

/**
 * Popup inside the scrolled page, so it moves together with the text it belongs to.
 * Flips when there is no room. On phones it is a sheet at the bottom of the screen.
 */
export function Floating({
  anchor,
  side = 'below',
  sheet = false,
  sheetBottom = 0,
  className,
  onClose,
  children,
}: {
  anchor: Anchor;
  side?: 'above' | 'below';
  sheet?: boolean;
  sheetBottom?: number;
  className: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0, top: 0, left: 0 });
  const { left, right, top, bottom } = anchor;

  useLayoutEffect(() => {
    const element = ref.current;
    const root = element?.closest<HTMLElement>('.nb-scroll');
    if (!element || !root || sheet) return;
    const place = () => {
      const view = root.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = element;
      const roomBelow = view.bottom - bottom - GAP - EDGE;
      const roomAbove = top - view.top - GAP - EDGE;
      const above =
        side === 'above' ? roomAbove >= height || roomAbove > roomBelow : roomBelow < height && roomAbove > roomBelow;
      const x = side === 'above' && right > left ? (left + right - width) / 2 : left;
      const maxX = view.left + root.clientWidth - width - EDGE;
      setStyle({
        top: (above ? top - GAP - height : bottom + GAP) - view.top + root.scrollTop,
        left: Math.max(view.left + EDGE, Math.min(x, maxX)) - view.left,
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => observer.disconnect();
  }, [left, right, top, bottom, side, sheet]);

  useEffect(() => {
    if (!onClose) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [onClose]);

  return (
    <div ref={ref} className={`nb-float ${className}${sheet ? ' nb-sheet-menu' : ''}`} style={sheet ? { bottom: sheetBottom } : style}>
      {children}
    </div>
  );
}

/**
 * Keyboard-driven list. With `keysRef` the caret stays in the text and the editor
 * forwards its keys here; without it the list takes the focus.
 */
export function MenuList({
  items,
  label,
  keysRef,
  emptyText,
  onClose,
}: {
  items: MenuItem[];
  label: string;
  keysRef?: KeyHandlerRef;
  emptyText?: string;
  onClose: () => void;
}) {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const index = Math.min(active, items.length - 1);

  const handleKey = (event: KeyboardEvent | ReactKeyboardEvent): boolean => {
    if (event.key === 'Escape') {
      onClose();
      return true;
    }
    if (items.length === 0) return false;
    if (event.key === 'ArrowDown') setActive((index + 1) % items.length);
    else if (event.key === 'ArrowUp') setActive((index - 1 + items.length) % items.length);
    else if (event.key === 'Enter' || event.key === 'Tab') items[index].onSelect();
    else return false;
    return true;
  };

  useEffect(() => {
    if (!keysRef) return;
    keysRef.current = handleKey;
    return () => {
      keysRef.current = null;
    };
  });

  useEffect(() => {
    if (!keysRef) ref.current?.focus({ preventScroll: true });
  }, [keysRef]);

  useEffect(() => {
    ref.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      className="nb-menu"
      onKeyDown={(event) => {
        if (!keysRef && handleKey(event)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}>
      {items.length === 0 ? <div className="nb-menu-empty">{emptyText}</div> : null}
      {items.map((item, i) => (
        <button
          key={item.key}
          type="button"
          role="menuitem"
          tabIndex={-1}
          data-active={i === index ? '' : undefined}
          data-danger={item.danger ? '' : undefined}
          className="nb-menu-item"
          onMouseMove={() => setActive(i)}
          onMouseDown={(event) => event.preventDefault()}
          onClick={item.onSelect}>
          {item.swatch ? <span className="nb-swatch" style={{ background: item.swatch }} /> : null}
          {item.icon ? (
            <AppIcon
              name={item.icon}
              size={16}
              color={item.danger ? themeColors.danger : themeColors.muted}
            />
          ) : null}
          <span className="nb-menu-label">{item.label}</span>
          {item.checked ? <AppIcon name="check" size={14} color={themeColors.accent} /> : null}
          {item.hint ? <span className="nb-menu-hint">{item.hint}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** Blocks matching what is typed after "/", best matches first. */
export function findBlockTypes(query: string, labels: EditorLabels) {
  const clean = query.toLowerCase();
  if (!clean) return [...BLOCK_TYPE_CATALOG];
  const rank = (type: NoteBlockType, keywords: string[]) => {
    const label = labels.blocks[type].toLowerCase();
    if (label.startsWith(clean)) return 0;
    if (keywords.some((word) => word.startsWith(clean))) return 1;
    return label.includes(clean) ? 2 : 3;
  };
  return BLOCK_TYPE_CATALOG.map((item) => ({ item, rank: rank(item.type, item.keywords) }))
    .filter((entry) => entry.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.item);
}
