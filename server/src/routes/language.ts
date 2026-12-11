import { zValidator } from '@hono/zod-validator';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import {
  analyzedSentences,
  languageGrammarRules,
  languageLessonProgress,
  languages,
  languageUserPrefs,
  sentenceWordLinks,
  vocabExamples,
  vocabWords,
} from '../db/schema.js';
import { createId, nowIso } from '../lib/id.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { apiError, resolveLocale, t } from '../i18n/index.js';

const languageRouter = new Hono<AppEnv>();
languageRouter.use('*', requireAuth, requireFeature('language'));

async function assertLanguageOwner(languageId: string, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: languages.id })
    .from(languages)
    .where(and(eq(languages.id, languageId), eq(languages.userId, userId)))
    .limit(1);
  return Boolean(row);
}

async function ensureDefaultLang(userId: string, locale: ReturnType<typeof resolveLocale> = 'ru') {
  const existing = await db
    .select()
    .from(languages)
    .where(eq(languages.userId, userId))
    .orderBy(asc(languages.position), asc(languages.createdAt));

  if (existing.length > 0) return existing;

  const [created] = await db
    .insert(languages)
    .values({
      id: createId(),
      userId,
      code: 'en',
      name: t(locale, 'Английский'),
      nativeLang: 'ru',
      isDefault: true,
      position: 0,
      createdAt: nowIso(),
    })
    .returning();

  return [created];
}

languageRouter.get('/languages', async (c) => {
  const user = c.get('user');
  const rows = await ensureDefaultLang(user.id, resolveLocale(c.req.header('accept-language')));
  return c.json({ languages: rows });
});

