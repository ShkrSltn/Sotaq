import { type DbHandle, nowIso } from '@/db/client';
import type {
  AnalyzedSentenceRecord,
  LanguageRecord,
  LanguageSnapshot,
  LanguageStat,
  ReviewRating,
  SentenceWordLinkRecord,
  VocabExampleRecord,
  VocabStatus,
  VocabWordRecord,
} from '@/features/language/types';
import type { SentenceGrammarRule, SentenceToken } from '@/services/ai/language-ai';
import { apiClient } from '@/services/api-client';

type ApiWordRow = Omit<VocabWordRecord, 'examples'> & {
  aiPayloadJson?: string | null;
  examples: VocabExampleRecord[];
};

type ApiSentenceRow = Omit<AnalyzedSentenceRecord, 'rules' | 'tokens'> & {
  rulesJson: string;
  tokensJson: string;
  links: SentenceWordLinkRecord[];
};

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapWord(raw: ApiWordRow): VocabWordRecord {
  return {
    id: raw.id,
    userId: raw.userId,
    languageId: raw.languageId,
    term: raw.term,
    reading: raw.reading,
    partOfSpeech: raw.partOfSpeech,
    translation: raw.translation,
    explanation: raw.explanation,
    status: (raw.status || 'new') as VocabStatus,
    reviewCount: raw.reviewCount,
    nextReviewAt: raw.nextReviewAt,
    intervalDays: raw.intervalDays,
    easeFactor: raw.easeFactor,
    lastReviewedAt: raw.lastReviewedAt,
    position: raw.position,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    examples: raw.examples ?? [],
  };
}

function mapSentence(raw: ApiSentenceRow): AnalyzedSentenceRecord {
  return {
    id: raw.id,
    userId: raw.userId,
    languageId: raw.languageId,
    originalText: raw.originalText,
    translation: raw.translation,
    grammarSummary: raw.grammarSummary,
    rules: safeJsonParse<SentenceGrammarRule[]>(raw.rulesJson, []),
    tokens: safeJsonParse<SentenceToken[]>(raw.tokensJson, []),
    position: raw.position,
    createdAt: raw.createdAt,
  };
}

export async function ensureDefaultLanguage(
  _db: DbHandle,
  _userId: string,
): Promise<LanguageRecord[]> {
  return listLanguages(_db, _userId);
}

export async function listLanguages(_db: DbHandle, _userId: string): Promise<LanguageRecord[]> {
  const res = await apiClient.get<{ languages: LanguageRecord[] }>('/language/languages');
  return res.languages;
}

export async function getLanguageStats(
  _db: DbHandle,
  _userId: string,
): Promise<Record<string, LanguageStat>> {
  const res = await apiClient.get<{ stats: Record<string, LanguageStat> }>('/language/stats');
  return res.stats;
}

export async function createLanguage(
  _db: DbHandle,
  _userId: string,
  input: { code: string; name: string; nativeLang?: string },
): Promise<LanguageRecord> {
  const res = await apiClient.post<{ language: LanguageRecord }>('/language/languages', input);
  return res.language;
}

export async function updateLanguage(
  _db: DbHandle,
  languageId: string,
  input: { name?: string; code?: string; isDefault?: boolean },
): Promise<void> {
  await apiClient.patch(`/language/languages/${encodeURIComponent(languageId)}`, input);
}

export async function reorderLanguages(_db: DbHandle, orderedIds: string[]): Promise<void> {
  await apiClient.put('/language/languages/reorder', { orderedIds });
}

export async function deleteLanguage(_db: DbHandle, languageId: string): Promise<void> {
  await apiClient.delete(`/language/languages/${encodeURIComponent(languageId)}`);
}

export async function listVocabWords(
  _db: DbHandle,
  _userId: string,
  languageId: string,
): Promise<VocabWordRecord[]> {
  const res = await apiClient.get<{ words: ApiWordRow[] }>(
    `/language/languages/${encodeURIComponent(languageId)}/words`,
  );
  return res.words.map(mapWord);
}

export async function createVocabWord(
  _db: DbHandle,
  _userId: string,
  languageId: string,
  input: {
    term: string;
    reading?: string;
    partOfSpeech?: string;
    translation?: string;
    explanation?: string;
    status?: VocabStatus;
    source?: 'manual' | 'ai';
    aiPayload?: unknown;
    examples?: { sentence: string; translation?: string; note?: string; source?: string }[];
  },
): Promise<string> {
  const defaultSource = input.source ?? 'manual';
  const res = await apiClient.post<{ word: ApiWordRow }>(
    `/language/languages/${encodeURIComponent(languageId)}/words`,
    {
      term: input.term.trim(),
      reading: input.reading ?? '',
      partOfSpeech: input.partOfSpeech ?? '',
      translation: input.translation ?? '',
      explanation: input.explanation ?? '',
      status: input.status ?? 'new',
      aiPayloadJson: input.aiPayload ? JSON.stringify(input.aiPayload) : null,
      examples: input.examples?.map((ex) => ({
        ...ex,
        source: ex.source ?? defaultSource,
      })),
    },
  );
  return res.word.id;
}

