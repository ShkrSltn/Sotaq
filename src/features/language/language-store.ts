import { Platform } from 'react-native';

import { createId } from '@/db/client';
import {
  addVocabExamples,
  captureLanguageSnapshot,
  createLanguage,
  createVocabWord,
  deleteAnalyzedSentence,
  deleteGrammarRule,
  deleteLanguage,
  deleteVocabExample,
  deleteVocabWord,
  getLanguageStats,
  linkWordToSentence,
  listGrammarRules,
  listLanguages,
  mergeGrammarRulesFromSentence,
  reorderVocabWords,
  restoreLanguageSnapshot,
  saveAnalyzedSentence,
  saveWordReview,
  updateLanguage,
  updateVocabWord,
} from '@/features/language/language-repository';
import { computeReview, type ReviewPatch } from '@/features/language/review';
import type {
  GrammarKnowledgeRuleRecord,
  LanguageRecord,
  LanguageSnapshot,
  LanguageStat,
  ReviewRating,
  VocabWordRecord,
} from '@/features/language/types';
import { t } from '@/i18n';
import type { SentenceAnalysisResult, SentenceToken } from '@/services/ai/language-ai';
import { getLanguageAIProvider } from '@/services/ai/openai-language-ai';
import { ApiError } from '@/services/api-client';

const MAX_HISTORY = 50;
const RETRY_DELAY = 5000;
const DB = {};

/** Arrays are kept in the user's own order. */
export type LanguageData = LanguageSnapshot & { rules: GrammarKnowledgeRuleRecord[] };

export type AddKind = 'word' | 'text';

/** Something typed by the user that is still being translated, or failed to. */
export type PendingAdd = {
  id: string;
  langId: string;
  kind: AddKind;
  text: string;
  error: string | null;
};

export type WordPatch = Partial<
  Pick<
    VocabWordRecord,
    'term' | 'reading' | 'partOfSpeech' | 'translation' | 'explanation' | 'status'
  >
>;

export type StoreEvent =
  | { type: 'error'; title: string; message: string }
  | { type: 'word'; langId: string; wordId: string; existed: boolean }
  | { type: 'text'; langId: string; sentenceId: string };

export type LanguageState = {
  phase: 'loading' | 'ready' | 'error';
  languages: LanguageRecord[];
  stats: Record<string, LanguageStat>;
  activeId: string | null;
  data: Record<string, LanguageData>;
  /** Languages whose words could not be loaded. */
  failed: Record<string, boolean>;
  pending: PendingAdd[];
  canUndo: boolean;
  canRedo: boolean;
};

type Change = (data: LanguageData) => LanguageData;
type HistoryStep = { before: LanguageSnapshot; after: LanguageSnapshot };
type Review = { langId: string; wordId: string; patch: ReviewPatch };

function readStored<T>(key: string, fallback: T): T {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStored(key: string, value: unknown): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The data stays in memory
  }
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const patchById = <T extends { id: string }>(list: T[], id: string, patch: Partial<T>): T[] =>
  list.map((item) => (item.id === id ? { ...item, ...patch } : item));

/** Applies to `current` only what differs between `from` and `to`. */
function mergeList<T extends { id: string }>(current: T[], from: T[], to: T[]): T[] {
  const fromById = new Map(from.map((item) => [item.id, item]));
  const toById = new Map(to.map((item) => [item.id, item]));
  const result = new Map(current.map((item) => [item.id, item]));

  for (const id of fromById.keys()) if (!toById.has(id)) result.delete(id);
  let added = false;
  for (const [id, target] of toById) {
    const source = fromById.get(id);
    if (!source) {
      result.set(id, target);
      added = true;
    } else if (source !== target && result.has(id)) {
      const next = { ...result.get(id) } as T;
      for (const key of Object.keys(target) as (keyof T)[]) {
        if (source[key] !== target[key]) next[key] = target[key];
      }
      result.set(id, next);
    }
  }

  const commonFrom = from.filter((item) => toById.has(item.id));
  const commonTo = to.filter((item) => fromById.has(item.id));
  const reordered = commonFrom.some((item, index) => item.id !== commonTo[index].id);
  if (!reordered && !added) return [...result.values()];
  const ordered = to.flatMap((item) => result.get(item.id) ?? []);
  return [...ordered, ...[...result.values()].filter((item) => !toById.has(item.id))];
}

