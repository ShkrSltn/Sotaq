import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  AnchoredPopover,
  type AnchorRect,
  measureAnchor,
} from '@/components/anchored-popover';
import { AppIcon } from '@/components/app-icon';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { FadeIn as ContentFade, ScreenLoader } from '@/components/screen-loader';
import { DragTrashZone } from '@/components/drag-trash-zone';
import { MobileSearchBar } from '@/components/mobile-search-bar';
import { RipplePressable } from '@/components/ripple-pressable';
import { useToast } from '@/components/toast-context';
import { UndoRedoButtons } from '@/components/undo-redo-bar';
import type { WebDomDragEvent } from '@/components/web-drag-box';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { AddLanguageDialog } from '@/features/language/components/add-language-dialog';
import { CreateWordModal } from '@/features/language/components/create-word-modal';
import { CurriculumPathView } from '@/features/language/components/curriculum-path-view';
import { FlashcardStudyModal } from '@/features/language/components/flashcard-study-modal';
import { GrammarCheatSheetView } from '@/features/language/components/grammar-cheatsheet-view';
import {
  type LessonProgressRecord,
  type LessonProgressStatus,
  type LessonVocabItem,
} from '@/features/language/curriculum';
import { SENTENCE_DRAG_MIME } from '@/features/language/components/sentence-card-item';
import { SentencesPanel } from '@/features/language/components/sentences-panel';
import { SmartLanguageOmnibox } from '@/features/language/components/smart-language-omnibox';
import { VocabKanbanBoard } from '@/features/language/components/vocab-kanban-board';
import { WORD_DRAG_MIME } from '@/features/language/components/word-card-item';
import { WordDetailModal } from '@/features/language/components/word-detail-modal';
import { toDateKey } from '@/features/kanban/types';
import {
  addVocabExamples,
  captureLanguageSnapshot,
  createLanguage,
  createVocabWord,
  deleteAnalyzedSentence,
  deleteLanguage,
  deleteVocabExample,
  deleteVocabWord,
  ensureDefaultLanguage,
  getLanguagePrefs,
  getLanguageStats,
  type LanguageTabKey,
  linkWordToSentence,
  listAnalyzedSentences,
  listLanguages,
  listLessonProgress,
  listVocabWords,
  recordWordReview,
  reorderAnalyzedSentences,
  reorderVocabExamples,
  reorderVocabWords,
  restoreLanguageSnapshot,
  saveAnalyzedSentence,
  saveLanguagePrefs,
  saveLessonProgress,
  setVocabWordStatus,
  updateLanguage,
  updateVocabWord,
} from '@/features/language/language-repository';
import {
  type AnalyzedSentenceRecord,
  isWordDueForReview,
  type LanguageRecord,
  type LanguageSnapshot,
  type LanguageStat,
  type ReviewRating,
  VOCAB_SORT_META,
  VOCAB_STATUS_META,
  VOCAB_STATUS_ORDER,
  type VocabSortMode,
  type VocabStatus,
  type VocabWordRecord,
} from '@/features/language/types';
import { useUndoRedoHotkeys } from '@/hooks/use-undo-redo';
import type { GeneratedExample, SentenceToken, WordAnalysisResult } from '@/services/ai/language-ai';
import { getLanguageAIProvider } from '@/services/ai/openai-language-ai';
import { useSpeech } from '@/services/speech';
import { useThemeColors, useViewport } from '@/theme/colors';
import { t, tStored, useLocale } from '@/i18n';

type LabViewMode = LanguageTabKey;
type MobileLabTab = 'new' | 'learning' | 'known' | 'sentences' | 'curriculum' | 'cheatsheet';

const ALL_LANGUAGE_TABS: readonly LanguageTabKey[] = [
  'studio',
  'curriculum',
  'cheatsheet',
  'board',
  'sentences',
] as const;

const SORT_MODES: readonly VocabSortMode[] = ['manual', 'recent', 'alpha'];
const MAX_HISTORY = 50;
const DAILY_REVIEW_GOAL = 15;

function readStoredString(key: string): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredString(key: string, value: string): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

