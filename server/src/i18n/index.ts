import type { Context } from 'hono';

export const APP_LOCALES = ['ru', 'en'] as const;
export type AppLocale = (typeof APP_LOCALES)[number];

const EN: Record<string, string> = {
  'Требуется авторизация': 'Sign-in required',
  'Недействительный или истёкший токен': 'Invalid or expired token',
  'Сессия завершена, войдите заново': 'Session ended. Sign in again',
  'Сессия истекла, войдите заново': 'Session expired. Sign in again',
  'Аккаунт не найден или отключён': 'Account not found or disabled',
  'Аккаунт отключён администратором': 'Account disabled by an administrator',
  'Аккаунт недоступен': 'Account unavailable',
  'Доступ только для администратора': 'Administrators only',
  'Доступ к этому разделу отключён администратором': 'An administrator turned this section off',
  'Неверный логин или пароль': 'Wrong username or password',
  'Пользователь не найден': 'User not found',
  'Пользователь с таким логином уже существует': 'That username is already taken',
  'Этот логин уже занят': 'That username is already taken',
  'Текущий пароль указан неверно': 'Current password is wrong',
  'Нельзя отключить собственный аккаунт': 'You cannot disable your own account',
  'Нельзя снять роль администратора с самого себя': 'You cannot remove your own admin role',
  'Нельзя удалить собственный аккаунт': 'You cannot delete your own account',
  'Внутренняя ошибка сервера': 'Internal server error',
  'Слишком большой размер запроса (максимум 2 МБ)': 'Request is too large (2 MB maximum)',
  'Слишком много попыток. Попробуйте снова через {minutes} мин.':
    'Too many attempts. Try again in {minutes} min.',
  'Язык не найден': 'Language not found',
  'Слово не найдено': 'Word not found',
  'Нет доступа': 'Not allowed',
  'Предложение не найдено': 'Sentence not found',
  'Родительская страница не найдена': 'Parent page not found',
  'Страница не найдена': 'Page not found',
  'Этот файл не похож на изображение': 'This file does not look like an image',
  'Страница изменена на другом устройстве': 'The page was changed on another device',
  'Нельзя перенести страницу внутрь неё самой': 'A page cannot be moved inside itself',
  'Целевая страница не найдена': 'Target page not found',
  'Связанная страница не найдена': 'Linked page not found',
  'Список не найден': 'List not found',
  'Задача не найдена': 'Task not found',
  'Доска не найдена': 'Board not found',
  'Цвет не найден': 'Color not found',
  'Цвет доски не найден': 'Board color not found',
  'Колонка не найдена': 'Column not found',
  'Карточка не найдена': 'Card not found',
  'Целевая колонка не найдена': 'Target column not found',
  'Подзадача не найдена': 'Subtask not found',
  'Привычка не найдена': 'Habit not found',
  'Регистрация закрыта': 'Registration is closed',
  'Регистрация временно недоступна (не настроен код приглашения)':
    'Registration is unavailable (invite code is not configured)',
  'Неверный код приглашения': 'Wrong invite code',
  'Укажите имя': 'Enter a name',
  'Логин должен быть от 3 до 32 символов': 'Username must be 3 to 32 characters',
  'Логин может содержать только латиницу, цифры и _ . -':
    'Username can only use letters, digits, and _ . -',
  'Пароль должен быть не короче 8 символов': 'Password must be at least 8 characters',
  'Пароль слишком длинный': 'Password is too long',
  'Слишком много попыток регистрации. Попробуйте позже.':
    'Too many registration attempts. Try again later.',
  'Бэклог': 'Backlog',
  'В работе': 'In progress',
  'Готово': 'Done',
  'Основная': 'Main',
  'Личное': 'Personal',
  'Копия': 'Copy',
  '{title} (копия)': '{title} (copy)',
  'Добро пожаловать в Заметки': 'Welcome to Notes',
  'Добро пожаловать в Тетрадь': 'Welcome to your Notebook',
  'Пишите мысли, конспекты и планы. Нажмите / чтобы вставить блок.':
    'Write thoughts, notes, and plans. Press / to insert a block.',
  'Пишите мысли, конспекты и планы. Наберите / чтобы вставить блок.':
    'Write thoughts, notes, and plans. Type / to insert a block.',
  'Английский': 'English',
  'Проект 1': 'Project 1',
  'Проект 2': 'Project 2',
  'Проект 3': 'Project 3',
  'Другое': 'Other',
  'Задачи': 'Tasks',
  'Задачи · {name}': 'Tasks · {name}',
  'Доска': 'Board',
  '{board} · {column}': '{board} · {column}',
  'Слишком много AI-запросов для карты пути. Подождите немного.':
    'Too many roadmap AI requests. Wait a moment.',
  'Дорожная карта не найдена': 'Roadmap not found',
  'Узел не найден': 'Node not found',
  'Нельзя сделать узел родителем самого себя': 'A node cannot be its own parent',
  'Нельзя перенести узел в собственного потомка': 'A node cannot be moved into its own descendant',
  'ИИ-помощник отключён для этой карты': 'The AI helper is off for this roadmap',
  'Добавьте OpenAI API-ключ в Настройках.': 'Add an OpenAI API key in Settings.',
  'Не удалось сгенерировать дорожную карту.': 'Could not generate the roadmap.',
  'Не удалось получить подсказки от ИИ.': 'Could not get suggestions from the AI.',
  'Кинозал не найден или уже закрыт': 'Cinema room not found or closed',
  'Неверная ссылка-приглашение в кинозал': 'Invalid cinema invite link',
  'Для входа гостем нужна актуальная ссылка-приглашение': 'A valid invite link is required for guest access',
  'Введите ваше имя для входа в кинозал': 'Enter your name to join the cinema room',
  'Кинозал не найден': 'Cinema room not found',
};

export function resolveLocale(header: string | undefined): AppLocale {
  const raw = (header ?? '').toLowerCase();
  if (raw.startsWith('en')) return 'en';
  return 'ru';
}

export function normalizeLocale(value: string | null | undefined): AppLocale {
  if (value === 'en' || value === 'ru') return value;
  return 'ru';
}

const STORED_DEFAULTS = new Set([
  'Основная',
  'Бэклог',
  'В работе',
  'Готово',
  'Проект 1',
  'Проект 2',
  'Проект 3',
  'Другое',
  'Личное',
  'Добро пожаловать в Заметки',
  'Добро пожаловать в Тетрадь',
  'Пишите мысли, конспекты и планы. Наберите / чтобы вставить блок.',
  'Копия',
  'Английский',
  'Немецкий',
  'Испанский',
  'Французский',
  'Японский',
  'Корейский',
  'Польский',
  'Итальянский',
]);

export function tStored(locale: AppLocale, value: string): string {
  const trimmed = value.trim();
  if (!STORED_DEFAULTS.has(trimmed)) {
    return value;
  }
  return t(locale, trimmed);
}

export function t(
  locale: AppLocale,
  source: string,
  params?: Record<string, string | number>,
): string {
  const catalog = locale === 'en' ? EN : null;
  let text = catalog?.[source] ?? source;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      text = text.replaceAll(`{${key}}`, String(value));
    }
  }
  return text;
}

export function apiError(
  c: Context,
  source: string,
  status: 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500 | 502 | 503,
  params?: Record<string, string | number>,
) {
  const locale = resolveLocale(c.req.header('accept-language'));
  return c.json({ error: t(locale, source, params) }, status);
}