const mergeSnapshot = <T extends LanguageSnapshot>(current: T, from: LanguageSnapshot, to: LanguageSnapshot): T => ({
  ...current,
  words: mergeList(current.words, from.words, to.words),
  sentences: mergeList(current.sentences, from.sentences, to.sentences),
  links: mergeList(current.links, from.links, to.links),
});

const snapshotOf = ({ words, sentences, links }: LanguageSnapshot): LanguageSnapshot => ({
  words,
  sentences,
  links,
});

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : t('Попробуйте ещё раз');

const canRetry = (error: unknown) =>
  !(error instanceof ApiError) ||
  error.status === 0 ||
  error.status === 401 ||
  error.status === 408 ||
  error.status === 429 ||
  error.status >= 500;

/**
 * Words, texts and rules of the languages section.
 * A change shows at once; requests go to the server one by one in the same order.
 */
export class LanguageStore {
  private state: LanguageState = {
    phase: 'loading',
    languages: [],
    stats: {},
    activeId: null,
    data: {},
    failed: {},
    pending: [],
    canUndo: false,
    canRedo: false,
  };
  private listeners = new Set<() => void>();
  private eventListeners = new Set<(event: StoreEvent) => void>();
  /** What the server has confirmed, without the changes still on their way. */
  private confirmed = new Map<string, LanguageData>();
  private changes: { langId: string; apply: Change }[] = [];
  private queue: Promise<unknown> = Promise.resolve();
  private history = new Map<string, { past: HistoryStep[]; future: HistoryStep[] }>();
  private reviews: Review[];
  private flushing = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private userId: string) {
    this.reviews = readStored<Review[]>(this.reviewsKey, []);
    this.state.pending = readStored<PendingAdd[]>(this.pendingKey, []);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('online', () => void this.flushReviews());
    }
  }

  private get reviewsKey() {
    return `sotaq_lang_reviews_${this.userId}`;
  }
  private get pendingKey() {
    return `sotaq_lang_failed_adds_${this.userId}`;
  }
  private get activeKey() {
    return `sotaq_lang_active_${this.userId}`;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  listen = (listener: (event: StoreEvent) => void) => {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  };

  private emit(event: StoreEvent) {
    for (const listener of this.eventListeners) listener(event);
  }

  private set(patch: Partial<LanguageState>) {
    const next = { ...this.state, ...patch };
    const history = next.activeId ? this.history.get(next.activeId) : undefined;
    next.canUndo = Boolean(history?.past.length);
    next.canRedo = Boolean(history?.future.length);
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => {});
    return run;
  }

  /** Rebuilds what is shown: confirmed data, then changes on their way, then reviews. */
  private show(langId: string) {
    const base = this.confirmed.get(langId);
    if (!base) return;
    let data = base;
    for (const change of this.changes) if (change.langId === langId) data = change.apply(data);
    const reviews = this.reviews.filter((review) => review.langId === langId);
    if (reviews.length > 0) {
      const patches = new Map(reviews.map((review) => [review.wordId, review.patch]));
      data = {
        ...data,
        words: data.words.map((word) =>
          patches.has(word.id) ? { ...word, ...patches.get(word.id) } : word,
        ),
      };
    }
    this.set({ data: { ...this.state.data, [langId]: data } });
  }

  private confirm(langId: string, apply: Change) {
    const base = this.confirmed.get(langId);
    if (base) this.confirmed.set(langId, apply(base));
    this.show(langId);
  }

  private remember(langId: string, before: LanguageSnapshot, after: LanguageSnapshot) {
    const entry = this.history.get(langId) ?? { past: [], future: [] };
    entry.past = [...entry.past, { before: snapshotOf(before), after: snapshotOf(after) }].slice(-MAX_HISTORY);
    entry.future = [];
    this.history.set(langId, entry);
    this.set({});
  }

  /** Shows the change now and takes it back if the server refuses it. */
  private async mutate(langId: string, apply: Change, request: () => Promise<unknown>, undoable = true) {
    const before = this.state.data[langId];
    if (!before) return;
    const change = { langId, apply };
    this.changes.push(change);
    this.show(langId);
    if (undoable) this.remember(langId, before, this.state.data[langId]);
    try {
      await this.enqueue(async () => {
        await request();
        this.changes = this.changes.filter((item) => item !== change);
        this.confirm(langId, apply);
      });
    } catch (error) {
      this.changes = this.changes.filter((item) => item !== change);
      this.history.delete(langId);
      this.show(langId);
      this.emit({ type: 'error', title: t('Не удалось сохранить'), message: messageOf(error) });
    }
  }

  // Loading

  async load(): Promise<void> {
    try {
      const [languages, stats] = await Promise.all([
        listLanguages(DB, this.userId),
        getLanguageStats(DB, this.userId).catch(() => this.state.stats),
      ]);
      const wanted = this.state.activeId ?? readStored<string | null>(this.activeKey, null);
      const active =
        languages.find((lang) => lang.id === wanted) ??
        languages.find((lang) => lang.isDefault) ??
        languages[0];
      this.set({ phase: 'ready', languages, stats, activeId: active?.id ?? null });
      if (active) await this.loadLanguage(active.id);
      void this.flushReviews();
    } catch {
      if (this.state.phase !== 'ready') this.set({ phase: 'error' });
    }
  }

  retry = () => {
    if (this.state.phase === 'error') this.set({ phase: 'loading' });
    void this.load();
  };

  private async loadLanguage(langId: string) {
    this.set({ failed: { ...this.state.failed, [langId]: false } });
    try {
      await this.enqueue(async () => {
        const [snapshot, rules] = await Promise.all([
          captureLanguageSnapshot(DB, this.userId, langId),
          listGrammarRules(langId),
        ]);
        this.confirmed.set(langId, { ...snapshot, rules });
        this.show(langId);
      });
    } catch {
      if (!this.confirmed.has(langId)) {
        this.set({ failed: { ...this.state.failed, [langId]: true } });
      }
    }
  }

  // Languages

  selectLanguage(langId: string) {
    if (langId === this.state.activeId) return;
    this.set({ activeId: langId });
    writeStored(this.activeKey, langId);
    void updateLanguage(DB, langId, { isDefault: true }).catch(() => {});
    void this.loadLanguage(langId);
  }

  async createLanguage(input: { code: string; name: string }) {
    const created = await createLanguage(DB, this.userId, input);
    this.set({ languages: [...this.state.languages, created] });
    this.selectLanguage(created.id);
  }

  async updateLanguage(langId: string, input: { code: string; name: string }) {
    await updateLanguage(DB, langId, input);
    this.set({ languages: patchById(this.state.languages, langId, input) });
  }

  async deleteLanguage(langId: string) {
    if (this.state.languages.length <= 1) return;
    await deleteLanguage(DB, langId);
    const languages = this.state.languages.filter((lang) => lang.id !== langId);
    this.confirmed.delete(langId);
    this.history.delete(langId);
    this.reviews = this.reviews.filter((review) => review.langId !== langId);
    this.saveReviews();
    this.setPending(this.state.pending.filter((item) => item.langId !== langId));
    this.set({ languages });
    if (this.state.activeId === langId) this.selectLanguage(languages[0].id);
  }

  // Adding

  private setPending(pending: PendingAdd[]) {
    writeStored(this.pendingKey, pending.filter((item) => item.error !== null));
    this.set({ pending });
  }

  private findWord(langId: string, term: string) {
    return this.state.data[langId]?.words.find((word) => sameText(word.term, term));
  }

  add(langId: string, kind: AddKind, text: string) {
    const clean = text.trim();
    if (!clean) return;
    if (kind === 'word') {
      const existing = this.findWord(langId, clean);
      if (existing) {
        this.emit({ type: 'word', langId, wordId: existing.id, existed: true });
        return;
      }
    }
    const twin = this.state.pending.find(
      (item) => item.langId === langId && item.kind === kind && sameText(item.text, clean),
    );
    if (twin) {
      if (twin.error !== null) this.retryAdd(twin.id);
      return;
    }
    const item: PendingAdd = { id: createId(), langId, kind, text: clean, error: null };
    this.setPending([item, ...this.state.pending]);
    void this.runAdd(item);
  }

  retryAdd(id: string) {
    const item = this.state.pending.find((entry) => entry.id === id);
    if (!item || item.error === null) return;
    this.setPending(patchById(this.state.pending, id, { error: null }));
    void this.runAdd(item);
  }

  /** A word typed without the AI. */
  async addManual(langId: string, term: string) {
    const existing = this.findWord(langId, term);
    if (existing) {
      this.emit({ type: 'word', langId, wordId: existing.id, existed: true });
      return;
    }
    const item: PendingAdd = { id: createId(), langId, kind: 'word', text: term.trim(), error: '' };
    this.setPending([item, ...this.state.pending]);
    await this.saveAddAsIs(item.id);
  }

  dropAdd(id: string) {
    this.setPending(this.state.pending.filter((item) => item.id !== id));
  }

  /** Keeps the typed text as it is, without the AI. */
  async saveAddAsIs(id: string) {
    const item = this.state.pending.find((entry) => entry.id === id);
    if (!item || item.error === null) return;
    this.setPending(patchById(this.state.pending, id, { error: null }));
    try {
      if (item.kind === 'word') await this.saveWord(item, { term: item.text, source: 'manual' });
      else await this.saveText(item, null);
    } catch (error) {
      this.setPending(patchById(this.state.pending, id, { error: messageOf(error) }));
    }
  }

  private async runAdd(item: PendingAdd) {
    try {
      const language = this.state.languages.find((lang) => lang.id === item.langId);
      if (!language) return;
      const target = {
        targetLangCode: language.code,
        targetLangName: language.name,
        nativeLangCode: language.nativeLang,
      };
      const ai = getLanguageAIProvider();
      if (item.kind === 'word') {
        const analysis = await ai.analyzeWord({ term: item.text, ...target });
        await this.saveWord(item, { ...analysis, aiPayload: analysis, source: 'ai' });
      } else {
        const analysis = await ai.analyzeSentence({
          sentence: item.text,
          languageId: language.id,
          ...target,
        });
        await this.saveText(item, analysis);
      }
    } catch (error) {
      this.setPending(patchById(this.state.pending, item.id, { error: messageOf(error) }));
    }
  }

  private async saveWord(item: PendingAdd, input: Parameters<typeof createVocabWord>[3]) {
    const { langId } = item;
    await this.enqueue(async () => {
      const existing = this.findWord(langId, input.term);
      if (existing) {
        this.dropAdd(item.id);
        this.emit({ type: 'word', langId, wordId: existing.id, existed: true });
        return;
      }
      const word = await createVocabWord(DB, this.userId, langId, { ...input, status: 'new' });
      this.dropAdd(item.id);
      this.added(langId, (data) => ({ ...data, words: [...data.words, word] }));
      this.emit({ type: 'word', langId, wordId: word.id, existed: false });
    });
  }

  private async saveText(item: PendingAdd, analysis: SentenceAnalysisResult | null) {
    const { langId } = item;
    const sentence = await this.enqueue(async () => {
      const saved = await saveAnalyzedSentence(
        DB,
        this.userId,
        langId,
        analysis ?? { originalText: item.text },
      );
      this.dropAdd(item.id);
      this.added(langId, (data) => ({ ...data, sentences: [...data.sentences, saved] }));
      this.emit({ type: 'text', langId, sentenceId: saved.id });
      return saved;
    });
    if (!analysis?.rules.length) return;
    // The text is saved even when its rules are not
    await this.enqueue(async () => {
      await mergeGrammarRulesFromSentence(langId, {
        sentenceId: sentence.id,
        sentenceText: analysis.originalText,
        sentenceTranslation: analysis.translation,
        rules: analysis.rules,
      });
      const rules = await listGrammarRules(langId);
      this.confirm(langId, (data) => ({ ...data, rules }));
    }).catch(() => {});
  }

  private added(langId: string, apply: Change) {
    const before = this.state.data[langId];
    this.confirm(langId, apply);
    const after = this.state.data[langId];
    if (before && after) this.remember(langId, before, after);
  }

  async addToken(langId: string, sentenceId: string, token: SentenceToken) {
    const term = token.lemma || token.surface;
    if (this.findWord(langId, term)) return;
    try {
      await this.enqueue(async () => {
        if (this.findWord(langId, term)) return;
        const word = await createVocabWord(DB, this.userId, langId, {
          term,
          partOfSpeech: token.partOfSpeech,
          translation: token.translation,
          status: 'new',
          source: 'ai',
        });
        this.added(langId, (data) => ({ ...data, words: [...data.words, word] }));
        await linkWordToSentence(DB, sentenceId, word.id, token.surface).catch(() => {});
      });
    } catch (error) {
      this.emit({ type: 'error', title: t('Не удалось сохранить'), message: messageOf(error) });
    }
  }

  // Words

  updateWord(langId: string, wordId: string, patch: WordPatch) {
    const { status } = patch;
    if (status && this.reviews.some((review) => review.wordId === wordId)) {
      this.reviews = this.reviews.map((review) =>
        review.wordId === wordId ? { ...review, patch: { ...review.patch, status } } : review,
      );
      this.saveReviews();
    }
    return this.mutate(
      langId,
      (data) => ({ ...data, words: patchById<VocabWordRecord>(data.words, wordId, patch) }),
      () => updateVocabWord(DB, wordId, patch),
    );
  }

  deleteWord(langId: string, wordId: string) {
    return this.mutate(
      langId,
      (data) => ({
        ...data,
        words: data.words.filter((word) => word.id !== wordId),
        links: data.links.filter((link) => link.wordId !== wordId),
      }),
      () => deleteVocabWord(DB, wordId),
    );
  }

  /** Puts the word right before `beforeId`, or at the end. */
  moveWord(langId: string, wordId: string, beforeId: string | null) {
    if (wordId === beforeId) return;
    const apply: Change = (data) => {
      const word = data.words.find((item) => item.id === wordId);
      if (!word) return data;
      const words = data.words.filter((item) => item.id !== wordId);
      const index = words.findIndex((item) => item.id === beforeId);
      words.splice(index < 0 ? words.length : index, 0, word);
      return { ...data, words };
    };
    return this.mutate(langId, apply, () => {
      const base = this.confirmed.get(langId);
      return reorderVocabWords(DB, base ? apply(base).words.map((word) => word.id) : []);
    });
  }

  async addExamples(
    langId: string,
    wordId: string,
    examples: { sentence: string; translation: string; note?: string }[],
    source: 'manual' | 'ai',
  ) {
    await this.enqueue(async () => {
      const created = await addVocabExamples(DB, wordId, examples, source);
      this.added(langId, (data) => ({
        ...data,
        words: data.words.map((word) =>
          word.id === wordId ? { ...word, examples: [...word.examples, ...created] } : word,
        ),
      }));
    });
  }

  async generateExamples(langId: string, word: VocabWordRecord) {
    const language = this.state.languages.find((lang) => lang.id === langId);
    if (!language) return;
    const examples = await getLanguageAIProvider().generateExamples({
      term: word.term,
      translation: word.translation,
      targetLangCode: language.code,
      targetLangName: language.name,
      nativeLangCode: language.nativeLang,
      count: 2,
    });
    await this.addExamples(langId, word.id, examples, 'ai');
  }

  deleteExample(langId: string, wordId: string, exampleId: string) {
    return this.mutate(
      langId,
      (data) => ({
        ...data,
        words: data.words.map((word) =>
          word.id === wordId
            ? { ...word, examples: word.examples.filter((example) => example.id !== exampleId) }
            : word,
        ),
      }),
      () => deleteVocabExample(DB, exampleId),
    );
  }

  // Texts and rules

  deleteSentence(langId: string, sentenceId: string) {
    return this.mutate(
      langId,
      (data) => ({
        ...data,
        sentences: data.sentences.filter((sentence) => sentence.id !== sentenceId),
        links: data.links.filter((link) => link.sentenceId !== sentenceId),
      }),
      () => deleteAnalyzedSentence(DB, sentenceId),
    );
  }

  deleteRule(langId: string, ruleId: string) {
    return this.mutate(
      langId,
      (data) => ({ ...data, rules: data.rules.filter((rule) => rule.id !== ruleId) }),
      () => deleteGrammarRule(ruleId),
      false,
    );
  }

  // Reviews

  rate(langId: string, wordId: string, rating: ReviewRating) {
    const word = this.state.data[langId]?.words.find((item) => item.id === wordId);
    if (!word) return;
    this.reviews = [
      ...this.reviews.filter((review) => review.wordId !== wordId),
      { langId, wordId, patch: computeReview(word, rating) },
    ];
    this.saveReviews();
    this.show(langId);
    void this.flushReviews();
  }

  private saveReviews() {
    writeStored(this.reviewsKey, this.reviews);
  }

  /** Reviews wait on this device until the server takes them. */
  private async flushReviews() {
    if (this.flushing) return;
    this.flushing = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    while (this.reviews.length > 0) {
      const review = this.reviews[0];
      try {
        await this.enqueue(() => saveWordReview(review.wordId, review.patch));
      } catch (error) {
        if (canRetry(error)) {
          this.retryTimer = setTimeout(() => void this.flushReviews(), RETRY_DELAY);
          break;
        }
      }
      // A newer review of the same word may have replaced this one meanwhile
      this.reviews = this.reviews.filter((item) => item !== review);
      this.saveReviews();
      this.confirm(review.langId, (data) => ({
        ...data,
        words: patchById(data.words, review.wordId, review.patch),
      }));
    }
    this.flushing = false;
  }

  // Undo

  /** The latest change, to be undone later even if others follow it. */
  lastStep = (): HistoryStep | undefined =>
    this.state.activeId ? this.history.get(this.state.activeId)?.past.at(-1) : undefined;

  undo = (step?: HistoryStep) => this.step('undo', step);
  redo = () => this.step('redo');

  private async step(direction: 'undo' | 'redo', chosen?: HistoryStep): Promise<boolean> {
    const langId = this.state.activeId;
    const entry = langId ? this.history.get(langId) : undefined;
    if (!langId || !entry) return false;
    const source = direction === 'undo' ? entry.past : entry.future;
    const step = chosen ?? source.at(-1);
    if (!step || !source.includes(step)) return false;
    source.splice(source.indexOf(step), 1);
    (direction === 'undo' ? entry.future : entry.past).push(step);
    const [from, to] = direction === 'undo' ? [step.after, step.before] : [step.before, step.after];

    let failed = false;
    const onError = this.listen((event) => {
      if (event.type === 'error') failed = true;
    });
    // Reviews go first, so that restoring does not lose them
    void this.flushReviews();
    await this.mutate(
      langId,
      (data) => mergeSnapshot(data, from, to),
      async () => {
        // Words added on another device in the meantime must survive
        const fresh = await captureLanguageSnapshot(DB, this.userId, langId);
        await restoreLanguageSnapshot(DB, this.userId, langId, mergeSnapshot(fresh, from, to));
      },
      false,
    );
    onError();
    return !failed;
  }
}

const stores = new Map<string, LanguageStore>();

export function getLanguageStore(userId: string): LanguageStore {
  let store = stores.get(userId);
  if (!store) {
    store = new LanguageStore(userId);
    stores.set(userId, store);
  }
  return store;
}
