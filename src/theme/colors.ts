import { useWindowDimensions } from 'react-native';

import type { FeatureKey } from '@/features/registry';
import { useIsClient } from '@/hooks/use-is-client';

export const DESKTOP_BREAKPOINT = 900;

export type ModuleColorMap = Record<FeatureKey, string>;

/**
 * The app is dark only.
 * One accent (the pine green of the Sotaq mark) over faintly green neutrals.
 * Colour beyond that must carry meaning: status, a habit, a project label.
 * `modules` stays per-feature so a section can diverge, but shares the accent by default.
 */
export const themeColors = {
  background: '#121514',
  surface: '#1A1E1C',
  surfaceSubtle: '#222725',
  surfaceActive: '#2D3330',
  /** Board lane and the card lying on it: the card is always the lighter of the two. */
  lane: '#1A1E1C',
  laneCard: '#242A27',
  text: '#EBEEEC',
  muted: '#99A29D',
  line: '#2A302D',
  accent: '#8CC4A8',
  accentText: '#0F1A15',
  success: '#74BE97',
  successBg: '#1B2E25',
  warning: '#DDA75A',
  warningBg: '#30271A',
  danger: '#E88478',
  dangerBg: '#35201D',
  info: '#8DB2E0',
  infoBg: '#1D2836',
  dropIndicator: '#8CC4A8',
  modules: {
    home: '#8CC4A8',
    calendar: '#8CC4A8',
    todos: '#8CC4A8',
    kanban: '#8CC4A8',
    habits: '#8CC4A8',
    focus: '#8CC4A8',
    notes: '#8CC4A8',
    language: '#8CC4A8',
    roadmap: '#8CC4A8',
    goals: '#8CC4A8',
    cinema: '#8CC4A8',
    admin: '#8CC4A8',
  } as ModuleColorMap,
} as const;

export type ThemeColors = typeof themeColors;

/**
 * Converts a 6-digit hex color to an rgba() string with the given alpha (0..1).
 * Falls back to returning the original string if the input is not a 6-digit hex.
 */
export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) {
    return hex;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return hex;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function useThemeColors(): ThemeColors {
  return themeColors;
}

export function useViewport() {
  const isClient = useIsClient();
  const { width, height } = useWindowDimensions();

  return {
    width,
    height,
    isMounted: isClient,
    isDesktop: isClient && width >= DESKTOP_BREAKPOINT,
  };
}