languageRouter.post(
  '/languages',
  zValidator(
    'json',
    z.object({
      code: z.string().trim().min(1).max(16),
      name: z.string().trim().min(1).max(60),
      nativeLang: z.string().trim().min(1).max(16).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const existing = await db.select().from(languages).where(eq(languages.userId, user.id));
    const maxPos = existing.reduce((acc, l) => Math.max(acc, l.position), -1);

    const [created] = await db
      .insert(languages)
      .values({
        id: createId(),
        userId: user.id,
        code: body.code.toLowerCase(),
        name: body.name,
        nativeLang: body.nativeLang ?? 'ru',
        isDefault: existing.length === 0,
        position: maxPos + 1,
        createdAt: nowIso(),
      })
      .returning();

    return c.json({ language: created }, 201);
  },
);

languageRouter.patch(
  '/languages/:id',
  zValidator(
    'json',
    z.object({
      name: z.string().trim().min(1).max(60).optional(),
      code: z.string().trim().min(1).max(16).optional(),
      nativeLang: z.string().trim().min(1).max(16).optional(),
      isDefault: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    if (body.isDefault) {
      await db
        .update(languages)
        .set({ isDefault: false })
        .where(eq(languages.userId, user.id));
    }

    const patch: Partial<typeof languages.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.code !== undefined) patch.code = body.code.toLowerCase();
    if (body.nativeLang !== undefined) patch.nativeLang = body.nativeLang;
    if (body.isDefault !== undefined) patch.isDefault = body.isDefault;

    const [updated] = await db
      .update(languages)
      .set(patch)
      .where(and(eq(languages.id, id), eq(languages.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Язык не найден', 404);
    return c.json({ language: updated });
  },
);

languageRouter.delete('/languages/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.delete(languages).where(and(eq(languages.id, id), eq(languages.userId, user.id)));
  return c.json({ ok: true });
});

languageRouter.put(
  '/languages/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(languages)
          .set({ position: i })
          .where(and(eq(languages.id, orderedIds[i]), eq(languages.userId, user.id)));
      }
    });
    return c.json({ ok: true });
  },
);

// --- Words ---
languageRouter.get('/languages/:languageId/words', async (c) => {
  const user = c.get('user');
  const languageId = c.req.param('languageId');
  if (!(await assertLanguageOwner(languageId, user.id))) {
    return apiError(c, 'Язык не найден', 404);
  }

  const words = await db
    .select()
    .from(vocabWords)
    .where(and(eq(vocabWords.userId, user.id), eq(vocabWords.languageId, languageId)))
    .orderBy(asc(vocabWords.position), desc(vocabWords.updatedAt));

  const wordIds = words.map((w) => w.id);
  const examples =
    wordIds.length > 0
      ? await db
          .select()
          .from(vocabExamples)
          .where(inArray(vocabExamples.wordId, wordIds))
          .orderBy(asc(vocabExamples.position), asc(vocabExamples.createdAt))
      : [];

  const exByWord = new Map<string, (typeof examples)[number][]>();
  for (const ex of examples) {
    const arr = exByWord.get(ex.wordId) ?? [];
    arr.push(ex);
    exByWord.set(ex.wordId, arr);
  }

  return c.json({
    words: words.map((w) => ({
      ...w,
      examples: exByWord.get(w.id) ?? [],
    })),
  });
});

languageRouter.post(
  '/languages/:languageId/words',
  zValidator(
    'json',
    z.object({
      term: z.string().trim().min(1).max(200),
      reading: z.string().optional(),
      partOfSpeech: z.string().optional(),
      translation: z.string().optional(),
      explanation: z.string().optional(),
      status: z.enum(['new', 'learning', 'known']).optional(),
      aiPayloadJson: z.string().nullable().optional(),
      examples: z
        .array(
          z.object({
            sentence: z.string().min(1),
            translation: z.string().optional(),
            note: z.string().optional(),
            source: z.string().optional(),
          }),
        )
        .optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const languageId = c.req.param('languageId');
    if (!(await assertLanguageOwner(languageId, user.id))) {
      return apiError(c, 'Язык не найден', 404);
    }
    const body = c.req.valid('json');
    const existing = await db
      .select()
      .from(vocabWords)
      .where(and(eq(vocabWords.userId, user.id), eq(vocabWords.languageId, languageId)));
    const maxPos = existing.reduce((acc, w) => Math.max(acc, w.position), -1);
    const ts = nowIso();
    const id = createId();

    const [created] = await db
      .insert(vocabWords)
      .values({
        id,
        userId: user.id,
        languageId,
        term: body.term,
        reading: body.reading ?? '',
        partOfSpeech: body.partOfSpeech ?? '',
        translation: body.translation ?? '',
        explanation: body.explanation ?? '',
        status: body.status ?? 'new',
        reviewCount: 0,
        nextReviewAt: null,
        intervalDays: 0,
        easeFactor: 2.5,
        lastReviewedAt: null,
        aiPayloadJson: body.aiPayloadJson ?? null,
        position: maxPos + 1,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    const createdExamples: (typeof vocabExamples.$inferSelect)[] = [];
    if (body.examples && body.examples.length > 0) {
      const inserted = await db
        .insert(vocabExamples)
        .values(
          body.examples.map((ex, idx) => ({
            id: createId(),
            wordId: id,
            sentence: ex.sentence,
            translation: ex.translation ?? '',
            note: ex.note ?? '',
            source: ex.source ?? 'manual',
            position: idx,
            createdAt: ts,
          })),
        )
        .returning();
      createdExamples.push(...inserted);
    }

    return c.json({ word: { ...created, examples: createdExamples } }, 201);
  },
);

languageRouter.patch(
  '/words/:id',
  zValidator(
    'json',
    z.object({
      term: z.string().trim().min(1).max(200).optional(),
      reading: z.string().optional(),
      partOfSpeech: z.string().optional(),
      translation: z.string().optional(),
      explanation: z.string().optional(),
      status: z.enum(['new', 'learning', 'known']).optional(),
      reviewCount: z.number().int().min(0).optional(),
      nextReviewAt: z.string().nullable().optional(),
      intervalDays: z.number().optional(),
      easeFactor: z.number().optional(),
      lastReviewedAt: z.string().nullable().optional(),
      aiPayloadJson: z.string().nullable().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const patch: Partial<typeof vocabWords.$inferInsert> = { updatedAt: nowIso() };
    if (body.term !== undefined) patch.term = body.term;
    if (body.reading !== undefined) patch.reading = body.reading;
    if (body.partOfSpeech !== undefined) patch.partOfSpeech = body.partOfSpeech;
    if (body.translation !== undefined) patch.translation = body.translation;
    if (body.explanation !== undefined) patch.explanation = body.explanation;
    if (body.status !== undefined) patch.status = body.status;
    if (body.reviewCount !== undefined) patch.reviewCount = body.reviewCount;
    if (body.nextReviewAt !== undefined) patch.nextReviewAt = body.nextReviewAt;
    if (body.intervalDays !== undefined) patch.intervalDays = body.intervalDays;
    if (body.easeFactor !== undefined) patch.easeFactor = body.easeFactor;
    if (body.lastReviewedAt !== undefined) patch.lastReviewedAt = body.lastReviewedAt;
    if (body.aiPayloadJson !== undefined) patch.aiPayloadJson = body.aiPayloadJson;

    const [updated] = await db
      .update(vocabWords)
      .set(patch)
      .where(and(eq(vocabWords.id, id), eq(vocabWords.userId, user.id)))
      .returning();

    if (!updated) return apiError(c, 'Слово не найдено', 404);
    return c.json({ word: updated });
  },
);

languageRouter.delete('/words/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.delete(vocabWords).where(and(eq(vocabWords.id, id), eq(vocabWords.userId, user.id)));
  return c.json({ ok: true });
});

languageRouter.put(
  '/words/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(vocabWords)
          .set({ position: i })
          .where(and(eq(vocabWords.id, orderedIds[i]), eq(vocabWords.userId, user.id)));
      }
    });
    return c.json({ ok: true });
  },
);

// --- Examples ---
languageRouter.post(
  '/words/:wordId/examples',
  zValidator(
    'json',
    z.object({
      examples: z.array(
        z.object({
          sentence: z.string().min(1),
          translation: z.string().optional(),
          note: z.string().optional(),
          source: z.string().optional(),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const wordId = c.req.param('wordId');
    const [word] = await db
      .select()
      .from(vocabWords)
      .where(and(eq(vocabWords.id, wordId), eq(vocabWords.userId, user.id)))
      .limit(1);
    if (!word) return apiError(c, 'Слово не найдено', 404);

    const existing = await db.select().from(vocabExamples).where(eq(vocabExamples.wordId, wordId));
    const maxPos = existing.reduce((acc, e) => Math.max(acc, e.position), -1);
    const { examples } = c.req.valid('json');
    const ts = nowIso();

    const created =
      examples.length > 0
        ? await db
            .insert(vocabExamples)
            .values(
              examples.map((ex, idx) => ({
                id: createId(),
                wordId,
                sentence: ex.sentence,
                translation: ex.translation ?? '',
                note: ex.note ?? '',
                source: ex.source ?? 'manual',
                position: maxPos + 1 + idx,
                createdAt: ts,
              })),
            )
            .returning()
        : [];

    return c.json({ examples: created }, 201);
  },
);

languageRouter.put(
  '/words/:wordId/examples/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const wordId = c.req.param('wordId');
    const [word] = await db
      .select()
      .from(vocabWords)
      .where(and(eq(vocabWords.id, wordId), eq(vocabWords.userId, user.id)))
      .limit(1);
    if (!word) return apiError(c, 'Слово не найдено', 404);
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(vocabExamples)
          .set({ position: i })
          .where(and(eq(vocabExamples.id, orderedIds[i]), eq(vocabExamples.wordId, wordId)));
      }
    });
    return c.json({ ok: true });
  },
);

languageRouter.delete('/examples/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [ex] = await db.select().from(vocabExamples).where(eq(vocabExamples.id, id)).limit(1);
  if (!ex) return c.json({ ok: true });
  const [word] = await db
    .select()
    .from(vocabWords)
    .where(and(eq(vocabWords.id, ex.wordId), eq(vocabWords.userId, user.id)))
    .limit(1);
  if (!word) return apiError(c, 'Нет доступа', 404);
  await db.delete(vocabExamples).where(eq(vocabExamples.id, id));
  return c.json({ ok: true });
});

// --- Sentences ---
languageRouter.get('/languages/:languageId/sentences', async (c) => {
  const user = c.get('user');
  const languageId = c.req.param('languageId');
  if (!(await assertLanguageOwner(languageId, user.id))) {
    return apiError(c, 'Язык не найден', 404);
  }
  const rows = await db
    .select()
    .from(analyzedSentences)
    .where(
      and(eq(analyzedSentences.userId, user.id), eq(analyzedSentences.languageId, languageId)),
    )
    .orderBy(asc(analyzedSentences.position), desc(analyzedSentences.createdAt));

  const sentenceIds = rows.map((s) => s.id);
  const links =
    sentenceIds.length > 0
      ? await db
          .select()
          .from(sentenceWordLinks)
          .where(inArray(sentenceWordLinks.sentenceId, sentenceIds))
      : [];

  const linksBySentence = new Map<string, (typeof links)[number][]>();
  for (const l of links) {
    const arr = linksBySentence.get(l.sentenceId) ?? [];
    arr.push(l);
    linksBySentence.set(l.sentenceId, arr);
  }

  return c.json({
    sentences: rows.map((s) => ({
      ...s,
      links: linksBySentence.get(s.id) ?? [],
    })),
  });
});

languageRouter.post(
  '/languages/:languageId/sentences',
  zValidator(
    'json',
    z.object({
      originalText: z.string().min(1),
      translation: z.string().optional(),
      grammarSummary: z.string().optional(),
      rulesJson: z.string().optional(),
      tokensJson: z.string().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const languageId = c.req.param('languageId');
    if (!(await assertLanguageOwner(languageId, user.id))) {
      return apiError(c, 'Язык не найден', 404);
    }
    const body = c.req.valid('json');
    const existing = await db
      .select()
      .from(analyzedSentences)
      .where(
        and(eq(analyzedSentences.userId, user.id), eq(analyzedSentences.languageId, languageId)),
      );
    const maxPos = existing.reduce((acc, s) => Math.max(acc, s.position), -1);

    const [created] = await db
      .insert(analyzedSentences)
      .values({
        id: createId(),
        userId: user.id,
        languageId,
        originalText: body.originalText,
        translation: body.translation ?? '',
        grammarSummary: body.grammarSummary ?? '',
        rulesJson: body.rulesJson ?? '[]',
        tokensJson: body.tokensJson ?? '[]',
        position: maxPos + 1,
        createdAt: nowIso(),
      })
      .returning();

    return c.json({ sentence: { ...created, links: [] } }, 201);
  },
);

languageRouter.put(
  '/sentences/reorder',
  zValidator('json', z.object({ orderedIds: z.array(z.string().min(1)) })),
  async (c) => {
    const user = c.get('user');
    const { orderedIds } = c.req.valid('json');
    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx
          .update(analyzedSentences)
          .set({ position: i })
          .where(and(eq(analyzedSentences.id, orderedIds[i]), eq(analyzedSentences.userId, user.id)));
      }
    });
    return c.json({ ok: true });
  },
);

languageRouter.post(
  '/sentences/:sentenceId/links',
  zValidator('json', z.object({ wordId: z.string().min(1), surfaceForm: z.string().min(1) })),
  async (c) => {
    const user = c.get('user');
    const sentenceId = c.req.param('sentenceId');
    const [s] = await db
      .select()
      .from(analyzedSentences)
      .where(and(eq(analyzedSentences.id, sentenceId), eq(analyzedSentences.userId, user.id)))
      .limit(1);
    if (!s) return apiError(c, 'Предложение не найдено', 404);

    const { wordId, surfaceForm } = c.req.valid('json');
    const [word] = await db
      .select({ id: vocabWords.id })
      .from(vocabWords)
      .where(and(eq(vocabWords.id, wordId), eq(vocabWords.userId, user.id)))
      .limit(1);
    if (!word) return apiError(c, 'Слово не найдено', 404);

    const [created] = await db
      .insert(sentenceWordLinks)
      .values({
        id: createId(),
        sentenceId,
        wordId,
        surfaceForm,
      })
      .returning();

    return c.json({ link: created }, 201);
  },
);

languageRouter.delete('/sentences/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db
    .delete(analyzedSentences)
    .where(and(eq(analyzedSentences.id, id), eq(analyzedSentences.userId, user.id)));
  return c.json({ ok: true });
});

