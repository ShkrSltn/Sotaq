import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

const LANG_CODE_TO_LOCALE: Record<string, string> = {
  // Primary 2-letter ISO 639-1
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  it: 'it-IT',
  pt: 'pt-BR',
  ru: 'ru-RU',
  uk: 'uk-UA',
  pl: 'pl-PL',
  tr: 'tr-TR',
  nl: 'nl-NL',
  cs: 'cs-CZ',
  sk: 'sk-SK',
  sv: 'sv-SE',
  nb: 'nb-NO',
  no: 'nb-NO',
  da: 'da-DK',
  fi: 'fi-FI',
  hu: 'hu-HU',
  ro: 'ro-RO',
  bg: 'bg-BG',
  el: 'el-GR',
  hr: 'hr-HR',
  sr: 'sr-RS',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  ar: 'ar-SA',
  he: 'he-IL',
  hi: 'hi-IN',
  vi: 'vi-VN',
  th: 'th-TH',
  id: 'id-ID',
  ms: 'ms-MY',
  ca: 'ca-ES',
  kk: 'kk-KZ',
  az: 'az-AZ',
  ka: 'ka-GE',
  // Common 3-letter ISO 639-2/3 aliases
  eng: 'en-US',
  deu: 'de-DE',
  ger: 'de-DE',
  spa: 'es-ES',
  fra: 'fr-FR',
  fre: 'fr-FR',
  ita: 'it-IT',
  por: 'pt-BR',
  rus: 'ru-RU',
  ukr: 'uk-UA',
  pol: 'pl-PL',
  tur: 'tr-TR',
  nld: 'nl-NL',
  dut: 'nl-NL',
  ces: 'cs-CZ',
  cze: 'cs-CZ',
  swe: 'sv-SE',
  jpn: 'ja-JP',
  kor: 'ko-KR',
  zho: 'zh-CN',
  chi: 'zh-CN',
  ara: 'ar-SA',
  // Legacy Cyrillic 2-char prefixes produced if a user typed a Russian language name without code
  не: 'de-DE',
  ан: 'en-US',
  фр: 'fr-FR',
  ис: 'es-ES',
  ит: 'it-IT',
  по: 'pl-PL',
  ту: 'tr-TR',
  ру: 'ru-RU',
  ук: 'uk-UA',
  яп: 'ja-JP',
  ко: 'ko-KR',
  ки: 'zh-CN',
  ар: 'ar-SA',
  че: 'cs-CZ',
  шв: 'sv-SE',
  ни: 'nl-NL',
};

const NAME_PATTERNS: readonly { pattern: RegExp; code: string }[] = [
  { pattern: /немец|german|deutsch|almanca/i, code: 'de' },
  { pattern: /англ|english|ingilizce/i, code: 'en' },
  { pattern: /франц|french|français|francais|fransız/i, code: 'fr' },
  { pattern: /испан|spanish|español|espanol|ispanyol/i, code: 'es' },
  { pattern: /итал|italian|italiano|italyan/i, code: 'it' },
  { pattern: /турец|turkish|türkçe|turkce/i, code: 'tr' },
  { pattern: /польск|polish|polski|lehçe/i, code: 'pl' },
  { pattern: /португ|portuguese|português|portekiz/i, code: 'pt' },
  { pattern: /русск|russian|rusça/i, code: 'ru' },
  { pattern: /украин|ukrainian|ukrayna/i, code: 'uk' },
  { pattern: /япон|japanese|nihongo|japon/i, code: 'ja' },
  { pattern: /корей|korean|hangul|korece/i, code: 'ko' },
  { pattern: /китай|chinese|mandarin|çince/i, code: 'zh' },
  { pattern: /араб|arabic|arapça/i, code: 'ar' },
  { pattern: /нидерл|голланд|dutch|nederlands|felemenk/i, code: 'nl' },
  { pattern: /чешск|czech|čeština|çekçe/i, code: 'cs' },
  { pattern: /шведск|swedish|svenska|isveç/i, code: 'sv' },
  { pattern: /сербск|serbian|srpski/i, code: 'sr' },
  { pattern: /греческ|greek|yunanca/i, code: 'el' },
  { pattern: /норвеж|norwegian|norsk/i, code: 'nb' },
  { pattern: /датск|danish|dansk/i, code: 'da' },
  { pattern: /финск|finnish|suomi/i, code: 'fi' },
  { pattern: /венгер|hungarian|magyar/i, code: 'hu' },
  { pattern: /румын|romanian|română/i, code: 'ro' },
  { pattern: /хинди|hindi/i, code: 'hi' },
  { pattern: /иврит|hebrew/i, code: 'he' },
  { pattern: /вьетнам|vietnamese/i, code: 'vi' },
  { pattern: /тайск|thai/i, code: 'th' },
  { pattern: /казах|kazakh/i, code: 'kk' },
];

