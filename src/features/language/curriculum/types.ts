export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2';

export const CEFR_LEVELS: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2'] as const;

export const CEFR_LEVEL_META: Record<
  CefrLevel,
  { label: string; title: string; color: string }
> = {
  A1: { label: 'A1', title: 'Старт и база', color: '#10B981' },
  A2: { label: 'A2', title: 'Повседневная речь', color: '#38BDF8' },
  B1: { label: 'B1', title: 'Свободное общение', color: '#A78BFA' },
  B2: { label: 'B2', title: 'Уверенный уровень', color: '#F59E0B' },
};

export type LessonRuleCard = {
  title: string;
  formula?: string;
  explanation: string;
  table?: {
    headers: string[];
    rows: string[][];
  };
};

export type LessonVocabItem = {
  term: string;
  reading?: string;
  partOfSpeech: string;
  translation: string;
};

export type LessonSentenceItem = {
  text: string;
  translation: string;
  note: string;
};

export type CurriculumLesson = {
  key: string;
  level: CefrLevel;
  order: number;
  title: string;
  subtitle: string;
  estimatedMin: number;
  grammarFocus: string;
  rules: LessonRuleCard[];
  pitfalls: string[];
  vocab: LessonVocabItem[];
  sentences: LessonSentenceItem[];
};

export type LessonProgressStatus = 'not_started' | 'in_progress' | 'completed';

export type LessonProgressRecord = {
  id: string;
  userId: string;
  languageId: string;
  lessonKey: string;
  status: LessonProgressStatus;
  practiceScore: number;
  completedAt: string | null;
  updatedAt: string;
};

export type LessonPracticeExercise = {
  id: string;
  type: 'choice' | 'translate';
  prompt: string;
  hint: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
};

export type CheckAnswerResult = {
  isCorrect: boolean;
  feedback: string;
  idealAnswer: string;
};
