export type CheatSheetLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export const CHEATSHEET_LEVELS: readonly CheatSheetLevel[] = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
] as const;

export const CHEATSHEET_LEVEL_META: Record<
  CheatSheetLevel,
  { label: string; title: string; color: string }
> = {
  A1: { label: 'A1', title: 'Фундамент', color: '#10B981' },
  A2: { label: 'A2', title: 'Повседневная грамматика', color: '#38BDF8' },
  B1: { label: 'B1', title: 'Свободная речь', color: '#A78BFA' },
  B2: { label: 'B2', title: 'Уверенный уровень', color: '#F59E0B' },
  C1: { label: 'C1', title: 'Продвинутый и справочник', color: '#EC4899' },
};

export type CheatSheetExample = {
  text: string;
  translation: string;
  note?: string;
};

export type CheatSheetTable = {
  headers: string[];
  rows: string[][];
};

export type CheatSheetComparison = {
  wrong: string;
  right: string;
  why: string;
};

export type CheatSheetTopic = {
  id: string;
  level: CheatSheetLevel;
  order: number;
  title: string;
  summary: string;
  /** Visual step-by-step formula blocks, e.g. ['Кто / Когда', '→', 'ГЛАГОЛ', '→', 'Остальное'] */
  formulaChips?: string[];
  formula?: string;
  /** Plain, friendly, jargon-free explanation */
  explanation: string;
  /** Clear numbered bullet rules supporting **bold** highlights */
  steps?: string[];
  table?: CheatSheetTable;
  /** Visual ❌ wrong vs ✅ right contrasts */
  compare?: CheatSheetComparison[];
  examples: CheatSheetExample[];
  pitfalls?: string[];
};
