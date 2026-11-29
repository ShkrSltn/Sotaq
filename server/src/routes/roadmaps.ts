import { zValidator } from '@hono/zod-validator';
import { and, asc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import { db } from '../db/index.js';
import { roadmapNodes, roadmaps, userAiSettings } from '../db/schema.js';
import { decryptSecret } from '../lib/crypto.js';
import { createId, nowIso } from '../lib/id.js';
import { callOpenAiJson, DEFAULT_OPENAI_MODEL, OpenAiRequestError } from '../lib/openai.js';
import { apiError } from '../i18n/index.js';
import { type AppEnv, requireAuth, requireFeature } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rate-limit.js';

type AiNodeSeed = {
  title: string;
  description?: string;
  nodeType: 'branch' | 'step' | 'milestone';
  milestoneLabel?: string;
  color?: string;
  children?: AiNodeSeed[];
};

const roadmapsRouter = new Hono<AppEnv>();
roadmapsRouter.use('*', requireAuth);
roadmapsRouter.use('*', requireFeature('roadmap'));

const roadmapAiLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'roadmap-ai',
  message: 'Слишком много AI-запросов для карты пути. Подождите немного.',
});

const nodeTypeSchema = z.enum(['branch', 'step', 'milestone']);
const nodeStatusSchema = z.enum(['todo', 'in_progress', 'done', 'skipped']);
const nodeSourceSchema = z.enum(['manual', 'ai', 'catalog']);
const layoutDirSchema = z.enum(['vertical', 'horizontal']);

async function resolveUserAiConfig(userId: string) {
  const [row] = await db
    .select()
    .from(userAiSettings)
    .where(eq(userAiSettings.userId, userId))
    .limit(1);

  const model = row?.model?.trim() || DEFAULT_OPENAI_MODEL;
  if (row?.apiKeyEncrypted) {
    return { apiKey: decryptSecret(row.apiKeyEncrypted), model };
  }
  const serverFallback = process.env.OPENAI_API_KEY?.trim();
  if (serverFallback) {
    return { apiKey: serverFallback, model };
  }
  return null;
}

async function insertSeedTree(
  userId: string,
  roadmapId: string,
  seeds: readonly AiNodeSeed[],
  parentId: string | null,
  source: 'manual' | 'ai',
  ts: string,
) {
  for (let i = 0; i < seeds.length; i += 1) {
    const seed = seeds[i];
    const id = createId();
    await db.insert(roadmapNodes).values({
      id,
      roadmapId,
      userId,
      parentId,
      title: seed.title.trim().slice(0, 140),
      description: (seed.description ?? '').trim().slice(0, 600),
      nodeType: seed.nodeType,
      status: 'todo',
      milestoneLabel: (seed.milestoneLabel ?? '').trim().slice(0, 40),
      achievedAt: null,
      color: seed.color ?? null,
      collapsed: false,
      source,
      position: i,
      createdAt: ts,
      updatedAt: ts,
    });
    if (seed.children && seed.children.length > 0) {
      await insertSeedTree(userId, roadmapId, seed.children, id, source, ts);
    }
  }
}

// ============================================================================
// ROADMAPS CRUD
// ============================================================================

roadmapsRouter.get('/', async (c) => {
  const user = c.get('user');
  const [maps, allNodes] = await Promise.all([
    db
      .select()
      .from(roadmaps)
      .where(eq(roadmaps.userId, user.id))
      .orderBy(asc(roadmaps.position), asc(roadmaps.createdAt)),
    db.select().from(roadmapNodes).where(eq(roadmapNodes.userId, user.id)),
  ]);

  const statsByMap = new Map<
    string,
    { totalSteps: number; doneSteps: number; totalMilestones: number; achievedMilestones: number }
  >();

  for (const node of allNodes) {
    const entry = statsByMap.get(node.roadmapId) ?? {
      totalSteps: 0,
      doneSteps: 0,
      totalMilestones: 0,
      achievedMilestones: 0,
    };
    if (node.nodeType === 'milestone') {
      entry.totalMilestones += 1;
      if (node.status === 'done') entry.achievedMilestones += 1;
    } else if (node.nodeType === 'step') {
      entry.totalSteps += 1;
      if (node.status === 'done') entry.doneSteps += 1;
    }
    statsByMap.set(node.roadmapId, entry);
  }

  return c.json({
    roadmaps: maps.map((m) => ({
      ...m,
      stats: statsByMap.get(m.id) ?? {
        totalSteps: 0,
        doneSteps: 0,
        totalMilestones: 0,
        achievedMilestones: 0,
      },
    })),
  });
});