export function LanguageWorkspace() {
  useLocale();

  const db = useDatabase();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const colors = useThemeColors();
  const { isDesktop } = useViewport();
  const aiProvider = getLanguageAIProvider();

  const [languages, setLanguages] = useState<LanguageRecord[]>([]);
  const [langStats, setLangStats] = useState<Record<string, LanguageStat>>({});
  const [activeLangId, setActiveLangId] = useState<string | null>(null);
  const [words, setWords] = useState<VocabWordRecord[]>([]);
  const [sentences, setSentences] = useState<AnalyzedSentenceRecord[]>([]);
  const [lessonProgress, setLessonProgress] = useState<LessonProgressRecord[]>([]);
  const progressByKey = useMemo(() => {
    const map = new Map<string, LessonProgressRecord>();
    for (const row of lessonProgress) {
      map.set(row.lessonKey, row);
    }
    return map;
  }, [lessonProgress]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewModeState] = useState<LabViewMode>(() => {
    const saved = readStoredString('sotaq_lang_view_mode');
    if (
      saved === 'studio' ||
      saved === 'curriculum' ||
      saved === 'cheatsheet' ||
      saved === 'board' ||
      saved === 'sentences'
    ) {
      return saved;
    }
    return 'studio';
  });
  const [enabledTabs, setEnabledTabs] = useState<LanguageTabKey[]>([...ALL_LANGUAGE_TABS]);

  function setViewMode(next: LabViewMode) {
    setViewModeState(next);
    writeStoredString('sotaq_lang_view_mode', next);
  }
  const [mobileTab, setMobileTab] = useState<MobileLabTab>('new');
  const [studioKnownCollapsed, setStudioKnownCollapsed] = useState(true);
  const [boardKnownCollapsed, setBoardKnownCollapsed] = useState(false);
  const [sortMode, setSortMode] = useState<VocabSortMode>('manual');
  const [search, setSearch] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const [quickWordDraft, setQuickWordDraft] = useState('');
  const [sentenceDraft, setSentenceDraft] = useState('');
  const [aiBusy, setAiBusy] = useState<'word' | 'examples' | 'sentence' | null>(null);

  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [createWordOpen, setCreateWordOpen] = useState(false);
  const [studyOpen, setStudyOpen] = useState(false);
  const [hideTranslations, setHideTranslations] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'word' | 'sentence' | 'language';
    id: string;
    label: string;
  } | null>(null);
  const { speakingId, speak } = useSpeech();
  const [langDialog, setLangDialog] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    language: LanguageRecord | null;
  }>({ open: false, mode: 'create', language: null });

  // Toolbar Popovers
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [langMenuAnchor, setLangMenuAnchor] = useState<AnchorRect | null>(null);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [sortMenuAnchor, setSortMenuAnchor] = useState<AnchorRect | null>(null);
  const [tabPrefsOpen, setTabPrefsOpen] = useState(false);
  const [tabPrefsAnchor, setTabPrefsAnchor] = useState<AnchorRect | null>(null);

  const langMenuBtnRef = useRef<ComponentRef<typeof View>>(null);
  const sortMenuBtnRef = useRef<ComponentRef<typeof View>>(null);
  const tabPrefsBtnRef = useRef<ComponentRef<typeof View>>(null);
  const sentenceInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Drag-and-drop state
  const [draggingWordId, setDraggingWordId] = useState<string | null>(null);
  const [wordDropTarget, setWordDropTarget] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);
  const [statusDropHover, setStatusDropHover] = useState<VocabStatus | null>(null);

  const [draggingSentenceId, setDraggingSentenceId] = useState<string | null>(null);
  const [sentenceDropTarget, setSentenceDropTarget] = useState<{
    id: string;
    position: 'before' | 'after';
  } | null>(null);

  // Undo / Redo state per language
  const historyByLangRef = useRef<
    Map<string, { past: LanguageSnapshot[]; future: LanguageSnapshot[] }>
  >(new Map());
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const historyBusyRef = useRef(false);
  const globalToast = useToast();

  const showToast = useCallback(
    (message: string) => {
      const lower = message.toLowerCase();
      const tone = lower.includes(t('удален'))
        ? 'danger'
        : lower.startsWith(t('отменено')) || lower.startsWith(t('возвращено'))
          ? 'undo'
          : lower.startsWith(t('добавлено')) || lower.startsWith(t('примеры'))
            ? 'success'
            : 'info';
      globalToast.show({ title: message, tone });
    },
    [globalToast],
  );

  const syncHistoryMeta = useCallback((langId: string | null) => {
    if (!langId) {
      setHistoryMeta({ canUndo: false, canRedo: false });
      return;
    }
    const entry = historyByLangRef.current.get(langId);
    setHistoryMeta({
      canUndo: (entry?.past.length ?? 0) > 0,
      canRedo: (entry?.future.length ?? 0) > 0,
    });
  }, []);

  const refreshLanguageData = useCallback(
    async (langId: string) => {
      if (!userId) {
        return;
      }
      const [nextLangs, nextStats, nextWords, nextSentences, nextProgress] = await Promise.all([
        listLanguages(db, userId),
        getLanguageStats(db, userId),
        listVocabWords(db, userId, langId),
        listAnalyzedSentences(db, userId, langId),
        listLessonProgress(langId).catch(() => [] as LessonProgressRecord[]),
      ]);
      setLanguages(nextLangs);
      setLangStats(nextStats);
      setWords(nextWords);
      setSentences(nextSentences);
      setLessonProgress(nextProgress);
    },
    [db, userId],
  );

  const pushUndoSnapshot = useCallback(
    async (langId: string) => {
      if (!userId) {
        return;
      }
      const snap = await captureLanguageSnapshot(db, userId, langId);
      let entry = historyByLangRef.current.get(langId);
      if (!entry) {
        entry = { past: [], future: [] };
        historyByLangRef.current.set(langId, entry);
      }
      entry.past.push(snap);
      if (entry.past.length > MAX_HISTORY) {
        entry.past.shift();
      }
      entry.future = [];
      syncHistoryMeta(langId);
    },
    [db, userId, syncHistoryMeta],
  );

  const handleUndo = useCallback(async () => {
    if (!activeLangId || !userId || historyBusyRef.current) {
      return;
    }
    const entry = historyByLangRef.current.get(activeLangId);
    if (!entry || entry.past.length === 0) {
      return;
    }
    historyBusyRef.current = true;
    try {
      const current = await captureLanguageSnapshot(db, userId, activeLangId);
      const previous = entry.past.pop();
      if (!previous) {
        return;
      }
      entry.future.push(current);
      await restoreLanguageSnapshot(db, userId, activeLangId, previous);
      await refreshLanguageData(activeLangId);
      syncHistoryMeta(activeLangId);
      showToast(t('Отменено'));
    } finally {
      historyBusyRef.current = false;
    }
  }, [activeLangId, userId, db, refreshLanguageData, syncHistoryMeta, showToast]);

  const handleRedo = useCallback(async () => {
    if (!activeLangId || !userId || historyBusyRef.current) {
      return;
    }
    const entry = historyByLangRef.current.get(activeLangId);
    if (!entry || entry.future.length === 0) {
      return;
    }
    historyBusyRef.current = true;
    try {
      const current = await captureLanguageSnapshot(db, userId, activeLangId);
      const next = entry.future.pop();
      if (!next) {
        return;
      }
      entry.past.push(current);
      await restoreLanguageSnapshot(db, userId, activeLangId, next);
      await refreshLanguageData(activeLangId);
      syncHistoryMeta(activeLangId);
      showToast(t('Возвращено'));
    } finally {
      historyBusyRef.current = false;
    }
  }, [activeLangId, userId, db, refreshLanguageData, syncHistoryMeta, showToast]);

  useUndoRedoHotkeys({
    enabled:
      Boolean(activeLangId) && !createWordOpen && !selectedWordId && !langDialog.open && !studyOpen,
    ignoreInsideInputs: true,
    onUndo: () => {
      handleUndo();
    },
    onRedo: () => {
      handleRedo();
    },
  });

  useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;

    async function init() {
      const [initialLangs, savedTabs] = await Promise.all([
        ensureDefaultLanguage(db, userId),
        getLanguagePrefs().catch(() => [...ALL_LANGUAGE_TABS]),
      ]);
      if (cancelled) {
        return;
      }
      if (savedTabs.length > 0) {
        setEnabledTabs(savedTabs);
        setViewModeState((prev) => (savedTabs.includes(prev) ? prev : savedTabs[0]));
      }
      const savedLangId = readStoredString(`sotaq_lang_active_${userId}`);
      const preferredLang =
        (savedLangId ? initialLangs.find((l) => l.id === savedLangId) : null) ??
        initialLangs.find((l) => l.isDefault) ??
        initialLangs[0] ??
        null;
      const firstId = preferredLang?.id ?? null;
      const stats = await getLanguageStats(db, userId);
      if (cancelled) {
        return;
      }
      setLanguages(initialLangs);
      setLangStats(stats);
      if (firstId) {
        const [initialWords, initialSentences, initialProgress] = await Promise.all([
          listVocabWords(db, userId, firstId),
          listAnalyzedSentences(db, userId, firstId),
          listLessonProgress(firstId).catch(() => [] as LessonProgressRecord[]),
        ]);
        if (!cancelled) {
          setActiveLangId(firstId);
          setWords(initialWords);
          setSentences(initialSentences);
          setLessonProgress(initialProgress);
          syncHistoryMeta(firstId);
        }
      }
      if (!cancelled) {
        setLoading(false);
      }
    }

    init();

    return () => {
      cancelled = true;
    };
  }, [db, userId, syncHistoryMeta]);

  const activeLanguage = useMemo(
    () => languages.find((lang) => lang.id === activeLangId) ?? null,
    [languages, activeLangId],
  );

  const existingLangCodes = useMemo(
    () => new Set(languages.map((lang) => lang.code.toLowerCase())),
    [languages],
  );

  const vocabByNormalizedTerm = useMemo(() => {
    const map = new Map<string, VocabWordRecord>();
    for (const word of words) {
      map.set(word.term.trim().toLowerCase(), word);
    }
    return map;
  }, [words]);

  const statusCounts = useMemo(() => {
    let newCount = 0;
    let learningCount = 0;
    let knownCount = 0;
    for (const word of words) {
      if (word.status === 'new') newCount += 1;
      else if (word.status === 'learning') learningCount += 1;
      else knownCount += 1;
    }
    return {
      all: words.length,
      new: newCount,
      learning: learningCount,
      known: knownCount,
    };
  }, [words]);

  const sortedWords = useMemo(() => {
    const list = [...words];
    if (sortMode === 'recent') {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else if (sortMode === 'alpha') {
      list.sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
    } else {
      list.sort((a, b) => a.position - b.position);
    }
    return list;
  }, [words, sortMode]);

  const filteredWords = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return sortedWords;
    }
    return sortedWords.filter((word) => {
      const hay = `${word.term} ${word.translation} ${word.reading} ${word.explanation}`.toLowerCase();
      return hay.includes(query);
    });
  }, [sortedWords, search]);

  const wordsByStatus = useMemo<Record<VocabStatus, VocabWordRecord[]>>(() => {
    const groups: Record<VocabStatus, VocabWordRecord[]> = {
      new: [],
      learning: [],
      known: [],
    };
    for (const word of filteredWords) {
      groups[word.status].push(word);
    }
    return groups;
  }, [filteredWords]);

  const filteredSentences = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return sentences;
    }
    return sentences.filter((item) => {
      const tokenText = item.tokens.map((t) => `${t.surface} ${t.translation}`).join(' ');
      const hay = `${item.originalText} ${item.translation} ${item.grammarSummary} ${tokenText}`.toLowerCase();
      return hay.includes(query);
    });
  }, [sentences, search]);

  const selectedWord = useMemo(
    () => words.find((item) => item.id === selectedWordId) ?? null,
    [words, selectedWordId],
  );

  const masteryPct = words.length > 0 ? Math.round((statusCounts.known / words.length) * 100) : 0;
  const dueReviewCount = useMemo(
    () => words.filter((word) => isWordDueForReview(word)).length,
    [words],
  );
  const reviewedTodayCount = useMemo(() => {
    const todayStr = toDateKey(new Date());
    return words.filter((w) => w.lastReviewedAt && w.lastReviewedAt.slice(0, 10) === todayStr)
      .length;
  }, [words]);

  async function handleRateWordInStudy(word: VocabWordRecord, rating: ReviewRating) {
    const result = await recordWordReview(db, word, rating);
    if (activeLangId) {
      await refreshLanguageData(activeLangId);
    }
    return result;
  }

  // Language CRUD
  async function selectLanguage(langId: string) {
    if (langId === activeLangId) {
      return;
    }
    setActiveLangId(langId);
    setSelectedWordId(null);
    setSearch('');
    if (userId) {
      writeStoredString(`sotaq_lang_active_${userId}`, langId);
    }
    void updateLanguage(db, langId, { isDefault: true }).catch(() => {});
    await refreshLanguageData(langId);
    syncHistoryMeta(langId);
  }

  async function handleCreateLanguage(input: { code: string; name: string }) {
    if (!userId) {
      return;
    }
    const created = await createLanguage(db, userId, input);
    setActiveLangId(created.id);
    setSearch('');
    await refreshLanguageData(created.id);
    syncHistoryMeta(created.id);
  }

  async function handleUpdateLanguage(languageId: string, input: { code: string; name: string }) {
    await updateLanguage(db, languageId, input);
    if (activeLangId) {
      await refreshLanguageData(activeLangId);
    }
  }

  async function handleDeleteLanguage(languageId: string) {
    if (languages.length <= 1) {
      return;
    }
    await deleteLanguage(db, languageId);
    historyByLangRef.current.delete(languageId);
    const remaining = languages.filter((lang) => lang.id !== languageId);
    const nextLangId =
      activeLangId === languageId ? (remaining[0]?.id ?? null) : activeLangId;
    setActiveLangId(nextLangId);
    if (nextLangId) {
      await refreshLanguageData(nextLangId);
      syncHistoryMeta(nextLangId);
    }
  }

  // Word CRUD & Quick Add
  async function handleAnalyzeWordDraft(term: string): Promise<WordAnalysisResult> {
    if (!activeLanguage) {
      throw new Error('No active language');
    }
    return aiProvider.analyzeWord({
      term,
      targetLangCode: activeLanguage.code,
      targetLangName: activeLanguage.name,
      nativeLangCode: activeLanguage.nativeLang,
    });
  }

  async function handleCreateWordFromModal(input: {
    term: string;
    reading: string;
    partOfSpeech: string;
    translation: string;
    explanation: string;
    status: VocabStatus;
    examples: GeneratedExample[];
    aiPayload: WordAnalysisResult | null;
    source: 'manual' | 'ai';
  }) {
    if (!activeLanguage || !userId) {
      return;
    }
    await pushUndoSnapshot(activeLanguage.id);
    await createVocabWord(db, userId, activeLanguage.id, input);
    await refreshLanguageData(activeLanguage.id);
  }

  async function handleOmniboxWord(rawTerm: string) {
    if (!activeLanguage || !userId || aiBusy) return;
    const term = rawTerm.trim();
    if (!term) return;
    const existing = vocabByNormalizedTerm.get(term.toLowerCase());
    if (existing) {
      setSelectedWordId(existing.id);
      showToast(t('Уже есть в словаре'));
      return;
    }
    setAiBusy('word');
    try {
      const analysis = await aiProvider.analyzeWord({
        term,
        targetLangCode: activeLanguage.code,
        targetLangName: activeLanguage.name,
        nativeLangCode: activeLanguage.nativeLang,
      });
      const existingTranslated = vocabByNormalizedTerm.get(analysis.term.trim().toLowerCase());
      if (existingTranslated) {
        setSelectedWordId(existingTranslated.id);
        showToast(t('Уже есть в словаре: {word}', { word: existingTranslated.term }));
        return;
      }
      await pushUndoSnapshot(activeLanguage.id);
      await createVocabWord(db, userId, activeLanguage.id, {
        term: analysis.term,
        reading: analysis.reading,
        partOfSpeech: analysis.partOfSpeech,
        translation: analysis.translation,
        explanation: analysis.explanation,
        status: 'new',
        aiPayload: analysis,
        examples: analysis.examples,
        source: 'ai',
      });
      await refreshLanguageData(activeLanguage.id);
      showToast(
        analysis.wasTranslatedFromInput
          ? t('Переведено и добавлено: {word}', { word: analysis.term })
          : t('Добавлено: {word}', { word: analysis.term }),
      );
    } finally {
      setAiBusy(null);
    }
  }

  async function handleOmniboxSentence(rawText: string) {
    if (!activeLanguage || !userId || aiBusy) return;
    const clean = rawText.trim();
    if (!clean) return;
    setAiBusy('sentence');
    try {
      await pushUndoSnapshot(activeLanguage.id);
      const analysis = await aiProvider.analyzeSentence({
        sentence: clean,
        targetLangCode: activeLanguage.code,
        targetLangName: activeLanguage.name,
        nativeLangCode: activeLanguage.nativeLang,
      });
      await saveAnalyzedSentence(db, userId, activeLanguage.id, analysis);
      await refreshLanguageData(activeLanguage.id);
      if (!isDesktop) {
        setMobileTab('sentences');
      } else if (viewMode === 'board' || viewMode === 'curriculum') {
        setViewMode('studio');
      }
      showToast(
        analysis.wasTranslatedFromInput
          ? t('Переведено на «{lang}» и разобрано', { lang: activeLanguage.name })
          : t('Предложение разобрано'),
      );
    } finally {
      setAiBusy(null);
    }
  }

  async function handleQuickAddWord(withAI: boolean) {
    if (!activeLanguage || !userId || aiBusy) {
      return;
    }
    const term = quickWordDraft.trim();
    if (!term) {
      return;
    }

    const existing = vocabByNormalizedTerm.get(term.toLowerCase());
    if (existing) {
      setQuickWordDraft('');
      setSelectedWordId(existing.id);
      showToast(t('Уже есть в словаре'));
      return;
    }

    const initialStatus: VocabStatus = 'new';

    if (withAI) {
      setAiBusy('word');
      try {
        await pushUndoSnapshot(activeLanguage.id);
        const analysis = await aiProvider.analyzeWord({
          term,
          targetLangCode: activeLanguage.code,
          targetLangName: activeLanguage.name,
          nativeLangCode: activeLanguage.nativeLang,
        });
        await createVocabWord(db, userId, activeLanguage.id, {
          term: analysis.term,
          reading: analysis.reading,
          partOfSpeech: analysis.partOfSpeech,
          translation: analysis.translation,
          explanation: analysis.explanation,
          status: initialStatus,
          aiPayload: analysis,
          examples: analysis.examples,
          source: 'ai',
        });
        setQuickWordDraft('');
        await refreshLanguageData(activeLanguage.id);
      } finally {
        setAiBusy(null);
      }
    } else {
      await pushUndoSnapshot(activeLanguage.id);
      await createVocabWord(db, userId, activeLanguage.id, {
        term,
        status: initialStatus,
        source: 'manual',
      });
      setQuickWordDraft('');
      await refreshLanguageData(activeLanguage.id);
    }
  }

  async function handleChangeWordStatus(word: VocabWordRecord, nextStatus: VocabStatus) {
    if (!activeLangId || word.status === nextStatus) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await setVocabWordStatus(db, word.id, nextStatus);
    await refreshLanguageData(activeLangId);
  }

  async function handleSaveWord(
    wordId: string,
    patch: {
      term: string;
      reading: string;
      partOfSpeech: string;
      translation: string;
      explanation: string;
      status: VocabStatus;
    },
  ) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await updateVocabWord(db, wordId, patch);
    await refreshLanguageData(activeLangId);
  }

  async function handleDeleteWord(wordId: string) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await deleteVocabWord(db, wordId);
    if (selectedWordId === wordId) {
      setSelectedWordId(null);
    }
    await refreshLanguageData(activeLangId);
    showToast(t('Слово удалено'));
  }

  async function handleGenerateExamples(word: VocabWordRecord) {
    if (!activeLanguage || aiBusy) {
      return;
    }
    setAiBusy('examples');
    try {
      await pushUndoSnapshot(activeLanguage.id);
      const generated = await aiProvider.generateExamples({
        term: word.term,
        translation: word.translation,
        targetLangCode: activeLanguage.code,
        targetLangName: activeLanguage.name,
        nativeLangCode: activeLanguage.nativeLang,
        count: 2,
      });
      await addVocabExamples(db, word.id, generated, 'ai');
      await refreshLanguageData(activeLanguage.id);
      showToast(t('Примеры добавлены'));
    } finally {
      setAiBusy(null);
    }
  }

  async function handleAddManualExample(wordId: string, sentence: string, translation: string) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await addVocabExamples(db, wordId, [{ sentence, translation, note: '' }], 'manual');
    await refreshLanguageData(activeLangId);
  }

  async function handleReorderExamples(wordId: string, orderedIds: string[]) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await reorderVocabExamples(db, wordId, orderedIds);
    await refreshLanguageData(activeLangId);
  }

  async function handleDeleteExample(exampleId: string) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await deleteVocabExample(db, exampleId);
    await refreshLanguageData(activeLangId);
  }

  // Word Ordering & Drag
  async function applyWordOrder(orderedIds: string[]) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await reorderVocabWords(db, orderedIds);
    if (sortMode !== 'manual') {
      setSortMode('manual');
    }
    await refreshLanguageData(activeLangId);
  }

  async function handleMoveWordByOffset(wordId: string, delta: -1 | 1, sectionList: VocabWordRecord[]) {
    const idx = sectionList.findIndex((w) => w.id === wordId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= sectionList.length) {
      return;
    }
    const targetId = sectionList[targetIdx].id;
    const allIds = sortedWords.map((w) => w.id);
    const fromAll = allIds.indexOf(wordId);
    const toAll = allIds.indexOf(targetId);
    if (fromAll < 0 || toAll < 0) {
      return;
    }
    const nextIds = [...allIds];
    nextIds.splice(fromAll, 1);
    nextIds.splice(toAll, 0, wordId);
    await applyWordOrder(nextIds);
  }

  async function handleDropWordOnWord(
    draggedWordId: string,
    targetWordId: string,
    position: 'before' | 'after',
  ) {
    setDraggingWordId(null);
    setWordDropTarget(null);
    if (!activeLangId || draggedWordId === targetWordId) {
      return;
    }

    const draggedWord = words.find((w) => w.id === draggedWordId);
    const targetWord = words.find((w) => w.id === targetWordId);
    if (!draggedWord || !targetWord) {
      return;
    }

    const ids = sortedWords.map((w) => w.id).filter((id) => id !== draggedWordId);
    const targetIndex = ids.indexOf(targetWordId);
    if (targetIndex < 0) {
      return;
    }
    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
    ids.splice(insertIndex, 0, draggedWordId);

    await pushUndoSnapshot(activeLangId);

    // Sync status automatically when dropped onto a word in another column
    if (draggedWord.status !== targetWord.status) {
      await setVocabWordStatus(db, draggedWordId, targetWord.status);
    }

    await reorderVocabWords(db, ids);
    if (sortMode !== 'manual') {
      setSortMode('manual');
    }
    await refreshLanguageData(activeLangId);
  }

  async function handleDropWordOnStatus(event: WebDomDragEvent, targetStatus: VocabStatus) {
    event.preventDefault();
    event.stopPropagation();
    setStatusDropHover(null);
    setDraggingWordId(null);
    setWordDropTarget(null);

    const draggedId =
      event.dataTransfer?.getData(WORD_DRAG_MIME) ||
      event.dataTransfer?.getData('text/plain') ||
      draggingWordId ||
      '';
    if (!draggedId) {
      return;
    }
    const word = words.find((w) => w.id === draggedId);
    if (!word || word.status === targetStatus) {
      return;
    }
    await handleChangeWordStatus(word, targetStatus);
    showToast(t('Статус: {status}', { status: t(VOCAB_STATUS_META[targetStatus].label) }));
  }

  // Sentences CRUD & Ordering
  async function handleAnalyzeSentence() {
    if (!activeLanguage || !userId || aiBusy) {
      return;
    }
    const sentence = sentenceDraft.trim();
    if (!sentence) {
      return;
    }

    setAiBusy('sentence');
    try {
      await pushUndoSnapshot(activeLanguage.id);
      const result = await aiProvider.analyzeSentence({
        sentence,
        targetLangCode: activeLanguage.code,
        targetLangName: activeLanguage.name,
        nativeLangCode: activeLanguage.nativeLang,
      });
      await saveAnalyzedSentence(db, userId, activeLanguage.id, result);
      setSentenceDraft('');
      await refreshLanguageData(activeLanguage.id);
    } finally {
      setAiBusy(null);
    }
  }

  async function handleAddTokenToVocab(sentenceId: string, token: SentenceToken) {
    if (!activeLanguage || !userId) {
      return;
    }
    const existing =
      vocabByNormalizedTerm.get(token.lemma.toLowerCase()) ??
      vocabByNormalizedTerm.get(token.surface.toLowerCase());
    if (existing) {
      setSelectedWordId(existing.id);
      return;
    }

    await pushUndoSnapshot(activeLanguage.id);
    const createdId = await createVocabWord(db, userId, activeLanguage.id, {
      term: token.lemma || token.surface,
      partOfSpeech: token.partOfSpeech,
      translation: token.translation,
      explanation: token.role ? `${t('Роль в предложении: {role}', { role: token.role })}` : '',
      status: 'new',
      source: 'ai',
    });
    await linkWordToSentence(db, sentenceId, createdId, token.surface);
    await refreshLanguageData(activeLanguage.id);
    showToast(t('Добавлено: {word}', { word: token.lemma || token.surface }));
  }

  async function handleAddAllTokensToVocab(sentenceId: string, tokens: SentenceToken[]) {
    if (!activeLanguage || !userId || tokens.length === 0) {
      return;
    }
    await pushUndoSnapshot(activeLanguage.id);
    let added = 0;
    const seen = new Set<string>(vocabByNormalizedTerm.keys());

    for (const token of tokens) {
      const term = (token.lemma || token.surface).trim();
      const key = term.toLowerCase();
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      const createdId = await createVocabWord(db, userId, activeLanguage.id, {
        term,
        partOfSpeech: token.partOfSpeech,
        translation: token.translation,
        explanation: token.role ? `${t('Роль в предложении: {role}', { role: token.role })}` : '',
        status: 'new',
        source: 'ai',
      });
      await linkWordToSentence(db, sentenceId, createdId, token.surface);
      added += 1;
    }

    await refreshLanguageData(activeLanguage.id);
    if (added > 0) {
      showToast(t('Добавлено слов: {n}', { n: added }));
    }
  }

  async function handleDeleteSentence(sentenceId: string) {
    if (!activeLangId) {
      return;
    }
    await pushUndoSnapshot(activeLangId);
    await deleteAnalyzedSentence(db, sentenceId);
    await refreshLanguageData(activeLangId);
    showToast(t('Предложение удалено'));
  }

  async function handleMoveSentenceByOffset(sentenceId: string, delta: -1 | 1) {
    if (!activeLangId) {
      return;
    }
    const ids = sentences.map((s) => s.id);
    const idx = ids.indexOf(sentenceId);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) {
      return;
    }
    const reordered = [...ids];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(nextIdx, 0, moved);
    await pushUndoSnapshot(activeLangId);
    await reorderAnalyzedSentences(db, reordered);
    await refreshLanguageData(activeLangId);
  }

  async function handleDropSentence(
    draggedId: string,
    targetId: string,
    position: 'before' | 'after',
  ) {
    setDraggingSentenceId(null);
    setSentenceDropTarget(null);
    if (!activeLangId || draggedId === targetId) {
      return;
    }
    const ids = sentences.map((s) => s.id).filter((id) => id !== draggedId);
    const targetIdx = ids.indexOf(targetId);
    if (targetIdx < 0) {
      return;
    }
    const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
    ids.splice(insertIdx, 0, draggedId);
    await pushUndoSnapshot(activeLangId);
    await reorderAnalyzedSentences(db, ids);
    await refreshLanguageData(activeLangId);
  }

  async function handleCopyText(text: string) {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        showToast(t('Скопировано'));
      } catch {
        // Ignore clipboard denial
      }
    }
  }

  // Drag Trash Drop Handler
  async function handleDropToTrash(event: WebDomDragEvent) {
    const wordId = event.dataTransfer?.getData(WORD_DRAG_MIME) || draggingWordId;
    const sentId = event.dataTransfer?.getData(SENTENCE_DRAG_MIME) || draggingSentenceId;

    setDraggingWordId(null);
    setWordDropTarget(null);
    setStatusDropHover(null);
    setDraggingSentenceId(null);
    setSentenceDropTarget(null);

    if (wordId && words.some((w) => w.id === wordId)) {
      await handleDeleteWord(wordId);
      return;
    }
    if (sentId && sentences.some((s) => s.id === sentId)) {
      await handleDeleteSentence(sentId);
    }
  }

  function handlePrimaryCTA() {
    if ((isDesktop && viewMode === 'sentences') || (!isDesktop && mobileTab === 'sentences')) {
      sentenceInputRef.current?.focus();
    } else {
      setCreateWordOpen(true);
    }
  }

  if (loading || !activeLanguage) {
    return <ScreenLoader />;
  }

  const isDraggingAnything = draggingWordId !== null || draggingSentenceId !== null;
  const trashLabel = draggingSentenceId ? t('Удалить предложение') : t('Удалить слово');
  async function handleAddCurriculumVocab(item: LessonVocabItem) {
    if (!activeLanguage || !userId) return;
    const normalized = item.term.trim().toLowerCase();
    if (vocabByNormalizedTerm.has(normalized)) {
      showToast(t('Уже есть в словаре'));
      return;
    }
    await pushUndoSnapshot(activeLanguage.id);
    await createVocabWord(db, userId, activeLanguage.id, {
      term: item.term,
      reading: item.reading ?? '',
      partOfSpeech: item.partOfSpeech,
      translation: item.translation,
      explanation: '',
      status: 'new',
      examples: [],
      source: 'manual',
    });
    await refreshLanguageData(activeLanguage.id);
    showToast(t('Добавлено: {word}', { word: item.term }));
  }

  async function handleAddAllCurriculumVocab(items: LessonVocabItem[]) {
    if (!activeLanguage || !userId || items.length === 0) return;
    const fresh = items.filter(
      (item) => !vocabByNormalizedTerm.has(item.term.trim().toLowerCase()),
    );
    if (fresh.length === 0) {
      showToast(t('Все слова уже в словаре'));
      return;
    }
    await pushUndoSnapshot(activeLanguage.id);
    for (const item of fresh) {
      await createVocabWord(db, userId, activeLanguage.id, {
        term: item.term,
        reading: item.reading ?? '',
        partOfSpeech: item.partOfSpeech,
        translation: item.translation,
        explanation: '',
        status: 'new',
        examples: [],
        source: 'manual',
      });
    }
    await refreshLanguageData(activeLanguage.id);
    showToast(t('Добавлено слов: {n}', { n: fresh.length }));
  }

  async function handleUpdateLessonProgress(
    lessonKey: string,
    status: LessonProgressStatus,
    practiceScore?: number,
  ) {
    if (!activeLanguage) return;
    try {
      const saved = await saveLessonProgress(activeLanguage.id, lessonKey, {
        status,
        practiceScore,
      });
      setLessonProgress((prev) => {
        const idx = prev.findIndex((p) => p.lessonKey === lessonKey);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = saved;
          return copy;
        }
        return [...prev, saved];
      });
      if (status === 'completed') {
        showToast(t('Урок отмечен пройденным'));
      }
    } catch {
      showToast(t('Не удалось сохранить прогресс'));
    }
  }

  async function handleToggleTabPref(tabKey: LanguageTabKey, nextEnabled: boolean) {
    const currentSet = new Set(enabledTabs);
    if (nextEnabled) {
      currentSet.add(tabKey);
    } else {
      if (currentSet.size <= 1) {
        showToast(t('Должна остаться хотя бы одна вкладка'));
        return;
      }
      currentSet.delete(tabKey);
    }
    const nextOrdered = ALL_LANGUAGE_TABS.filter((k) => currentSet.has(k));
    setEnabledTabs(nextOrdered);
    if (!nextOrdered.includes(viewMode)) {
      setViewMode(nextOrdered[0]);
    }
    if (
      (mobileTab === 'curriculum' && !currentSet.has('curriculum')) ||
      (mobileTab === 'cheatsheet' && !currentSet.has('cheatsheet')) ||
      (mobileTab === 'sentences' && !currentSet.has('sentences'))
    ) {
      setMobileTab('new');
    }
    try {
      await saveLanguagePrefs(nextOrdered);
    } catch {
      showToast(t('Не удалось сохранить настройки вкладок'));
    }
  }

  const isSentencesOnly = isDesktop ? viewMode === 'sentences' : mobileTab === 'sentences';
  const knownCollapsed = viewMode === 'studio' ? studioKnownCollapsed : boardKnownCollapsed;
  const toggleKnownCollapsed = () => {
    if (viewMode === 'studio') {
      setStudioKnownCollapsed((v) => !v);
    } else {
      setBoardKnownCollapsed((v) => !v);
    }
  };

  const kanbanBoardEl = (
    <VocabKanbanBoard
      wordsByStatus={wordsByStatus}
      languageCode={activeLanguage.code}
      speakingId={speakingId}
      colors={colors}
      isDesktop={isDesktop}
      hideTranslations={hideTranslations}
      knownCollapsed={knownCollapsed}
      onToggleKnownCollapsed={toggleKnownCollapsed}
      mobileActiveStatus={
        mobileTab === 'sentences' || mobileTab === 'curriculum' || mobileTab === 'cheatsheet'
          ? 'new'
          : mobileTab
      }
      quickWordDraft={quickWordDraft}
      onChangeQuickWordDraft={setQuickWordDraft}
      onQuickAddWord={handleQuickAddWord}
      aiBusy={aiBusy}
      searchActive={search.trim().length > 0}
      draggingWordId={draggingWordId}
      wordDropTarget={wordDropTarget}
      statusDropHover={statusDropHover}
      onSetStatusDropHover={setStatusDropHover}
      onDropWordOnStatus={handleDropWordOnStatus}
      onSpeak={speak}
      onOpen={(id) => setSelectedWordId(id)}
      onChangeStatus={handleChangeWordStatus}
      onGenerateExamples={handleGenerateExamples}
      onMoveByOffset={handleMoveWordByOffset}
      onDelete={(wordId) => {
        const w = words.find((item) => item.id === wordId);
        setConfirmDelete({ kind: 'word', id: wordId, label: w?.term ?? '' });
      }}
      onDragStart={(id) => setDraggingWordId(id)}
      onDragEnd={() => {
        setDraggingWordId(null);
        setWordDropTarget(null);
        setStatusDropHover(null);
      }}
      onDragOverWord={(targetId, pos) => {
        setWordDropTarget((prev) =>
          prev?.id === targetId && prev.position === pos
            ? prev
            : { id: targetId, position: pos },
        );
      }}
      onDragLeaveWord={(targetId) => {
        setWordDropTarget((prev) => (prev?.id === targetId ? null : prev));
      }}
      onDropWordOnWord={handleDropWordOnWord}
    />
  );

  const sentencesPanelEl = (
    <SentencesPanel
      sentences={filteredSentences}
      languageName={activeLanguage.name}
      languageCode={activeLanguage.code}
      speakingId={speakingId}
      colors={colors}
      compact={isDesktop && viewMode === 'studio'}
      showPanelHeader={isDesktop && viewMode === 'studio'}
      sentenceDraft={sentenceDraft}
      onChangeSentenceDraft={setSentenceDraft}
      sentenceInputRef={sentenceInputRef}
      onAnalyzeSentence={handleAnalyzeSentence}
      aiBusy={aiBusy}
      aiProviderLabel={aiProvider.label}
      aiProviderIsMock={aiProvider.isMock}
      searchActive={search.trim().length > 0}
      vocabByNormalizedTerm={vocabByNormalizedTerm}
      draggingSentenceId={draggingSentenceId}
      sentenceDropTarget={sentenceDropTarget}
      onSpeak={speak}
      onAddTokenToVocab={handleAddTokenToVocab}
      onAddAllTokensToVocab={handleAddAllTokensToVocab}
      onChangeWordStatus={handleChangeWordStatus}
      onMoveByOffset={handleMoveSentenceByOffset}
      onDelete={(sentenceId) => {
        const s = sentences.find((item) => item.id === sentenceId);
        setConfirmDelete({
          kind: 'sentence',
          id: sentenceId,
          label: s?.originalText.slice(0, 80) ?? '',
        });
      }}
      onCopyText={handleCopyText}
      onDragStart={(id) => setDraggingSentenceId(id)}
      onDragEnd={() => {
        setDraggingSentenceId(null);
        setSentenceDropTarget(null);
      }}
      onDragOver={(targetId, pos) => {
        setSentenceDropTarget((prev) =>
          prev?.id === targetId && prev.position === pos
            ? prev
            : { id: targetId, position: pos },
        );
      }}
      onDragLeave={(targetId) => {
        setSentenceDropTarget((prev) => (prev?.id === targetId ? null : prev));
      }}
      onDropSentence={handleDropSentence}
    />
  );

  return (
    <ContentFade>
    <View style={[styles.screen, isDesktop ? styles.screenDesktop : styles.screenMobile]}>
      {/* Unified Clean Top Toolbar */}
      <View style={styles.toolbar}>
        {!isDesktop && mobileSearchOpen ? (
          <MobileSearchBar
            value={search}
            onChangeText={setSearch}
            onCancel={() => {
              setSearch('');
              setMobileSearchOpen(false);
            }}
            placeholder={isSentencesOnly ? t('Поиск предложений…') : t('Поиск в словаре…')}
            colors={colors}
            matchCount={isSentencesOnly ? filteredSentences.length : filteredWords.length}
          />
        ) : (
          <>
            <View style={styles.toolbarLeft}>
              {/* Language Switcher Pill */}
              <View ref={langMenuBtnRef} collapsable={false}>
                <RipplePressable
                  accessibilityLabel={t('Выбрать или настроить язык')}
                  onPress={() => {
                    if (langMenuOpen) {
                      setLangMenuOpen(false);
                      return;
                    }
                    measureAnchor(langMenuBtnRef.current, (rect) => {
                      setLangMenuAnchor(rect);
                      setLangMenuOpen(true);
                    });
                  }}
                  style={StyleSheet.flatten([
                    styles.langSwitcherBtn,
                    {
                      backgroundColor: langMenuOpen ? colors.surfaceActive : colors.surface,
                      borderColor: langMenuOpen ? colors.text : colors.line,
                    },
                  ])}>
                  <AppIcon name="language" size="sm" color={colors.modules.language} />
                  <Text style={[styles.langCodeTag, { color: colors.muted }]}>
                    {activeLanguage.code.toUpperCase()}
                  </Text>
                  <Text style={[styles.langSwitcherName, { color: colors.text }]} numberOfLines={1}>
                    {tStored(activeLanguage.name)}
                  </Text>
                  <AppIcon name="chevronDown" size="xs" color={colors.muted} />
                </RipplePressable>
              </View>

              {/* Desktop View Mode Switcher: Studio | Kanban Words | Sentences */}
              {isDesktop ? (
                <>
                  <View
                    style={[
                      styles.segmentedWrap,
                      { backgroundColor: colors.surface, borderColor: colors.line },
                    ]}>
                  {(
                    [
                      { key: 'studio', label: t('Студия'), icon: 'sidebar', count: null },
                      { key: 'curriculum', label: t('Курс'), icon: 'compass', count: null },
                      { key: 'cheatsheet', label: t('Шпаргалка'), icon: 'bookOpen', count: null },
                      { key: 'board', label: t('Слова'), icon: 'kanban', count: words.length },
                      {
                        key: 'sentences',
                        label: t('Предложения'),
                        icon: 'quote',
                        count: sentences.length,
                      },
                    ] as const
                  )
                    .filter((item) => enabledTabs.includes(item.key))
                    .map((item) => {
                    const active = viewMode === item.key;
                    return (
                      <RipplePressable
                        key={item.key}
                        onPress={() => setViewMode(item.key)}
                        style={StyleSheet.flatten([
                          styles.segmentBtn,
                          active ? { backgroundColor: colors.surfaceActive } : null,
                        ])}>
                        <AppIcon
                          name={item.icon}
                          size={12}
                          color={active ? colors.text : colors.muted}
                        />
                        <Text
                          style={[
                            styles.segmentLabel,
                            { color: active ? colors.text : colors.muted },
                          ]}>
                          {item.label}
                        </Text>
                        {item.count !== null ? (
                          <Text
                            style={[
                              styles.segmentCount,
                              { color: active ? colors.text : colors.muted },
                            ]}>
                            {item.count}
                          </Text>
                        ) : null}
                      </RipplePressable>
                    );
                  })}
                </View>
                <View ref={tabPrefsBtnRef} collapsable={false}>
                  <RipplePressable
                    accessibilityLabel={t('Настройки вкладок')}
                    onPress={() => {
                      measureAnchor(tabPrefsBtnRef.current, (rect) => {
                        setTabPrefsAnchor(rect);
                        setTabPrefsOpen(true);
                      });
                    }}
                    style={StyleSheet.flatten([
                      styles.tabPrefsBtn,
                      {
                        backgroundColor: tabPrefsOpen ? colors.surfaceActive : colors.surface,
                        borderColor: colors.line,
                      },
                    ])}>
                    <AppIcon name="admin" size="xs" color={colors.muted} />
                  </RipplePressable>
                </View>
                </>
              ) : null}
            </View>

            <View style={styles.toolbarRight}>
              {isDesktop ? (
                <>
                  {/* Group 1: Search & Sort */}
                  <View style={styles.toolbarGroup}>
                    <View
                      style={[
                        styles.searchBox,
                        { backgroundColor: colors.surface, borderColor: colors.line },
                      ]}>
                      <AppIcon name="search" size="xs" color={colors.muted} />
                      <TextInput
                        value={search}
                        onChangeText={setSearch}
                        placeholder={
                          viewMode === 'sentences'
                            ? t('Поиск предложений…')
                            : viewMode === 'board'
                              ? t('Поиск слов…')
                              : t('Поиск…')
                        }
                        placeholderTextColor={colors.muted}
                        style={[styles.searchInput, { color: colors.text }]}
                      />
                      {search.length > 0 ? (
                        <RipplePressable onPress={() => setSearch('')} style={styles.clearBtn}>
                          <AppIcon name="close" size="xs" color={colors.muted} />
                        </RipplePressable>
                      ) : null}
                    </View>

                    {viewMode !== 'sentences' ? (
                      <View ref={sortMenuBtnRef} collapsable={false}>
                        <RipplePressable
                          accessibilityLabel={t('Сортировка словаря')}
                          onPress={() => {
                            if (sortMenuOpen) {
                              setSortMenuOpen(false);
                              return;
                            }
                            measureAnchor(sortMenuBtnRef.current, (rect) => {
                              setSortMenuAnchor(rect);
                              setSortMenuOpen(true);
                            });
                          }}
                          style={StyleSheet.flatten([
                            styles.sortTriggerBtn,
                            {
                              backgroundColor:
                                sortMode !== 'manual' || sortMenuOpen
                                  ? colors.surfaceActive
                                  : colors.surface,
                              borderColor:
                                sortMode !== 'manual' || sortMenuOpen ? colors.text : colors.line,
                            },
                          ])}>
                          <AppIcon name="reorder" size="xs" color={colors.muted} />
                          <Text
                            style={[
                              styles.sortTriggerText,
                              { color: sortMode !== 'manual' ? colors.text : colors.muted },
                            ]}>
                            {t(VOCAB_SORT_META[sortMode].label)}
                          </Text>
                          <AppIcon name="chevronDown" size={11} color={colors.muted} />
                        </RipplePressable>
                      </View>
                    ) : null}
                  </View>

                  <View style={[styles.toolbarDivider, { backgroundColor: colors.line }]} />

                  {/* Blur / Peek Translations Toggle (always visible) */}
                  <RipplePressable
                    accessibilityLabel={t('Скрыть переводы')}
                    onPress={() => setHideTranslations((v) => !v)}
                    style={StyleSheet.flatten([
                      styles.studyBtn,
                      {
                        backgroundColor: hideTranslations
                          ? colors.surfaceActive
                          : colors.surface,
                        borderColor: hideTranslations ? colors.text : colors.line,
                      },
                    ])}>
                    <AppIcon
                      name="study"
                      size="xs"
                      color={hideTranslations ? colors.text : colors.muted}
                    />
                    <Text
                      style={[
                        styles.studyBtnText,
                        { color: hideTranslations ? colors.text : colors.muted },
                      ]}>
                      {hideTranslations ? t('Переводы скрыты') : t('Скрыть переводы')}
                    </Text>
                  </RipplePressable>

                  {/* Primary CTA: 4-Mode Training Studio (always visible) */}
                  <RipplePressable
                    disabled={words.length === 0}
                    onPress={() => setStudyOpen(true)}
                    style={StyleSheet.flatten([
                      styles.primaryCtaBtn,
                      {
                        backgroundColor: words.length > 0 ? colors.accent : colors.surfaceSubtle,
                      },
                    ])}>
                    <AppIcon
                      name="play"
                      size="xs"
                      color={words.length > 0 ? colors.accentText : colors.muted}
                    />
                    <Text
                      style={[
                        styles.primaryCtaText,
                        { color: words.length > 0 ? colors.accentText : colors.muted },
                      ]}>
                      {t('Тренировка')}
                      {dueReviewCount > 0 ? ` · ${dueReviewCount}` : ''}
                    </Text>
                  </RipplePressable>
                </>
              ) : (
                <>
                  {historyMeta.canUndo || historyMeta.canRedo ? (
                    <UndoRedoButtons
                      compact
                      canUndo={historyMeta.canUndo}
                      canRedo={historyMeta.canRedo}
                      colors={colors}
                      onUndo={() => {
                        handleUndo();
                      }}
                      onRedo={() => {
                        handleRedo();
                      }}
                    />
                  ) : null}

                  {words.length > 0 ? (
                    <RipplePressable
                      accessibilityLabel={t('Тренировка флеш-карточек')}
                      onPress={() => setStudyOpen(true)}
                      style={StyleSheet.flatten([
                        styles.iconPill,
                        {
                          backgroundColor: colors.surface,
                          borderColor: dueReviewCount > 0 ? colors.warning : colors.line,
                        },
                      ])}>
                      <AppIcon
                        name="study"
                        size="sm"
                        color={dueReviewCount > 0 ? colors.warning : colors.text}
                      />
                    </RipplePressable>
                  ) : null}

                  <RipplePressable
                    accessibilityLabel={t('Поиск')}
                    onPress={() => setMobileSearchOpen(true)}
                    style={StyleSheet.flatten([
                      styles.iconPill,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.line,
                      },
                    ])}>
                    <AppIcon name="search" size="sm" color={colors.muted} />
                  </RipplePressable>

                  <RipplePressable
                    accessibilityLabel={
                      mobileTab === 'sentences' ? t('Новое предложение') : t('Новое слово')
                    }
                    onPress={handlePrimaryCTA}
                    style={StyleSheet.flatten([
                      styles.iconPill,
                      { backgroundColor: colors.accent, borderColor: colors.accent },
                    ])}>
                    <AppIcon name="plus" size="sm" color={colors.accentText} />
                  </RipplePressable>
                </>
              )}
            </View>
          </>
        )}
      </View>

      {/* Smart Unified Omnibox (Word or Sentence / Reader) */}
      <View style={styles.omniboxRow}>
        <SmartLanguageOmnibox
          colors={colors}
          languageName={tStored(activeLanguage.name)}
          busy={aiBusy !== null}
          onSubmitWord={handleOmniboxWord}
          onSubmitSentence={handleOmniboxSentence}
          onOpenManualWordModal={() => setCreateWordOpen(true)}
        />
      </View>

      {/* Compact Mastery + Daily Review Goal Strip (always visible on desktop) */}
      {isDesktop ? (
        <View style={styles.masteryStrip}>
          <View style={styles.masteryCounts}>
            {VOCAB_STATUS_ORDER.map((status) => (
              <View key={status} style={styles.masteryStatItem}>
                <View
                  style={[
                    styles.filterDot,
                    { backgroundColor: VOCAB_STATUS_META[status].dotColor },
                  ]}
                />
                <Text style={[styles.masteryStatText, { color: colors.muted }]}>
                  {t(VOCAB_STATUS_META[status].pluralLabel)}: {statusCounts[status]}
                </Text>
              </View>
            ))}
            <View style={styles.dailyGoalPill}>
              <Text style={[styles.masteryStatText, { color: colors.modules.language }]}>
                {t('Повторено сегодня: {done}/{goal}', {
                  done: reviewedTodayCount,
                  goal: DAILY_REVIEW_GOAL,
                })}
              </Text>
            </View>
          </View>
          <View style={styles.progressWrap}>
            <Text style={[styles.progressText, { color: colors.muted }]}>
              {t('Выучено {known}/{total}', {
                known: statusCounts.known,
                total: words.length,
              })}
            </Text>
            <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${masteryPct}%`, backgroundColor: colors.success },
                ]}
              />
            </View>
          </View>
        </View>
      ) : null}

      {/* Mobile Tabs: Новые | Учу | Знаю | Предложения */}
      {!isDesktop ? (
        <View style={styles.mobileSubBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.mobileTabRow}>
            {(
              [
                {
                  key: 'new',
                  label: t('Новые'),
                  count: statusCounts.new,
                  dotColor: VOCAB_STATUS_META.new.dotColor,
                },
                {
                  key: 'learning',
                  label: t('Учу'),
                  count: statusCounts.learning,
                  dotColor: VOCAB_STATUS_META.learning.dotColor,
                },
                {
                  key: 'known',
                  label: t('Знаю'),
                  count: statusCounts.known,
                  dotColor: VOCAB_STATUS_META.known.dotColor,
                },
                ...(enabledTabs.includes('sentences')
                  ? [
                      {
                        key: 'sentences' as const,
                        label: t('Предложения'),
                        count: sentences.length,
                        dotColor: colors.modules.language,
                      },
                    ]
                  : []),
                ...(enabledTabs.includes('curriculum')
                  ? [
                      {
                        key: 'curriculum' as const,
                        label: t('Курс'),
                        count: lessonProgress.filter((p) => p.status === 'completed').length,
                        dotColor: '#10B981',
                      },
                    ]
                  : []),
                ...(enabledTabs.includes('cheatsheet')
                  ? [
                      {
                        key: 'cheatsheet' as const,
                        label: t('Шпаргалка'),
                        count: null,
                        dotColor: '#F59E0B',
                      },
                    ]
                  : []),
              ] as const
            ).map((item) => {
              const active = mobileTab === item.key;
              return (
                <RipplePressable
                  key={item.key}
                  onPress={() => setMobileTab(item.key)}
                  style={StyleSheet.flatten([
                    styles.mobileTabChip,
                    {
                      backgroundColor: active ? colors.surfaceActive : colors.surface,
                      borderColor: active ? colors.text : colors.line,
                    },
                  ])}>
                  <View style={[styles.filterDot, { backgroundColor: item.dotColor }]} />
                  <Text
                    style={[
                      styles.segmentLabel,
                      { color: active ? colors.text : colors.muted },
                    ]}>
                    {item.label}
                  </Text>
                  {item.count !== null ? (
                    <Text
                      style={[
                        styles.segmentCount,
                        { color: active ? colors.text : colors.muted },
                      ]}>
                      {item.count}
                    </Text>
                  ) : null}
                </RipplePressable>
              );
            })}
          </ScrollView>

          {words.length > 0 ? (
            <View style={[styles.mobileMasteryTrack, { backgroundColor: colors.surfaceSubtle }]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${masteryPct}%`, backgroundColor: colors.success },
                ]}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Main Content Area */}
      <View style={styles.workspaceBody}>
        {isDesktop ? (
          viewMode === 'curriculum' && activeLanguage ? (
            <CurriculumPathView
              language={activeLanguage}
              isDesktop={isDesktop}
              colors={colors}
              speakingId={speakingId}
              vocabByNormalizedTerm={vocabByNormalizedTerm}
              progressByKey={progressByKey}
              onSpeak={speak}
              onAddVocabItem={handleAddCurriculumVocab}
              onAddAllVocabItems={handleAddAllCurriculumVocab}
              onAnalyzeSentenceInReader={handleOmniboxSentence}
              onUpdateProgress={handleUpdateLessonProgress}
              onNotify={showToast}
            />
          ) : viewMode === 'cheatsheet' && activeLanguage ? (
            <GrammarCheatSheetView
              language={activeLanguage}
              isDesktop={isDesktop}
              colors={colors}
              speakingId={speakingId}
              onSpeak={speak}
            />
          ) : viewMode === 'studio' ? (
            <View style={styles.studioSplit}>
              <View style={styles.studioLeft}>{kanbanBoardEl}</View>
              <View style={styles.studioRight}>{sentencesPanelEl}</View>
            </View>
          ) : viewMode === 'board' ? (
            <View style={styles.boardFull}>{kanbanBoardEl}</View>
          ) : (
            sentencesPanelEl
          )
        ) : mobileTab === 'curriculum' && activeLanguage ? (
          <CurriculumPathView
            language={activeLanguage}
            isDesktop={isDesktop}
            colors={colors}
            speakingId={speakingId}
            vocabByNormalizedTerm={vocabByNormalizedTerm}
            progressByKey={progressByKey}
            onSpeak={speak}
            onAddVocabItem={handleAddCurriculumVocab}
            onAddAllVocabItems={handleAddAllCurriculumVocab}
            onAnalyzeSentenceInReader={handleOmniboxSentence}
            onUpdateProgress={handleUpdateLessonProgress}
            onNotify={showToast}
          />
        ) : mobileTab === 'cheatsheet' && activeLanguage ? (
          <GrammarCheatSheetView
            language={activeLanguage}
            isDesktop={isDesktop}
            colors={colors}
            speakingId={speakingId}
            onSpeak={speak}
          />
        ) : mobileTab === 'sentences' ? (
          sentencesPanelEl
        ) : (
          kanbanBoardEl
        )}
      </View>

      {/* Language Switcher Popover */}
      <AnchoredPopover
        visible={langMenuOpen}
        anchor={langMenuAnchor}
        width={260}
        estimatedHeight={320}
        align="left"
        colors={colors}
        onClose={() => setLangMenuOpen(false)}>
        <View style={styles.popoverBody}>
          {languages.map((lang) => {
            const active = lang.id === activeLangId;
            const stat = langStats[lang.id];
            const wordCount = stat?.wordCount ?? 0;

            return (
              <View
                key={lang.id}
                style={[
                  styles.langPopoverRow,
                  active ? { backgroundColor: colors.surfaceActive } : null,
                ]}>
                <RipplePressable
                  onPress={() => {
                    setLangMenuOpen(false);
                    selectLanguage(lang.id);
                  }}
                  style={styles.langPopoverSelect}>
                  <Text style={[styles.langCodeBadge, { color: colors.muted }]}>
                    {lang.code.toUpperCase()}
                  </Text>
                  <Text
                    style={[styles.langPopoverName, { color: colors.text }]}
                    numberOfLines={1}>
                    {tStored(lang.name)}
                  </Text>
                  <Text style={[styles.langPopoverCount, { color: colors.muted }]}>
                    {wordCount}
                  </Text>
                  {active ? <AppIcon name="check" size="xs" color={colors.text} /> : null}
                </RipplePressable>

                <RipplePressable
                  accessibilityLabel={`${t('Настроить язык {name}', { name: tStored(lang.name) })}`}
                  onPress={() => {
                    setLangMenuOpen(false);
                    setLangDialog({ open: true, mode: 'edit', language: lang });
                  }}
                  style={styles.langEditBtn}>
                  <AppIcon name="edit" size="xs" color={colors.muted} />
                </RipplePressable>
              </View>
            );
          })}

          <View style={[styles.popoverDivider, { backgroundColor: colors.line }]} />

          <RipplePressable
            onPress={() => {
              setLangMenuOpen(false);
              setLangDialog({ open: true, mode: 'create', language: null });
            }}
            style={styles.popoverActionRow}>
            <AppIcon name="plus" size="xs" color={colors.text} />
            <Text style={[styles.popoverActionText, { color: colors.text }]}>{t('Добавить язык')}</Text>
          </RipplePressable>

          <View style={[styles.popoverDivider, { backgroundColor: colors.line }]} />

          <View style={styles.popoverAiRow}>
            <View
              style={[
                styles.aiDot,
                { backgroundColor: aiProvider.isMock ? colors.warning : colors.success },
              ]}
            />
            <Text style={[styles.popoverAiText, { color: colors.muted }]}>{aiProvider.label}</Text>
          </View>
        </View>
      </AnchoredPopover>

      {/* Tab Preferences Popover (persisted in DB) */}
      <AnchoredPopover
        visible={tabPrefsOpen}
        anchor={tabPrefsAnchor}
        width={260}
        estimatedHeight={260}
        align="left"
        colors={colors}
        onClose={() => setTabPrefsOpen(false)}>
        <View style={styles.popoverBody}>
          <Text style={[styles.prefsPopoverTitle, { color: colors.muted }]}>
            {t('ВКЛАДКИ РАЗДЕЛА')}
          </Text>
          {(
            [
              { key: 'studio', label: t('Студия'), desc: t('Словарь и читатель') },
              { key: 'curriculum', label: t('Курс'), desc: t('Цепочка уроков A1–B2') },
              { key: 'cheatsheet', label: t('Шпаргалка'), desc: t('Все правила A1–C1') },
              { key: 'board', label: t('Слова'), desc: t('Канбан словаря') },
              { key: 'sentences', label: t('Предложения'), desc: t('Разбор текстов') },
            ] as const
          ).map((tab) => {
            const on = enabledTabs.includes(tab.key);
            const isOnlyOne = on && enabledTabs.length <= 1;
            return (
              <View key={tab.key} style={styles.prefsRow}>
                <View style={styles.prefsTexts}>
                  <Text style={[styles.prefsLabel, { color: colors.text }]}>{tab.label}</Text>
                  <Text style={[styles.prefsDesc, { color: colors.muted }]}>{tab.desc}</Text>
                </View>
                <Switch
                  value={on}
                  disabled={isOnlyOne}
                  onValueChange={(val) => void handleToggleTabPref(tab.key, val)}
                  trackColor={{ false: colors.line, true: colors.modules.language }}
                />
              </View>
            );
          })}
        </View>
      </AnchoredPopover>

      {/* Sort Mode Popover */}
      <AnchoredPopover
        visible={sortMenuOpen}
        anchor={sortMenuAnchor}
        width={186}
        estimatedHeight={145}
        align="right"
        colors={colors}
        onClose={() => setSortMenuOpen(false)}>
        <View style={styles.popoverBody}>
          {SORT_MODES.map((mode) => {
            const active = sortMode === mode;
            return (
              <RipplePressable
                key={mode}
                onPress={() => {
                  setSortMode(mode);
                  setSortMenuOpen(false);
                }}
                style={StyleSheet.flatten([
                  styles.popoverActionRow,
                  active ? { backgroundColor: colors.surfaceActive } : null,
                ])}>
                <Text style={[styles.popoverActionText, { color: colors.text }]}>
                  {t(VOCAB_SORT_META[mode].label)}
                </Text>
                {active ? <AppIcon name="check" size="xs" color={colors.text} /> : null}
              </RipplePressable>
            );
          })}
        </View>
      </AnchoredPopover>

      {/* Modals */}
      <CreateWordModal
        visible={createWordOpen}
        language={activeLanguage}
        existingWordsByTerm={vocabByNormalizedTerm}
        onClose={() => setCreateWordOpen(false)}
        onOpenExisting={(id) => setSelectedWordId(id)}
        onAnalyzeWithAI={handleAnalyzeWordDraft}
        onCreate={handleCreateWordFromModal}
      />

      <WordDetailModal
        word={selectedWord}
        languageCode={activeLanguage.code}
        speakingId={speakingId}
        aiGenerating={aiBusy === 'examples'}
        onSpeak={speak}
        onClose={() => setSelectedWordId(null)}
        onSave={handleSaveWord}
        onDelete={async (wordId) => {
          const w = words.find((item) => item.id === wordId);
          setConfirmDelete({ kind: 'word', id: wordId, label: w?.term ?? '' });
        }}
        onGenerateExamples={handleGenerateExamples}
        onAddManualExample={handleAddManualExample}
        onReorderExamples={handleReorderExamples}
        onDeleteExample={handleDeleteExample}
      />

      <FlashcardStudyModal
        visible={studyOpen}
        language={activeLanguage}
        words={words}
        onClose={() => setStudyOpen(false)}
        onRateWord={handleRateWordInStudy}
      />

      <AddLanguageDialog
        visible={langDialog.open}
        mode={langDialog.mode}
        language={langDialog.language}
        canDelete={languages.length > 1}
        existingCodes={existingLangCodes}
        onClose={() => setLangDialog({ open: false, mode: 'create', language: null })}
        onCreate={handleCreateLanguage}
        onUpdate={handleUpdateLanguage}
        onDelete={async (languageId) => {
          const lang = languages.find((l) => l.id === languageId);
          setConfirmDelete({
            kind: 'language',
            id: languageId,
            label: lang ? tStored(lang.name) : '',
          });
        }}
      />

      <ConfirmDialog
        visible={Boolean(confirmDelete)}
        title={
          confirmDelete?.kind === 'word'
            ? t('Удалить слово?')
            : confirmDelete?.kind === 'sentence'
              ? t('Удалить предложение?')
              : t('Удалить язык?')
        }
        message={confirmDelete?.label || undefined}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          const target = confirmDelete;
          setConfirmDelete(null);
          if (!target) return;
          if (target.kind === 'word') {
            await handleDeleteWord(target.id);
          } else if (target.kind === 'sentence') {
            await handleDeleteSentence(target.id);
          } else {
            await handleDeleteLanguage(target.id);
          }
        }}
      />

      {/* Floating Drag-to-Delete Trash Zone */}
      <DragTrashZone
        visible={isDraggingAnything}
        label={trashLabel}
        colors={colors}
        onDropDelete={handleDropToTrash}
      />

      {/* Undo / Redo & Status Toast */}

    </View>
    </ContentFade>
  );
}

