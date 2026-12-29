import { type IconName, ICONS } from '@/components/app-icon';
import { API_BASE_URL } from '@/services/api-client';

/**
 * Icons of pages, boards, lists and habits, and covers of pages, are kept as strings.
 * Icon: an emoji, `icon:Heart:red`, `file:<image id>`, or a name from `ICONS` (standard and older icons).
 * Cover: a key of `COVERS`, `file:<image id>` or a web address, with `#y=40` for a shifted picture.
 */
export const NO_ICON = 'notes';

export type IconColor = 'default' | 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink';

export const ICON_COLORS: Record<IconColor, { label: string; hex: string | null }> = {
  default: { label: 'Без цвета', hex: null },
  gray: { label: 'Серый', hex: '#8E9792' },
  red: { label: 'Красный', hex: '#EA7468' },
  orange: { label: 'Оранжевый', hex: '#E8955A' },
  yellow: { label: 'Жёлтый', hex: '#E2BC55' },
  green: { label: 'Зелёный', hex: '#6CC08F' },
  blue: { label: 'Синий', hex: '#6FA6EC' },
  purple: { label: 'Фиолетовый', hex: '#A98BEF' },
  pink: { label: 'Розовый', hex: '#E484B4' },
};

export type ParsedIcon =
  | { kind: 'none' }
  | { kind: 'emoji'; emoji: string }
  | { kind: 'basic'; name: IconName }
  | { kind: 'glyph'; name: string; color: IconColor }
  | { kind: 'image'; url: string };

/** Address of an uploaded image; other values stay as they are. */
export function imageUrl(value: string): string {
  return value.startsWith('file:') ? `${API_BASE_URL}/api/v1/note-images/${value.slice(5)}` : value;
}

export function parseIcon(raw: string | null | undefined): ParsedIcon {
  if (!raw || raw === NO_ICON || raw === '📄') return { kind: 'none' };
  if (raw.startsWith('icon:')) {
    const [, name, color] = raw.split(':');
    return { kind: 'glyph', name, color: color in ICON_COLORS ? (color as IconColor) : 'default' };
  }
  if (/^(file:|https?:)/.test(raw)) return { kind: 'image', url: imageUrl(raw) };
  if (raw in ICONS) return { kind: 'basic', name: raw as IconName };
  // Every emoji has a character outside ASCII, names do not
  return [...raw].some((char) => char.charCodeAt(0) > 127) ? { kind: 'emoji', emoji: raw } : { kind: 'none' };
}

/** `file:` values point at the API, and the editor's web view on phones does not know its address. */
export function iconForEditor(raw: string): string {
  return raw.startsWith('file:') ? imageUrl(raw) : raw;
}

const mesh = (base: string, a: string, b: string, c: string) =>
  `radial-gradient(circle at 15% 10%, ${a} 0%, transparent 55%), radial-gradient(circle at 85% 20%, ${b} 0%, transparent 50%), radial-gradient(circle at 55% 110%, ${c} 0%, transparent 60%), linear-gradient(${base}, ${base})`;

export const COVERS: Record<string, { label: string; group: 'color' | 'gradient'; css: string }> = {
  slate: { label: 'Графит', group: 'color', css: '#3A404B' },
  ocean: { label: 'Океан', group: 'color', css: '#28507E' },
  forest: { label: 'Лес', group: 'color', css: '#2A5E47' },
  amber: { label: 'Песок', group: 'color', css: '#7A5A29' },
  berry: { label: 'Рубин', group: 'color', css: '#7D383B' },
  violet: { label: 'Индиго', group: 'color', css: '#533C87' },
  rose: { label: 'Роза', group: 'color', css: '#84446A' },
  teal: { label: 'Бирюза', group: 'color', css: '#23626A' },
  dawn: { label: 'Рассвет', group: 'gradient', css: mesh('#4A3A5E', '#F0A37C', '#E0709A', '#6C5BB5') },
  aurora: { label: 'Сияние', group: 'gradient', css: mesh('#12333A', '#4FC79A', '#4B7FD6', '#7A57C9') },
  lagoon: { label: 'Лагуна', group: 'gradient', css: mesh('#134B5F', '#5CC8C0', '#3E8FD0', '#1F6E72') },
  peach: { label: 'Персик', group: 'gradient', css: mesh('#8A4B45', '#F5C08B', '#EF8E7A', '#C66A8E') },
  dusk: { label: 'Сумерки', group: 'gradient', css: mesh('#1E2247', '#4E5BB8', '#A05FB0', '#27386F') },
  moss: { label: 'Мох', group: 'gradient', css: mesh('#23402F', '#9CC27A', '#4F9A72', '#2C6B58') },
  ember: { label: 'Угли', group: 'gradient', css: mesh('#3A1A1C', '#E2703F', '#B53A4B', '#7C2F55') },
  mist: { label: 'Туман', group: 'gradient', css: mesh('#4A5560', '#A9B9C4', '#7E92A8', '#66727C') },
};

export type ParsedCover = {
  /** Colour or gradient under the picture. */
  background: string;
  image: string | null;
  /** Which part of the picture is visible: 0 is the top, 100 is the bottom. */
  y: number;
};

const SHIFT = /#y=(\d{1,3})$/;

export function parseCover(raw: string | null): ParsedCover | null {
  if (!raw) return null;
  if (raw in COVERS) return { background: COVERS[raw].css, image: null, y: 50 };
  const value = raw.replace(SHIFT, '');
  if (!/^(file:|https?:)/.test(value)) return null;
  return { background: '#222725', image: imageUrl(value), y: Math.min(100, Number(SHIFT.exec(raw)?.[1] ?? 50)) };
}

export function shiftCover(raw: string | null, y: number): string | null {
  return raw ? `${raw.replace(SHIFT, '')}#y=${Math.round(y)}` : raw;
}