export function inferLanguageCode(nameOrCode: string): string {
  const clean = nameOrCode.trim();
  if (!clean) return 'en';
  const lower = clean.toLowerCase().replace('_', '-');
  if (LANG_CODE_TO_LOCALE[lower]) {
    return LANG_CODE_TO_LOCALE[lower].split('-')[0].toLowerCase();
  }
  for (const entry of NAME_PATTERNS) {
    if (entry.pattern.test(clean)) {
      return entry.code;
    }
  }
  return lower.slice(0, 2);
}

export function resolveSpeechLocale(code: string, nameHint?: string): string {
  const normalized = code.trim().replace('_', '-').toLowerCase();
  if (normalized) {
    if (LANG_CODE_TO_LOCALE[normalized]) {
      return LANG_CODE_TO_LOCALE[normalized];
    }
    if (/^[a-z]{2,3}-[a-z]{2,4}$/i.test(normalized)) {
      const [lang, region] = normalized.split('-');
      return `${lang.toLowerCase()}-${region.toUpperCase()}`;
    }
    for (const entry of NAME_PATTERNS) {
      if (entry.pattern.test(normalized)) {
        return LANG_CODE_TO_LOCALE[entry.code] ?? entry.code;
      }
    }
  }

  if (nameHint) {
    for (const entry of NAME_PATTERNS) {
      if (entry.pattern.test(nameHint)) {
        return LANG_CODE_TO_LOCALE[entry.code] ?? entry.code;
      }
    }
  }

  return normalized || 'en-US';
}

// ============================================================================
// WEB SPEECH VOICE LOADING & QUALITY RANKING
// ============================================================================

let cachedWebVoices: SpeechSynthesisVoice[] = [];
let webVoicesReady = false;

function refreshWebVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) {
    cachedWebVoices = list;
    webVoicesReady = true;
  }
  return cachedWebVoices;
}

if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshWebVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    refreshWebVoices();
  });
}

function getWebVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  const immediate = refreshWebVoices();
  if (immediate.length > 0 || webVoicesReady) {
    return Promise.resolve(immediate);
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }

  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', onChanged);
      resolve(refreshWebVoices());
    };

    const onChanged = () => finish();
    synth.addEventListener?.('voiceschanged', onChanged);
    setTimeout(finish, 350);
  });
}

function pickBestWebVoice(
  voices: SpeechSynthesisVoice[],
  locale: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const targetLower = locale.toLowerCase();
  const shortLang = targetLower.split('-')[0];

  const candidates = voices.filter((v) => {
    const vLang = (v.lang || '').replace('_', '-').toLowerCase();
    return vLang === targetLower || vLang.startsWith(`${shortLang}-`) || vLang === shortLang;
  });

  if (candidates.length === 0) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const vLang = (v.lang || '').replace('_', '-').toLowerCase();
    const name = (v.name || '').toLowerCase();
    let score = 0;
    if (vLang === targetLower) score += 50;
    if (name.includes('natural') || name.includes('neural')) score += 35;
    if (name.includes('enhanced') || name.includes('premium')) score += 30;
    if (name.includes('google')) score += 25;
    if (name.includes('anna') || name.includes('helena') || name.includes('petra') || name.includes('markus')) {
      score += 18;
    }
    if (v.localService) score += 8;
    if (v.default) score += 5;
    return score;
  };

  candidates.sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return candidates[0] ?? null;
}

