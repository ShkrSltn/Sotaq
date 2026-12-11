import { zValidator } from '@hono/zod-validator';
import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { languageGrammarRules, userAiSettings } from '../db/schema.js';
import { decryptSecret, encryptSecret, maskApiKey } from '../lib/crypto.js';
import { nowIso } from '../lib/id.js';
import {
  callOpenAiJson,
  callOpenAiSpeech,
  DEFAULT_OPENAI_MODEL,
  OpenAiRequestError,
} from '../lib/openai.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rate-limit.js';

const aiRouter = new Hono<AppEnv>();
aiRouter.use('*', requireAuth);

const aiCallRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyPrefix: 'ai-language',
  message: 'Слишком много AI-запросов. Подождите немного.',
});

const aiTestRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'ai-test',
});

async function resolveUserAiConfig(userId: string) {
  const [row] = await db
    .select()
    .from(userAiSettings)
    .where(eq(userAiSettings.userId, userId))
    .limit(1);

  const model = row?.model?.trim() || DEFAULT_OPENAI_MODEL;

  if (row?.apiKeyEncrypted) {
    return {
      apiKey: decryptSecret(row.apiKeyEncrypted),
      model,
      source: 'user' as const,
    };
  }

  const serverFallback = process.env.OPENAI_API_KEY?.trim();
  if (serverFallback) {
    return {
      apiKey: serverFallback,
      model,
      source: 'server' as const,
    };
  }

  return null;
}

// ============================================================================
// AI SETTINGS (BYOK - AES-256-GCM encrypted at rest, write-only key)
// ============================================================================

aiRouter.get('/settings', async (c) => {
  const user = c.get('user');
  const [row] = await db
    .select()
    .from(userAiSettings)
    .where(eq(userAiSettings.userId, user.id))
    .limit(1);

  return c.json({
    provider: row?.provider ?? 'openai',
    model: row?.model ?? DEFAULT_OPENAI_MODEL,
    configured: Boolean(row?.apiKeyEncrypted),
    maskedKey: maskApiKey(row?.apiKeyLast4),
    hasServerFallback: Boolean(process.env.OPENAI_API_KEY?.trim()),
  });
});

