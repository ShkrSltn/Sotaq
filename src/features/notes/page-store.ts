import type { JSONContent } from '@tiptap/core';
import { AppState, Platform } from 'react-native';

import { createId } from '@/db/client';
import {
  createNotePage,
  loadPageContent,
  type PageContent,
  savePageContent,
} from '@/features/notes/notes-repository';
import { t } from '@/i18n';
import { ApiError } from '@/services/api-client';
import { tokenStorage } from '@/services/token-storage';

const SAVE_DELAY = 600;
const RETRY_MIN = 2000;
const RETRY_MAX = 30000;
const DRAFT_PREFIX = 'sotaq-notebook-draft';

type NewPage = { parentId: string | null; icon: string };

/** Unsaved text kept on this device until the server confirms it. */
type Draft = {
  pageId: string;
  title: string;
  content: JSONContent;
  revision: number;
  create: NewPage | null;
};

export type PageEntry = {
  title: string;
  content: JSONContent;
  revision: number;
  /** Grows when the text was replaced from outside and the editor must reload it. */
  epoch: number;
};

type Slot = {
  entry: PageEntry;
  /** Set until the page itself exists on the server. */
  create: NewPage | null;
  dirty: boolean;
  saving: boolean;
  /** The save in progress. */
  task: Promise<void> | null;
  timer: ReturnType<typeof setTimeout> | null;
  retryDelay: number;
};

export type PageStoreEvent =
  | { type: 'saved'; pageId: string; title: string; updatedAt: string }
  /** The page changed elsewhere: the local text now lives in the page `copyId`. */
  | { type: 'conflict'; pageId: string; copyId: string; title: string; parentId: string | null }
  /** Text typed before the app was closed has been found on this device. */
  | { type: 'recovered'; pageId: string; title: string; create: NewPage | null };

/** Names this tab, so that tabs do not pick up each other's live drafts. */
const tabId = createId();
const webStorage = () =>
  Platform.OS === 'web' && typeof window !== 'undefined' ? window.localStorage : null;
const webLocks = () =>
  Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.locks : undefined;

