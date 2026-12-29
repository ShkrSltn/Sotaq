import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';

import { nowIso } from '@/db/client';
import { useDatabase } from '@/db/provider';
import { useAuth } from '@/features/auth/auth-context';
import { createCalendarEvent } from '@/features/calendar/calendar-repository';
import { createEmptyFocusAnalytics } from '@/features/focus/focus-analytics';
import {
  deleteFocusSession,
  deriveFocusStats,
  getFocusAnalytics,
  getFocusSettings,
  saveFocusSession,
  upsertFocusSettings,
} from '@/features/focus/focus-repository';
import { setAmbientActive } from '@/features/focus/focus-ambient';
import { toDateKey } from '@/features/kanban/types';
import { t, useLocale } from '@/i18n';
import {
  ABANDON_GRACE_SECONDS,
  DEFAULT_FOCUS_SETTINGS,
  type FocusAnalytics,
  type FocusLinkTarget,
  type FocusMode,
  type FocusSettings,
  type FocusStage,
  type FocusStats,
} from '@/features/focus/types';

function playCompletionChime() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {
 webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      return;
    }
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // D5 -> A5 gentle bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export type FocusTimerStyle = 'countdown' | 'flowtime';

export type CompletedFocusRitual = {
  workedMinutes: number;
  suggestedBreakMinutes: number;
  nextBreakMode: 'short_break' | 'long_break';
  linkedTarget: FocusLinkTarget | null;
  loggedToCalendar: boolean;
  wasFlowtime: boolean;
};

export type PendingAbandonAction = {
  kind: 'reset' | 'skip' | 'mode';
  nextMode?: FocusMode;
  nextStyle?: FocusTimerStyle;
  elapsedSeconds: number;
};

const AUTO_LOG_CALENDAR_KEY = 'sotaq.focus.autoLogCalendar';