aiRouter.put(
  '/settings',
  zValidator(
    'json',
    z.object({
      apiKey: z.string().trim().min(10, 'Слишком короткий API-ключ').max(256).optional(),
      model: z.string().trim().min(2).max(80).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const [existing] = await db
      .select()
      .from(userAiSettings)
      .where(eq(userAiSettings.userId, user.id))
      .limit(1);

    const nextModel = body.model ?? existing?.model ?? DEFAULT_OPENAI_MODEL;
    const nextEncrypted = body.apiKey
      ? encryptSecret(body.apiKey)
      : existing?.apiKeyEncrypted ?? null;
    const nextLast4 = body.apiKey
      ? body.apiKey.slice(-4)
      : existing?.apiKeyLast4 ?? null;
    const ts = nowIso();

    await db
      .insert(userAiSettings)
      .values({
        userId: user.id,
        provider: 'openai',
        model: nextModel,
        apiKeyEncrypted: nextEncrypted,
        apiKeyLast4: nextLast4,
        updatedAt: ts,
      })
      .onConflictDoUpdate({
        target: userAiSettings.userId,
        set: {
          model: nextModel,
          apiKeyEncrypted: nextEncrypted,
          apiKeyLast4: nextLast4,
          updatedAt: ts,
        },
      });

    return c.json({
      provider: 'openai',
      model: nextModel,
      configured: Boolean(nextEncrypted),
      maskedKey: maskApiKey(nextLast4),
    });
  },
);

aiRouter.delete('/settings/key', async (c) => {
  const user = c.get('user');
  await db
    .update(userAiSettings)
    .set({ apiKeyEncrypted: null, apiKeyLast4: null, updatedAt: nowIso() })
    .where(eq(userAiSettings.userId, user.id));
  return c.json({ ok: true });
});

aiRouter.post('/test', aiTestRateLimit, async (c) => {
  const user = c.get('user');
  const cfg = await resolveUserAiConfig(user.id);
  if (!cfg) {
    return c.json(
      { error: 'Сначала сохраните OpenAI API-ключ в Настройках.' },
      400,
    );
  }

  try {
    await callOpenAiJson<{ ok: boolean }>({
      apiKey: cfg.apiKey,
      model: cfg.model,
      systemPrompt: 'Reply strictly with JSON: {"ok":true}',
      userPrompt: 'ping',
      maxCompletionTokens: 32,
    });
    return c.json({ ok: true, model: cfg.model });
  } catch (err) {
    if (err instanceof OpenAiRequestError) {
      return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
    }
    return c.json({ error: 'Ошибка проверки соединения с OpenAI.' }, 502);
  }
});

// ============================================================================
// LANGUAGE LAB AI ENDPOINTS
// ============================================================================

aiRouter.post(
  '/language/analyze-word',
  requireFeature('language'),
  aiCallRateLimit,
  zValidator(
    'json',
    z.object({
      term: z.string().trim().min(1).max(200),
      targetLangCode: z.string().trim().min(1).max(20),
      targetLangName: z.string().trim().min(1).max(60),
      nativeLangCode: z.string().trim().min(1).max(20),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return c.json(
        { error: 'Добавьте OpenAI API-ключ в Настройках (иконка в сайдбаре), чтобы использовать ИИ.' },
        400,
      );
    }

    const input = c.req.valid('json');
    try {
      const data = await callOpenAiJson<{
        term?: string;
        wasTranslatedFromInput?: boolean;
        reading?: string;
        partOfSpeech?: string;
        translation?: string;
        explanation?: string;
        examples?: { sentence?: string; translation?: string; note?: string }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are a concise, expert language tutor helping a learner study ${input.targetLangName} (${input.targetLangCode}).
The learner may type a word or short phrase EITHER in ${input.targetLangName} OR in ANY other language they prefer (for example ${input.nativeLangCode}, Russian, English, Turkish, etc.) when they do not yet know how to say it in ${input.targetLangName}.

CRITICAL RULES:
1. Detect whether the input is already in ${input.targetLangName} (${input.targetLangCode}).
2. If the input is NOT in ${input.targetLangName}: translate it into the most natural, standard word or expression in ${input.targetLangName} (include the definite article for nouns in languages with grammatical gender like German, e.g. "die Aufgabe"), set "term" to that ${input.targetLangName} word/expression, and set "wasTranslatedFromInput" to true.
3. If the input IS already in ${input.targetLangName}: keep it in ${input.targetLangName} (cleanly formatted) in "term" and set "wasTranslatedFromInput" to false.
4. "term" MUST ALWAYS be in ${input.targetLangName}.
5. "reading" MUST be the phonetic/pronunciation guide (e.g. IPA or reading) of that ${input.targetLangName} "term" (or empty string if not applicable).
6. "partOfSpeech", "translation", "explanation", and example "translation"/"note" MUST be in ${input.nativeLangCode}.
7. Every example "sentence" MUST be in ${input.targetLangName} and naturally use the ${input.targetLangName} "term".

Return ONLY a JSON object with keys:
"term" (string in ${input.targetLangName}), "wasTranslatedFromInput" (boolean), "reading" (string), "partOfSpeech" (string in ${input.nativeLangCode}), "translation" (natural translation in ${input.nativeLangCode}), "explanation" (clear usage nuances in ${input.nativeLangCode}, 1-3 sentences), "examples" (array of 2-3 objects each with "sentence" in ${input.targetLangName}, "translation" in ${input.nativeLangCode}, "note" short context note in ${input.nativeLangCode}).`,
        userPrompt: `Learner's target language: ${input.targetLangName} (${input.targetLangCode}).
Learner's native/explanation language: ${input.nativeLangCode}.
Learner's input (may be in ${input.targetLangName} or any other language): "${input.term}"`,
      });

      return c.json({
        term: data.term?.trim() || input.term,
        wasTranslatedFromInput: Boolean(data.wasTranslatedFromInput),
        reading: data.reading?.trim() ?? '',
        partOfSpeech: data.partOfSpeech?.trim() ?? '',
        translation: data.translation?.trim() ?? '',
        explanation: data.explanation?.trim() ?? '',
        examples: Array.isArray(data.examples)
          ? data.examples
              .filter((ex) => ex && typeof ex.sentence === 'string' && ex.sentence.trim().length > 0)
              .slice(0, 5)
              .map((ex) => ({
                sentence: ex.sentence!.trim(),
                translation: ex.translation?.trim() ?? '',
                note: ex.note?.trim() ?? '',
              }))
          : [],
      });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return c.json({ error: 'Не удалось получить разбор слова от ИИ.' }, 502);
    }
  },
);

aiRouter.post(
  '/language/generate-examples',
  requireFeature('language'),
  aiCallRateLimit,
  zValidator(
    'json',
    z.object({
      term: z.string().trim().min(1).max(200),
      translation: z.string().max(200).optional(),
      targetLangCode: z.string().trim().min(1).max(20),
      targetLangName: z.string().trim().min(1).max(60),
      nativeLangCode: z.string().trim().min(1).max(20),
      count: z.number().int().min(1).max(5).default(3),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return c.json(
        { error: 'Добавьте OpenAI API-ключ в Настройках, чтобы генерировать примеры.' },
        400,
      );
    }

    const input = c.req.valid('json');
    try {
      const data = await callOpenAiJson<{
        examples?: { sentence?: string; translation?: string; note?: string }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are a language tutor. Return ONLY a JSON object with key "examples": an array of ${input.count} natural example objects, each with "sentence" (in ${input.targetLangName}), "translation" (in ${input.nativeLangCode}), and "note" (brief register/usage tip in ${input.nativeLangCode}).`,
        userPrompt: `Generate ${input.count} natural everyday example sentences using "${input.term}"${input.translation ? ` (meaning: ${input.translation})` : ''} in ${input.targetLangName}.`,
      });

      const examples = Array.isArray(data.examples)
        ? data.examples
            .filter((ex) => ex && typeof ex.sentence === 'string' && ex.sentence.trim().length > 0)
            .slice(0, input.count)
            .map((ex) => ({
              sentence: ex.sentence!.trim(),
              translation: ex.translation?.trim() ?? '',
              note: ex.note?.trim() ?? '',
            }))
        : [];

      return c.json({ examples });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return c.json({ error: 'Не удалось сгенерировать примеры.' }, 502);
    }
  },
);

aiRouter.post(
  '/language/analyze-sentence',
  requireFeature('language'),
  aiCallRateLimit,
  zValidator(
    'json',
    z.object({
      sentence: z.string().trim().min(1).max(1000),
      targetLangCode: z.string().trim().min(1).max(20),
      targetLangName: z.string().trim().min(1).max(60),
      nativeLangCode: z.string().trim().min(1).max(20),
      languageId: z.string().trim().min(1).max(80).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return c.json(
        { error: 'Добавьте OpenAI API-ключ в Настройках, чтобы разбирать предложения.' },
        400,
      );
    }

    const input = c.req.valid('json');
    const existingRules = input.languageId
      ? await db
          .select({
            ruleKey: languageGrammarRules.ruleKey,
            level: languageGrammarRules.level,
            title: languageGrammarRules.title,
          })
          .from(languageGrammarRules)
          .where(
            and(
              eq(languageGrammarRules.userId, user.id),
              eq(languageGrammarRules.languageId, input.languageId),
            ),
          )
          .orderBy(desc(languageGrammarRules.updatedAt))
          .limit(120)
      : [];

    const existingRulesMap = new Map(existingRules.map((r) => [r.ruleKey, r]));
    const existingRulesBlock =
      existingRules.length > 0
        ? existingRules.map((r) => `- ${r.ruleKey} [${r.level}]: ${r.title}`).join('\n')
        : '(none yet — knowledge base is empty)';

    try {
      const data = await callOpenAiJson<{
        originalText?: string;
        wasTranslatedFromInput?: boolean;
        translation?: string;
        grammarSummary?: string;
        tokens?: {
          surface?: string;
          lemma?: string;
          partOfSpeech?: string;
          translation?: string;
          role?: string;
        }[];
        rules?: {
          ruleKey?: string;
          level?: string;
          title?: string;
          summary?: string;
          explanation?: string;
          formula?: string;
          isExisting?: boolean;
        }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are an expert language and grammar tutor helping a learner study ${input.targetLangName} (${input.targetLangCode}).
The learner may type a sentence or short text EITHER in ${input.targetLangName} OR in ANY other language they prefer (for example ${input.nativeLangCode}, Russian, English, Turkish, etc.) because they want to learn how to say it naturally in ${input.targetLangName} and understand its grammar and vocabulary.

CRITICAL RULES:
1. Detect whether the learner's input is already in ${input.targetLangName} (${input.targetLangCode}).
2. If the input is NOT in ${input.targetLangName}:
   - First translate it into natural, idiomatic ${input.targetLangName} and put THAT ${input.targetLangName} sentence in "originalText".
   - Set "wasTranslatedFromInput" to true.
   - Put the natural meaning in ${input.nativeLangCode} in "translation".
3. If the input IS already in ${input.targetLangName}:
   - Keep it in "originalText", set "wasTranslatedFromInput" to false, and translate it into ${input.nativeLangCode} in "translation".
4. "originalText" MUST ALWAYS be in ${input.targetLangName}.
5. "tokens" MUST tokenize the ${input.targetLangName} "originalText" (NOT the source language!). Each token's "surface" and "lemma" MUST be in ${input.targetLangName}, while "partOfSpeech", "translation", and "role" MUST be in ${input.nativeLangCode}.
6. "grammarSummary" MUST be STRICTLY ONE short, friendly paragraph (2-3 simple sentences in ${input.nativeLangCode}) summarizing how THIS specific sentence is built — plain human language, NO dry academic jargon, NO repeating textbook lectures.
7. KNOWLEDGE BASE DEDUPLICATION FOR "rules":
   The learner already has a personal Grammar Knowledge Base with these existing rules:
${existingRulesBlock}

   For the 1-4 most important grammar rules demonstrated in "originalText":
   - If a rule ALREADY EXISTS in the list above (same grammar concept, even if worded differently):
     * Reuse its EXACT "ruleKey", "level", and "title" from the list!
     * Set "isExisting": true.
     * Leave "summary", "explanation", and "formula" as empty strings "" (do NOT repeat explanations we already stored!).
   - If a rule is NEW (not covered by the list above):
     * Create a clean, stable ASCII snake_case "ruleKey" prefixed with "${input.targetLangCode.toLowerCase()}_" (e.g. "de_v2_word_order", "de_prep_mit_dativ", "en_present_perfect").
     * Assign CEFR "level": strictly one of "A1", "A2", "B1", "B2", "C1".
     * Set "isExisting": false.
     * Write "title" (clear short rule name in ${input.nativeLangCode}), "summary" (1 short line), "explanation" (clear, friendly, plain-language explanation with **bold** highlights where helpful), and "formula" (concise visual pattern, e.g. "1. Время → 2. Глагол → 3. Кто").

Return ONLY a JSON object with keys:
"originalText", "wasTranslatedFromInput", "translation", "grammarSummary", "tokens", "rules".`,
        userPrompt: `Learner's target language: ${input.targetLangName} (${input.targetLangCode}).
Learner's native/explanation language: ${input.nativeLangCode}.
Learner's input (may be in ${input.targetLangName} or any other language): "${input.sentence}"`,
        maxCompletionTokens: 1800,
      });

      const validLevels = new Set(['A1', 'A2', 'B1', 'B2', 'C1']);

      return c.json({
        originalText: data.originalText?.trim() || input.sentence,
        wasTranslatedFromInput: Boolean(data.wasTranslatedFromInput),
        translation: data.translation?.trim() ?? '',
        grammarSummary: data.grammarSummary?.trim() ?? '',
        tokens: Array.isArray(data.tokens)
          ? data.tokens
              .filter((tk) => tk && typeof tk.surface === 'string' && tk.surface.trim().length > 0)
              .map((tk) => ({
                surface: tk.surface!.trim(),
                lemma: tk.lemma?.trim() || tk.surface!.trim().toLowerCase(),
                partOfSpeech: tk.partOfSpeech?.trim() ?? '',
                translation: tk.translation?.trim() ?? '',
                role: tk.role?.trim() ?? '',
              }))
          : [],
        rules: Array.isArray(data.rules)
          ? data.rules
              .filter((r) => r && typeof r.title === 'string' && r.title.trim().length > 0)
              .map((r) => {
                const rawKey = (r.ruleKey ?? '')
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9_]+/g, '_')
                  .replace(/^_+|_+$/g, '');
                const matched = rawKey ? existingRulesMap.get(rawKey) : undefined;
                const level =
                  matched?.level ??
                  (r.level && validLevels.has(r.level.toUpperCase())
                    ? r.level.toUpperCase()
                    : 'A1');
                return {
                  ruleKey:
                    matched?.ruleKey ||
                    rawKey ||
                    `${input.targetLangCode.toLowerCase()}_rule_${Math.random().toString(36).slice(2, 7)}`,
                  level: level as 'A1' | 'A2' | 'B1' | 'B2' | 'C1',
                  title: matched?.title || r.title!.trim(),
                  summary: r.summary?.trim() ?? '',
                  explanation: r.explanation?.trim() ?? '',
                  formula: r.formula?.trim() ?? '',
                  isExisting: Boolean(matched || r.isExisting),
                };
              })
          : [],
      });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return c.json({ error: 'Не удалось разобрать предложение.' }, 502);
    }
  },
);

