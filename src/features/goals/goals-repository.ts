import type {
  GoalLinkedModule,
  GoalMilestone,
  YearlyGoalType,
  YearlyOverviewPayload,
  YearlyPlanRecord,
} from '@/features/goals/types';
import { apiClient } from '@/services/api-client';

export async function listYearlyPlans(): Promise<YearlyPlanRecord[]> {
  const res = await apiClient.get<{ plans: YearlyPlanRecord[] }>('/goals/years');
  return res.plans;
}

export async function createYearlyPlan(year: number, theme = ''): Promise<YearlyPlanRecord> {
  const res = await apiClient.post<{ plan: YearlyPlanRecord }>('/goals/years', {
    year,
    theme,
  });
  return res.plan;
}

export async function updateYearlyPlanTheme(
  year: number,
  theme: string,
): Promise<YearlyPlanRecord> {
  const res = await apiClient.patch<{ plan: YearlyPlanRecord }>(`/goals/years/${year}`, {
    theme,
  });
  return res.plan;
}

export async function deleteYearlyPlan(year: number): Promise<void> {
  await apiClient.delete(`/goals/years/${year}`);
}

export async function getYearlyOverview(year: number): Promise<YearlyOverviewPayload> {
  return apiClient.get<YearlyOverviewPayload>(`/goals/years/${year}`);
}

export async function createYearlyGoal(
  year: number,
  input: {
    title: string;
    type: YearlyGoalType;
    currentValue?: number;
    targetValue?: number;
    unit?: string;
    milestones?: GoalMilestone[];
    linkedModule?: GoalLinkedModule;
    linkedRefId?: string | null;
    linkedLabel?: string;
  },
): Promise<void> {
  await apiClient.post(`/goals/years/${year}/goals`, input);
}

export async function updateYearlyGoal(
  id: string,
  patch: {
    title?: string;
    type?: YearlyGoalType;
    currentValue?: number;
    targetValue?: number;
    unit?: string;
    milestones?: GoalMilestone[];
    done?: boolean;
    linkedModule?: GoalLinkedModule;
    linkedRefId?: string | null;
    linkedLabel?: string;
  },
): Promise<void> {
  await apiClient.patch(`/goals/goals/${encodeURIComponent(id)}`, patch);
}

export async function reorderYearlyGoals(year: number, orderedIds: string[]): Promise<void> {
  await apiClient.put(`/goals/years/${year}/goals/reorder`, { orderedIds });
}

export async function deleteYearlyGoal(id: string): Promise<void> {
  await apiClient.delete(`/goals/goals/${encodeURIComponent(id)}`);
}

export async function createYearlyAntiGoal(year: number, rule: string): Promise<void> {
  await apiClient.post(`/goals/years/${year}/anti-goals`, { rule });
}

export async function reorderYearlyAntiGoals(year: number, orderedIds: string[]): Promise<void> {
  await apiClient.put(`/goals/years/${year}/anti-goals/reorder`, { orderedIds });
}

export async function slipYearlyAntiGoal(id: string): Promise<void> {
  await apiClient.post(`/goals/anti-goals/${encodeURIComponent(id)}/slip`, {});
}

export async function deleteYearlyAntiGoal(id: string): Promise<void> {
  await apiClient.delete(`/goals/anti-goals/${encodeURIComponent(id)}`);
}

export async function saveYearlyCheckin(
  year: number,
  input: {
    weekNumber: number;
    dateRange: string;
    rating: number;
    win: string;
    adjustment: string;
  },
): Promise<void> {
  await apiClient.put(`/goals/years/${year}/checkins`, input);
}

export async function deleteYearlyCheckin(id: string): Promise<void> {
  await apiClient.delete(`/goals/checkins/${encodeURIComponent(id)}`);
}
