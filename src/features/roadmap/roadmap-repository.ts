import type {
  RoadmapLayoutDirection,
  RoadmapNodeRecord,
  RoadmapNodeSource,
  RoadmapNodeStatus,
  RoadmapNodeType,
  RoadmapRecord,
  RoadmapSuggestion,
} from '@/features/roadmap/types';
import { apiClient } from '@/services/api-client';

export async function listRoadmaps(): Promise<RoadmapRecord[]> {
  const res = await apiClient.get<{ roadmaps: RoadmapRecord[] }>('/roadmaps');
  return res.roadmaps;
}

export async function createRoadmap(input: {
  title: string;
  description?: string;
  startValue?: string;
  targetValue?: string;
  currentValue?: string;
  accentColor?: string;
  layoutDirection?: RoadmapLayoutDirection;
  aiAssistEnabled?: boolean;
}): Promise<RoadmapRecord> {
  const res = await apiClient.post<{ roadmap: RoadmapRecord }>('/roadmaps', input);
  return res.roadmap;
}

export async function updateRoadmap(
  roadmapId: string,
  patch: Partial<{
    title: string;
    description: string;
    startValue: string;
    targetValue: string;
    currentValue: string;
    accentColor: string;
    layoutDirection: RoadmapLayoutDirection;
    aiAssistEnabled: boolean;
  }>,
): Promise<RoadmapRecord> {
  const res = await apiClient.patch<{ roadmap: RoadmapRecord }>(`/roadmaps/${roadmapId}`, patch);
  return res.roadmap;
}

export async function deleteRoadmap(roadmapId: string): Promise<void> {
  await apiClient.delete(`/roadmaps/${roadmapId}`);
}

export async function listRoadmapNodes(roadmapId: string): Promise<RoadmapNodeRecord[]> {
  const res = await apiClient.get<{ nodes: RoadmapNodeRecord[] }>(`/roadmaps/${roadmapId}/nodes`);
  return res.nodes;
}

export async function createRoadmapNode(
  roadmapId: string,
  input: {
    parentId?: string | null;
    title: string;
    description?: string;
    nodeType?: RoadmapNodeType;
    status?: RoadmapNodeStatus;
    milestoneLabel?: string;
    color?: string | null;
    source?: RoadmapNodeSource;
  },
): Promise<RoadmapNodeRecord> {
  const res = await apiClient.post<{ node: RoadmapNodeRecord }>(
    `/roadmaps/${roadmapId}/nodes`,
    input,
  );
  return res.node;
}

export async function updateRoadmapNode(
  nodeId: string,
  patch: Partial<{
    parentId: string | null;
    title: string;
    description: string;
    nodeType: RoadmapNodeType;
    status: RoadmapNodeStatus;
    milestoneLabel: string;
    color: string | null;
    collapsed: boolean;
    position: number;
  }>,
): Promise<RoadmapNodeRecord> {
  const res = await apiClient.patch<{ node: RoadmapNodeRecord }>(
    `/roadmaps/nodes/${nodeId}`,
    patch,
  );
  return res.node;
}

export async function deleteRoadmapNode(nodeId: string): Promise<void> {
  await apiClient.delete(`/roadmaps/nodes/${nodeId}`);
}

export async function generateRoadmapWithAi(
  roadmapId: string,
  goalPrompt: string,
): Promise<RoadmapNodeRecord[]> {
  const res = await apiClient.post<{ nodes: RoadmapNodeRecord[] }>(
    `/roadmaps/${roadmapId}/ai/generate`,
    { goalPrompt },
  );
  return res.nodes;
}

export async function suggestRoadmapNodesWithAi(
  roadmapId: string,
  input: { parentNodeId?: string | null; contextHint?: string },
): Promise<RoadmapSuggestion[]> {
  const res = await apiClient.post<{ suggestions: RoadmapSuggestion[] }>(
    `/roadmaps/${roadmapId}/ai/suggest`,
    input,
  );
  return res.suggestions;
}
