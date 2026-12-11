import {
  computeGoalProgress,
  type YearlyAntiGoalRecord,
  type YearlyCheckinRecord,
  type YearlyGoalRecord,
} from '@/features/goals/types';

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
] as const;

export function buildCoachVerdict(params: {
  year: number;
  elapsedPercent: number;
  goals: YearlyGoalRecord[];
  antiGoals: YearlyAntiGoalRecord[];
  checkins: YearlyCheckinRecord[];
}): CoachVerdict {
  const { year, elapsedPercent, goals, antiGoals, checkins } = params;
  const nowYear = new Date().getFullYear();

  if (year > nowYear) {
    return {
      tone: 'prep',
      label: 'Подготовка',
      headline: pickByDay(PREP_LINES, year),
      detail:
        goals.length === 0
          ? 'Добавь 5–7 конкретных целей и 2–3 правила, чтобы войти в год с ясным планом.'
          : `В плане уже ${goals.length} целей — проверь, чтобы каждая была честной и измеримой.`,
    };
  }

  if (goals.length === 0) {
    return {
      tone: 'behind',
      label: 'Нет ориентиров',
      headline: 'Год уже идёт, а целей нет. Без конкретных цифр время просто растворится.',
      detail: 'Поставь хотя бы 3 измеримые цели прямо сейчас.',
    };
  }

  const scored = goals.map((g) => ({ goal: g, pct: computeGoalProgress(g) }));
  const avgPct = Math.round(scored.reduce((s, x) => s + x.pct, 0) / scored.length);
  const delta = avgPct - elapsedPercent;

  // Find the weakest goal to call it out directly
  const weakest = [...scored].sort((a, b) => a.pct - b.pct)[0];
  const recentBadWeeks = checkins.slice(0, 2).filter((c) => c.rating <= 2).length;
  const recentSlip = antiGoals.some((a) => a.slipCount > 0 && a.cleanDays === 0);

  if (year < nowYear) {
    return {
      tone: avgPct >= 75 ? 'ahead' : 'steady',
      label: `Итог ${year}`,
      headline:
        avgPct >= 75
          ? `Сильный год (${avgPct}%). Забери этот стандарт в следующий.`
          : `Год закрыт на ${avgPct}%. Сделай честный вывод и не повторяй старые ошибки.`,
      detail: `Выполнено в среднем ${avgPct}% по ${goals.length} целям.`,
    };
  }

  if (delta <= -18 || (recentBadWeeks >= 2 && delta < 0)) {
    return {
      tone: 'critical',
      label: 'Включайся',
      headline: pickByDay(CRITICAL_LINES),
      detail: weakest
        ? `Сильнее всего проседает «${weakest.goal.title}» (${weakest.pct}% при ${elapsedPercent}% года).`
        : `Отставание от времени года: ${Math.abs(delta)}%.`,
    };
  }

  if (delta <= -6 || recentSlip) {
    return {
      tone: 'behind',
      label: recentSlip ? 'После срыва' : 'Подтяни темп',
      headline: pickByDay(BEHIND_LINES),
      detail: weakest
        ? `Точка фокуса сегодня: «${weakest.goal.title}» (${weakest.pct}%).`
        : `Твои цели на ${Math.abs(delta)}% позади времени года.`,
    };
  }

  if (delta >= 5) {
    return {
      tone: 'ahead',
      label: `Запас +${delta}%`,
      headline: pickByDay(AHEAD_LINES),
      detail:
        weakest && weakest.pct < elapsedPercent
          ? `В целом идёшь сильно (${avgPct}%), но не забывай про «${weakest.goal.title}» (${weakest.pct}%).`
          : `Средний прогресс ${avgPct}% против ${elapsedPercent}% года. Держи систему.`,
    };
  }

  return {
    tone: 'steady',
    label: 'В графике',
    headline: pickByDay(STEADY_LINES),
    detail: weakest
      ? `Если хочешь вырваться вперёд, нажми на «${weakest.goal.title}» (${weakest.pct}%).`
      : `Прогресс ${avgPct}% против ${elapsedPercent}% года.`,
  };
}