languageRouter.get('/stats', async (c) => {
  const user = c.get('user');
  const [words, sentences] = await Promise.all([
    db
      .select({ languageId: vocabWords.languageId })
      .from(vocabWords)
      .where(eq(vocabWords.userId, user.id)),
    db
      .select({ languageId: analyzedSentences.languageId })
      .from(analyzedSentences)
      .where(eq(analyzedSentences.userId, user.id)),
  ]);
  const stats: Record<string, { wordCount: number; sentenceCount: number }> = {};
  for (const w of words) {
    const cur = stats[w.languageId] ?? { wordCount: 0, sentenceCount: 0 };
    cur.wordCount += 1;
    stats[w.languageId] = cur;
  }
  for (const s of sentences) {
    const cur = stats[s.languageId] ?? { wordCount: 0, sentenceCount: 0 };
    cur.sentenceCount += 1;
    stats[s.languageId] = cur;
  }
  return c.json({ stats });
});

languageRouter.post(
  '/languages/:languageId/restore-snapshot',
  zValidator(
    'json',
    z.object({
      words: z
        .array(
          z.object({
            id: z.string().min(1),
            term: z.string().min(1).max(200),
            reading: z.string().optional(),
            partOfSpeech: z.string().optional(),
            translation: z.string().optional(),
            explanation: z.string().optional(),
            status: z.enum(['new', 'learning', 'known']).optional(),
            reviewCount: z.number().int().min(0).optional(),
            nextReviewAt: z.string().nullable().optional(),
            intervalDays: z.number().optional(),
            easeFactor: z.number().optional(),
            lastReviewedAt: z.string().nullable().optional(),
            aiPayload: z.unknown().optional(),
            createdAt: z.string().optional(),
            updatedAt: z.string().optional(),
            examples: z
              .array(
                z.object({
                  id: z.string().optional(),
                  sentence: z.string(),
                  translation: z.string().optional(),
                  note: z.string().optional(),
                  source: z.string().optional(),
                  createdAt: z.string().optional(),
                }),
              )
              .max(100)
              .optional(),
          }),
        )
        .max(2000),
      sentences: z
        .array(
          z.object({
            id: z.string().min(1),
            originalText: z.string().min(1),
            translation: z.string().optional(),
            grammarSummary: z.string().optional(),
            rules: z.array(z.unknown()).max(100).optional(),
            tokens: z.array(z.unknown()).max(300).optional(),
            createdAt: z.string().optional(),
          }),
        )
        .max(1000),
      links: z
        .array(
          z.object({
            id: z.string().optional(),
            sentenceId: z.string().min(1),
            wordId: z.string().min(1),
            surfaceForm: z.string(),
          }),
        )
        .max(5000),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const languageId = c.req.param('languageId');
    if (!(await assertLanguageOwner(languageId, user.id))) {
      return apiError(c, 'Язык не найден', 404);
    }
    const snap = c.req.valid('json');

    await db.transaction(async (tx) => {
      await tx
        .delete(vocabWords)
        .where(and(eq(vocabWords.userId, user.id), eq(vocabWords.languageId, languageId)));
      await tx
        .delete(analyzedSentences)
        .where(
          and(eq(analyzedSentences.userId, user.id), eq(analyzedSentences.languageId, languageId)),
        );

      for (let i = 0; i < snap.words.length; i += 1) {
        const w = snap.words[i];
        await tx.insert(vocabWords).values({
          id: w.id,
          userId: user.id,
          languageId,
          term: w.term,
          reading: w.reading ?? '',
          partOfSpeech: w.partOfSpeech ?? '',
          translation: w.translation ?? '',
          explanation: w.explanation ?? '',
          status: w.status ?? 'new',
          reviewCount: w.reviewCount ?? 0,
          nextReviewAt: w.nextReviewAt ?? null,
          intervalDays: w.intervalDays ?? 0,
          easeFactor: w.easeFactor ?? 2.5,
          lastReviewedAt: w.lastReviewedAt ?? null,
          aiPayloadJson: w.aiPayload ? JSON.stringify(w.aiPayload) : null,
          position: i,
          createdAt: w.createdAt ?? nowIso(),
          updatedAt: w.updatedAt ?? nowIso(),
        });
        if (Array.isArray(w.examples) && w.examples.length > 0) {
          await tx.insert(vocabExamples).values(
            w.examples.map((ex: Record<string, unknown>, idx: number) => ({
              id: String(ex.id ?? createId()),
              wordId: w.id,
              sentence: String(ex.sentence ?? ''),
              translation: String(ex.translation ?? ''),
              note: String(ex.note ?? ''),
              source: String(ex.source ?? 'manual'),
              position: idx,
              createdAt: String(ex.createdAt ?? nowIso()),
            })),
          );
        }
      }

      for (let i = 0; i < snap.sentences.length; i += 1) {
        const s = snap.sentences[i];
        await tx.insert(analyzedSentences).values({
          id: s.id,
          userId: user.id,
          languageId,
          originalText: s.originalText,
          translation: s.translation ?? '',
          grammarSummary: s.grammarSummary ?? '',
          rulesJson: JSON.stringify(s.rules ?? []),
          tokensJson: JSON.stringify(s.tokens ?? []),
          position: i,
          createdAt: s.createdAt ?? nowIso(),
        });
      }

      if (snap.links.length > 0) {
        await tx.insert(sentenceWordLinks).values(
          snap.links.map((l: Record<string, unknown>) => ({
            id: String(l.id ?? createId()),
            sentenceId: String(l.sentenceId),
            wordId: String(l.wordId),
            surfaceForm: String(l.surfaceForm ?? ''),
          })),
        );
      }
    });

    return c.json({ ok: true });
  },
);

// --- Curriculum Lesson Progress ---
languageRouter.get('/languages/:languageId/progress', async (c) => {
  const user = c.get('user');
  const languageId = c.req.param('languageId');
  if (!(await assertLanguageOwner(languageId, user.id))) {
    return apiError(c, 'Язык не найден', 404);
  }
  const rows = await db
    .select()
    .from(languageLessonProgress)
    .where(
      and(
        eq(languageLessonProgress.userId, user.id),
        eq(languageLessonProgress.languageId, languageId),
      ),
    );
  return c.json({ progress: rows });
});

languageRouter.put(
  '/languages/:languageId/progress/:lessonKey',
  zValidator(
    'json',
    z.object({
      status: z.enum(['not_started', 'in_progress', 'completed']),
      practiceScore: z.number().int().min(0).max(100).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const languageId = c.req.param('languageId');
    const lessonKey = c.req.param('lessonKey').trim().slice(0, 80);
    if (!lessonKey) {
      return apiError(c, 'Укажите ключ урока', 400);
    }
    if (!(await assertLanguageOwner(languageId, user.id))) {
      return apiError(c, 'Язык не найден', 404);
    }
    const body = c.req.valid('json');
    const ts = nowIso();
    const completedAt = body.status === 'completed' ? ts : null;

    const [existing] = await db
      .select()
      .from(languageLessonProgress)
      .where(
        and(
          eq(languageLessonProgress.userId, user.id),
          eq(languageLessonProgress.languageId, languageId),
          eq(languageLessonProgress.lessonKey, lessonKey),
        ),
      )
      .limit(1);

    const nextScore =
      body.practiceScore !== undefined
        ? Math.max(existing?.practiceScore ?? 0, body.practiceScore)
        : (existing?.practiceScore ?? 0);

    const [saved] = await db
      .insert(languageLessonProgress)
      .values({
        id: existing?.id ?? createId(),
        userId: user.id,
        languageId,
        lessonKey,
        status: body.status,
        practiceScore: nextScore,
        completedAt: body.status === 'completed' ? (existing?.completedAt ?? completedAt) : null,
        updatedAt: ts,
      })
      .onConflictDoUpdate({
        target: [
          languageLessonProgress.userId,
          languageLessonProgress.languageId,
          languageLessonProgress.lessonKey,
        ],
        set: {
          status: body.status,
          practiceScore: nextScore,
          completedAt: body.status === 'completed' ? (existing?.completedAt ?? completedAt) : null,
          updatedAt: ts,
        },
      })
      .returning();

    return c.json({ progress: saved });
  },
);

const ALL_LANGUAGE_TABS = ['studio', 'cheatsheet', 'board', 'sentences'] as const;
type LanguageTabKey = (typeof ALL_LANGUAGE_TABS)[number];

function parseEnabledTabs(raw: string | undefined | null): LanguageTabKey[] {
  if (!raw) return [...ALL_LANGUAGE_TABS];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter((item): item is LanguageTabKey =>
        ALL_LANGUAGE_TABS.includes(item as LanguageTabKey),
      );
      if (valid.length > 0) {
        return Array.from(new Set(valid));
      }
    }
  } catch {
    // Fallback to default
  }
  return [...ALL_LANGUAGE_TABS];
}

// --- User Tab Preferences ---
languageRouter.get('/prefs', async (c) => {
  const user = c.get('user');
  const [row] = await db
    .select()
    .from(languageUserPrefs)
    .where(eq(languageUserPrefs.userId, user.id))
    .limit(1);
  return c.json({
    enabledTabs: parseEnabledTabs(row?.enabledTabsJson),
  });
});

languageRouter.put(
  '/prefs',
  zValidator(
    'json',
    z.object({
      enabledTabs: z
        .array(z.enum(['studio', 'cheatsheet', 'board', 'sentences']))
        .min(1),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const unique = Array.from(new Set(body.enabledTabs));
    const ts = nowIso();
    const json = JSON.stringify(unique);

    await db
      .insert(languageUserPrefs)
      .values({
        userId: user.id,
        enabledTabsJson: json,
        updatedAt: ts,
      })
      .onConflictDoUpdate({
        target: languageUserPrefs.userId,
        set: {
          enabledTabsJson: json,
          updatedAt: ts,
        },
      });

    return c.json({ enabledTabs: unique });
  },
);

// --- Personal Grammar Knowledge Base (A1-C1, deduplicated per language) ---
const CEFR_LEVEL_RANK: Record<string, number> = {
  A1: 1,
  A2: 2,
  B1: 3,
  B2: 4,
  C1: 5,
};

type StoredGrammarExample = {
  sentence: string;
  translation: string;
  sentenceId?: string;
};

function parseGrammarExamples(raw: string | undefined | null): StoredGrammarExample[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is StoredGrammarExample =>
          Boolean(item) && typeof item.sentence === 'string' && item.sentence.trim().length > 0,
      );
    }
  } catch {
    // ignore malformed json
  }
  return [];
}

function normalizeRuleKey(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 80) || 'rule_general';
}

