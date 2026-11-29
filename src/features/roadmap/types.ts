export type RoadmapNodeType = 'branch' | 'step' | 'milestone';
export type RoadmapNodeStatus = 'todo' | 'in_progress' | 'done' | 'skipped';
export type RoadmapNodeSource = 'manual' | 'ai';
export type RoadmapLayoutDirection = 'vertical' | 'horizontal';

export type RoadmapStats = {
  totalSteps: number;
  doneSteps: number;
  totalMilestones: number;
  achievedMilestones: number;
};

export type RoadmapRecord = {
  id: string;
  userId: string;
  title: string;
  description: string;
  startValue: string;
  targetValue: string;
  currentValue: string;
  accentColor: string;
  layoutDirection: RoadmapLayoutDirection;
  aiAssistEnabled: boolean;
  catalogAssistEnabled: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
  stats?: RoadmapStats;
};

export type RoadmapNodeRecord = {
  id: string;
  roadmapId: string;
  userId: string;
  parentId: string | null;
  title: string;
  description: string;
  nodeType: RoadmapNodeType;
  status: RoadmapNodeStatus;
  milestoneLabel: string;
  achievedAt: string | null;
  color: string | null;
  collapsed: boolean;
  source: RoadmapNodeSource;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type RoadmapSuggestion = {
  title: string;
  description: string;
  nodeType: RoadmapNodeType;
  milestoneLabel?: string;
};

export const NODE_STATUS_META: Record<
  RoadmapNodeStatus,
  { label: string; color: string; next: RoadmapNodeStatus }
> = {
  todo: { label: 'В планах', color: '#8B909C', next: 'in_progress' },
  in_progress: { label: 'В работе', color: '#F59E0B', next: 'done' },
  done: { label: 'Готово', color: '#10B981', next: 'todo' },
  skipped: { label: 'Пропущено', color: '#64748B', next: 'todo' },
};

export const NODE_TYPE_META: Record<RoadmapNodeType, { label: string }> = {
  branch: { label: 'Ветка' },
  step: { label: 'Шаг' },
  milestone: { label: 'Веха' },
};

export const ROADMAP_COLORS = [
  '#10B981',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#06B6D4',
  '#EF4444',
] as const;
