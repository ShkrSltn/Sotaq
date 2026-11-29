import type { DbHandle } from '@/db/client';
import type {
  NoteBlockColor,
  NoteBlockRecord,
  NoteBlockType,
  NotePageRecord,
  PageCoverKey,
} from '@/features/notes/types';
import { apiClient } from '@/services/api-client';

function normalizeBlock(raw: NoteBlockRecord): NoteBlockRecord {
  return {
    ...raw,
    type: (raw.type || 'paragraph') as NoteBlockType,
    blockColor: (raw.blockColor || 'default') as NoteBlockColor,
  };
}

export async function ensureInitialNotes(
  _db: DbHandle,
  _userId: string,
): Promise<NotePageRecord[]> {
  return listNotePages(_db, _userId);
}

export async function ensureDemoNotePages(
  _db: DbHandle,
  _userId: string,
): Promise<NotePageRecord[]> {
  return listNotePages(_db, _userId);
}

export async function listNotePages(_db: DbHandle, _userId: string): Promise<NotePageRecord[]> {
  const res = await apiClient.get<{ pages: NotePageRecord[] }>('/notes/pages');
  return res.pages;
}

export async function searchNotePageIds(
  _db: DbHandle,
  _userId: string,
  query: string,
): Promise<Set<string>> {
  const trimmed = query.trim();
  if (!trimmed) {
    return new Set();
  }
  const res = await apiClient.get<{ pageIds: string[] }>(
    `/notes/search?q=${encodeURIComponent(trimmed)}`,
  );
  return new Set(res.pageIds);
}

export async function createNotePage(
  _db: DbHandle,
  _userId: string,
  input?: {
    parentId?: string | null;
    title?: string;
    icon?: string;
    coverColor?: PageCoverKey | null;
  },
): Promise<NotePageRecord> {
  const res = await apiClient.post<{ page: NotePageRecord }>('/notes/pages', {
    parentId: input?.parentId ?? null,
    title: input?.title ?? '',
    icon: input?.icon ?? 'notes',
    coverColor: input?.coverColor ?? null,
  });
  return res.page;
}

export async function updateNotePage(
  _db: DbHandle,
  pageId: string,
  patch: {
    title?: string;
    icon?: string;
    isFavorite?: boolean;
    coverColor?: PageCoverKey | null;
    fullWidth?: boolean;
  },
): Promise<void> {
  await apiClient.patch(`/notes/pages/${encodeURIComponent(pageId)}`, patch);
}

export async function duplicateNotePage(
  _db: DbHandle,
  _userId: string,
  pageId: string,
): Promise<NotePageRecord | null> {
  try {
    const res = await apiClient.post<{ page: NotePageRecord }>(
      `/notes/pages/${encodeURIComponent(pageId)}/duplicate`,
    );
    return res.page;
  } catch {
    return null;
  }
}

export async function moveNotePage(
  _db: DbHandle,
  _userId: string,
  pageId: string,
  targetParentId: string | null,
  targetIndex?: number,
): Promise<boolean> {
  await apiClient.put(`/notes/pages/${encodeURIComponent(pageId)}/move`, {
    targetParentId,
    targetIndex,
  });
  return true;
}

export async function deleteNotePage(_db: DbHandle, pageId: string): Promise<void> {
  await apiClient.delete(`/notes/pages/${encodeURIComponent(pageId)}`);
}

export async function loadPageBlocks(
  _db: DbHandle,
  pageId: string,
): Promise<NoteBlockRecord[]> {
  const res = await apiClient.get<{ blocks: NoteBlockRecord[] }>(
    `/notes/pages/${encodeURIComponent(pageId)}/blocks`,
  );
  return res.blocks.map(normalizeBlock);
}

export async function savePageBlocks(
  _db: DbHandle,
  pageId: string,
  blocks: NoteBlockRecord[],
): Promise<void> {
  await apiClient.put(`/notes/pages/${encodeURIComponent(pageId)}/blocks`, {
    blocks: blocks.map((b, idx) => ({
      id: b.id,
      type: b.type,
      content: b.content,
      checked: b.checked,
      collapsed: b.collapsed,
      toggleBody: b.toggleBody,
      indentLevel: b.indentLevel,
      blockColor: b.blockColor === 'default' ? null : b.blockColor,
      linkedPageId: b.linkedPageId ?? null,
      position: idx,
    })),
  });
}
