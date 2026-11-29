export const DEFAULT_OPENAI_MODEL = 'gpt-6-luna';

const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';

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
