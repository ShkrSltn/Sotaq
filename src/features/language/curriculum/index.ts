import { DE_CURRICULUM } from '@/features/language/curriculum/de-curriculum';
import { EN_CURRICULUM } from '@/features/language/curriculum/en-curriculum';
import type { CurriculumLesson } from '@/features/language/curriculum/types';

export {
  CEFR_LEVEL_META,
  CEFR_LEVELS,
  type CefrLevel,
  type CheckAnswerResult,
  type CurriculumLesson,
  type LessonPracticeExercise,
  type LessonProgressRecord,
  type LessonProgressStatus,
  type LessonRuleCard,
  type LessonSentenceItem,
  type LessonVocabItem,
} from '@/features/language/curriculum/types';

export function getCurriculumForLanguage(langCode: string): readonly CurriculumLesson[] {
  const normalized = langCode.trim().toLowerCase().slice(0, 2);
  if (normalized === 'de') return DE_CURRICULUM;
  if (normalized === 'en') return EN_CURRICULUM;
  return [];
}
