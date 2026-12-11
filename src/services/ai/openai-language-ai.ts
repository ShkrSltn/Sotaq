import type {
  AnalyzeSentenceInput,
  AnalyzeWordInput,
  GeneratedExample,
  GenerateExamplesInput,
  LanguageAIProvider,
  SentenceAnalysisResult,
  WordAnalysisResult,
} from '@/services/ai/language-ai';
import { apiClient } from '@/services/api-client';

export const openaiLanguageAIProvider: LanguageAIProvider = {
  id: 'openai-gpt-6-luna',
  label: 'OpenAI · gpt-6-luna',
  isMock: false,

  async analyzeWord(input: AnalyzeWordInput): Promise<WordAnalysisResult> {
    return apiClient.post<WordAnalysisResult>('/ai/language/analyze-word', input);
  },

  async generateExamples(input: GenerateExamplesInput): Promise<GeneratedExample[]> {
    const res = await apiClient.post<{ examples: GeneratedExample[] }>(
      '/ai/language/generate-examples',
      input,
    );
    return res.examples;
  },

  async analyzeSentence(input: AnalyzeSentenceInput): Promise<SentenceAnalysisResult> {
    return apiClient.post<SentenceAnalysisResult>('/ai/language/analyze-sentence', input);
  },
};

export function getLanguageAIProvider(): LanguageAIProvider {
  return openaiLanguageAIProvider;
}

export async function generateLessonPracticeAI(input: {
  targetLangCode: string;
  targetLangName: string;
  nativeLangCode: string;
  cefrLevel: string;
  lessonTitle: string;
  grammarFocus: string;
  count?: number;
}): Promise<import('@/features/language/curriculum').LessonPracticeExercise[]> {
  const res = await apiClient.post<{
    exercises: import('@/features/language/curriculum').LessonPracticeExercise[];
  }>('/ai/language/lesson-practice', input);
  return res.exercises;
}

export async function checkLessonAnswerAI(input: {
  targetLangCode: string;
  targetLangName: string;
  nativeLangCode: string;
  lessonTitle: string;
  prompt: string;
  expectedAnswer: string;
  userAnswer: string;
}): Promise<import('@/features/language/curriculum').CheckAnswerResult> {
  return apiClient.post<import('@/features/language/curriculum').CheckAnswerResult>(
    '/ai/language/check-answer',
    input,
  );
}
