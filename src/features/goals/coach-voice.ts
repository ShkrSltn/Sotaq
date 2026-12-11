import {
  computeGoalProgress,
  type YearlyAntiGoalRecord,
  type YearlyCheckinRecord,
  type YearlyGoalRecord,
} from '@/features/goals/types';
import { t } from '@/i18n';

export type CoachTone = 'ahead' | 'steady' | 'behind' | 'critical' | 'prep';

export type CoachVerdict = {
  tone: CoachTone;
  label: string;
  headline: string;
  detail: string;
};

function pickByDay<T>(items: readonly T[], seedOffset = 0): T {
  const now = new Date();
  const daySeed = now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate() + seedOffset;
  return items[Math.abs(daySeed) % items.length];
}

const PREP_LINES = [
  'Год ещё не начался. Всё, что ты выстроишь в системе сейчас, даст тебе фору с первого дня.',
  'У тебя есть редкое преимущество — время до старта. Настрой цели честно, без красивой воды.',
  'Не жди 1 января, чтобы стать другим. Начни держать ритм уже сегодня.',
] as const;

const AHEAD_LINES = [
  'Идёшь с запасом. Не путай хороший разгон с финишем — запас сгорает за неделю лени.',
  'Хороший темп. Не расслабляйся — именно в момент, когда кажется «я красавчик», большинство сдувается.',
  'Ты быстрее часов. Уважение за дисциплину, но держи хватку — год длинный.',
  'Сейчас ты впереди графика. Закрепи это рутиной, а не эйфорией.',
] as const;

const STEADY_LINES = [
  'Идёшь вровень со временем. Стабильно, но без запаса — один слабый месяц сразу откинет назад.',
  'Ритм держится. Добавь чуть больше давления на главную цель, чтобы выйти вперёд.',
  'Ты в графике. Не снижай планку: нормальный темп — это база, а не потолок.',
] as const;

const BEHIND_LINES = [
  'Время уходит быстрее, чем ты действуешь. Хватит торговаться с собой — вернись в ритм сегодня.',
  'Ты начинаешь отставать. Не драматизируй и не пропадай, просто сделай шаг по самой просевшей цели прямо сейчас.',
  'График проседает. Убери лишний шум и соцсети на один вечер — и ты снова в игре.',
  'Пока ты откладываешь «на понедельник», год просто проходит мимо. Соберись и закрой хотя бы +1 сегодня.',
] as const;

const CRITICAL_LINES = [
  'Жёсткая правда: год утекает, а прогресс почти стоит. Либо ты включаешься сегодня, либо в декабре снова будешь жалеть.',
  'Хватит ждать мотивацию — её не будет. Встань, убери телефон и сделай минимальный шаг прямо сейчас.',
  'Разрыв уже серьёзный, но год ещё не проигран. Перестань скроллить чужую жизнь и верни контроль над своей.',
] as const;

export const SLIP_TOASTS = [
  'Срыв зафиксирован. Не ной и не уходи в загул — просто вернись в строй прямо сейчас.',
  'Обнулил — и хорошо, что честно. Главное правило: никогда не срывайся два дня подряд.',
  'Серия сброшена, но рекорд остался. Вставай и начинай новую с нуля.',
] as const;

export const STEP_TOASTS = [
  '+1 в копилку. Дисциплина — это то, что ты делаешь, когда не хочется.',
  'Зафиксировано. Не празднуй раньше времени — завтра снова в строй.',
  'Шаг сделан. Именно из таких дней и складывается сильный год.',
  'Отмечено. Это не подвиг, это твоя новая норма.',
  'Есть +1. Хорошо, теперь не слей остаток дня.',
  'Сделано. Один шаг ничего не решает — решает серия таких шагов.',
  'Засчитано. Не залипай на этом успехе — иди дальше.',
  'Принято. Радоваться будешь в декабре, пока просто держи темп.',
  'Плюс один. Слабые останавливаются после первой галочки, ты — нет.',
  'Чётко. Но завтра с утра счётчик воли снова на нуле.',
  'Есть движение. Не путай один хороший день с пройденной дистанцией.',
  'Работа сделана. Без фанфар — просто ещё один кирпич в фундамент.',
  'Записано. Эйфория ворует фокус, оставайся холодным.',
  'Хороший шаг. Главное — повторить его, когда снова станет лень.',
  'В деле. Настоящий прогресс всегда выглядит скучно и ровно.',
  'Сделал — молодец. Теперь забудь и готовь следующий шаг.',
  'Плюс один в ритм. Не отдавай этот запас одному слабому вечеру.',
  'Отметка стоит. Уважение за действие, но финиш ещё далеко.',
  'Закрыто. Дисциплина не просит аплодисментов.',
  'Шаг засчитан. Чем тише ты это делаешь, тем прочнее привычка.',
  'Есть контакт. Не сбавляй обороты только потому, что сегодня вышло.',
  'Нормальный рабочий шаг. Держи планку, а не ищи похвалу.',
  'Пошло в зачёт. Один день — случайность, десять подряд — характер.',
  'Сделано вовремя. Не позволяй мозгу выписать себе за это выходной.',
  'Ещё один шаг позади. Год длинный, береги темп.',
  'Зафиксировал. Сегодня ты не предал свой план — повтори завтра.',
  'Ровно. Без пафоса, без откатов — просто делай своё.',
  'Галочка есть. Но результат приносит только то, что ты делаешь стабильно.',
  'Двинулся вперёд. Не оборачивайся и не расслабляй хватку.',
  'Плюс один. Ты стал чуть ближе к тому, кем хочешь быть в конце года.',
] as const;