languageRouter.get('/languages/:languageId/grammar-rules', async (c) => {
  const user = c.get('user');
  const languageId = c.req.param('languageId');
  if (!(await assertLanguageOwner(languageId, user.id))) {
    return apiError(c, 'Язык не найден', 404);
  }
  const rows = await db
    .select()
    .from(languageGrammarRules)
    .where(
      and(
        eq(languageGrammarRules.userId, user.id),
        eq(languageGrammarRules.languageId, languageId),
      ),
    )
    .orderBy(desc(languageGrammarRules.updatedAt));

  rows.sort((a, b) => {
    const ra = CEFR_LEVEL_RANK[a.level] ?? 9;
    const rb = CEFR_LEVEL_RANK[b.level] ?? 9;
    if (ra !== rb) return ra - rb;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return c.json({
    rules: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      languageId: row.languageId,
      ruleKey: row.ruleKey,
      level: row.level,
      title: row.title,
      summary: row.summary,
      explanation: row.explanation,
      formula: row.formula,
      examples: parseGrammarExamples(row.examplesJson),
      occurrences: row.occurrences,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
  });
});

languageRouter.post(
  '/languages/:languageId/grammar-rules/merge',
  zValidator(
    'json',
    z.object({
      sentenceId: z.string().optional(),
      sentenceText: z.string().min(1),
      sentenceTranslation: z.string().optional(),
      rules: z.array(
        z.object({
          ruleKey: z.string().min(1).max(100),
          level: z.enum(['A1', 'A2', 'B1', 'B2', 'C1']).optional(),
          title: z.string().min(1).max(200),
          summary: z.string().max(400).optional(),
          explanation: z.string().max(4000).optional(),
          formula: z.string().max(400).optional(),
          isExisting: z.boolean().optional(),
        }),
      ),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const languageId = c.req.param('languageId');
    if (!(await assertLanguageOwner(languageId, user.id))) {
      return apiError(c, 'Язык не найден', 404);
    }
    const body = c.req.valid('json');
    const ts = nowIso();
    let addedCount = 0;
    let updatedCount = 0;

    const newExample: StoredGrammarExample = {
      sentence: body.sentenceText.trim(),
      translation: (body.sentenceTranslation ?? '').trim(),
      ...(body.sentenceId ? { sentenceId: body.sentenceId } : {}),
    };

    const seenKeys = new Set<string>();
    for (const incoming of body.rules) {
      const ruleKey = normalizeRuleKey(incoming.ruleKey);
      if (seenKeys.has(ruleKey)) continue;
      seenKeys.add(ruleKey);

      const [existing] = await db
        .select()
        .from(languageGrammarRules)
        .where(
          and(
            eq(languageGrammarRules.userId, user.id),
            eq(languageGrammarRules.languageId, languageId),
            eq(languageGrammarRules.ruleKey, ruleKey),
          ),
        )
        .limit(1);

      if (existing) {
        const prevExamples = parseGrammarExamples(existing.examplesJson);
        const alreadyHas = prevExamples.some(
          (ex) => ex.sentence.trim().toLowerCase() === newExample.sentence.toLowerCase(),
        );
        const nextExamples = alreadyHas
          ? prevExamples
          : [newExample, ...prevExamples].slice(0, 8);

        await db
          .update(languageGrammarRules)
          .set({
            occurrences: existing.occurrences + 1,
            examplesJson: JSON.stringify(nextExamples),
            explanation:
              existing.explanation.trim().length > 0
                ? existing.explanation
                : (incoming.explanation?.trim() ?? ''),
            summary:
              existing.summary.trim().length > 0
                ? existing.summary
                : (incoming.summary?.trim() ?? ''),
            formula:
              existing.formula.trim().length > 0
                ? existing.formula
                : (incoming.formula?.trim() ?? ''),
            updatedAt: ts,
          })
          .where(eq(languageGrammarRules.id, existing.id));
        updatedCount += 1;
      } else {
        await db.insert(languageGrammarRules).values({
          id: createId(),
          userId: user.id,
          languageId,
          ruleKey,
          level: incoming.level ?? 'A1',
          title: incoming.title.trim(),
          summary: (incoming.summary ?? '').trim(),
          explanation: (incoming.explanation ?? '').trim(),
          formula: (incoming.formula ?? '').trim(),
          examplesJson: JSON.stringify([newExample]),
          occurrences: 1,
          createdAt: ts,
          updatedAt: ts,
        });
        addedCount += 1;
      }
    }

    return c.json({ addedCount, updatedCount });
  },
);

languageRouter.delete('/grammar-rules/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const [deleted] = await db
    .delete(languageGrammarRules)
    .where(and(eq(languageGrammarRules.id, id), eq(languageGrammarRules.userId, user.id)))
    .returning();
  if (!deleted) {
    return apiError(c, 'Правило не найдено', 404);
  }
  return c.json({ ok: true });
});

export { languageRouter };