roadmapsRouter.post(
  '/',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(140),
      description: z.string().trim().max(600).optional(),
      startValue: z.string().trim().max(40).optional(),
      targetValue: z.string().trim().max(40).optional(),
      currentValue: z.string().trim().max(40).optional(),
      accentColor: z.string().trim().max(24).optional(),
      layoutDirection: layoutDirSchema.optional(),
      aiAssistEnabled: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const body = c.req.valid('json');
    const existing = await db
      .select({ id: roadmaps.id })
      .from(roadmaps)
      .where(eq(roadmaps.userId, user.id));

    const ts = nowIso();
    const id = createId();

    const [created] = await db
      .insert(roadmaps)
      .values({
        id,
        userId: user.id,
        title: body.title,
        description: body.description ?? '',
        startValue: body.startValue ?? '',
        targetValue: body.targetValue ?? '',
        currentValue: body.currentValue ?? body.startValue ?? '',
        accentColor: body.accentColor ?? '#10B981',
        layoutDirection: body.layoutDirection ?? 'vertical',
        aiAssistEnabled: body.aiAssistEnabled ?? true,
        catalogAssistEnabled: false,
        position: existing.length,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ roadmap: created }, 201);
  },
);

roadmapsRouter.patch(
  '/:id',
  zValidator(
    'json',
    z.object({
      title: z.string().trim().min(1).max(140).optional(),
      description: z.string().trim().max(600).optional(),
      startValue: z.string().trim().max(40).optional(),
      targetValue: z.string().trim().max(40).optional(),
      currentValue: z.string().trim().max(40).optional(),
      accentColor: z.string().trim().max(24).optional(),
      layoutDirection: layoutDirSchema.optional(),
      aiAssistEnabled: z.boolean().optional(),
      catalogAssistEnabled: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const id = c.req.param('id');
    const body = c.req.valid('json');

    const [updated] = await db
      .update(roadmaps)
      .set({ ...body, updatedAt: nowIso() })
      .where(and(eq(roadmaps.id, id), eq(roadmaps.userId, user.id)))
      .returning();

    if (!updated) {
      return apiError(c, 'Дорожная карта не найдена', 404);
    }
    return c.json({ roadmap: updated });
  },
);

roadmapsRouter.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  await db.delete(roadmaps).where(and(eq(roadmaps.id, id), eq(roadmaps.userId, user.id)));
  return c.json({ ok: true });
});

// ============================================================================
// NODES CRUD
// ============================================================================

roadmapsRouter.get('/:id/nodes', async (c) => {
  const user = c.get('user');
  const roadmapId = c.req.param('id');

  const [map] = await db
    .select({ id: roadmaps.id })
    .from(roadmaps)
    .where(and(eq(roadmaps.id, roadmapId), eq(roadmaps.userId, user.id)))
    .limit(1);

  if (!map) {
    return apiError(c, 'Дорожная карта не найдена', 404);
  }

  const nodes = await db
    .select()
    .from(roadmapNodes)
    .where(and(eq(roadmapNodes.roadmapId, roadmapId), eq(roadmapNodes.userId, user.id)))
    .orderBy(asc(roadmapNodes.position), asc(roadmapNodes.createdAt));

  return c.json({ nodes });
});