function readAutoLogCalendarPref(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return true;
  }
  try {
    const raw = window.localStorage.getItem(AUTO_LOG_CALENDAR_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

async function logFocusBlockToCalendar(input: {
  startedAt: string;
  elapsedSeconds: number;
  linkedTarget: FocusLinkTarget | null;
}): Promise<boolean> {
  if (input.elapsedSeconds < 60) {
    return false;
  }
  try {
    const startDate = new Date(input.startedAt);
    const validStart = Number.isNaN(startDate.getTime())
      ? new Date(Date.now() - input.elapsedSeconds * 1000)
      : startDate;
    const dateKey = toDateKey(validStart);
    const startMinute = Math.max(0, Math.min(1435, validStart.getHours() * 60 + validStart.getMinutes()));
    const durationMin = Math.max(5, Math.round(input.elapsedSeconds / 60));
    const endMinute = Math.min(1440, startMinute + durationMin);
    if (endMinute <= startMinute) {
      return false;
    }
    await createCalendarEvent({
      title: input.linkedTarget ? input.linkedTarget.title : t('Фокус-сессия'),
      description: t('Записано автоматически из Фокуса'),
      eventType: 'blocker',
      dateKey,
      startMinute,
      endMinute,
      isAllDay: false,
      color: '#8B5CF6',
    });
    return true;
  } catch {
    return false;
  }
}

type FocusBanner = {
  text: string;
  tone: 'success' | 'danger' | 'neutral';
};

const EMPTY_ANALYTICS = createEmptyFocusAnalytics(DEFAULT_FOCUS_SETTINGS.dailyGoalMinutes);

type FocusContextValue = {
  mode: FocusMode;
  stage: FocusStage;
  /** What the clock shows: time left, or time spent in flow. */
  displaySeconds: number;
  /** 0..1; in flow, the share of the current hour. */
  progress: number;
  /** When the running countdown ends, ms. */
  endsAt: number | null;
  timerStyle: FocusTimerStyle;
  focusMinutes: number;
  settings: FocusSettings;
  secondsLeft: number;
  flowElapsedSeconds: number;
  totalSeconds: number;
  isRunning: boolean;
  sessionStarted: boolean;
  completedInCycle: number;
  linkedTarget: FocusLinkTarget | null;
  analytics: FocusAnalytics;
  stats: FocusStats;
  bannerMessage: string | null;
  bannerTone: 'success' | 'danger' | 'neutral';
  pendingAbandon: PendingAbandonAction | null;
  completedRitual: CompletedFocusRitual | null;
  autoLogToCalendar: boolean;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  skip: () => void;
  setMode: (nextMode: FocusMode) => void;
  setStage: (stage: FocusStage) => void;
  finishFlowSession: () => Promise<void>;
  setFocusMinutes: (minutes: number) => void;
  updateSettings: (patch: Partial<FocusSettings>) => Promise<void>;
  setAutoLogToCalendar: (enabled: boolean) => void;
  linkTarget: (target: FocusLinkTarget | null) => void;
  confirmAbandon: () => Promise<void>;
  cancelAbandon: () => void;
  dismissRitual: () => void;
  startBreakFromRitual: () => void;
  startExtraMinutes: (minutes: number) => void;
  removeSession: (sessionId: string) => Promise<void>;
  refreshStats: () => Promise<void>;
};

const FocusContext = createContext<FocusContextValue | null>(null);

export function FocusProvider({ children }: { children: ReactNode }) {
  useLocale();

  const db = useDatabase();
  const { user, status } = useAuth();
  const userId = status === 'authenticated' ? (user?.id ?? '') : '';

  const [settings, setSettings] = useState<FocusSettings>(DEFAULT_FOCUS_SETTINGS);
  const [mode, setModeState] = useState<FocusMode>('focus');
  const [timerStyle, setTimerStyleState] = useState<FocusTimerStyle>('countdown');
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_FOCUS_SETTINGS.focusMinutes * 60);
  const [flowElapsedSeconds, setFlowElapsedSeconds] = useState(0);
  const [customTotalSeconds, setCustomTotalSeconds] = useState<number | null>(null);
  const [countdownEnd, setCountdownEnd] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [sessionStarted, setSessionStarted] = useState(false);
  const [completedInCycle, setCompletedInCycle] = useState(0);
  const [linkedTarget, setLinkedTarget] = useState<FocusLinkTarget | null>(null);
  const [analytics, setAnalytics] = useState<FocusAnalytics>(EMPTY_ANALYTICS);
  const [banner, setBanner] = useState<FocusBanner | null>(null);
  const [pendingAbandon, setPendingAbandon] = useState<PendingAbandonAction | null>(null);
  const [completedRitual, setCompletedRitual] = useState<CompletedFocusRitual | null>(null);
  const [autoLogToCalendar, setAutoLogToCalendarState] = useState<boolean>(readAutoLogCalendarPref);

  const endTsRef = useRef<number | null>(null);
  const flowStartTsRef = useRef<number | null>(null);
  const flowBaseSecondsRef = useRef<number>(0);
  const startedAtRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsRef = useRef<FocusSettings>(DEFAULT_FOCUS_SETTINGS);
  const autoLogRef = useRef<boolean>(autoLogToCalendar);
  const isRunningRef = useRef(false);
  const sessionStartedRef = useRef(false);

  useEffect(() => {
    autoLogRef.current = autoLogToCalendar;
  }, [autoLogToCalendar]);

  const startCountdown = useCallback((seconds: number) => {
    const end = Date.now() + seconds * 1000;
    endTsRef.current = end;
    setCountdownEnd(end);
  }, []);

  const setAutoLogToCalendar = useCallback((enabled: boolean) => {
    autoLogRef.current = enabled;
    setAutoLogToCalendarState(enabled);
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUTO_LOG_CALENDAR_KEY, enabled ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
    }
  }, []);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    sessionStartedRef.current = sessionStarted;
  }, [sessionStarted]);

  const durationForMode = useCallback((targetMode: FocusMode, cfg: FocusSettings = settings) => {
    if (targetMode === 'focus') {
      return cfg.focusMinutes * 60;
    }
    if (targetMode === 'short_break') {
      return cfg.shortBreakMinutes * 60;
    }
    return cfg.longBreakMinutes * 60;
  }, [settings]);

  const isFlowFocus = mode === 'focus' && timerStyle === 'flowtime';
  const totalSeconds = customTotalSeconds ?? durationForMode(mode);
  const stage: FocusStage = mode !== 'focus' ? 'break' : isFlowFocus ? 'flow' : 'focus';
  const displaySeconds = isFlowFocus ? flowElapsedSeconds : secondsLeft;
  const progress = isFlowFocus
    ? (flowElapsedSeconds % 3600) / 3600
    : totalSeconds > 0
      ? Math.max(0, Math.min(1, (totalSeconds - secondsLeft) / totalSeconds))
      : 0;
  const endsAt = isRunning && !isFlowFocus ? countdownEnd : null;

  useEffect(() => {
    setAmbientActive(isRunning && mode === 'focus');
    return () => setAmbientActive(false);
  }, [isRunning, mode]);

  const showBanner = useCallback(
    (text: string, tone: 'success' | 'danger' | 'neutral' = 'success') => {
      setBanner({ text, tone });
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = setTimeout(() => {
        setBanner(null);
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const refreshStats = useCallback(async () => {
    if (!userId) {
      return;
    }
    const next = await getFocusAnalytics(db, userId, settingsRef.current.dailyGoalMinutes);
    setAnalytics(next);
  }, [db, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;
    async function loadInitial() {
      const loadedSettings = await getFocusSettings(db, userId);
      if (cancelled) return;
      settingsRef.current = loadedSettings;
      setSettings(loadedSettings);
      if (!isRunningRef.current && !sessionStartedRef.current) {
        setSecondsLeft(loadedSettings.focusMinutes * 60);
      }
      const nextAnalytics = await getFocusAnalytics(db, userId, loadedSettings.dailyGoalMinutes);
      if (!cancelled) {
        setAnalytics(nextAnalytics);
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [db, userId]);

  const finishCurrentSession = useCallback(
    async (completed: boolean) => {
      const cfg = settingsRef.current;
      const dur = customTotalSeconds ?? durationForMode(mode, cfg);
      const elapsed = completed ? dur : Math.max(0, dur - secondsLeft);
      const startedAt = startedAtRef.current ?? nowIso();

      endTsRef.current = null;
      flowStartTsRef.current = null;
      flowBaseSecondsRef.current = 0;
      startedAtRef.current = null;
      setIsRunning(false);
      setSessionStarted(false);
      setCustomTotalSeconds(null);

      let loggedToCalendar = false;
      if (userId && mode === 'focus' && (completed || elapsed >= ABANDON_GRACE_SECONDS)) {
        await saveFocusSession(db, userId, {
          mode,
          durationSeconds: dur,
          elapsedSeconds: elapsed,
          completed,
          linkedTarget,
          startedAt,
        });
        if (completed && autoLogRef.current) {
          loggedToCalendar = await logFocusBlockToCalendar({
            startedAt,
            elapsedSeconds: elapsed,
            linkedTarget,
          });
        }
        const nextAnalytics = await getFocusAnalytics(db, userId, cfg.dailyGoalMinutes);
        setAnalytics(nextAnalytics);
      }

      if (completed) {
        if (cfg.soundEnabled) {
          playCompletionChime();
        }
        if (mode === 'focus') {
          const nextCycleCount = completedInCycle + 1;
          const nextBreakMode: 'short_break' | 'long_break' =
            nextCycleCount % 4 === 0 ? 'long_break' : 'short_break';
          setCompletedInCycle(nextCycleCount % 4);
          const nextDur = durationForMode(nextBreakMode, cfg);

          if (cfg.autoStartBreaks) {
            setModeState(nextBreakMode);
            setSecondsLeft(nextDur);
            startedAtRef.current = nowIso();
            startCountdown(nextDur);
            setSessionStarted(true);
            setIsRunning(true);
            showBanner(t('Фокус завершён! +дисциплина и комбо'), 'success');
          } else {
            setCompletedRitual({
              workedMinutes: Math.max(1, Math.round(elapsed / 60)),
              suggestedBreakMinutes: Math.round(nextDur / 60),
              nextBreakMode,
              linkedTarget,
              loggedToCalendar,
              wasFlowtime: false,
            });
            setSecondsLeft(durationForMode('focus', cfg));
          }
        } else {
          setModeState('focus');
          setSecondsLeft(durationForMode('focus', cfg));
          showBanner(t('Перерыв окончен — пора в фокус'), 'neutral');
        }
      }
    },
    [
      completedInCycle,
      customTotalSeconds,
      db,
      durationForMode,
      linkedTarget,
      mode,
      secondsLeft,
      showBanner,
      startCountdown,
      userId,
    ],
  );

  useEffect(() => {
    if (!isRunning) {
      return;
    }

    if (isFlowFocus) {
      if (!flowStartTsRef.current) {
        flowStartTsRef.current = Date.now();
      }
      const interval = setInterval(() => {
        if (!flowStartTsRef.current) return;
        const delta = Math.floor((Date.now() - flowStartTsRef.current) / 1000);
        setFlowElapsedSeconds(flowBaseSecondsRef.current + Math.max(0, delta));
      }, 400);
      return () => clearInterval(interval);
    }

    if (!endTsRef.current) {
      startCountdown(secondsLeft);
    }
    const interval = setInterval(() => {
      if (!endTsRef.current) {
        return;
      }
      const remaining = Math.ceil((endTsRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        setSecondsLeft(0);
        finishCurrentSession(true);
      } else {
        setSecondsLeft(remaining);
      }
    }, 400);

    return () => clearInterval(interval);
  }, [isRunning, isFlowFocus, finishCurrentSession, secondsLeft, startCountdown]);

  const start = useCallback(() => {
    if (isRunning) {
      return;
    }
    setCompletedRitual(null);
    if (!startedAtRef.current) {
      startedAtRef.current = nowIso();
    }
    if (isFlowFocus) {
      flowStartTsRef.current = Date.now();
    } else {
      startCountdown(secondsLeft);
    }
    setSessionStarted(true);
    setIsRunning(true);
  }, [isRunning, isFlowFocus, secondsLeft, startCountdown]);

  const pause = useCallback(() => {
    if (!isRunning) {
      return;
    }
    if (isFlowFocus) {
      if (flowStartTsRef.current) {
        const delta = Math.floor((Date.now() - flowStartTsRef.current) / 1000);
        const total = flowBaseSecondsRef.current + Math.max(0, delta);
        flowBaseSecondsRef.current = total;
        setFlowElapsedSeconds(total);
      }
      flowStartTsRef.current = null;
    } else if (endTsRef.current) {
      setSecondsLeft(Math.max(0, Math.ceil((endTsRef.current - Date.now()) / 1000)));
      endTsRef.current = null;
    }
    setIsRunning(false);
  }, [isRunning, isFlowFocus]);

  const toggle = useCallback(() => {
    if (isRunning) {
      pause();
    } else {
      start();
    }
  }, [isRunning, pause, start]);

  const getActiveFocusElapsed = useCallback(() => {
    if (mode !== 'focus' || !sessionStarted) {
      return 0;
    }
    if (isFlowFocus) {
      if (isRunning && flowStartTsRef.current) {
        const delta = Math.floor((Date.now() - flowStartTsRef.current) / 1000);
        return flowBaseSecondsRef.current + Math.max(0, delta);
      }
      return flowBaseSecondsRef.current || flowElapsedSeconds;
    }
    const dur = customTotalSeconds ?? durationForMode('focus', settingsRef.current);
    const liveSecondsLeft =
      isRunning && endTsRef.current
        ? Math.max(0, Math.ceil((endTsRef.current - Date.now()) / 1000))
        : secondsLeft;
    return Math.max(0, dur - liveSecondsLeft);
  }, [
    customTotalSeconds,
    durationForMode,
    flowElapsedSeconds,
    isFlowFocus,
    isRunning,
    mode,
    secondsLeft,
    sessionStarted,
  ]);

  const executeCleanTransition = useCallback(
    (action: PendingAbandonAction) => {
      const cfg = settingsRef.current;
      endTsRef.current = null;
      flowStartTsRef.current = null;
      flowBaseSecondsRef.current = 0;
      startedAtRef.current = null;
      setIsRunning(false);
      setSessionStarted(false);
      setFlowElapsedSeconds(0);
      setCustomTotalSeconds(null);
      setCompletedRitual(null);

      if (action.kind === 'reset') {
        setSecondsLeft(durationForMode(mode, cfg));
      } else if (action.kind === 'skip') {
        const nextMode: FocusMode = mode === 'focus' ? 'short_break' : 'focus';
        setModeState(nextMode);
        setSecondsLeft(durationForMode(nextMode, cfg));
      } else if (action.kind === 'mode' && action.nextMode) {
        setModeState(action.nextMode);
        if (action.nextStyle) {
          setTimerStyleState(action.nextStyle);
        }
        setSecondsLeft(durationForMode(action.nextMode, cfg));
      }
    },
    [durationForMode, mode],
  );

  const finishFlowSession = useCallback(async () => {
    if (!isFlowFocus || !sessionStarted) {
      return;
    }
    const cfg = settingsRef.current;
    const elapsed = getActiveFocusElapsed();
    const startedAt = startedAtRef.current ?? nowIso();

    endTsRef.current = null;
    flowStartTsRef.current = null;
    flowBaseSecondsRef.current = 0;
    startedAtRef.current = null;
    setIsRunning(false);
    setSessionStarted(false);
    setFlowElapsedSeconds(0);
    setCustomTotalSeconds(null);

    if (elapsed < 60) {
      showBanner(t('Слишком короткая сессия (< 1 мин)'), 'neutral');
      return;
    }

    let loggedToCalendar = false;
    if (userId) {
      await saveFocusSession(db, userId, {
        mode: 'focus',
        durationSeconds: elapsed,
        elapsedSeconds: elapsed,
        completed: true,
        linkedTarget,
        startedAt,
      });
      if (autoLogRef.current) {
        loggedToCalendar = await logFocusBlockToCalendar({
          startedAt,
          elapsedSeconds: elapsed,
          linkedTarget,
        });
      }
      const nextAnalytics = await getFocusAnalytics(db, userId, cfg.dailyGoalMinutes);
      setAnalytics(nextAnalytics);
    }

    if (cfg.soundEnabled) {
      playCompletionChime();
    }

    const workedMinutes = Math.max(1, Math.round(elapsed / 60));
    const suggestedBreakMinutes = Math.max(3, Math.min(30, Math.round(workedMinutes / 5)));
    const nextCycleCount = completedInCycle + 1;
    setCompletedInCycle(nextCycleCount % 4);
    setCompletedRitual({
      workedMinutes,
      suggestedBreakMinutes,
      nextBreakMode: suggestedBreakMinutes >= 12 ? 'long_break' : 'short_break',
      linkedTarget,
      loggedToCalendar,
      wasFlowtime: true,
    });
  }, [
    completedInCycle,
    db,
    getActiveFocusElapsed,
    isFlowFocus,
    linkedTarget,
    sessionStarted,
    showBanner,
    userId,
  ]);

  const dismissRitual = useCallback(() => {
    setCompletedRitual(null);
    setModeState('focus');
    setCustomTotalSeconds(null);
    setSecondsLeft(durationForMode('focus', settingsRef.current));
  }, [durationForMode]);

  const startBreakFromRitual = useCallback(() => {
    const ritual = completedRitual;
    setCompletedRitual(null);
    const cfg = settingsRef.current;
    const nextMode: FocusMode = ritual?.nextBreakMode ?? 'short_break';
    const breakSec = ritual ? ritual.suggestedBreakMinutes * 60 : durationForMode(nextMode, cfg);
    setModeState(nextMode);
    setCustomTotalSeconds(breakSec);
    setSecondsLeft(breakSec);
    startedAtRef.current = nowIso();
    startCountdown(breakSec);
    setSessionStarted(true);
    setIsRunning(true);
  }, [completedRitual, durationForMode, startCountdown]);

  const startExtraMinutes = useCallback((minutes: number) => {
    setCompletedRitual(null);
    const sec = Math.max(60, minutes * 60);
    setModeState('focus');
    setTimerStyleState('countdown');
    setCustomTotalSeconds(sec);
    setSecondsLeft(sec);
    startedAtRef.current = nowIso();
    startCountdown(sec);
    setSessionStarted(true);
    setIsRunning(true);
  }, [startCountdown]);

  const requestOrRunAction = useCallback(
    (kind: 'reset' | 'skip' | 'mode', nextMode?: FocusMode, nextStyle?: FocusTimerStyle) => {
      const elapsed = getActiveFocusElapsed();
      if (userId && mode === 'focus' && sessionStarted && elapsed >= ABANDON_GRACE_SECONDS) {
        setPendingAbandon({ kind, nextMode, nextStyle, elapsedSeconds: elapsed });
        return;
      }
      executeCleanTransition({ kind, nextMode, nextStyle, elapsedSeconds: elapsed });
    },
    [executeCleanTransition, getActiveFocusElapsed, mode, sessionStarted, userId],
  );

  const reset = useCallback(() => {
    requestOrRunAction('reset');
  }, [requestOrRunAction]);

  const skip = useCallback(() => {
    requestOrRunAction('skip');
  }, [requestOrRunAction]);

  const setMode = useCallback(
    (nextMode: FocusMode) => {
      if (nextMode !== mode) {
        requestOrRunAction('mode', nextMode);
      }
    },
    [mode, requestOrRunAction],
  );

  const setStage = useCallback(
    (nextStage: FocusStage) => {
      if (nextStage === stage) {
        return;
      }
      if (nextStage === 'break') {
        requestOrRunAction('mode', 'short_break');
      } else {
        requestOrRunAction('mode', 'focus', nextStage === 'flow' ? 'flowtime' : 'countdown');
      }
    },
    [requestOrRunAction, stage],
  );

  const confirmAbandon = useCallback(async () => {
    const action = pendingAbandon;
    setPendingAbandon(null);
    if (!action) {
      return;
    }

    const cfg = settingsRef.current;
    const liveElapsed = Math.max(action.elapsedSeconds, getActiveFocusElapsed());
    // Flow has no planned length: all the time spent counts
    const dur = isFlowFocus
      ? liveElapsed
      : (customTotalSeconds ?? durationForMode('focus', cfg));
    const startedAt = startedAtRef.current ?? nowIso();

    executeCleanTransition(action);

    if (userId && liveElapsed >= ABANDON_GRACE_SECONDS) {
      await saveFocusSession(db, userId, {
        mode: 'focus',
        durationSeconds: dur,
        elapsedSeconds: Math.min(dur, liveElapsed),
        completed: false,
        linkedTarget,
        startedAt,
      });
      const nextAnalytics = await getFocusAnalytics(db, userId, cfg.dailyGoalMinutes);
      setAnalytics(nextAnalytics);
      showBanner(t('Сессия брошена · комбо сброшено, дисциплина снижена'), 'danger');
    }
  }, [
    customTotalSeconds,
    db,
    durationForMode,
    executeCleanTransition,
    getActiveFocusElapsed,
    isFlowFocus,
    linkedTarget,
    pendingAbandon,
    showBanner,
    userId,
  ]);

  const cancelAbandon = useCallback(() => {
    setPendingAbandon(null);
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<FocusSettings>) => {
      const merged: FocusSettings = { ...settingsRef.current, ...patch };
      settingsRef.current = merged;
      setSettings(merged);

      if (!isRunningRef.current && !sessionStartedRef.current) {
        if (mode === 'focus' && patch.focusMinutes !== undefined) {
          setSecondsLeft(merged.focusMinutes * 60);
        } else if (mode === 'short_break' && patch.shortBreakMinutes !== undefined) {
          setSecondsLeft(merged.shortBreakMinutes * 60);
        } else if (mode === 'long_break' && patch.longBreakMinutes !== undefined) {
          setSecondsLeft(merged.longBreakMinutes * 60);
        }
      }

      if (userId) {
        const saved = await upsertFocusSettings(db, userId, merged);
        settingsRef.current = saved;
        setSettings(saved);
        if (patch.dailyGoalMinutes !== undefined) {
          const nextAnalytics = await getFocusAnalytics(db, userId, saved.dailyGoalMinutes);
          setAnalytics(nextAnalytics);
        }
      }
    },
    [db, mode, userId],
  );

  const setFocusMinutes = useCallback(
    (minutes: number) => {
      if (mode === 'focus' && !isRunning && !sessionStarted) {
        setSecondsLeft(minutes * 60);
      }
      updateSettings({ focusMinutes: minutes });
    },
    [isRunning, mode, sessionStarted, updateSettings],
  );

  const removeSession = useCallback(
    async (sessionId: string) => {
      if (!userId) {
        return;
      }
      await deleteFocusSession(db, userId, sessionId);
      const nextAnalytics = await getFocusAnalytics(
        db,
        userId,
        settingsRef.current.dailyGoalMinutes,
      );
      setAnalytics(nextAnalytics);
    },
    [db, userId],
  );

  const activeAnalytics = userId ? analytics : EMPTY_ANALYTICS;
  const stats = useMemo(() => deriveFocusStats(activeAnalytics), [activeAnalytics]);

  const value = useMemo<FocusContextValue>(
    () => ({
      mode,
      stage,
      displaySeconds,
      progress,
      endsAt,
      timerStyle,
      focusMinutes: settings.focusMinutes,
      settings,
      secondsLeft,
      flowElapsedSeconds,
      totalSeconds,
      isRunning,
      sessionStarted,
      completedInCycle,
      linkedTarget,
      analytics: activeAnalytics,
      stats,
      bannerMessage: banner?.text ?? null,
      bannerTone: banner?.tone ?? 'neutral',
      pendingAbandon,
      completedRitual,
      autoLogToCalendar,
      start,
      pause,
      toggle,
      reset,
      skip,
      setMode,
      setStage,
      finishFlowSession,
      setFocusMinutes,
      updateSettings,
      setAutoLogToCalendar,
      linkTarget: setLinkedTarget,
      confirmAbandon,
      cancelAbandon,
      dismissRitual,
      startBreakFromRitual,
      startExtraMinutes,
      removeSession,
      refreshStats,
    }),
    [
      mode,
      stage,
      displaySeconds,
      progress,
      endsAt,
      timerStyle,
      settings,
      secondsLeft,
      flowElapsedSeconds,
      totalSeconds,
      isRunning,
      sessionStarted,
      completedInCycle,
      linkedTarget,
      activeAnalytics,
      stats,
      banner,
      pendingAbandon,
      completedRitual,
      autoLogToCalendar,
      start,
      pause,
      toggle,
      reset,
      skip,
      setMode,
      setStage,
      finishFlowSession,
      setFocusMinutes,
      updateSettings,
      setAutoLogToCalendar,
      confirmAbandon,
      cancelAbandon,
      dismissRitual,
      startBreakFromRitual,
      startExtraMinutes,
      removeSession,
      refreshStats,
    ],
  );

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

export function useFocus(): FocusContextValue {
  const ctx = useContext(FocusContext);
  if (!ctx) {
    throw new Error('useFocus must be used within FocusProvider');
  }
  return ctx;
}
