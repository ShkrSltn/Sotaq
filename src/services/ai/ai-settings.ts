import { apiClient } from '@/services/api-client';

export type AiSettingsState = {
  provider: string;
  model: string;
  configured: boolean;
  maskedKey: string | null;
  hasServerFallback?: boolean;
};

export async function getAiSettings(): Promise<AiSettingsState> {
  return apiClient.get<AiSettingsState>('/ai/settings');
}

export async function saveAiSettings(input: {
  apiKey?: string;
  model?: string;
}): Promise<AiSettingsState> {
  return apiClient.put<AiSettingsState>('/ai/settings', input);
}

export async function deleteAiKey(): Promise<void> {
  await apiClient.delete('/ai/settings/key');
}

export async function testAiConnection(): Promise<{ ok: boolean; model: string }> {
  return apiClient.post<{ ok: boolean; model: string }>('/ai/test');
}
