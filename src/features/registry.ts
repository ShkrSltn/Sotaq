import type { Href } from 'expo-router';

import type { IconName } from '@/components/app-icon';

export type FeatureKey =
  | 'home'
  | 'calendar'
  | 'kanban'
  | 'todos'
  | 'habits'
  | 'focus'
  | 'notes'
  | 'language'
  | 'roadmap'
  | 'goals'
  | 'cinema'
  | 'admin';

export type FeatureStatus = 'active' | 'planned';

export type FeatureDefinition = {
  key: FeatureKey;
  title: string;
  shortTitle: string;
  description: string;
  icon: IconName;
  route: Href | null;
  status: FeatureStatus;
  stageLabel?: string;
  adminOnly?: boolean;
  defaultUserEnabled: boolean;
  showInMobileBar?: boolean;
};

export const FEATURES: readonly FeatureDefinition[] = [
  {
    key: 'home',
    title: 'Главная',
    shortTitle: 'Главная',
    description: 'Обзор дня, привычки и быстрый доступ к модулям',
    icon: 'home',
    route: '/',
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'calendar',
    title: 'Календарь',
    shortTitle: 'План',
    description: 'Недельный и месячный план задач и карточек с дедлайнами',
    icon: 'calendarDays',
    route: '/calendar' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'todos',
    title: 'Быстрые заметки',
    shortTitle: 'Заметки',
    description: 'Стикеры, быстрые мысли, пины и папки',
    icon: 'bookmark',
    route: '/todos',
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'kanban',
    title: 'Доска',
    shortTitle: 'Доска',
    description: 'Канбан для задач и проектов',
    icon: 'kanban',
    route: '/board',
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'habits',
    title: 'Привычки',
    shortTitle: 'Привычки',
    description: 'Минималистичный трекер привычек по дням и серии',
    icon: 'flame',
    route: '/habits' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'focus',
    title: 'Фокус',
    shortTitle: 'Фокус',
    description: 'Помодоро-таймер, графики концентрации и индекс дисциплины',
    icon: 'timer',
    route: '/focus' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'notes',
    title: 'Документы',
    shortTitle: 'Документы',
    description: 'База знаний и блочный редактор страниц',
    icon: 'notes',
    route: '/notes' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'language',
    title: 'Языки',
    shortTitle: 'Языки',
    description: 'Словарь, озвучка, флеш-карточки и разбор предложений',
    icon: 'language',
    route: '/language' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'roadmap',
    title: 'Карта пути',
    shortTitle: 'Путь',
    description: 'Динамическое дерево целей, веток, шагов и вех',
    icon: 'compass',
    route: '/roadmap' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'goals',
    title: 'Планы года',
    shortTitle: 'Планы',
    description: 'Глобальные цели года, правила без срыва и недельные итоги',
    icon: 'target',
    route: '/goals' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'cinema',
    title: 'Кинозал',
    shortTitle: 'Кинозал',
    description: 'Совместный просмотр фильмов, демонстрация экрана, голос и видео',
    icon: 'cinema',
    route: '/cinema' as Href,
    status: 'active',
    defaultUserEnabled: true,
    showInMobileBar: true,
  },
  {
    key: 'admin',
    title: 'Админ-панель',
    shortTitle: 'Админ',
    description: 'Пользователи, роли и доступ к фичам',
    icon: 'admin',
    route: '/admin' as Href,
    status: 'active',
    adminOnly: true,
    defaultUserEnabled: false,
    showInMobileBar: true,
  },
] as const;

export function getActiveFeatures(): FeatureDefinition[] {
  return FEATURES.filter((feature) => feature.status === 'active' && feature.route !== null);
}

export function getPlannedFeatures(): FeatureDefinition[] {
  return FEATURES.filter((feature) => feature.status === 'planned');
}

export function findFeatureByPathname(pathname: string): FeatureDefinition | undefined {
  return FEATURES.find((feature) => {
    if (!feature.route || typeof feature.route !== 'string') {
      return false;
    }
    if (feature.route === '/') {
      return pathname === '/';
    }
    return pathname === feature.route || pathname.startsWith(`${feature.route}/`);
  });
}