const styles = StyleSheet.create({
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  omniboxRow: {
    marginBottom: 8,
  },
  dailyGoalPill: {
    marginLeft: 6,
  },
  screen: {
    flex: 1,
  },
  screenDesktop: {
    paddingHorizontal: 24,
    paddingTop: 14,
  },
  screenMobile: {
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 40,
    marginBottom: 12,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  langSwitcherBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 220,
  },
  langCodeTag: {
    fontSize: 10,
    fontWeight: '700',
  },
  langSwitcherName: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  segmentedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
    height: 34,
  },
  segmentedFull: {
    width: '100%',
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 7,
  },
  segmentBtnFull: {
    flex: 1,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmentCount: {
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.75,
  },
  toolbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  toolbarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolbarDivider: {
    width: 1,
    height: 20,
    opacity: 0.7,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: 184,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 10,
    paddingRight: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
    minWidth: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  clearBtn: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sortTriggerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  primaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    height: 34,
    borderRadius: 9,
  },
  primaryCtaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  iconPill: {
    width: 34,
    height: 34,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileSubBar: {
    gap: 8,
    marginBottom: 8,
  },
  mobileTabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  mobileTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  masteryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  masteryCounts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  masteryStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  masteryStatText: {
    fontSize: 12,
    fontWeight: '600',
  },
  workspaceBody: {
    flex: 1,
    minHeight: 0,
  },
  studioSplit: {
    flex: 1,
    flexDirection: 'row',
    gap: 14,
    minHeight: 0,
  },
  studioLeft: {
    flex: 1.45,
    minWidth: 0,
    minHeight: 0,
  },
  studioRight: {
    flex: 1,
    minWidth: 320,
    maxWidth: 520,
    minHeight: 0,
  },
  boardFull: {
    flex: 1,
    minHeight: 0,
  },
  filterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  studyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  studyBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressTrack: {
    width: 80,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  mobileMasteryTrack: {
    marginHorizontal: 16,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  wordGrid: {
    gap: 10,
  },
  wordGridDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  quickAddBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
  },
  quickAddInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
    minWidth: 0,
  },
  quickAddIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddSubmitBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knownSection: {
    gap: 10,
    marginTop: 4,
  },
  knownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  knownHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  knownHeaderText: {
    fontSize: 12,
    fontWeight: '600',
  },
  knownGridOpacity: {
    opacity: 0.85,
  },
  sentenceComposer: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    gap: 10,
  },
  sentenceInput: {
    fontSize: 15,
    lineHeight: 22,
    minHeight: 56,
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  sentenceComposerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  aiHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aiDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  aiHintText: {
    fontSize: 11,
    fontWeight: '600',
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 9,
    minWidth: 108,
  },
  analyzeBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sentencesList: {
    gap: 12,
  },
  popoverBody: {
    gap: 2,
  },
  langPopoverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
  },
  langPopoverSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 0,
  },
  langCodeBadge: {
    fontSize: 10,
    fontWeight: '700',
    width: 24,
  },
  langPopoverName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  langPopoverCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  langEditBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  popoverDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
    marginHorizontal: 6,
  },
  popoverActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 9,
    paddingVertical: 8,
    borderRadius: 8,
  },
  popoverActionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  popoverAiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  popoverAiText: {
    fontSize: 11,
    fontWeight: '500',
  },
  tabPrefsBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefsPopoverTitle: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 6,
  },
  prefsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  prefsTexts: {
    flex: 1,
    gap: 1,
  },
  prefsLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  prefsDesc: {
    fontSize: 11,
  },
  disabled: {
    opacity: 0.35,
  },
});
