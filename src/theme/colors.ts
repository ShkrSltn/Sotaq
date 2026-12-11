import { useWindowDimensions } from 'react-native';

import type { FeatureKey } from '@/features/registry';
import { useIsClient } from '@/hooks/use-is-client';
import { useResolvedColorScheme } from '@/hooks/use-resolved-color-scheme';

export const DESKTOP_BREAKPOINT = 900;

export type ModuleColorMap = Record<FeatureKey, string>;

export const themePalette = {
  light: {
    isDark: false,
    background: '#F3F4F6',
    surface: '#FFFFFF',
    surfaceSubtle: '#F6F7F8',
    surfaceActive: '#E7E8EC',
    text: '#16181D',
    muted: '#626873',
    line: '#E4E7EC',
    accent: '#16181D',
    accentText: '#F8F9FA',
    success: '#1E8E5A',
    successBg: '#E8F6EE',
    warning: '#B4690E',
    warningBg: '#FDF3E3',
    danger: '#C9372C',
    dangerBg: '#FCEBE9',
    info: '#2563EB',
    infoBg: '#EBF3FF',
    dropIndicator: '#2563EB',
    modules: {
      home: '#475569',
      calendar: '#0284C7',
      todos: '#2563EB',
      kanban: '#7C3AED',
      habits: '#D97706',
      focus: '#059669',
      notes: '#0D9488',
      language: '#DB2777',
      roadmap: '#10B981',
      goals: '#8B5CF6',
      cinema: '#E11D48',
      admin: '#64748B',
    } as ModuleColorMap,
  },
  dark: {
    isDark: true,
    background: '#111214',
    surface: '#1C1D21',
    surfaceSubtle: '#25262B',
    surfaceActive: '#2E3036',
    text: '#F3F4F6',
    muted: '#9AA0A8',
    line: '#2C2E33',
    accent: '#F3F4F6',
    accentText: '#16181D',
    success: '#4CC38A',
    successBg: '#163024',
    warning: '#E6A23C',
    warningBg: '#322614',
    danger: '#F06A60',
    dangerBg: '#351B19',
    info: '#60A5FA',
    infoBg: '#17253D',
    dropIndicator: '#3B82F6',
    modules: {
      home: '#94A3B8',
      calendar: '#38BDF8',
      todos: '#60A5FA',
      kanban: '#A78BFA',
      habits: '#F59E0B',
      focus: '#34D399',
      notes: '#2DD4BF',
      language: '#F472B6',
      roadmap: '#34D399',
      goals: '#A78BFA',
      cinema: '#FB7185',
      admin: '#94A3B8',
    } as ModuleColorMap,
  },
} as const;

export type ThemeColors = (typeof themePalette)['light'] | (typeof themePalette)['dark'];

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
  return themePalette[useResolvedColorScheme()];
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