let lastStepToastIdx = -1;
export function pickStepToast(): string {
  let idx = Math.floor(Math.random() * STEP_TOASTS.length);
  if (idx === lastStepToastIdx) {
    idx = (idx + 1) % STEP_TOASTS.length;
  }
  lastStepToastIdx = idx;
  return STEP_TOASTS[idx];
}

let lastSlipToastIdx = -1;
export function pickSlipToast(): string {
  let idx = Math.floor(Math.random() * SLIP_TOASTS.length);
  if (idx === lastSlipToastIdx) {
    idx = (idx + 1) % SLIP_TOASTS.length;
  }
  lastSlipToastIdx = idx;
  return SLIP_TOASTS[idx];
}

export function buildCoachVerdict(params: {
  year: number;
  elapsedPercent: number;
  goals: YearlyGoalRecord[];
  antiGoals: YearlyAntiGoalRecord[];
  checkins: YearlyCheckinRecord[];
  simulatedYear?: number;
}): CoachVerdict {
  const { year, elapsedPercent, goals, antiGoals, checkins, simulatedYear } = params;
  const nowYear = simulatedYear ?? new Date().getFullYear();

  if (year > nowYear) {
    return {
      tone: 'prep',
      label: t('Подготовка'),
      headline: t(pickByDay(PREP_LINES, year)),
      detail: '',
    };
  }

  if (goals.length === 0) {
    return {
      tone: 'behind',
      label: t('Нет ориентиров'),
      headline: t('Год уже идёт, а целей нет. Без конкретных цифр время просто растворится.'),
      detail: '',
    };
  }

  const scored = goals.map((g) => ({ goal: g, pct: computeGoalProgress(g) }));
  const avgPct = Math.round(scored.reduce((s, x) => s + x.pct, 0) / scored.length);
  const delta = avgPct - elapsedPercent;

  const recentBadWeeks = checkins.slice(0, 2).filter((c) => c.rating <= 2).length;
  const recentSlip = antiGoals.some((a) => a.slipCount > 0 && a.cleanDays === 0);

  if (year < nowYear) {
    return {
      tone: avgPct >= 75 ? 'ahead' : 'steady',
      label: t('Итог {year}', { year }),
      headline:
        avgPct >= 75
          ? t('Сильный год ({pct}%). Забери этот стандарт в следующий.', { pct: avgPct })
          : t('Год закрыт на {pct}%. Сделай честный вывод и не повторяй старые ошибки.', {
              pct: avgPct,
            }),
      detail: '',
    };
  }

  if (delta <= -18 || (recentBadWeeks >= 2 && delta < 0)) {
    return {
      tone: 'critical',
      label: t('Включайся'),
      headline: t(pickByDay(CRITICAL_LINES)),
      detail: '',
    };
  }

  if (delta <= -6 || recentSlip) {
    return {
      tone: 'behind',
      label: recentSlip ? t('После срыва') : t('Подтяни темп'),
      headline: t(pickByDay(BEHIND_LINES)),
      detail: '',
    };
  }

  if (delta >= 5) {
    return {
      tone: 'ahead',
      label: t('Запас +{delta}%', { delta }),
      headline: t(pickByDay(AHEAD_LINES)),
      detail: '',
    };
  }

  return {
    tone: 'steady',
    label: t('В графике'),
    headline: t(pickByDay(STEADY_LINES)),
    detail: '',
  };
}
