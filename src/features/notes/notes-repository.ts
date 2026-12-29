import type { JSONContent } from '@tiptap/core';

import type { NotePageRecord, PageCoverKey, TrashedPageRecord } from '@/features/notes/types';
import { apiClient } from '@/services/api-client';

export type PageContent = { title: string; content: JSONContent; revision: number };
export type PageSearchResult = { pageId: string; snippet: string | null };
export type PagePatch = {
  title?: string;
  icon?: string;
  isFavorite?: boolean;
  coverColor?: PageCoverKey | null;
  fullWidth?: boolean;
};

const pagePath = (pageId: string) => `/notes/pages/${encodeURIComponent(pageId)}`;

export async function listNotePages(): Promise<NotePageRecord[]> {
  return (await apiClient.get<{ pages: NotePageRecord[] }>('/notes/pages')).pages;
}

export async function searchNotePages(query: string): Promise<PageSearchResult[]> {
  const res = await apiClient.get<{ results: PageSearchResult[] }>(
    `/notes/search?q=${encodeURIComponent(query)}`,
  );
  return res.results;
}

/** Repeating the call with the same `id` is safe: the server returns the page it already has. */
export async function createNotePage(input: {
  id: string;
  parentId: string | null;
  title: string;
  icon: string;
}): Promise<NotePageRecord> {
  return (await apiClient.post<{ page: NotePageRecord }>('/notes/pages', input)).page;
}

export async function updateNotePage(pageId: string, patch: PagePatch): Promise<void> {
  await apiClient.patch(pagePath(pageId), patch);
}

export async function duplicateNotePage(pageId: string): Promise<NotePageRecord> {
  return (await apiClient.post<{ page: NotePageRecord }>(`${pagePath(pageId)}/duplicate`)).page;
}

export async function moveNotePage(
  pageId: string,
  targetParentId: string | null,
  targetIndex?: number,
): Promise<void> {
  await apiClient.put(`${pagePath(pageId)}/move`, { targetParentId, targetIndex });
}

export async function loadPageContent(pageId: string): Promise<PageContent> {
  return apiClient.get<PageContent>(`${pagePath(pageId)}/content`);
}

/** Fails with 409 when someone saved the page after `baseRevision`. */
export async function savePageContent(
  pageId: string,
  input: { baseRevision: number; title: string; content: JSONContent },
): Promise<{ revision: number; updatedAt: string }> {
  return apiClient.put(`${pagePath(pageId)}/content`, input);
}

/** Moves the page and its nested pages to the trash. */
export async function trashNotePage(pageId: string): Promise<void> {
  await apiClient.delete(pagePath(pageId));
}

export async function restoreNotePage(pageId: string): Promise<void> {
  await apiClient.post(`${pagePath(pageId)}/restore`);
}

export async function listTrash(): Promise<{ pages: TrashedPageRecord[]; keepDays: number }> {
  return apiClient.get('/notes/trash');
}

export async function deleteNotePageForever(pageId: string): Promise<void> {
  await apiClient.delete(`/notes/trash/${encodeURIComponent(pageId)}`);
}
