import { DE_CHEATSHEET } from '@/features/language/cheatsheet/de-cheatsheet';
import { EN_CHEATSHEET } from '@/features/language/cheatsheet/en-cheatsheet';
import type { CheatSheetTopic } from '@/features/language/cheatsheet/types';

export {
  CHEATSHEET_LEVEL_META,
  CHEATSHEET_LEVELS,
  type CheatSheetExample,
  type CheatSheetLevel,
  type CheatSheetTable,
  type CheatSheetTopic,
} from '@/features/language/cheatsheet/types';

export function getCheatSheetForLanguage(langCode: string): readonly CheatSheetTopic[] {
  const normalized = langCode.trim().toLowerCase().slice(0, 2);
  if (normalized === 'de') return DE_CHEATSHEET;
  if (normalized === 'en') return EN_CHEATSHEET;
  return [];
}