export async function updateVocabWord(
  _db: DbHandle,
  wordId: string,
  patch: {
    term?: string;
    reading?: string;
    partOfSpeech?: string;
    translation?: string;
    explanation?: string;
    status?: VocabStatus;
    aiPayload?: unknown;
  },
): Promise<void> {
  const body: Record<string, unknown> = { ...patch };
  if ('aiPayload' in patch) {
    body.aiPayloadJson = patch.aiPayload ? JSON.stringify(patch.aiPayload) : null;
    delete body.aiPayload;
  }
  await apiClient.patch(`/language/words/${encodeURIComponent(wordId)}`, body);
}

export async function setVocabWordStatus(
  _db: DbHandle,
  wordId: string,
  status: VocabStatus,
): Promise<void> {
  await apiClient.patch(`/language/words/${encodeURIComponent(wordId)}`, { status });
}

export async function recordWordReview(
  _db: DbHandle,
  word: VocabWordRecord,
  rating: ReviewRating,
): Promise<{ nextStatus: VocabStatus; nextIntervalDays: number }> {
  const now = nowIso();
  const baseEase = word.easeFactor > 0 ? word.easeFactor : 2.5;
  const baseInterval = word.intervalDays > 0 ? word.intervalDays : 0;

  let nextStatus: VocabStatus = word.status;
  let nextEase = baseEase;
  let nextIntervalDays = 0;

  if (rating === 'again') {
    nextStatus = 'learning';
    nextEase = Math.max(1.3, Number((baseEase - 0.2).toFixed(2)));
    nextIntervalDays = 0;
  } else if (rating === 'good') {
    nextIntervalDays =
      baseInterval < 1 ? 1 : Math.max(2, Math.round(baseInterval * baseEase));
    if (word.status === 'new') {
      nextStatus = 'learning';
    } else if (word.status === 'learning' && (word.reviewCount >= 2 || baseInterval >= 3)) {
      nextStatus = 'known';
    }
  } else {
    nextStatus = 'known';
    nextEase = Math.min(3.0, Number((baseEase + 0.15).toFixed(2)));
    nextIntervalDays = Math.max(4, Math.round(Math.max(2, baseInterval) * nextEase));
  }

  const nextDate = new Date();
  if (nextIntervalDays > 0) {
    nextDate.setDate(nextDate.getDate() + nextIntervalDays);
  }

  await apiClient.patch(`/language/words/${encodeURIComponent(word.id)}`, {
    status: nextStatus,
    reviewCount: word.reviewCount + 1,
    intervalDays: nextIntervalDays,
    easeFactor: nextEase,
    nextReviewAt: nextDate.toISOString(),
    lastReviewedAt: now,
  });

  return { nextStatus, nextIntervalDays };
}

export async function reorderVocabWords(_db: DbHandle, orderedWordIds: string[]): Promise<void> {
  await apiClient.put('/language/words/reorder', { orderedIds: orderedWordIds });
}

export async function deleteVocabWord(_db: DbHandle, wordId: string): Promise<void> {
  await apiClient.delete(`/language/words/${encodeURIComponent(wordId)}`);
}

export async function addVocabExamples(
  _db: DbHandle,
  wordId: string,
  examples: { sentence: string; translation?: string; note?: string; source?: string }[],
  defaultSource: 'manual' | 'ai' = 'manual',
): Promise<VocabExampleRecord[]> {
  const res = await apiClient.post<{ examples: VocabExampleRecord[] }>(
    `/language/words/${encodeURIComponent(wordId)}/examples`,
    {
      examples: examples.map((ex) => ({
        ...ex,
        source: ex.source ?? defaultSource,
      })),
    },
  );
  return res.examples;
}

export async function reorderVocabExamples(
  _db: DbHandle,
  wordId: string,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put(`/language/words/${encodeURIComponent(wordId)}/examples/reorder`, {
    orderedIds,
  });
}

export async function deleteVocabExample(_db: DbHandle, exampleId: string): Promise<void> {
  await apiClient.delete(`/language/examples/${encodeURIComponent(exampleId)}`);
}

export async function listAnalyzedSentences(
  _db: DbHandle,
  _userId: string,
  languageId: string,
): Promise<AnalyzedSentenceRecord[]> {
  const res = await apiClient.get<{ sentences: ApiSentenceRow[] }>(
    `/language/languages/${encodeURIComponent(languageId)}/sentences`,
  );
  return res.sentences.map(mapSentence);
}

export async function saveAnalyzedSentence(
  _db: DbHandle,
  _userId: string,
  languageId: string,
  input: {
    originalText: string;
    translation?: string;
    grammarSummary?: string;
    rules?: SentenceGrammarRule[];
    tokens?: SentenceToken[];
  },
): Promise<AnalyzedSentenceRecord> {
  const res = await apiClient.post<{ sentence: ApiSentenceRow }>(
    `/language/languages/${encodeURIComponent(languageId)}/sentences`,
    {
      originalText: input.originalText,
      translation: input.translation ?? '',
      grammarSummary: input.grammarSummary ?? '',
      rulesJson: JSON.stringify(input.rules ?? []),
      tokensJson: JSON.stringify(input.tokens ?? []),
    },
  );
  return mapSentence(res.sentence);
}