roadmapsRouter.post(
  '/:id/nodes',
  zValidator(
    'json',
    z.object({
      parentId: z.string().trim().nullable().optional(),
      title: z.string().trim().min(1).max(140),
      description: z.string().trim().max(600).optional(),
      nodeType: nodeTypeSchema.optional(),
      status: nodeStatusSchema.optional(),
      milestoneLabel: z.string().trim().max(40).optional(),
      color: z.string().trim().max(24).nullable().optional(),
      source: nodeSourceSchema.optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const roadmapId = c.req.param('id');
    const body = c.req.valid('json');

    const [map] = await db
      .select({ id: roadmaps.id })
      .from(roadmaps)
      .where(and(eq(roadmaps.id, roadmapId), eq(roadmaps.userId, user.id)))
      .limit(1);

    if (!map) {
      return apiError(c, 'Дорожная карта не найдена', 404);
    }

    const siblings = await db
      .select({ id: roadmapNodes.id })
      .from(roadmapNodes)
      .where(and(eq(roadmapNodes.roadmapId, roadmapId), eq(roadmapNodes.userId, user.id)));

    const ts = nowIso();
    const status = body.status ?? 'todo';

    const [created] = await db
      .insert(roadmapNodes)
      .values({
        id: createId(),
        roadmapId,
        userId: user.id,
        parentId: body.parentId ?? null,
        title: body.title,
        description: body.description ?? '',
        nodeType: body.nodeType ?? 'step',
        status,
        milestoneLabel: body.milestoneLabel ?? '',
        achievedAt: status === 'done' ? ts : null,
        color: body.color ?? null,
        collapsed: false,
        source: body.source ?? 'manual',
        position: siblings.length,
        createdAt: ts,
        updatedAt: ts,
      })
      .returning();

    return c.json({ node: created }, 201);
  },
);

roadmapsRouter.patch(
  '/nodes/:nodeId',
  zValidator(
    'json',
    z.object({
      parentId: z.string().trim().nullable().optional(),
      title: z.string().trim().min(1).max(140).optional(),
      description: z.string().trim().max(600).optional(),
      nodeType: nodeTypeSchema.optional(),
      status: nodeStatusSchema.optional(),
      milestoneLabel: z.string().trim().max(40).optional(),
      color: z.string().trim().max(24).nullable().optional(),
      collapsed: z.boolean().optional(),
      position: z.number().int().min(0).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const nodeId = c.req.param('nodeId');
    const body = c.req.valid('json');

    const [existing] = await db
      .select()
      .from(roadmapNodes)
      .where(and(eq(roadmapNodes.id, nodeId), eq(roadmapNodes.userId, user.id)))
      .limit(1);

    if (!existing) {
      return apiError(c, 'Узел не найден', 404);
    }

    // Prevent circular parent assignment
    if (body.parentId !== undefined && body.parentId !== null) {
      if (body.parentId === nodeId) {
        return apiError(c, 'Нельзя сделать узел родителем самого себя', 400);
      }
      const allMapNodes = await db
        .select({ id: roadmapNodes.id, parentId: roadmapNodes.parentId })
        .from(roadmapNodes)
        .where(eq(roadmapNodes.roadmapId, existing.roadmapId));
      const parentById = new Map(allMapNodes.map((n) => [n.id, n.parentId]));
      let cursor: string | null | undefined = body.parentId;
      while (cursor) {
        if (cursor === nodeId) {
          return apiError(c, 'Нельзя перенести узел в собственного потомка', 400);
        }
        cursor = parentById.get(cursor);
      }
    }

    const ts = nowIso();
    const nextAchievedAt =
      body.status === undefined
        ? existing.achievedAt
        : body.status === 'done'
          ? existing.achievedAt ?? ts
          : null;

    const [updated] = await db
      .update(roadmapNodes)
      .set({
        ...body,
        achievedAt: nextAchievedAt,
        updatedAt: ts,
      })
      .where(and(eq(roadmapNodes.id, nodeId), eq(roadmapNodes.userId, user.id)))
      .returning();

    return c.json({ node: updated });
  },
);

roadmapsRouter.delete('/nodes/:nodeId', async (c) => {
  const user = c.get('user');
  const nodeId = c.req.param('nodeId');

  const [target] = await db
    .select()
    .from(roadmapNodes)
    .where(and(eq(roadmapNodes.id, nodeId), eq(roadmapNodes.userId, user.id)))
    .limit(1);

  if (!target) {
    return apiError(c, 'Узел не найден', 404);
  }

  // Delete node and all its descendants recursively
  const allMapNodes = await db
    .select({ id: roadmapNodes.id, parentId: roadmapNodes.parentId })
    .from(roadmapNodes)
    .where(and(eq(roadmapNodes.roadmapId, target.roadmapId), eq(roadmapNodes.userId, user.id)));

  const toDelete = new Set<string>([nodeId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const n of allMapNodes) {
      if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
        toDelete.add(n.id);
        expanded = true;
      }
    }
  }

  for (const id of toDelete) {
    await db
      .delete(roadmapNodes)
      .where(and(eq(roadmapNodes.id, id), eq(roadmapNodes.userId, user.id)));
  }

  return c.json({ ok: true, deletedIds: Array.from(toDelete) });
});

// ============================================================================
// AI ASSISTANT (Generate starter tree + Suggest next steps)
// ============================================================================

roadmapsRouter.post(
  '/:id/ai/generate',
  roadmapAiLimit,
  zValidator(
    'json',
    z.object({
      goalPrompt: z.string().trim().min(3).max(500),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const roadmapId = c.req.param('id');
    const { goalPrompt } = c.req.valid('json');

    const [map] = await db
      .select()
      .from(roadmaps)
      .where(and(eq(roadmaps.id, roadmapId), eq(roadmaps.userId, user.id)))
      .limit(1);

    if (!map) {
      return apiError(c, 'Дорожная карта не найдена', 404);
    }
    if (!map.aiAssistEnabled) {
      return apiError(c, 'ИИ-помощник отключён для этой карты', 400);
    }

    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return apiError(c, 'Добавьте OpenAI API-ключ в Настройках.', 400);
    }

    try {
      const data = await callOpenAiJson<{ nodes?: AiNodeSeed[] }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are a practical personal coach and roadmap architect. Return ONLY a JSON object with key "nodes".
CRITICAL STRUCTURE RULE — BUILD DEEP, NOT WIDE:
- The roadmap MUST progress IN DEPTH (4 to 6 levels deep) as a sequential journey from start to finish, NOT a wide flat list of parallel stages!
- Put ONLY 1 (or at most 2) starting node(s) in the top-level "nodes" array. NEVER put sequential phases (like Phase 1, Phase 2, Phase 3) as siblings!
- Sequential phases and milestones MUST be nested inside "children" of the previous phase or milestone (e.g., Start/Phase 1 -> [1-2 concrete actions + Milestone 1 -> [Phase 2 actions + Milestone 2 -> [Final actions + Final Milestone]]]).
- Keep branching factor tight (1-2, max 3 children per node) so the visual tree flows naturally step-by-step into depth.
Each node object has: "title" (concise, max 55 chars), "description" (1 short practical sentence), "nodeType" ("branch" | "step" | "milestone"), optional "milestoneLabel" (short badge for milestones), optional "color" (hex like "#10B981", "#3B82F6", "#F59E0B", "#EC4899", "#8B5CF6"), and optional "children" (nested array of next steps/milestones).
Respond in the same language as the user's goal. Include 2-3 progressive milestones along the depth path.`,
        userPrompt: `Goal: "${map.title}". Current -> Target: "${map.startValue || 'start'}" -> "${map.targetValue || 'goal'}". Details: "${goalPrompt}"`,
        maxCompletionTokens: 1600,
      });

      const seeds = Array.isArray(data.nodes) ? data.nodes.slice(0, 5) : [];
      if (seeds.length > 0) {
        await insertSeedTree(user.id, roadmapId, seeds, null, 'ai', nowIso());
      }

      const nodes = await db
        .select()
        .from(roadmapNodes)
        .where(and(eq(roadmapNodes.roadmapId, roadmapId), eq(roadmapNodes.userId, user.id)))
        .orderBy(asc(roadmapNodes.position), asc(roadmapNodes.createdAt));

      return c.json({ nodes });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return apiError(c, 'Не удалось сгенерировать дорожную карту.', 502);
    }
  },
);

roadmapsRouter.post(
  '/:id/ai/suggest',
  roadmapAiLimit,
  zValidator(
    'json',
    z.object({
      parentNodeId: z.string().trim().nullable().optional(),
      contextHint: z.string().trim().max(300).optional(),
    }),
  ),
  async (c) => {
    const user = c.get('user');
    const roadmapId = c.req.param('id');
    const { parentNodeId, contextHint } = c.req.valid('json');

    const [map] = await db
      .select()
      .from(roadmaps)
      .where(and(eq(roadmaps.id, roadmapId), eq(roadmaps.userId, user.id)))
      .limit(1);

    if (!map) {
      return apiError(c, 'Дорожная карта не найдена', 404);
    }
    if (!map.aiAssistEnabled) {
      return apiError(c, 'ИИ-помощник отключён для этой карты', 400);
    }

    const cfg = await resolveUserAiConfig(user.id);
    if (!cfg) {
      return apiError(c, 'Добавьте OpenAI API-ключ в Настройках.', 400);
    }

    const existingNodes = await db
      .select()
      .from(roadmapNodes)
      .where(and(eq(roadmapNodes.roadmapId, roadmapId), eq(roadmapNodes.userId, user.id)));

    const parentNode = parentNodeId
      ? existingNodes.find((n) => n.id === parentNodeId) ?? null
      : null;
    const summary = existingNodes
      .slice(0, 35)
      .map((n) => `- [${n.nodeType}/${n.status}] ${n.title}`)
      .join('\n');

    try {
      const data = await callOpenAiJson<{
        suggestions?: {
          title?: string;
          description?: string;
          nodeType?: 'branch' | 'step' | 'milestone';
          milestoneLabel?: string;
        }[];
      }>({
        apiKey: cfg.apiKey,
        model: cfg.model,
        systemPrompt: `You are a practical roadmap coach. Suggest 4 concrete, actionable next nodes (steps, sub-branches, or milestones) that do NOT duplicate existing nodes.
Return ONLY a JSON object with key "suggestions": array of objects with "title" (concise, max 60 chars), "description" (1 short sentence why/how), "nodeType" ("step" | "branch" | "milestone"), and optional "milestoneLabel" (short badge if milestone).
Respond in the same language as the roadmap title.`,
        userPrompt: `Roadmap: "${map.title}" (${map.startValue} -> ${map.targetValue}, now: ${map.currentValue}).
Selected focus node: ${parentNode ? `"${parentNode.title}" (${parentNode.nodeType}, ${parentNode.status})` : 'Root goal'}.
Extra user note: "${contextHint ?? ''}".
Existing nodes:\n${summary || '(empty)'}`,
        maxCompletionTokens: 900,
      });

      const suggestions = Array.isArray(data.suggestions)
        ? data.suggestions
            .filter((s) => s && typeof s.title === 'string' && s.title.trim().length > 0)
            .slice(0, 5)
            .map((s) => ({
              title: s.title!.trim(),
              description: s.description?.trim() ?? '',
              nodeType:
                s.nodeType === 'branch' || s.nodeType === 'milestone' ? s.nodeType : 'step',
              milestoneLabel: s.milestoneLabel?.trim() ?? '',
            }))
        : [];

      return c.json({ suggestions });
    } catch (err) {
      if (err instanceof OpenAiRequestError) {
        return c.json({ error: err.message }, err.status as 400 | 401 | 429 | 502 | 504);
      }
      return apiError(c, 'Не удалось получить подсказки от ИИ.', 502);
    }
  },
);

export { roadmapsRouter };
