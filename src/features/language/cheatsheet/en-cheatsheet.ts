import type { CheatSheetTopic } from '@/features/language/cheatsheet/types';

export const EN_CHEATSHEET: readonly CheatSheetTopic[] = [
  // ============================================================================
  // A1 — ФУНДАМЕНТ (8 тем)
  // ============================================================================
  {
    id: 'en_01_svo_to_be',
    level: 'A1',
    order: 1,
    title: 'Порядок слов (SVO) и глагол to be',
    summary: 'Subject → Verb → Object → Place → Time + am/is/are',
    formula: '[Кто] + [Глагол] + [Кого/Что] + [Как] + [Где] + [Когда]',
    explanation:
      'В английском жёсткий прямой порядок слов: нельзя произвольно менять местами подлежащее и объект. Глагол «to be» (am / is / are) обязателен, если нет другого глагола («I am ready», «It is cold»).',
    table: {
      headers: ['Лицо', 'Утверждение', 'Отрицание', 'Вопрос'],
      rows: [
        ['I', 'I am (I’m)', 'I’m not', 'Am I...?'],
        ['he / she / it', 'He is (He’s)', 'He isn’t', 'Is he...?'],
        ['you / we / they', 'They are (They’re)', 'They aren’t', 'Are they...?'],
      ],
    },
    examples: [
      { text: 'I work calmly at home every morning.', translation: 'Я спокойно работаю дома каждое утро (Как → Где → Когда).' },
      { text: 'It is really quiet here.', translation: 'Здесь очень тихо (формальное It).' },
    ],
    pitfalls: [
      'Место почти всегда идёт ПЕРЕД временем: «at home yesterday» (не «yesterday at home»).',
    ],
  },
  {
    id: 'en_02_pronouns',
    level: 'A1',
    order: 2,
    title: 'Полная таблица местоимений',
    summary: 'Личные, объектные, притяжательные (зависимые и самостоятельные) и возвратные',
    formula: 'my book (перед сущ.) vs This book is mine (самостоятельно, без сущ.)',
    explanation:
      'Возвратные местоимения (-self / -selves) используются, когда действие направлено на самого себя («I taught myself») или для усиления «сам» («I did it myself»).',
    table: {
      headers: ['Кто (Subj)', 'Кого/Кому (Obj)', 'Чей (+ сущ.)', 'Чей (сам)', 'Себя (-self)'],
      rows: [
        ['I', 'me', 'my', 'mine', 'myself'],
        ['you', 'you', 'your', 'yours', 'yourself / yourselves'],
        ['he', 'him', 'his', 'his', 'himself'],
        ['she', 'her', 'her', 'hers', 'herself'],
        ['it', 'it', 'its', '—', 'itself'],
        ['we', 'us', 'our', 'ours', 'ourselves'],
        ['they', 'them', 'their', 'theirs', 'themselves'],
      ],
    },
    examples: [
      { text: 'That laptop isn’t mine, it’s hers.', translation: 'Этот ноутбук не мой, он её.' },
      { text: 'I fixed the issue myself.', translation: 'Я сам починил эту проблему.' },
    ],
    pitfalls: [
      'Не путайте «its» (его/её — притяжательное, БЕЗ апострофа) и «it’s» (= it is / it has).',
    ],
  },
  {
    id: 'en_03_present_simple',
    level: 'A1',
    order: 3,
    title: 'Present Simple: привычки, факты, do/does',
    summary: 'Регулярные действия, расписание, -s/-es для 3-го лица и наречия частотности',
    formula: 'He/She/It + V-s  |  Do/Does + Subj + V1  |  don’t / doesn’t + V1',
    explanation:
      'Наречия частотности (always, usually, often, sometimes, rarely, never) стоят ПЕРЕД обычным глаголом («I always wake up early»), но ПОСЛЕ глагола «to be» («He is always on time»).',
    examples: [
      { text: 'The train leaves at 8:15 every morning.', translation: 'Поезд отправляется в 8:15 каждое утро (расписание).' },
      { text: 'Does she speak German?', translation: 'Она говорит по-немецки? (does забирает -s).' },
    ],
    pitfalls: [
      'Никогда не ставьте -s к глаголу после does/doesn’t: «He doesn’t know» (не knows).',
    ],
  },
  {
    id: 'en_04_articles',
    level: 'A1',
    order: 4,
    title: 'Артикли: a / an / the / нулевой (Полная сводка)',
    summary: 'Все главные правила выбора артикля и частые исключения',
    formula: 'a/an = один любой (впервые, исчисл. ед.ч.)  |  the = конкретный / единственный  |  ∅ = вообще / мн.ч. / неисчисл.',
    explanation:
      'Выбор a/an зависит от ЗВУКА: an hour [aʊə], a university [juː-]. «The» обязателен с превосходной степенью (the best), порядковыми (the first), музыкальными инструментами (play the piano), реками/морями/горными цепями (the Alps) и странами с plural/Republic/Kingdom (the USA, the UK).',
    table: {
      headers: ['Артикль', 'Когда нужен', 'Примеры'],
      rows: [
        ['a / an', 'Впервые, 1 из многих, профессии', 'a designer, an idea, an hour'],
        ['the', 'Повторно, конкретный, уникальный, превосх. ст.', 'the sun, the best film, the room we booked'],
        ['∅ (нет)', 'Обобщения, языки, приёмы пищи, спорт, большинство стран/городов', 'Music helps me; in Germany; have breakfast; play tennis'],
      ],
    },
    examples: [
      { text: 'She is an engineer living in the Netherlands.', translation: 'Она инженер, живущая в Нидерландах.' },
    ],
    pitfalls: [
      'Устойчивые без артикля: at home, at work, go to bed, by car, on foot. С «the»: in the morning, at the cinema, on the radio.',
    ],
  },
  {
    id: 'en_05_quantifiers',
    level: 'A1',
    order: 5,
    title: 'Исчисляемые/неисчисляемые и квантификаторы',
    summary: 'some/any, much/many, a lot of, few/a few, little/a little',
    formula: 'Исчисляемые (books): many, (a) few  |  Неисчисляемые (time, advice): much, (a) little  |  Оба: a lot of, some, any',
    explanation:
      'Тонкая разница: **a few / a little** = «немного, но ХВАТИТ» (позитивно). **few / little** (без «a») = «мало, НЕ хватает» (негативно). «some» обычно в утверждениях и вежливых просьбах («Would you like some tea?»), «any» — в вопросах и отрицаниях (или в значении «любой»).',
    table: {
      headers: ['Слово', 'Исчисл. (Pl)', 'Неисчисл.', 'Оттенок'],
      rows: [
        ['a few / a little', 'a few friends', 'a little time', 'немного (достаточно)'],
        ['few / little', 'few friends', 'little time', 'мало (недостаточно)'],
        ['many / much', 'many tasks', 'much work', 'много (чаще в ? и -)'],
        ['a lot of / plenty of', 'a lot of ideas', 'a lot of water', 'много (универсально в +)'],
      ],
    },
    examples: [
      { text: 'We have a little time left, so don’t worry.', translation: 'У нас осталось немного времени, так что не переживай.' },
      { text: 'News travels fast, and this advice is really useful.', translation: 'Новости разносятся быстро, и этот совет очень полезен (оба неисчисл. → ед.ч.!).' },
    ],
    pitfalls: [
      'Всегда неисчисляемые в английском: advice, information, news, luggage, furniture, progress, research, work, money, hair.',
    ],
  },
  {
    id: 'en_06_present_continuous_stative',
    level: 'A1',
    order: 6,
    title: 'Present Continuous vs Simple и Stative Verbs',
    summary: 'am/is/are + V-ing для процесса и планов + список глаголов, не любящих -ing',
    formula: 'Сейчас / временно / твёрдый личный план → am/is/are + V-ing  |  Привычка / состояние → Simple',
    explanation:
      'Stative verbs (глаголы состояния): know, understand, believe, remember, want, need, prefer, love, hate, own, belong, seem, mean — обычно НЕ ставятся в Continuous. Исключения со сменой смысла: «I think» (считаю) vs «I’m thinking about...» (обдумываю); «I have a car» (владею) vs «I’m having dinner» (ужинаю).',
    examples: [
      { text: 'I’m flying to Berlin on Friday.', translation: 'Я лечу в Берлин в пятницу (билет куплен — личный план).' },
      { text: 'I’m thinking about learning a third language.', translation: 'Я подумываю выучить третий язык (процесс размышления).' },
    ],
  },
  {
    id: 'en_07_past_simple_there',
    level: 'A1',
    order: 7,
    title: 'Past Simple и конструкция There is / There are',
    summary: 'V-ed / V2, did/didn’t, was/were + как сказать «там есть / было»',
    formula: 'Past Simple: V2 / did + V1 / was-were  |  There is (ед.ч.) / There are (мн.ч.) / There was / There were',
    explanation:
      'Конструкция «There is / are» используется, когда вы впервые сообщаете, что где-то что-то находится («There is a good café nearby»). В Past Simple глагол «to be» (was/were) НЕ использует «did»!',
    examples: [
      { text: 'There weren’t many people at the cinema yesterday.', translation: 'Вчера в кинотеатре было немного людей.' },
      { text: 'When did you move to this city?', translation: 'Когда ты переехал в этот город?' },
    ],
  },
  {
    id: 'en_08_all_future_basics',
    level: 'A1',
    order: 8,
    title: 'Все 4 базовых способа сказать о будущем',
    summary: 'will vs be going to vs Present Continuous vs Present Simple',
    formula: 'Спонтанно/обещание → will · Намерение/признаки → going to · Договорённость → Continuous · Расписание → Simple',
    explanation:
      'Английский различает, НАСКОЛЬКО запланировано будущее событие.',
    table: {
      headers: ['Форма', 'Когда используется', 'Пример'],
      rows: [
        ['will + V1', 'Спонтанное решение, обещание, прогноз', 'I’ll text you later.'],
        ['be going to + V1', 'Заранее обдуманный план; очевидный прогноз', 'I’m going to learn German.'],
        ['Present Continuous', 'Твёрдая договорённость (дата/время/билет)', 'We’re meeting at 7pm.'],
        ['Present Simple', 'Официальное расписание (транспорт, кино)', 'The flight departs at 10:00.'],
      ],
    },
    examples: [
      { text: 'Hold on, I’ll grab my charger and we’re leaving in five minutes.', translation: 'Подожди, я схвачу зарядку (спонтанно), и мы выходим через 5 минут (план).' },
    ],
  },

  // ============================================================================
  // A2 — ПОВСЕДНЕВНАЯ ГРАММАТИКА (7 тем)
  // ============================================================================
  {
    id: 'en_09_present_perfect_vs_past',
    level: 'A2',
    order: 9,
    title: 'Present Perfect vs Past Simple',
    summary: 'Связь с настоящим (have/has + V3) против закрытого прошлого (V2)',
    formula: 'Present Perfect: have/has + V3 (ever, never, just, already, yet, recently, today)  |  Past Simple: yesterday, ago, last..., in 2022',
    explanation:
      'Present Perfect отвечает на вопрос «Что мы имеем К ЭТОМУ МОМЕНТУ?» (опыт за всю жизнь, свежая новость, результат сейчас). Как только указываете закрытое время в прошлом — строго Past Simple.',
    examples: [
      { text: 'I’ve been to Zurich twice. I went there last winter.', translation: 'Я был в Цюрихе дважды (опыт). Я ездил туда прошлой зимой (когда именно).' },
      { text: 'She hasn’t replied yet.', translation: 'Она ещё не ответила.' },
    ],
    pitfalls: [
      '«been to» = съездил и ВЕРНУЛСЯ («I’ve been to Italy»). «gone to» = уехал и ВСЁ ЕЩЁ ТАМ («He’s gone to the store»).',
    ],
  },
  {
    id: 'en_10_modals_present',
    level: 'A2',
    order: 10,
    title: 'Модальные глаголы настоящего времени',
    summary: 'can, could, may, might, must, have to, should, ought to, needn’t',
    formula: 'Модальный + V1 (без «to» и без «-s»!)  |  Исключения с «to»: have to, ought to, be able to',
    explanation:
      'Главный контраст: **mustn’t** = запрещено, **don’t have to / needn’t** = не обязательно. Для вежливых просьб: Could you / Would you / May I. Для вероятности: must (99%), might/may/could (50%), can’t (0%).',
    table: {
      headers: ['Модальный', 'Функция', 'Пример'],
      rows: [
        ['can / be able to', 'умение / возможность', 'I’ll be able to join tomorrow.'],
        ['must / have to', 'внутренний долг / внешнее правило', 'I have to wear a badge at work.'],
        ['mustn’t vs don’t have to', 'запрет vs необязательность', 'You don’t have to stay late.'],
        ['should / ought to', 'совет, рекомендация', 'You should try this shortcut.'],
        ['may / might / could', 'возможность (~50%)', 'It might rain later.'],
      ],
    },
    examples: [
      { text: 'You mustn’t share your password, and you don’t have to memorize it if you use a manager.', translation: 'Нельзя делиться паролем, но запоминать его необязательно, если пользуешься менеджером.' },
    ],
  },
  {
    id: 'en_11_past_continuous',
    level: 'A2',
    order: 11,
    title: 'Past Continuous: фон и параллельные действия',
    summary: 'was/were + V-ing + связки when / while',
    formula: 'Фон (was/were + V-ing) + when + короткое событие (Past Simple)',
    explanation:
      'Описывает процесс в конкретный момент прошлого («At 8pm I was coding»), фон для другого события или два параллельных процесса («While I was cooking, she was setting the table»).',
    examples: [
      { text: 'I was listening to a podcast when you called.', translation: 'Я слушал подкаст, когда ты позвонил.' },
    ],
  },
  {
    id: 'en_12_comparatives_adverbs',
    level: 'A2',
    order: 12,
    title: 'Сравнения, as...as, the...the и too/enough',
    summary: '-er/-est, more/most, исключения, двойное сравнение и порядок too/enough',
    formula: 'the + comp..., the + comp... (чем..., тем...)  |  too + прил.  |  прил. + enough  |  enough + сущ.',
    explanation:
      'Исключения: good – better – the best; bad – worse – the worst; far – farther/further – the farthest/furthest. Усилители: much / far / a lot / slightly / a bit + comparative.',
    examples: [
      { text: 'The more you practice, the easier it gets.', translation: 'Чем больше практикуешься, тем легче становится.' },
      { text: 'It’s fast enough, and we have enough space.', translation: 'Это достаточно быстро, и у нас достаточно места.' },
    ],
  },
  {
    id: 'en_13_prepositions',
    level: 'A2',
    order: 13,
    title: 'Полная таблица предлогов времени, места и движения',
    summary: 'in / on / at, by vs until, during vs for, across / through / along',
    formula: 'AT (точка) · ON (линия/поверхность/день) · IN (объём/месяц/год)',
    explanation:
      'Различайте **by** (не позже срока: «finish by Friday») и **until** (длится до момента: «work until 6pm»). **during** + существительное («during the film»), **for** + длительность («for two hours»).',
    table: {
      headers: ['Предлог', 'Время', 'Место / Движение'],
      rows: [
        ['at', 'at 7pm, at night, at the weekend', 'at home, at work, at the station'],
        ['on', 'on Monday, on May 5th, on my birthday', 'on the table, on the 2nd floor, on the bus'],
        ['in', 'in May, in 2026, in the morning, in 10 min', 'in Berlin, in the room, in the car'],
        ['by / until', 'by Friday (к сроку) / until Friday (вплоть до)', 'by the window (рядом)'],
        ['through / across', '—', 'through the tunnel (сквозь) / across the street (через)'],
      ],
    },
    examples: [
      { text: 'I’ll finish the report by Friday, so I’m working until 7pm today.', translation: 'Я закончу отчёт к пятнице, поэтому сегодня работаю до 7 вечера.' },
    ],
  },
  {
    id: 'en_14_cond_0_1',
    level: 'A2',
    order: 14,
    title: 'Условные предложения: Zero и First Conditional',
    summary: 'Общие законы (Zero) и реальные планы на будущее (First)',
    formula: 'Zero: If + Pres. Simple, Pres. Simple  |  First: If / Unless / As soon as + Pres. Simple, will/can/should + V1',
    explanation:
      'После всех союзов времени и условия (if, when, unless, as soon as, before, after, until, in case) вместо будущего времени используется Present Simple!',
    examples: [
      { text: 'Take an umbrella in case it rains.', translation: 'Возьми зонт на случай, если пойдёт дождь.' },
      { text: 'Unless we leave now, we’ll miss the bus.', translation: 'Если мы не выйдем сейчас, мы опоздаем на автобус.' },
    ],
  },
  {
    id: 'en_15_phrasal_verbs',
    level: 'A2',
    order: 15,
    title: 'Фразовые глаголы: структура и топ-25',
    summary: 'Разделяемые (turn it off) vs неразделяемые (look after him) и главные разговорные связки',
    formula: 'Разделяемый + местоимение → СТРОГО ВНУТРИ: «pick it up», «turn it down»!',
    explanation:
      'Фразовые глаголы делают английский естественным. Одни можно разделять объектом (give up, put off, figure out, pick up, turn on/off, look up), другие — нет (look after, run into, get over, look forward to, come across).',
    table: {
      headers: ['Фразовый глагол', 'Значение', 'Пример'],
      rows: [
        ['figure out', 'разобраться, понять', 'Let’s figure it out together.'],
        ['put off', 'откладывать', 'Don’t put off this task.'],
        ['carry on / keep on', 'продолжать', 'Carry on with your work.'],
        ['come across', 'случайно наткнуться', 'I came across a great article.'],
        ['get along (with)', 'ладить с кем-то', 'We get along really well.'],
        ['bring up', 'поднять тему; вырастить', 'Good point, glad you brought it up.'],
        ['end up', 'в итоге оказаться', 'We ended up staying all night.'],
      ],
    },
    examples: [
      { text: 'Turn the volume up a bit — I can barely hear it.', translation: 'Сделай громкость чуть побольше — я едва слышу.' },
    ],
  },

  // ============================================================================
  // B1 — СВОБОДНАЯ РЕЧЬ (7 тем)
  // ============================================================================
  {
    id: 'en_16_pres_perf_cont',
    level: 'B1',
    order: 16,
    title: 'Present Perfect Continuous vs Present Perfect Simple',
    summary: 'Длительность процесса (How long?) vs количество/результат (How many?)',
    formula: 'Процесс (How long?): have/has been + V-ing  |  Результат (How many/much?): have/has + V3',
    explanation:
      '«I’ve been reading this book for a week» (процесс, ещё читаю) vs «I’ve read 120 pages so far» (конкретный результат/цифра → Simple!).',
    examples: [
      { text: 'How long have you been studying German?', translation: 'Как давно ты учишь немецкий?' },
      { text: 'I’ve already learned fifty new words this week.', translation: 'Я уже выучил пятьдесят новых слов на этой неделе (результат → Simple).' },
    ],
  },
  {
    id: 'en_17_past_perfect',
    level: 'B1',
    order: 17,
    title: 'Past Perfect и Past Perfect Continuous',
    summary: 'Предпрошедшее время («сделал ещё ДО того момента в прошлом»)',
    formula: 'Past Perfect: had + V3  |  Past Perfect Continuous: had been + V-ing',
    explanation:
      'Показывает, что событие А случилось РАНЬШЕ события Б в прошлом («When I arrived, the film had already started»). Continuous подчёркивает, как долго длился процесс до той точки («I was tired because I had been driving for 6 hours»).',
    examples: [
      { text: 'By the time we got to the café, they had already closed.', translation: 'К тому времени как мы дошли до кафе, они уже закрылись.' },
      { text: 'She had been living in Berlin for three years before she moved.', translation: 'Она прожила в Берлине три года, прежде чем переехала.' },
    ],
  },
  {
    id: 'en_18_second_cond',
    level: 'B1',
    order: 18,
    title: 'Second Conditional (Воображаемое настоящее)',
    summary: 'If + Past Simple, would/could/might + V1',
    formula: 'If + V2 / were,  would / could / might + V1',
    explanation:
      'Описывает нереальные или маловероятные ситуации в настоящем и будущем, а также советы («If I were you, I would...»). В формальной речи с I/he/she/it предпочитают «were» вместо «was».',
    examples: [
      { text: 'If we lived closer, we would meet every weekend.', translation: 'Если бы мы жили ближе, мы бы виделись каждые выходные.' },
    ],
  },
  {
    id: 'en_19_passive_all',
    level: 'B1',
    order: 19,
    title: 'Полная сводная таблица Passive Voice',
    summary: 'be (в любом времени) + V3 — все 8 употребимых времён в одной таблице',
    formula: 'BE (нужное время) + V3 [+ by исполнитель / with инструмент]',
    explanation:
      'В английском пассив используется гораздо чаще, чем в русском (особенно в IT, деловой переписке и новостях).',
    table: {
      headers: ['Время', 'Формула Passive', 'Пример'],
      rows: [
        ['Present Simple', 'am / is / are + V3', 'The code is reviewed daily.'],
        ['Present Continuous', 'am / is / are being + V3', 'The app is being updated now.'],
        ['Past Simple', 'was / were + V3', 'The bug was fixed yesterday.'],
        ['Past Continuous', 'was / were being + V3', 'The server was being restarted.'],
        ['Present Perfect', 'has / have been + V3', 'The task has been completed.'],
        ['Past Perfect', 'had been + V3', 'It had been tested before release.'],
        ['Future Simple', 'will be + V3', 'It will be delivered tomorrow.'],
        ['Modals', 'can / must / should be + V3', 'This can be done easily.'],
      ],
    },
    examples: [
      { text: 'Your request is currently being processed.', translation: 'Ваш запрос сейчас обрабатывается.' },
    ],
  },
  {
    id: 'en_20_gerund_infinitive',
    level: 'B1',
    order: 20,
    title: 'Герундий (V-ing) vs Инфинитив (to + V) vs Голый инфинитив',
    summary: 'Точные списки глаголов + смена смысла (stop, remember, forget, try, regret)',
    formula: 'Предлоги → V-ing · Прилагательные / цель → to V · make / let / модальные → голый V1',
    explanation:
      'V-ing (герундий): enjoy, avoid, mind, finish, suggest, recommend, admit, deny, keep, consider, miss, imagine, look forward to, be worth. To + V: want, decide, hope, plan, expect, promise, offer, refuse, manage, afford, tend, pretend. Голый V1: let someone do, make someone do, had better do, would rather do.',
    table: {
      headers: ['Глагол', '+ V-ing', '+ to + V'],
      rows: [
        ['stop', 'прекратить действие (stop worrying)', 'остановиться ради чего-то (stop to rest)'],
        ['remember / forget', 'воспоминание о прошлом', 'не забыть выполнить задачу'],
        ['try', 'попробовать как эксперимент', 'постараться (приложить усилие)'],
        ['regret', 'сожалеть о сделанном в прошлом', 'с сожалением сообщить (формально)'],
      ],
    },
    examples: [
      { text: 'Try restarting the server — it might fix the issue.', translation: 'Попробуй перезапустить сервер (эксперимент → V-ing).' },
      { text: 'He made me laugh, and she let me choose the movie.', translation: 'Он рассмешил меня, а она позволила мне выбрать фильм (голый инфинитив).' },
    ],
  },
  {
    id: 'en_21_reported_speech',
    level: 'B1',
    order: 21,
    title: 'Косвенная речь (Reported Speech)',
    summary: 'Сдвиг времён назад (Backshift), say vs tell и прямой порядок в косвенных вопросах',
    formula: 'Present → Past · Past/Pres.Perf → Past Perf · will → would · can → could · Вопрос: if/wh- + Subj + Verb',
    explanation:
      'Если информация всё ещё актуальна прямо сейчас, сдвиг времён можно не делать. В косвенных вопросах (Could you tell me..., I wonder..., She asked...) порядок слов ВСЕГДА прямой, без do/does/did!',
    examples: [
      { text: 'Could you tell me what time the movie starts?', translation: 'Не подскажете, во сколько начинается фильм? (не «does the movie start»!).' },
      { text: 'He promised he would send the files the next day.', translation: 'Он пообещал, что пришлёт файлы на следующий день.' },
    ],
  },
  {
    id: 'en_22_relatives_used_to',
    level: 'B1',
    order: 22,
    title: 'Relative Clauses и used to / be used to / would',
    summary: 'Определяющие vs описательные придаточные (с запятыми) + привычки прошлого и настоящего',
    formula: 'Запятые есть (доп. инфо) → ТОЛЬКО who/which (не that!)  |  used to V1 (раньше) vs be/get used to V-ing (привык)',
    explanation:
      '«would + V1» тоже описывает повторяющиеся действия в прошлом («We would walk by the sea»), но НЕ работает с глаголами состояния (для состояний — только «used to»: «I used to live in Almaty»).',
    examples: [
      { text: 'My brother, who lives in Berlin, speaks fluent German.', translation: 'Мой брат, который живёт в Берлине, свободно говорит по-немецки (с запятыми → who).' },
      { text: 'It took a month, but I finally got used to working remotely.', translation: 'Это заняло месяц, но я наконец привык работать удалённо.' },
    ],
  },

  // ============================================================================
  // B2 — УВЕРЕННЫЙ УРОВЕНЬ (7 тем)
  // ============================================================================
  {
    id: 'en_23_third_mixed_cond',
    level: 'B2',
    order: 23,
    title: 'Third Conditional и Mixed Conditionals (Оба типа)',
    summary: 'Изменение прошлого + связь прошлого с настоящим',
    formula: '3rd: If had V3, would have V3  |  Mix 1 (прошлое→сейчас): If had V3, would V1  |  Mix 2 (сейчас→прошлое): If V2, would have V3',
    explanation:
      'Вся система условных предложений английского строится на 4 типах + 2 смешанных.',
    table: {
      headers: ['Тип', 'Формула', 'Пример'],
      rows: [
        ['0 (факт)', 'If Pres., Pres.', 'If you heat ice, it melts.'],
        ['1 (реально)', 'If Pres., will V1', 'If it rains, we’ll stay in.'],
        ['2 (сейчас нереально)', 'If Past, would V1', 'If I knew, I’d tell you.'],
        ['3 (прошлое нереально)', 'If had V3, would have V3', 'If I had known, I would have told you.'],
        ['Mixed (прошлое → сейчас)', 'If had V3, would V1', 'If I had slept well, I wouldn’t be tired now.'],
      ],
    },
    examples: [
      { text: 'If I weren’t afraid of heights, I would have tried skydiving last summer.', translation: 'Если бы я не боялся высоты (вообще), я бы прыгнул с парашютом прошлым летом (Mix 2).' },
    ],
  },
  {
    id: 'en_24_wish_rather_time',
    level: 'B2',
    order: 24,
    title: 'Сожаления и предпочтения: I wish, If only, would rather, It’s high time',
    summary: 'Все конструкции со сдвигом времени на шаг назад для выражения желаний и раздражения',
    formula: 'О настоящем: I wish + Past Simple  |  О прошлом: I wish + had V3  |  Раздражение: I wish + someone would V1',
    explanation:
      '«It’s (high) time + Past Simple» = «Уже давно пора...» («It’s high time we left»). «I’d rather + V1» (я бы предпочёл сам) vs «I’d rather + someone + Past Simple» (я бы предпочёл, чтобы ты...).',
    examples: [
      { text: 'I wish it would stop raining!', translation: 'Хоть бы дождь уже перестал! (раздражение → would).' },
      { text: 'I’d rather you didn’t tell anyone yet.', translation: 'Я бы предпочёл, чтобы ты пока никому не говорил.' },
    ],
  },
  {
    id: 'en_25_past_modals',
    level: 'B2',
    order: 25,
    title: 'Модальные глаголы в прошлом (must have / needn’t have)',
    summary: 'Догадки о прошлом, упрёки и разница needn’t have done vs didn’t need to do',
    formula: 'must / might / could / can’t / should / ought to + have + V3',
    explanation:
      'Тонкий нюанс B2: **didn’t need to do** = не было нужно (и обычно не сделал). **needn’t have done** = сделал, но зря (оказалось не нужно!).',
    examples: [
      { text: 'You needn’t have bought tickets — I already got them!', translation: 'Зря ты купил билеты — я их уже взял!' },
      { text: 'He might have missed the train.', translation: 'Возможно, он опоздал на поезд.' },
    ],
  },
  {
    id: 'en_26_all_12_tenses',
    level: 'B2',
    order: 26,
    title: 'Единая карта всех 12 времён английского',
    summary: 'Simple · Continuous · Perfect · Perfect Continuous в Past / Present / Future',
    formula: 'Future Continuous: will be V-ing · Future Perfect: will have V3 · Future Perf. Cont.: will have been V-ing',
    explanation:
      'Вся система времён английского — это просто матрица 3 времени × 4 аспекта (факт / процесс / результат к точке / длительность к точке).',
    table: {
      headers: ['Аспект', 'Past', 'Present', 'Future'],
      rows: [
        ['Simple (факт)', 'I worked (V2)', 'I work (V1/Vs)', 'I will work'],
        ['Continuous (процесс)', 'I was working', 'I am working', 'I will be working'],
        ['Perfect (результат к точке)', 'I had worked', 'I have worked', 'I will have worked'],
        ['Perf. Continuous (длительность)', 'I had been working', 'I have been working', 'I will have been working'],
      ],
    },
    examples: [
      { text: 'By December, I will have been studying German for a full year.', translation: 'К декабрю исполнится ровно год, как я учу немецкий (Future Perfect Continuous).' },
    ],
  },
  {
    id: 'en_27_discourse_markers',
    level: 'B2',
    order: 27,
    title: 'Продвинутые связки речи (Discourse Markers)',
    summary: 'although/even though vs despite/in spite of, whereas, however, moreover, therefore',
    formula: 'Although / Even though + [Subj + Verb]  |  Despite / In spite of + [Noun / V-ing / the fact that...]',
    explanation:
      'Связки структурируют вашу речь на уровне B2/C1: контраст (however, nevertheless, whereas, on the other hand), причина/следствие (therefore, consequently, due to, owing to), добавление (furthermore, moreover, besides).',
    examples: [
      { text: 'Despite the tight deadline, the launch went smoothly.', translation: 'Несмотря на сжатые сроки, запуск прошёл гладко.' },
      { text: 'The plan is ambitious; nevertheless, it’s totally achievable.', translation: 'План амбициозный; тем не менее, он вполне достижим.' },
    ],
  },
  {
    id: 'en_28_causative',
    level: 'B2',
    order: 28,
    title: 'Каузатив: have/get something done, make, let',
    summary: 'Как сказать, что вы поручили, организовали или заставили кого-то сделать действие',
    formula: 'have/get + вещь + V3  |  have + кто + V1  |  get + кто + to V1  |  make/let + кто + V1',
    explanation:
      '«get» звучит чуть разговорнее, чем «have». В пассиве с «make» возвращается «to»: «I was made to wait».',
    examples: [
      { text: 'I’m getting my car serviced tomorrow.', translation: 'Завтра я отдаю машину на техобслуживание.' },
      { text: 'I finally got him to watch that movie with me.', translation: 'Я наконец уговорил его посмотреть этот фильм со мной (get + someone + to V).' },
    ],
  },
  {
    id: 'en_29_participle_clauses',
    level: 'B2',
    order: 29,
    title: 'Причастные обороты (Participle Clauses)',
    summary: 'V-ing (актив), V3 (пассив) и Having + V3 (сначала сделав...) для лаконичной речи',
    formula: 'V-ing = одновременно/активно  |  V3 = пассивно  |  Having + V3 = завершив ДО главного действия',
    explanation:
      'Позволяют убирать лишние «because / when / who» и делать фразы компактными и выразительными. Подлежащее в обороте и в главном предложении должно совпадать!',
    examples: [
      { text: 'Having finished all his tasks, he went for a walk.', translation: 'Закончив все свои задачи, он пошёл прогуляться.' },
      { text: 'Built in 2026, the app runs on both web and mobile.', translation: 'Созданное в 2026 году, приложение работает и в вебе, и на телефоне.' },
    ],
  },

  // ============================================================================
  // C1 — ПРОДВИНУТЫЙ И СПРАВОЧНИК (5 тем)
  // ============================================================================
  {
    id: 'en_30_inversion',
    level: 'C1',
    order: 30,
    title: 'Инверсия для выразительности (Negative Inversion)',
    summary: 'Never have I..., Not only did..., No sooner...than, Hardly...when, Only after...',
    formula: '[Отрицательное/ограничительное слово в начале] + [Вспом. глагол] + [Подлежащее] + [Глагол]',
    explanation:
      'Вынос отрицательных наречий в начало фразы переворачивает порядок слов как в вопросе и создаёт мощный риторический акцент.',
    table: {
      headers: ['Начало фразы', 'Пример'],
      rows: [
        ['Never / Seldom / Rarely', 'Never have I seen such a view.'],
        ['Not only ... but also', 'Not only did he call, but he also sent notes.'],
        ['No sooner ... than', 'No sooner had we arrived than it started raining.'],
        ['Hardly / Scarcely ... when', 'Hardly had I sat down when the phone rang.'],
        ['Little did ...', 'Little did I know how fast I would improve.'],
        ['Only after / Only when', 'Only after trying it did I understand why.'],
      ],
    },
    examples: [
      { text: 'Under no circumstances should you give up now.', translation: 'Ни при каких обстоятельствах нельзя сдаваться сейчас.' },
    ],
  },
  {
    id: 'en_31_inverted_cond_subjunctive',
    level: 'C1',
    order: 31,
    title: 'Условные без «if» и Subjunctive Mood',
    summary: 'Had I known, Were I to..., Should you need... + suggest that he be...',
    formula: '1st: Should you need...  |  2nd: Were I to know...  |  3rd: Had I known...  |  Subjunctive: insist/suggest + that + Subj + V1 (be!)',
    explanation:
      'В формальном и деловом английском «if» опускают через инверсию (Should / Were / Had). А после глаголов требования и рекомендации (suggest, recommend, insist, demand, it is essential that) ставится базовый глагол БЕЗ -s даже для he/she/it («It is essential that he be on time»).',
    examples: [
      { text: 'Should you have any questions, feel free to reach out.', translation: 'Если у вас возникнут вопросы, смело обращайтесь.' },
      { text: 'Had we left ten minutes earlier, we wouldn’t have hit traffic.', translation: 'Выйди мы на десять минут раньше, мы бы не попали в пробку.' },
    ],
  },
  {
    id: 'en_32_cleft_sentences',
    level: 'C1',
    order: 32,
    title: 'Cleft Sentences (Расщеплённые предложения для акцента)',
    summary: 'It is ... that / What I need is ... / All I want is ...',
    formula: 'It is/was + [Фокус] + that/who ...  |  What + [фраза] + is/was + [Фокус]',
    explanation:
      'Позволяют выделить именно ту часть мысли, на которой вы хотите сделать смысловое ударение.',
    examples: [
      { text: 'What really makes a difference is daily consistency.', translation: 'Что действительно решает — так это ежедневная регулярность.' },
      { text: 'It was her advice that helped me solve it.', translation: 'Именно её совет помог мне решить это.' },
    ],
  },
  {
    id: 'en_33_distancing_impersonal',
    level: 'C1',
    order: 33,
    title: 'Дистанцирование и безличный пассив',
    summary: 'It is said that... / He is believed to be... / She is thought to have left...',
    formula: 'It is said/believed/known that ...  ↔  [Кто] + is said/believed + to V1 (сейчас) / to have V3 (в прошлом)',
    explanation:
      'Стандарт аналитики, новостей и академического английского для аккуратной подачи фактов и оценок.',
    examples: [
      { text: 'This method is widely believed to accelerate language acquisition.', translation: 'Широко считается, что этот метод ускоряет усвоение языка.' },
      { text: 'He is thought to have lived in Munich for five years.', translation: 'Полагают, что он прожил в Мюнхене пять лет.' },
    ],
  },
  {
    id: 'en_34_irregular_verbs',
    level: 'C1',
    order: 34,
    title: 'Сводная таблица топ-50 неправильных глаголов (по паттернам)',
    summary: 'Сгруппированы по звучанию — запоминаются в 3 раза быстрее алфавитного списка',
    explanation:
      'Группировка по одинаковым паттернам (A-A-A, A-B-B, i-a-u, -ought/-aught) позволяет мгновенно вспоминать V2 и V3.',
    table: {
      headers: ['Паттерн', 'Глаголы (V1 – V2 – V3)'],
      rows: [
        ['A – A – A (не меняются)', 'cut-cut-cut · put-put-put · let-let-let · set-set-set · cost-cost-cost · hit-hit-hit · read-read[red]-read[red]'],
        ['i – a – u', 'begin-began-begun · drink-drank-drunk · sing-sang-sung · swim-swam-swum · run-ran-run'],
        ['-ought / -aught', 'buy-bought-bought · bring-brought-brought · think-thought-thought · catch-caught-caught · teach-taught-taught'],
        ['-eep → -ept', 'keep-kept-kept · sleep-slept-slept · feel-felt-felt · leave-left-left · meet-met-met'],
        ['-end → -ent', 'send-sent-sent · spend-spent-spent · lend-lent-lent · build-built-built'],
        ['-ow → -ew → -own', 'know-knew-known · grow-grew-grown · throw-threw-thrown · fly-flew-flown · draw-drew-drawn'],
        ['-ake → -ook → -aken', 'take-took-taken · make-made-made · wake-woke-woken · break-broke-broken · speak-spoke-spoken'],
        ['-ive / -ide / -ite', 'drive-drove-driven · write-wrote-written · ride-rode-ridden · rise-rose-risen · give-gave-given · forgive-forgave-forgiven'],
        ['Главные особые', 'be-was/were-been · do-did-done · go-went-gone · have-had-had · see-saw-seen · eat-ate-eaten · fall-fell-fallen · get-got-got/gotten · forget-forgot-forgotten · choose-chose-chosen · find-found-found · hear-heard-heard · hold-held-held · lose-lost-lost · pay-paid-paid · say-said-said · tell-told-told · sell-sold-sold · stand-stood-stood · understand-understood-understood · wear-wore-worn · win-won-won'],
      ],
    },
    examples: [
      { text: 'I’ve chosen the path, begun the work, and kept going.', translation: 'Я выбрал путь, начал работу и продолжил идти.' },
    ],
  },
];
