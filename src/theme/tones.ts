/**
 * Colours saved with user data (events, roadmap branches) stay as they are in storage.
 * On screen the loud default ones are toned down so they sit with the app palette.
 */
const DISPLAY_TONES: Record<string, string> = {
  '#38BDF8': '#4C86A8',
  '#3B82F6': '#4F7FB0',
  '#8B5CF6': '#7F78B0',
  '#10B981': '#3F7F65',
  '#F59E0B': '#B9822E',
  '#EC4899': '#A8607F',
  '#EF4444': '#B9574C',
  '#64748B': '#6B7680',
};

export function getDisplayTone(color: string): string {
  return DISPLAY_TONES[color.toUpperCase()] ?? color;
}