export async function reorderAnalyzedSentences(
  _db: DbHandle,
  orderedIds: string[],
): Promise<void> {
  await apiClient.put('/language/sentences/reorder', { orderedIds });
}

export async function linkWordToSentence(
  _db: DbHandle,
  sentenceId: string,
  wordId: string,
  surfaceForm: string,
): Promise<void> {
  await apiClient.post(`/language/sentences/${encodeURIComponent(sentenceId)}/links`, {
    wordId,
    surfaceForm,
  });
}

export async function deleteAnalyzedSentence(_db: DbHandle, sentenceId: string): Promise<void> {
  await apiClient.delete(`/language/sentences/${encodeURIComponent(sentenceId)}`);
}

export async function captureLanguageSnapshot(
  _db: DbHandle,
  userId: string,
  languageId: string,
): Promise<LanguageSnapshot> {
  const [words, sentencesRes] = await Promise.all([
    listVocabWords(_db, userId, languageId),
    apiClient.get<{ sentences: ApiSentenceRow[] }>(
      `/language/languages/${encodeURIComponent(languageId)}/sentences`,
    ),
  ]);
  const sentences = sentencesRes.sentences.map(mapSentence);
  const links = sentencesRes.sentences.flatMap((s) => s.links ?? []);
  return { words, sentences, links };
}

export async function restoreLanguageSnapshot(
  _db: DbHandle,
  _userId: string,
  languageId: string,
  snapshot: LanguageSnapshot,
): Promise<void> {
  await apiClient.post(
    `/language/languages/${encodeURIComponent(languageId)}/restore-snapshot`,
    snapshot,
  );
}

export async function listLessonProgress(
  languageId: string,
): Promise<import('@/features/language/curriculum').LessonProgressRecord[]> {
  const res = await apiClient.get<{
    progress: import('@/features/language/curriculum').LessonProgressRecord[];
  }>(`/language/languages/${encodeURIComponent(languageId)}/progress`);
  return res.progress;
}

export async function saveLessonProgress(
  languageId: string,
  lessonKey: string,
  patch: {
    status: import('@/features/language/curriculum').LessonProgressStatus;
    practiceScore?: number;
  },
): Promise<import('@/features/language/curriculum').LessonProgressRecord> {
  const res = await apiClient.put<{
    progress: import('@/features/language/curriculum').LessonProgressRecord;
  }>(
    `/language/languages/${encodeURIComponent(languageId)}/progress/${encodeURIComponent(lessonKey)}`,
    patch,
  );
  return res.progress;
}

export type LanguageTabKey = 'studio' | 'cheatsheet' | 'board' | 'sentences';

export async function getLanguagePrefs(): Promise<LanguageTabKey[]> {
  const res = await apiClient.get<{ enabledTabs: LanguageTabKey[] }>('/language/prefs');
  return res.enabledTabs;
}

export async function saveLanguagePrefs(enabledTabs: LanguageTabKey[]): Promise<LanguageTabKey[]> {
  const res = await apiClient.put<{ enabledTabs: LanguageTabKey[] }>('/language/prefs', {
    enabledTabs,
  });
  return res.enabledTabs;
}

export async function listGrammarRules(
  languageId: string,
): Promise<import('@/features/language/types').GrammarKnowledgeRuleRecord[]> {
  const res = await apiClient.get<{
    rules: import('@/features/language/types').GrammarKnowledgeRuleRecord[];
  }>(`/language/languages/${encodeURIComponent(languageId)}/grammar-rules`);
  return res.rules;
}

export async function mergeGrammarRulesFromSentence(
  languageId: string,
  payload: {
    sentenceId?: string;
    sentenceText: string;
    sentenceTranslation?: string;
    rules: import('@/services/ai/language-ai').SentenceGrammarRule[];
  },
): Promise<{ addedCount: number; updatedCount: number }> {
  const validRules = payload.rules
    .filter((r) => r.title.trim().length > 0)
    .map((r) => ({
      ruleKey: r.ruleKey || r.title.toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
      level: r.level ?? 'A1',
      title: r.title,
      summary: r.summary ?? '',
      explanation: r.explanation ?? '',
      formula: r.formula ?? '',
      isExisting: Boolean(r.isExisting),
    }));

  if (validRules.length === 0) {
    return { addedCount: 0, updatedCount: 0 };
  }

  return apiClient.post<{ addedCount: number; updatedCount: number }>(
    `/language/languages/${encodeURIComponent(languageId)}/grammar-rules/merge`,
    {
      sentenceId: payload.sentenceId,
      sentenceText: payload.sentenceText,
      sentenceTranslation: payload.sentenceTranslation ?? '',
      rules: validRules,
    },
  );
}

export async function deleteGrammarRule(ruleId: string): Promise<void> {
  await apiClient.delete(`/language/grammar-rules/${encodeURIComponent(ruleId)}`);
}