aiRouter.post(
  '/language/lesson-practice',
  requireFeature('language'),
  aiCallRateLimit,
  zValidator(
    'json',
    z.object({
      targetLangCode: z.string().trim().min(1).max(20),
      targetLangName: z.string().trim().min(1).max(60),
      nativeLangCode: z.string().trim().min(1).max(20),
      cefrLevel: z.string().trim().min(2).max(4),
      lessonTitle: z.string().trim().min(1).max(160),
      grammarFocus: z.string().trim().min(1).max(600),
      count: z.number().int().min(3).max(6).default(4),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return c.json(
        { error: 'Добавьте OpenAI API-ключ в Настройках, чтобы запускать практику с ИИ.' },
        400,
      );
    }

    const input = c.req.valid('json');
    try {
      const data = await callOpenAiJson<{
        exercises?: {
          type?: string;
          prompt?: string;
          hint?: string;
          options?: string[];
          correctAnswer?: string;
          explanation?: string;
        }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are an expert CEFR ${input.cefrLevel} language tutor for ${input.targetLangName} (${input.targetLangCode}), teaching a learner whose native language is ${input.nativeLangCode}.
Create ${input.count} crisp, practical exercises strictly focused on the lesson topic "${input.lessonTitle}" (${input.grammarFocus}).
Mix types:
- 2 items of type "choice": a ${input.targetLangName} sentence with a "___" gap (and brief ${input.nativeLangCode} translation in "hint"), "options" (array of 4 short choices in ${input.targetLangName}, exactly one matches "correctAnswer"), "explanation" in ${input.nativeLangCode}.
- ${Math.max(1, input.count - 2)} items of type "translate": a natural everyday sentence in ${input.nativeLangCode} in "prompt" that tests this exact grammar rule, "hint" (1-2 key ${input.targetLangName} words or grammar hint), "options" ([]), "correctAnswer" (the ideal natural ${input.targetLangName} sentence), "explanation" in ${input.nativeLangCode}.

Return ONLY a JSON object with key "exercises": array of objects with keys "type" ("choice" | "translate"), "prompt", "hint", "options" (string[]), "correctAnswer", "explanation".`,
        userPrompt: `Generate ${input.count} CEFR ${input.cefrLevel} practice exercises for "${input.lessonTitle}" in ${input.targetLangName}.`,
        maxCompletionTokens: 1600,
      });

      const exercises = Array.isArray(data.exercises)
        ? data.exercises
            .filter(
              (ex) =>
                ex &&
                typeof ex.prompt === 'string' &&
                ex.prompt.trim().length > 0 &&
                typeof ex.correctAnswer === 'string' &&
                ex.correctAnswer.trim().length > 0,
            )
            .slice(0, input.count)
            .map((ex, idx) => ({
              id: `ex_${idx}_${Date.now()}`,
              type: ex.type === 'choice' && Array.isArray(ex.options) && ex.options.length >= 2
                ? ('choice' as const)
                : ('translate' as const),
              prompt: ex.prompt!.trim(),
              hint: ex.hint?.trim() ?? '',
              options: Array.isArray(ex.options)
                ? ex.options.filter((o) => typeof o === 'string' && o.trim().length > 0).slice(0, 4)
                : [],
              correctAnswer: ex.correctAnswer!.trim(),
              explanation: ex.explanation?.trim() ?? '',
            }))
        : [];

      return c.json({ exercises });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return c.json({ error: 'Не удалось сгенерировать практику по уроку.' }, 502);
    }
  },
);

aiRouter.post(
  '/language/check-answer',
  requireFeature('language'),
  aiCallRateLimit,
  zValidator(
    'json',
    z.object({
      targetLangCode: z.string().trim().min(1).max(20),
      targetLangName: z.string().trim().min(1).max(60),
      nativeLangCode: z.string().trim().min(1).max(20),
      lessonTitle: z.string().trim().min(1).max(160),
      prompt: z.string().trim().min(1).max(500),
      expectedAnswer: z.string().trim().min(1).max(500),
      userAnswer: z.string().trim().min(1).max(500),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return c.json(
        { error: 'Добавьте OpenAI API-ключ в Настройках, чтобы проверять ответы с ИИ.' },
        400,
      );
    }

    const input = c.req.valid('json');
    try {
      const data = await callOpenAiJson<{
        isCorrect?: boolean;
        feedback?: string;
        idealAnswer?: string;
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are a supportive, accurate ${input.targetLangName} tutor checking a learner's answer for lesson "${input.lessonTitle}".
Accept natural synonyms, valid word-order alternatives, and minor punctuation differences as correct ("isCorrect": true) as long as the grammar rule of the lesson is respected.
Return ONLY a JSON object with keys:
"isCorrect" (boolean), "feedback" (concise 1-2 sentence explanation in ${input.nativeLangCode}: praise or clearly explain the exact mistake), "idealAnswer" (the best natural ${input.targetLangName} phrasing).`,
        userPrompt: `Task (${input.nativeLangCode}): "${input.prompt}"
Reference answer (${input.targetLangName}): "${input.expectedAnswer}"
Learner's answer: "${input.userAnswer}"`,
        maxCompletionTokens: 450,
      });

      return c.json({
        isCorrect: Boolean(data.isCorrect),
        feedback: data.feedback?.trim() ?? '',
        idealAnswer: data.idealAnswer?.trim() || input.expectedAnswer,
      });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return c.json({ error: 'Не удалось проверить ответ.' }, 502);
    }
  },
);

const aiTtsRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  keyPrefix: 'ai-tts',
  message: 'Слишком много запросов на озвучку. Подождите немного.',
});

aiRouter.post(
  '/tts',
  requireFeature('language'),
  aiTtsRateLimit,
  zValidator(
    'json',
    z.object({
      text: z.string().trim().min(1).max(600),
      langCode: z.string().trim().min(2).max(16),
      speed: z.number().min(0.5).max(1.5).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return c.json({ error: 'OpenAI API-ключ не настроен.' }, 400);
    }

    const input = c.req.valid('json');
    try {
      const audioBuffer = await callOpenAiSpeech({
        apiKey: cfg.apiKey,
        text: input.text,
        langCode: input.langCode,
        speed: input.speed,
      });
      return new Response(audioBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Cache-Control': 'private, max-age=86400',
        },
      });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return c.json({ error: 'Не удалось озвучить текст.' }, 502);
    }
  },
);

export { aiRouter };
