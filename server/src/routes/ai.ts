import { zValidator } from '@hono/zod-validator';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { userAiSettings } from '../db/schema.js';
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
        reading?: string;
        partOfSpeech?: string;
        translation?: string;
        explanation?: string;
        examples?: { sentence?: string; translation?: string; note?: string }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are a concise, expert language tutor. Return ONLY a JSON object with keys:
"term" (string), "reading" (phonetic/pronunciation string, or empty), "partOfSpeech" (string in ${input.nativeLangCode}), "translation" (natural translation in ${input.nativeLangCode}), "explanation" (clear usage nuances in ${input.nativeLangCode}, 1-3 sentences), "examples" (array of 2-3 objects each with "sentence" in ${input.targetLangName}, "translation" in ${input.nativeLangCode}, "note" short context note in ${input.nativeLangCode}).`,
        userPrompt: `Analyze the word or phrase "${input.term}" in ${input.targetLangName} (${input.targetLangCode}) for a learner whose native language is ${input.nativeLangCode}.`,
      });

      return c.json({
        term: data.term?.trim() || input.term,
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
    try {
      const data = await callOpenAiJson<{
        originalText?: string;
        translation?: string;
        grammarSummary?: string;
        tokens?: {
          surface?: string;
          lemma?: string;
          partOfSpeech?: string;
          translation?: string;
          role?: string;
        }[];
        rules?: { title?: string; explanation?: string }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are an expert grammar tutor. Return ONLY a JSON object with keys:
"originalText" (string), "translation" (natural translation in ${input.nativeLangCode}), "grammarSummary" (concise summary of sentence structure in ${input.nativeLangCode}), "tokens" (array of key words/phrases each with "surface", "lemma", "partOfSpeech", "translation", "role" — all explanations in ${input.nativeLangCode}), "rules" (array of 2-4 grammar rules observed, each with "title" and "explanation" in ${input.nativeLangCode}).`,
        userPrompt: `Analyze this ${input.targetLangName} sentence for a ${input.nativeLangCode} speaker: "${input.sentence}"`,
        maxCompletionTokens: 1800,
      });

      return c.json({
        originalText: data.originalText?.trim() || input.sentence,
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
              .map((r) => ({
                title: r.title!.trim(),
                explanation: r.explanation?.trim() ?? '',
              }))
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
