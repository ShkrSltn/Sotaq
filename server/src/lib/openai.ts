export const DEFAULT_OPENAI_MODEL = 'gpt-6-luna';

const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech';

const TTS_LANG_NAMES: Record<string, string> = {
  en: 'English',
  de: 'German',
  es: 'Spanish',
  fr: 'French',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  uk: 'Ukrainian',
  pl: 'Polish',
  tr: 'Turkish',
  nl: 'Dutch',
  cs: 'Czech',
  sv: 'Swedish',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Mandarin Chinese',
  ar: 'Arabic',
  el: 'Greek',
  he: 'Hebrew',
  hi: 'Hindi',
  vi: 'Vietnamese',
  th: 'Thai',
};

export class OpenAiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'OpenAiRequestError';
    this.status = status;
  }
}

type ChatJsonOptions = {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  maxCompletionTokens?: number;
};

export async function callOpenAiJson<T>(options: ChatJsonOptions): Promise<T> {
  const model = options.model.trim() || DEFAULT_OPENAI_MODEL;

  let response: Response;
  try {
    response = await fetch(OPENAI_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userPrompt },
        ],
        max_completion_tokens: options.maxCompletionTokens ?? 1200,
      }),
      signal: AbortSignal.timeout(35_000),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    throw new OpenAiRequestError(
      isTimeout
        ? 'Превышено время ожидания ответа от OpenAI. Попробуйте ещё раз.'
        : 'Не удалось связаться с сервером OpenAI.',
      504,
    );
  }

  const rawText = await response.text();
  let parsed: {
    choices?: { message?: { content?: string | null } }[];
    error?: { message?: string; code?: string };
  } | null = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new OpenAiRequestError(
        'Неверный OpenAI API-ключ. Проверьте ключ в Настройках.',
        401,
      );
    }
    if (response.status === 429) {
      throw new OpenAiRequestError(
        'Превышен лимит запросов или закончился баланс OpenAI.',
        429,
      );
    }
    if (response.status === 404) {
      throw new OpenAiRequestError(
        `Модель «${model}» недоступна для этого API-ключа OpenAI.`,
        400,
      );
    }
    const providerMsg = parsed?.error?.message;
    throw new OpenAiRequestError(
      providerMsg ? `Ошибка OpenAI: ${providerMsg}` : `Ошибка OpenAI (${response.status}).`,
      502,
    );
  }

  const content = parsed?.choices?.[0]?.message?.content;
  if (!content) {
    throw new OpenAiRequestError('OpenAI вернул пустой ответ.', 502);
  }

  try {
    return JSON.parse(content) as T;
  } catch {
    throw new OpenAiRequestError('Не удалось разобрать JSON-ответ от модели.', 502);
  }
}

type SpeechOptions = {
  apiKey: string;
  text: string;
  langCode: string;
  speed?: number;
};

export async function callOpenAiSpeech(options: SpeechOptions): Promise<ArrayBuffer> {
  const shortLang = options.langCode.trim().toLowerCase().replace('_', '-').split('-')[0] || 'en';
  const languageName = TTS_LANG_NAMES[shortLang] ?? shortLang;
  const speed = Math.min(1.5, Math.max(0.5, options.speed ?? 1.0));

  async function requestModel(model: string, withInstructions: boolean): Promise<Response> {
    const payload: Record<string, unknown> = {
      model,
      voice: 'coral',
      input: options.text,
      response_format: 'mp3',
      speed,
    };
    if (withInstructions) {
      payload.instructions = `Speak strictly in ${languageName} with clear, natural native ${languageName} pronunciation. Do not translate or add any extra words.`;
    }
    return fetch(OPENAI_SPEECH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${options.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });
  }

  let response: Response;
  try {
    response = await requestModel('gpt-4o-mini-tts', true);
    if (response.status === 404 || response.status === 400) {
      response = await requestModel('tts-1', false);
    }
  } catch {
    throw new OpenAiRequestError('Не удалось связаться с сервером OpenAI TTS.', 504);
  }

  if (!response.ok) {
    throw new OpenAiRequestError(`Ошибка OpenAI TTS (${response.status}).`, response.status === 401 ? 401 : 502);
  }

  return response.arrayBuffer();
}