function tokenOwner(token: string | null): string | null {
  try {
    const payload = token?.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return payload ? ((JSON.parse(atob(payload)) as { sub?: string }).sub ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * Text of the opened pages and everything not saved yet.
 * Lives outside React: a save goes on after the writer leaves the notebook.
 */
export class PageStore {
  private slots = new Map<string, Slot>();
  private loading = new Map<string, Promise<void>>();
  /** `page:epoch` of a replaced text → the page that received the writer's version. */
  private moved = new Map<string, string>();
  private views = new Set<() => void>();
  private listeners = new Set<(event: PageStoreEvent) => void>();
  private failed = false;
  private recovery: Promise<void> | null = null;

  /** Given by the notebook screen, so that a copy lands next to its original. */
  private parentOf: (pageId: string) => string | null = () => null;

  setParentLookup(lookup: (pageId: string) => string | null) {
    this.parentOf = lookup;
  }

  constructor(readonly userId: string) {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', this.retryNow);
      // Held until the tab closes: tells other tabs that these drafts are in use
      void webLocks()?.request(`${DRAFT_PREFIX}:${tabId}`, () => new Promise(() => {}));
    } else {
      AppState.addEventListener('change', this.retryNow);
    }
  }

  subscribe = (view: () => void) => {
    this.views.add(view);
    return () => {
      this.views.delete(view);
    };
  };

  listen(listener: (event: PageStoreEvent) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  isFailed = () => this.failed;

  peek = (pageId: string | null): PageEntry | null =>
    (pageId && this.slots.get(pageId)?.entry) || null;

  isCreating = (pageId: string) => Boolean(this.slots.get(pageId)?.create);

  /** Title that is not on the server yet. */
  pendingTitle(pageId: string): string | null {
    const slot = this.slots.get(pageId);
    return slot && (slot.dirty || slot.saving) ? slot.entry.title : null;
  }

  /** Loads a page, or quietly checks whether an opened one has a newer version. */
  open(pageId: string): Promise<void> {
    const running = this.loading.get(pageId);
    if (running) return running;
    const task = this.fetchPage(pageId).finally(() => this.loading.delete(pageId));
    this.loading.set(pageId, task);
    return task;
  }

  private async fetchPage(pageId: string) {
    const before = this.slots.get(pageId);
    if (before && (before.dirty || before.saving || before.create)) return;
    const remote = await loadPageContent(pageId);
    const slot = this.slots.get(pageId);
    if (!slot) {
      this.put(pageId, remote);
    } else if (!slot.dirty && !slot.saving && slot.entry.revision < remote.revision) {
      this.replace(slot, remote);
    }
    this.notify();
  }

  /** Opens a new empty page at once and creates it on the server in the background. */
  createPage(input: NewPage & { title: string }): string {
    const pageId = createId();
    this.startPage(pageId, input, { type: 'doc', content: [{ type: 'paragraph' }] });
    this.notify();
    return pageId;
  }

  edit(pageId: string, epoch: number, text: { title: string; content: JSONContent }) {
    const slot = this.slots.get(pageId);
    if (!slot) return;
    if (slot.entry.epoch !== epoch) {
      // Last letters from an editor whose text has just been replaced
      const key = `${pageId}:${epoch}`;
      const copyId = this.moved.get(key);
      const copy = copyId ? this.slots.get(copyId) : undefined;
      if (copyId && copy) {
        this.edit(copyId, copy.entry.epoch, { ...text, title: copy.entry.title });
      } else {
        this.keepAsCopy(pageId, epoch, text);
      }
      return;
    }
    slot.entry = { ...slot.entry, ...text };
    this.markDirty(pageId, slot);
  }

  rename(pageId: string, title: string): boolean {
    const slot = this.slots.get(pageId);
    if (!slot) return false;
    slot.entry = { ...slot.entry, title };
    this.markDirty(pageId, slot);
    this.notify();
    return true;
  }

  forget(pageIds: Iterable<string>) {
    for (const pageId of pageIds) {
      const slot = this.slots.get(pageId);
      if (slot && !slot.dirty && !slot.saving) this.slots.delete(pageId);
    }
  }

  /** Sends what is waiting for this page. Resolves when it is saved or has failed. */
  async flush(pageId: string) {
    const slot = this.slots.get(pageId);
    if (slot?.task) await slot.task;
    if (slot?.dirty || slot?.create) await this.save(pageId, slot);
  }

  /** Picks up drafts left by closed tabs. Runs once per visit. */
  recover(): Promise<void> {
    this.recovery ??= this.recoverDrafts();
    return this.recovery;
  }

  stop() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.removeEventListener('online', this.retryNow);
    }
    for (const slot of this.slots.values()) if (slot.timer) clearTimeout(slot.timer);
    this.slots.clear();
  }

  // --- Saving ---------------------------------------------------------------

  private markDirty(pageId: string, slot: Slot) {
    slot.dirty = true;
    this.writeDraft(pageId, slot);
    // After a failure the retry timer keeps its own pace
    if (!slot.saving && slot.retryDelay === 0) this.schedule(pageId, slot, SAVE_DELAY);
  }

  private schedule(pageId: string, slot: Slot, delay: number) {
    if (slot.timer) clearTimeout(slot.timer);
    slot.timer = setTimeout(() => void this.save(pageId, slot), delay);
  }

  private save(pageId: string, slot: Slot): Promise<void> {
    slot.task ??= this.send(pageId, slot).finally(() => {
      slot.task = null;
    });
    return slot.task;
  }

  private async send(pageId: string, slot: Slot): Promise<void> {
    if (slot.timer) clearTimeout(slot.timer);
    slot.timer = null;
    slot.saving = true;
    const sent = slot.entry;
    try {
      const owner = tokenOwner(await tokenStorage.getAccessToken());
      if (owner && owner !== this.userId) {
        // Another account has signed in. The draft waits on the device for its owner
        slot.saving = false;
        return;
      }
      if (slot.create) {
        await createNotePage({ id: pageId, title: sent.title, ...slot.create });
        slot.create = null;
      }
      if (slot.dirty) {
        slot.dirty = false;
        const { revision, updatedAt } = await savePageContent(pageId, {
          baseRevision: sent.revision,
          title: sent.title,
          content: sent.content,
        });
        slot.entry = { ...slot.entry, revision };
        this.emit({ type: 'saved', pageId, title: sent.title, updatedAt });
      }
      slot.saving = false;
      slot.retryDelay = 0;
      if (slot.dirty) {
        this.writeDraft(pageId, slot);
        this.schedule(pageId, slot, SAVE_DELAY);
      } else {
        this.removeDraft(pageId);
      }
    } catch (error) {
      slot.saving = false;
      slot.dirty = true;
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 404 && slot.create) {
        // The parent is gone: the page moves to the top level
        slot.create = { ...slot.create, parentId: null };
        this.schedule(pageId, slot, 0);
      } else if ((status === 409 || status === 404) && this.slots.get(pageId) === slot) {
        this.keepAsCopy(pageId, slot.entry.epoch, slot.entry);
        if (status === 409) await this.reload(pageId, slot);
      } else {
        slot.retryDelay = Math.min(RETRY_MAX, Math.max(RETRY_MIN, slot.retryDelay * 2));
        this.schedule(pageId, slot, slot.retryDelay);
      }
    }
    this.updateFailed();
  }

  private retryNow = () => {
    for (const [pageId, slot] of this.slots) {
      if (slot.dirty || slot.create) void this.save(pageId, slot);
    }
  };

  private updateFailed() {
    const failed = [...this.slots.values()].some((slot) => slot.retryDelay > 0);
    if (failed !== this.failed) {
      this.failed = failed;
      this.notify();
    }
  }

  // --- Conflicts ------------------------------------------------------------

  private keepAsCopy(pageId: string, epoch: number, text: { title: string; content: JSONContent }) {
    const title = text.title.trim() ? t('{title} (копия)', { title: text.title.trim() }) : t('Копия');
    const parentId = this.parentOf(pageId);
    const copyId = createId();
    const slot = this.startPage(copyId, { parentId, icon: 'notes', title }, text.content);
    slot.dirty = true;
    this.writeDraft(copyId, slot);
    this.moved.set(`${pageId}:${epoch}`, copyId);
    this.removeDraft(pageId);

    const original = this.slots.get(pageId);
    if (original && original.entry.epoch === epoch) {
      if (original.timer) clearTimeout(original.timer);
      original.timer = null;
      original.dirty = false;
      original.retryDelay = 0;
      original.create = null;
    }
    this.emit({ type: 'conflict', pageId, copyId, title, parentId });
    this.notify();
  }

  private async reload(pageId: string, slot: Slot) {
    try {
      this.replace(slot, await loadPageContent(pageId));
    } catch {
      this.slots.delete(pageId);
    }
    this.notify();
  }

  // --- Slots ----------------------------------------------------------------

  private put(pageId: string, content: PageContent, create: NewPage | null = null): Slot {
    const { title, revision } = content;
    const slot: Slot = {
      entry: { title, content: content.content, revision, epoch: 0 },
      create,
      dirty: false,
      saving: false,
      task: null,
      timer: null,
      retryDelay: 0,
    };
    this.slots.set(pageId, slot);
    return slot;
  }

  private startPage(pageId: string, input: NewPage & { title: string }, content: JSONContent): Slot {
    const { parentId, icon, title } = input;
    const slot = this.put(pageId, { title, content, revision: 0 }, { parentId, icon });
    this.writeDraft(pageId, slot);
    this.schedule(pageId, slot, 0);
    return slot;
  }

  private replace(slot: Slot, remote: PageContent) {
    const { title, content, revision } = remote;
    slot.entry = { title, content, revision, epoch: slot.entry.epoch + 1 };
  }

  private notify() {
    for (const view of this.views) view();
  }

  private emit(event: PageStoreEvent) {
    for (const listener of this.listeners) listener(event);
  }

  // --- Drafts on the device ---------------------------------------------------

  private draftKey(pageId: string, tab = tabId) {
    return `${DRAFT_PREFIX}:${this.userId}:${tab}:${pageId}`;
  }

  private writeDraft(pageId: string, slot: Slot) {
    const { title, content, revision } = slot.entry;
    const draft: Draft = { pageId, title, content, revision, create: slot.create };
    try {
      webStorage()?.setItem(this.draftKey(pageId), JSON.stringify(draft));
    } catch {
      // Storage is full or closed: the text still goes to the server
    }
  }

  private removeDraft(pageId: string) {
    try {
      webStorage()?.removeItem(this.draftKey(pageId));
    } catch {
      // Nothing to clean up without storage
    }
  }

  private async recoverDrafts() {
    const storage = webStorage();
    if (!storage) return;
    const held = new Set((await webLocks()?.query())?.held?.map((lock) => lock.name));
    const prefix = `${DRAFT_PREFIX}:${this.userId}:`;
    const keys = Object.keys(storage).filter((key) => key.startsWith(prefix));

    for (const key of keys) {
      const tab = key.slice(prefix.length).split(':')[0];
      if (tab === tabId || held.has(`${DRAFT_PREFIX}:${tab}`)) continue;
      const raw = storage.getItem(key);
      try {
        const draft = JSON.parse(raw ?? '') as Draft;
        const { pageId, title, content, revision, create } = draft;
        if (this.slots.get(pageId)?.dirty) continue;
        const slot = this.put(pageId, { title, content, revision }, create);
        slot.dirty = true;
        // First the new copy, then drop the old one
        this.writeDraft(pageId, slot);
        this.emit({ type: 'recovered', pageId, title, create });
        this.schedule(pageId, slot, 0);
      } catch {
        // Not readable as a draft
      }
      storage.removeItem(key);
    }
    this.notify();
  }
}

let current: PageStore | null = null;

export function getPageStore(userId: string): PageStore {
  if (current?.userId !== userId) {
    current?.stop();
    current = new PageStore(userId);
  }
  return current;
}