// ============================================================================
// NATIVE (iOS / Android) VOICE SELECTION
// ============================================================================

let cachedNativeVoices: Speech.Voice[] | null = null;

async function pickBestNativeVoice(locale: string): Promise<string | undefined> {
  try {
    if (!cachedNativeVoices) {
      cachedNativeVoices = await Speech.getAvailableVoicesAsync();
    }
    const targetLower = locale.toLowerCase();
    const shortLang = targetLower.split('-')[0];
    const matches = cachedNativeVoices.filter((v) => {
      const vLang = (v.language || '').replace('_', '-').toLowerCase();
      return vLang === targetLower || vLang.startsWith(`${shortLang}-`) || vLang === shortLang;
    });
    if (matches.length === 0) return undefined;

    matches.sort((a, b) => {
      const aExact = (a.language || '').replace('_', '-').toLowerCase() === targetLower ? 1 : 0;
      const bExact = (b.language || '').replace('_', '-').toLowerCase() === targetLower ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      const aEnhanced = a.quality === Speech.VoiceQuality.Enhanced ? 1 : 0;
      const bEnhanced = b.quality === Speech.VoiceQuality.Enhanced ? 1 : 0;
      return bEnhanced - aEnhanced;
    });

    return matches[0]?.identifier;
  } catch {
    return undefined;
  }
}

// ============================================================================
// PUBLIC API
// ============================================================================

export function stopSpeaking(): void {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    return;
  }
  Speech.stop();
}

export function speakText(
  text: string,
  langCode: string,
  options?: {
    rate?: number;
    langName?: string;
    onStart?: () => void;
    onDone?: () => void;
    onError?: () => void;
  },
): void {
  const clean = text.trim();
  if (!clean) {
    options?.onDone?.();
    return;
  }

  const locale = resolveSpeechLocale(langCode, options?.langName);
  const rate = options?.rate ?? 1.0;

  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options?.onDone?.();
      return;
    }
    const synth = window.speechSynthesis;
    synth.cancel();

    void getWebVoicesAsync().then((voices) => {
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = locale;
      utterance.rate = rate;

      const matchedVoice = pickBestWebVoice(voices, locale);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = (matchedVoice.lang || locale).replace('_', '-');
      }

      utterance.onstart = () => options?.onStart?.();
      utterance.onend = () => options?.onDone?.();
      utterance.onerror = () => options?.onError?.();

      synth.speak(utterance);
    });
    return;
  }

  Speech.stop();
  void pickBestNativeVoice(locale).then((voiceId) => {
    Speech.speak(clean, {
      language: locale,
      voice: voiceId,
      rate,
      onStart: options?.onStart,
      onDone: options?.onDone,
      onStopped: options?.onDone,
      onError: () => options?.onError?.(),
    });
  });
}

export function useSpeech() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const stop = useCallback(() => {
    activeIdRef.current = null;
    setSpeakingId(null);
    stopSpeaking();
  }, []);

  const speak = useCallback(
    (id: string, text: string, langCode: string, rate = 1.0, langName?: string) => {
      if (activeIdRef.current === id) {
        stop();
        return;
      }
      activeIdRef.current = id;
      setSpeakingId(id);

      speakText(text, langCode, {
        rate,
        langName,
        onDone: () => {
          if (activeIdRef.current === id) {
            activeIdRef.current = null;
            setSpeakingId(null);
          }
        },
        onError: () => {
          if (activeIdRef.current === id) {
            activeIdRef.current = null;
            setSpeakingId(null);
          }
        },
      });
    },
    [stop],
  );

  return { speakingId, speak, stop };
}
