import type { CurriculumLesson } from '@/features/language/curriculum/types';

export const EN_CURRICULUM: readonly CurriculumLesson[] = [
  // ============================================================================
  // A1 — START & CORE STRUCTURE
  // ============================================================================
  {
    key: 'en_a1_to_be_svo',
    level: 'A1',
    order: 1,
    title: 'Глагол to be и прямой порядок слов (SVO)',
    subtitle: 'Кто → Глагол → Что/Где — железный каркас английской фразы',
    estimatedMin: 6,
    grammarFocus: 'English SVO word order, verb to be (am/is/are) in statements, negatives, and questions',
    rules: [
      {
        title: 'Прямой порядок слов + обязательный глагол',
        formula: '[Subject] + [am / is / are] + [Description / Place]',
        explanation:
          'В английском предложении почти всегда есть и подлежащее, и глагол. Нельзя сказать «I ready» — обязательно «I am ready». Для вопроса am/is/are выносится в начало.',
        table: {
          headers: ['Лицо', 'Утверждение', 'Отрицание', 'Вопрос'],
          rows: [
            ['I', 'I am (I’m)', 'I’m not', 'Am I...?'],
            ['he / she / it', 'He is (He’s)', 'He isn’t', 'Is he...?'],
            ['you / we / they', 'They are (They’re)', 'They aren’t', 'Are they...?'],
          ],
        },
      },
    ],
    pitfalls: [
      'Для погоды, времени и расстояния ставьте формальное «It»: «It is cold today», «It is 5 o’clock».',
    ],
    vocab: [
      { term: 'ready', reading: '/ˈredi/', partOfSpeech: 'прилагательное', translation: 'готовый' },
      { term: 'busy', reading: '/ˈbɪzi/', partOfSpeech: 'прилагательное', translation: 'занятой' },
      { term: 'nearby', reading: '/ˌnɪəˈbaɪ/', partOfSpeech: 'наречие', translation: 'рядом, поблизости' },
      { term: 'sure', reading: '/ʃʊə/', partOfSpeech: 'прилагательное', translation: 'уверенный' },
      { term: 'actually', reading: '/ˈæktʃuəli/', partOfSpeech: 'наречие', translation: 'на самом деле' },
    ],
    sentences: [
      {
        text: 'I am ready to start now.',
        translation: 'Я готов начать прямо сейчас.',
        note: 'Обязательная связка «am» перед прилагательным.',
      },
      {
        text: 'Are you busy this evening?',
        translation: 'Ты занят сегодня вечером?',
        note: 'В вопросе «Are» выходит перед «you».',
      },
      {
        text: 'It is really warm outside today.',
        translation: 'Сегодня на улице действительно тепло.',
        note: 'Формальное подлежащее «It» для погоды.',
      },
    ],
  },
  {
    key: 'en_a1_present_simple',
    level: 'A1',
    order: 2,
    title: 'Present Simple: привычки, факты и do/does',
    subtitle: 'Окончание -s для he/she/it и помощники do / does',
    estimatedMin: 7,
    grammarFocus: 'English Present Simple statements (-s/-es for 3rd person), negatives (don’t/doesn’t), and questions (Do/Does)',
    rules: [
      {
        title: 'Когда используем Present Simple',
        formula: 'I/You/We/They + V  |  He/She/It + V-s  |  Вопрос: Do/Does + Subj + V (без -s!)',
        explanation:
          'Регулярные привычки, расписание, общие факты и предпочтения. Как только появляется «does» или «doesn’t», окончание -s у основного глагола исчезает!',
      },
    ],
    pitfalls: [
      'Частая ошибка: «Does he works?» — неправильно! Правильно: «Does he work?» (-s уже забрал на себя does).',
    ],
    vocab: [
      { term: 'usually', reading: '/ˈjuːʒuəli/', partOfSpeech: 'наречие', translation: 'обычно' },
      { term: 'rarely', reading: '/ˈreəli/', partOfSpeech: 'наречие', translation: 'редко' },
      { term: 'prefer', reading: '/prɪˈfɜː/', partOfSpeech: 'глагол', translation: 'предпочитать' },
      { term: 'commute', reading: '/kəˈmjuːt/', partOfSpeech: 'глагол', translation: 'ездить на работу' },
      { term: 'habit', reading: '/ˈhæbɪt/', partOfSpeech: 'существительное', translation: 'привычка' },
    ],
    sentences: [
      {
        text: 'She usually wakes up at seven.',
        translation: 'Она обычно просыпается в семь.',
        note: '3-е лицо ед.ч. → wakes.',
      },
      {
        text: 'He doesn’t drink coffee in the evening.',
        translation: 'Он не пьёт кофе вечером.',
        note: 'doesn’t + глагол без -s (drink).',
      },
      {
        text: 'Do you prefer tea or coffee?',
        translation: 'Ты предпочитаешь чай или кофе?',
        note: 'Вопрос с помощником Do.',
      },
    ],
  },
  {
    key: 'en_a1_articles',
    level: 'A1',
    order: 3,
    title: 'Артикли a / an / the и исчисляемость',
    subtitle: 'Когда нужен «любой» (a/an), «конкретный» (the) или вообще без артикля',
    estimatedMin: 7,
    grammarFocus: 'English articles a/an, the, zero article, and countable vs uncountable nouns (some/any/much/many)',
    rules: [
      {
        title: 'Простая логика артиклей',
        formula: 'a/an = один любой (впервые)  |  the = именно этот (оба знают какой)  |  ∅ = вообще / мн.ч. / неисчисл.',
        explanation:
          '«an» ставится перед гласным ЗВУКОМ (an hour, an apple), а «a» перед согласным (a university). Неисчисляемые (advice, information, money, time) никогда не берут «a/an»!',
      },
    ],
    pitfalls: [
      '«advice» и «information» в английском неисчисляемые! Нельзя сказать «an advice» — говорите «some advice» или «a piece of advice».',
    ],
    vocab: [
      { term: 'advice', reading: '/ədˈvaɪs/', partOfSpeech: 'существительное', translation: 'совет (неисчисл.)' },
      { term: 'luggage', reading: '/ˈlʌɡɪdʒ/', partOfSpeech: 'существительное', translation: 'багаж (неисчисл.)' },
      { term: 'enough', reading: '/ɪˈnʌf/', partOfSpeech: 'определитель', translation: 'достаточно' },
      { term: 'several', reading: '/ˈsevrəl/', partOfSpeech: 'определитель', translation: 'несколько' },
      { term: 'quiet', reading: '/ˈkwaɪət/', partOfSpeech: 'прилагательное', translation: 'тихий' },
    ],
    sentences: [
      {
        text: 'I saw a great movie yesterday. The movie was three hours long.',
        translation: 'Я посмотрел отличный фильм вчера. Фильм длился три часа.',
        note: 'Первое упоминание — a movie; повторное (конкретный) — the movie.',
      },
      {
        text: 'Can you give me some advice?',
        translation: 'Можешь дать мне совет?',
        note: 'advice — неисчисляемое → some advice.',
      },
      {
        text: 'I love quiet mornings.',
        translation: 'Я люблю тихие утра.',
        note: 'Обобщение во множественном числе → без артикля.',
      },
    ],
  },
  {
    key: 'en_a1_continuous',
    level: 'A1',
    order: 4,
    title: 'Present Continuous vs Present Simple',
    subtitle: 'Процесс прямо сейчас и временные ситуации vs постоянные привычки',
    estimatedMin: 7,
    grammarFocus: 'English Present Continuous (am/is/are + V-ing) vs Present Simple, including stative verbs (know, want, believe)',
    rules: [
      {
        title: 'Снимок момента vs Расписание',
        formula: 'Present Continuous: am / is / are + V-ing',
        explanation:
          'Используйте Continuous для действий прямо сейчас, временных проектов на этой неделе и твёрдых личных планов («I’m meeting him tonight»). Глаголы состояния (know, want, like, understand, believe) обычно НЕ ставятся в -ing!',
      },
    ],
    pitfalls: [
      'Не говорите «I am knowing» или «I am wanting» — правильно «I know», «I want».',
    ],
    vocab: [
      { term: 'currently', reading: '/ˈkʌrəntli/', partOfSpeech: 'наречие', translation: 'в данный момент' },
      { term: 'temporarily', reading: '/ˌtempəˈrerəli/', partOfSpeech: 'наречие', translation: 'временно' },
      { term: 'figure out', reading: '/ˈfɪɡər aʊt/', partOfSpeech: 'фразовый глагол', translation: 'разобраться, понять' },
      { term: 'meanwhile', reading: '/ˈmiːnwaɪl/', partOfSpeech: 'наречие', translation: 'тем временем' },
      { term: 'tonight', reading: '/təˈnaɪt/', partOfSpeech: 'наречие', translation: 'сегодня вечером' },
    ],
    sentences: [
      {
        text: 'I usually work from the office, but this week I’m working from home.',
        translation: 'Обычно я работаю из офиса, но на этой неделе работаю из дома.',
        note: 'Контраст: привычка (Simple) vs временная ситуация (Continuous).',
      },
      {
        text: 'We’re watching a new series tonight.',
        translation: 'Мы сегодня вечером смотрим новый сериал.',
        note: 'Запланированное личное событие на вечер.',
      },
      {
        text: 'I understand what you mean now.',
        translation: 'Теперь я понимаю, что ты имеешь в виду.',
        note: 'Глагол состояния «understand» остаётся в Simple.',
      },
    ],
  },
  {
    key: 'en_a1_past_simple',
    level: 'A1',
    order: 5,
    title: 'Past Simple: завершённые события в прошлом',
    subtitle: 'V-ed / 2-я форма глагола и универсальный помощник did',
    estimatedMin: 7,
    grammarFocus: 'English Past Simple regular (-ed) and common irregular verbs, negatives (didn’t + V1), and questions (Did + Subj + V1)',
    rules: [
      {
        title: 'Когда есть точка в прошлом (yesterday, last week, in 2022)',
        formula: 'Утверждение: V2 (went / worked)  |  Отрицание/Вопрос: did / didn’t + V1 (go / work)',
        explanation:
          'Как только в предложении появляется «did» или «didn’t», глагол возвращается в 1-ю базовую форму!',
      },
    ],
    pitfalls: [
      'Не говорите «I didn’t went» или «Did you saw?» — правильно: «I didn’t go», «Did you see?».',
    ],
    vocab: [
      { term: 'ago', reading: '/əˈɡəʊ/', partOfSpeech: 'наречие', translation: 'тому назад' },
      { term: 'decide', reading: '/dɪˈsaɪd/', partOfSpeech: 'глагол', translation: 'решать (decided)' },
      { term: 'forget', reading: '/fəˈɡet/', partOfSpeech: 'глагол', translation: 'забывать (forgot)' },
      { term: 'spend', reading: '/spend/', partOfSpeech: 'глагол', translation: 'тратить, проводить время (spent)' },
      { term: 'finally', reading: '/ˈfaɪnəli/', partOfSpeech: 'наречие', translation: 'наконец-то' },
    ],
    sentences: [
      {
        text: 'We spent the whole weekend by the lake.',
        translation: 'Мы провели все выходные у озера.',
        note: 'Неправильный глагол spend → spent.',
      },
      {
        text: 'Did you finish all your tasks yesterday?',
        translation: 'Ты закончил вчера все свои задачи?',
        note: 'Did + начальная форма «finish».',
      },
      {
        text: 'I didn’t expect it to be so fast.',
        translation: 'Я не ожидал, что это будет так быстро.',
        note: 'didn’t + V1.',
      },
    ],
  },
  {
    key: 'en_a1_future',
    level: 'A1',
    order: 6,
    title: 'Будущее время: will vs be going to',
    subtitle: 'Спонтанное решение и обещание vs заранее продуманный план',
    estimatedMin: 6,
    grammarFocus: 'English future forms: will (spontaneous decisions, promises, predictions) vs be going to (prior plans, visible evidence)',
    rules: [
      {
        title: 'Как выбрать между will и going to',
        formula: 'Решение прямо сейчас / обещание → WILL  |  План уже был заранее → BE GOING TO',
        explanation:
          'Зазвонил телефон → «I’ll answer it!» (решил сейчас). Купил билет заранее → «I’m going to visit Prague next month» (план).',
      },
    ],
    pitfalls: [
      'После «will» никогда не ставьте «to»: «I will call you», а не «I will to call you».',
    ],
    vocab: [
      { term: 'promise', reading: '/ˈprɒmɪs/', partOfSpeech: 'глагол', translation: 'обещать' },
      { term: 'probably', reading: '/ˈprɒbəbli/', partOfSpeech: 'наречие', translation: 'вероятно' },
      { term: 'definitely', reading: '/ˈdefɪnətli/', partOfSpeech: 'наречие', translation: 'точно, определённо' },
      { term: 'handle', reading: '/ˈhændl/', partOfSpeech: 'глагол', translation: 'справиться, взять на себя' },
      { term: 'soon', reading: '/suːn/', partOfSpeech: 'наречие', translation: 'скоро' },
    ],
    sentences: [
      {
        text: 'Don’t worry, I’ll handle it right now.',
        translation: 'Не переживай, я разберусь с этим прямо сейчас.',
        note: 'Спонтанное решение / обещание → will.',
      },
      {
        text: 'I’m going to learn German seriously this year.',
        translation: 'Я собираюсь серьёзно учить немецкий в этом году.',
        note: 'Заранее принятое намерение → be going to.',
      },
      {
        text: 'Look at those clouds — it’s going to rain.',
        translation: 'Посмотри на эти тучи — сейчас пойдёт дождь.',
        note: 'Очевидный прогноз по признакам → be going to.',
      },
    ],
  },

  // ============================================================================
  // A2 — EVERYDAY ENGLISH
  // ============================================================================
  {
    key: 'en_a2_present_perfect',
    level: 'A2',
    order: 1,
    title: 'Present Perfect vs Past Simple',
    subtitle: 'Опыт и результат в настоящем (have/has + V3) vs конкретное время в прошлом',
    estimatedMin: 8,
    grammarFocus: 'English Present Perfect (have/has + V3) for life experience and present results vs Past Simple for finished past time',
    rules: [
      {
        title: 'Главный вопрос: Есть ли связь с СЕЙЧАС?',
        formula: 'have / has + V3 (already, just, yet, ever, never, recently)  |  Past Simple (yesterday, last year, in 2020)',
        explanation:
          'Если важно, что опыт/результат актуален СЕЙЧАС (и точное время не названо) → Present Perfect. Как только называете «когда именно» (вчера, в 2021) → сразу Past Simple!',
        table: {
          headers: ['Present Perfect (результат/опыт)', 'Past Simple (когда именно)'],
          rows: [
            ['I have lost my keys. (до сих пор нет)', 'I lost my keys yesterday.'],
            ['Have you ever been to Berlin?', 'Did you go to Berlin last summer?'],
            ['I’ve just finished the task.', 'I finished the task an hour ago.'],
          ],
        },
      },
    ],
    pitfalls: [
      'Никогда не сочетайте Present Perfect с «yesterday» или «ago»! «I have seen him yesterday» — ошибка.',
    ],
    vocab: [
      { term: 'already', reading: '/ɔːlˈredi/', partOfSpeech: 'наречие', translation: 'уже' },
      { term: 'yet', reading: '/jet/', partOfSpeech: 'наречие', translation: 'ещё (в отриц.); уже (в вопросе)' },
      { term: 'recently', reading: '/ˈriːsntli/', partOfSpeech: 'наречие', translation: 'недавно' },
      { term: 'ever', reading: '/ˈevə/', partOfSpeech: 'наречие', translation: 'когда-либо' },
      { term: 'achieve', reading: '/əˈtʃiːv/', partOfSpeech: 'глагол', translation: 'достигать' },
    ],
    sentences: [
      {
        text: 'I have already finished most of my work today.',
        translation: 'Я уже сделал большую часть работы сегодня.',
        note: '«today» ещё не закончилось + результат виден сейчас → Present Perfect.',
      },
      {
        text: 'Have you watched that new film yet?',
        translation: 'Ты уже посмотрел тот новый фильм?',
        note: 'yet в конце вопроса.',
      },
      {
        text: 'I’ve never tried skiing, but I’d love to.',
        translation: 'Я никогда не пробовал кататься на лыжах, но хотел бы.',
        note: 'Жизненный опыт → Present Perfect.',
      },
    ],
  },
  {
    key: 'en_a2_modals',
    level: 'A2',
    order: 2,
    title: 'Модальные глаголы: must, have to, should, can',
    subtitle: 'Обязанность, совет, разрешение и разница между mustn’t и don’t have to',
    estimatedMin: 7,
    grammarFocus: 'English modal verbs must, have to, should, can, could, and the contrast between mustn’t and don’t have to',
    rules: [
      {
        title: 'Самая важная пара в английском',
        formula: 'mustn’t = ЗАПРЕЩЕНО  |  don’t have to = НЕ ОБЯЗАТЕЛЬНО',
        explanation:
          'В утверждении «must» (личное убеждение) и «have to» (внешнее правило) похожи, но в отрицании их смысл кардинально расходится!',
      },
    ],
    pitfalls: [
      '«You don’t have to come» = «Можешь не приходить (если не хочешь)», а «You mustn’t come» = «Тебе строго запрещено приходить».',
    ],
    vocab: [
      { term: 'supposed to', reading: '/səˈpəʊzd tuː/', partOfSpeech: 'выражение', translation: 'должен (по плану/правилу)' },
      { term: 'allowed to', reading: '/əˈlaʊd tuː/', partOfSpeech: 'выражение', translation: 'разрешено' },
      { term: 'strict', reading: '/strɪkt/', partOfSpeech: 'прилагательное', translation: 'строгий' },
      { term: 'optional', reading: '/ˈɒpʃənl/', partOfSpeech: 'прилагательное', translation: 'необязательный' },
      { term: 'necessary', reading: '/ˈnesəsəri/', partOfSpeech: 'прилагательное', translation: 'необходимый' },
    ],
    sentences: [
      {
        text: 'You don’t have to rush — we have plenty of time.',
        translation: 'Тебе не обязательно спешить — у нас куча времени.',
        note: 'Отсутствие необходимости → don’t have to.',
      },
      {
        text: 'You should definitely take a short break.',
        translation: 'Тебе точно стоит сделать небольшой перерыв.',
        note: 'Дружеский совет → should.',
      },
      {
        text: 'Could you send me the link again?',
        translation: 'Не мог бы ты прислать мне ссылку ещё раз?',
        note: 'Вежливая просьба → Could you...?',
      },
    ],
  },
  {
    key: 'en_a2_past_continuous',
    level: 'A2',
    order: 3,
    title: 'Past Continuous: фон и прерванное действие',
    subtitle: 'was/were + V-ing + when/while — как рассказывать живые истории',
    estimatedMin: 6,
    grammarFocus: 'English Past Continuous (was/were + V-ing) combined with Past Simple using when and while',
    rules: [
      {
        title: 'Длинный фон + короткое событие',
        formula: 'While [was/were + V-ing], [Past Simple]  |  [was/were + V-ing] when [Past Simple]',
        explanation:
          'Past Continuous рисует «фон» (что длилось в тот момент), а Past Simple — короткое действие, которое его прервало.',
      },
    ],
    pitfalls: [
      'Два последовательных действия («пришёл, открыл, сел») — оба в Past Simple, а не в Continuous.',
    ],
    vocab: [
      { term: 'while', reading: '/waɪl/', partOfSpeech: 'союз', translation: 'в то время как' },
      { term: 'suddenly', reading: '/ˈsʌdnli/', partOfSpeech: 'наречие', translation: 'внезапно' },
      { term: 'interrupt', reading: '/ˌɪntəˈrʌpt/', partOfSpeech: 'глагол', translation: 'прерывать' },
      { term: 'realize', reading: '/ˈrɪəlaɪz/', partOfSpeech: 'глагол', translation: 'осознавать, понимать' },
      { term: 'notice', reading: '/ˈnəʊtɪs/', partOfSpeech: 'глагол', translation: 'замечать' },
    ],
    sentences: [
      {
        text: 'I was walking home when it suddenly started to rain.',
        translation: 'Я шёл домой, когда внезапно пошёл дождь.',
        note: 'Фон (was walking) прерван коротким событием (started).',
      },
      {
        text: 'While she was cooking dinner, I set the table.',
        translation: 'Пока она готовила ужин, я накрыл на стол.',
        note: 'While + Past Continuous.',
      },
      {
        text: 'What were you doing at nine last night?',
        translation: 'Что ты делал вчера в девять вечера?',
        note: 'Точный момент в прошлом → Past Continuous.',
      },
    ],
  },
  {
    key: 'en_a2_comparatives',
    level: 'A2',
    order: 4,
    title: 'Сравнения, as ... as и too / enough',
    subtitle: 'faster than, more convenient than, not as hard as, good enough',
    estimatedMin: 6,
    grammarFocus: 'English comparatives and superlatives, as...as, much/a bit + comparative, and too/enough word order',
    rules: [
      {
        title: 'Короткие vs Длинные прилагательные + too/enough',
        formula: 'Короткие: -er / the -est  |  Длинные: more / the most  |  too + прил.  |  прил. + enough',
        explanation:
          'Усилители перед сравнением: «much better» (намного лучше), «a bit easier» (чуть проще). Запомните порядок: «enough» стоит ПОСЛЕ прилагательного (warm enough), но ПЕРЕД существительным (enough time)!',
      },
    ],
    pitfalls: [
      'Не говорите «more better» или «enough good» — правильно: «much better» и «good enough».',
    ],
    vocab: [
      { term: 'convenient', reading: '/kənˈviːniənt/', partOfSpeech: 'прилагательное', translation: 'удобный' },
      { term: 'far better', reading: '/fɑː ˈbetə/', partOfSpeech: 'выражение', translation: 'намного лучше' },
      { term: 'slightly', reading: '/ˈslaɪtli/', partOfSpeech: 'наречие', translation: 'слегка, чуть-чуть' },
      { term: 'worth', reading: '/wɜːθ/', partOfSpeech: 'прилагательное', translation: 'стоящий (+ V-ing)' },
      { term: 'affordable', reading: '/əˈfɔːdəbl/', partOfSpeech: 'прилагательное', translation: 'доступный по цене' },
    ],
    sentences: [
      {
        text: 'This way is much more convenient than before.',
        translation: 'Этот способ намного удобнее, чем раньше.',
        note: 'Усилитель «much» + more convenient.',
      },
      {
        text: 'German isn’t as scary as people say.',
        translation: 'Немецкий не такой страшный, как говорят люди.',
        note: 'Равенство/сравнение через not as ... as.',
      },
      {
        text: 'The coffee wasn’t hot enough, so I warmed it up.',
        translation: 'Кофе был недостаточно горячим, поэтому я его подогрел.',
        note: 'Прилагательное + enough.',
      },
    ],
  },
  {
    key: 'en_a2_cond_0_1',
    level: 'A2',
    order: 5,
    title: 'Условные предложения: Zero и First Conditional',
    subtitle: 'Реальные условия и планы — без «will» после if / when / as soon as!',
    estimatedMin: 7,
    grammarFocus: 'English Zero Conditional (general truths) and First Conditional (real future possibilities) with if, when, unless, as soon as',
    rules: [
      {
        title: 'Никакого «will» в части с IF!',
        formula: 'If / When / As soon as + Present Simple,  will / can / may + V1',
        explanation:
          'Даже если по-русски звучит будущее («Если завтра пойдёт дождь...»), в английском после if, when, unless, as soon as ставится Present Simple!',
      },
    ],
    pitfalls: [
      '«Unless» уже означает «если НЕ» (if not): «Unless you hurry, we’ll be late» (без don’t!).',
    ],
    vocab: [
      { term: 'unless', reading: '/ənˈles/', partOfSpeech: 'союз', translation: 'если не' },
      { term: 'as soon as', reading: '/æz suːn æz/', partOfSpeech: 'союз', translation: 'как только' },
      { term: 'in case', reading: '/ɪn keɪs/', partOfSpeech: 'союз', translation: 'на случай если' },
      { term: 'hurry up', reading: '/ˈhʌri ʌp/', partOfSpeech: 'фразовый глагол', translation: 'поторопиться' },
      { term: 'cancel', reading: '/ˈkænsl/', partOfSpeech: 'глагол', translation: 'отменять' },
    ],
    sentences: [
      {
        text: 'If I finish early, I’ll call you.',
        translation: 'Если я закончу пораньше, я тебе позвоню.',
        note: 'После «If» — Present Simple (finish), во второй части — will.',
      },
      {
        text: 'Text me as soon as you arrive.',
        translation: 'Напиши мне, как только приедешь.',
        note: 'После «as soon as» тоже Present Simple!',
      },
      {
        text: 'We’ll stay inside unless the weather clears up.',
        translation: 'Мы останемся дома, если погода не прояснится.',
        note: 'unless = if not.',
      },
    ],
  },
  {
    key: 'en_a2_phrasal_preps',
    level: 'A2',
    order: 6,
    title: 'Живые фразовые глаголы и предлоги in / on / at',
    subtitle: 'Точные предлоги времени/места и топ разговорных phrasal verbs',
    estimatedMin: 7,
    grammarFocus: 'English prepositions of time/place (in/on/at) and high-frequency everyday phrasal verbs',
    rules: [
      {
        title: 'Пирамида in / on / at',
        formula: 'AT (точка: at 7pm, at home) → ON (дни/поверхность: on Monday, on the table) → IN (объём/месяцы/годы: in May, in Berlin)',
        explanation:
          'Фразовые глаголы (глагол + предлог) — сердце живого английского: носители скажут «give up» вместо «surrender» и «find out» вместо «discover».',
      },
    ],
    pitfalls: [
      'Если дополнение — местоимение (it, him, them), ставьте его ВНУТРЬ разделяемого фразового глагола: «turn it off», а не «turn off it»!',
    ],
    vocab: [
      { term: 'find out', reading: '/faɪnd aʊt/', partOfSpeech: 'фразовый глагол', translation: 'узнать, выяснить' },
      { term: 'give up', reading: '/ɡɪv ʌp/', partOfSpeech: 'фразовый глагол', translation: 'сдаваться, бросать' },
      { term: 'look forward to', reading: '/lʊk ˈfɔːwəd tuː/', partOfSpeech: 'фразовый глагол', translation: 'ждать с нетерпением (+ V-ing)' },
      { term: 'put off', reading: '/pʊt ɒf/', partOfSpeech: 'фразовый глагол', translation: 'откладывать на потом' },
      { term: 'run out of', reading: '/rʌn aʊt əv/', partOfSpeech: 'фразовый глагол', translation: 'закончиться (о запасе)' },
    ],
    sentences: [
      {
        text: 'Don’t put it off until Monday.',
        translation: 'Не откладывай это до понедельника.',
        note: 'Местоимение «it» внутри put ... off; день недели → on/until Monday.',
      },
      {
        text: 'I’m really looking forward to seeing you.',
        translation: 'Я очень жду встречи с тобой.',
        note: 'После «look forward to» всегда идёт глагол с -ing!',
      },
      {
        text: 'We ran out of coffee this morning.',
        translation: 'У нас сегодня утром закончился кофе.',
        note: 'run out of (Past: ran out of).',
      },
    ],
  },

  // ============================================================================
  // B1 — INDEPENDENT & FLUENT SPEECH
  // ============================================================================
  {
    key: 'en_b1_perf_cont',
    level: 'B1',
    order: 1,
    title: 'Present Perfect Continuous (for / since)',
    subtitle: '«Я учу язык уже 3 месяца» — действие началось в прошлом и длится до сих пор',
    estimatedMin: 7,
    grammarFocus: 'English Present Perfect Continuous (have/has been + V-ing) with for/since vs Present Perfect Simple',
    rules: [
      {
        title: 'Длительность процесса vs Завершённый результат',
        formula: 'have / has + been + V-ing  |  for + отрезок (2 hours)  |  since + точка старта (2023 / Monday)',
        explanation:
          'По-русски мы говорим «Я живу здесь 2 года» в настоящем времени, а в английском для этого нужен Present Perfect (Continuous)!',
      },
    ],
    pitfalls: [
      'Не говорите «I am learning English for 2 years» — правильно: «I have been learning English for 2 years».',
    ],
    vocab: [
      { term: 'lately', reading: '/ˈleɪtli/', partOfSpeech: 'наречие', translation: 'в последнее время' },
      { term: 'for ages', reading: '/fɔːr ˈeɪdʒɪz/', partOfSpeech: 'выражение', translation: 'целую вечность' },
      { term: 'exhausted', reading: '/ɪɡˈzɔːstɪd/', partOfSpeech: 'прилагательное', translation: 'вымотанный' },
      { term: 'keep on', reading: '/kiːp ɒn/', partOfSpeech: 'фразовый глагол', translation: 'продолжать (+ V-ing)' },
      { term: 'improve', reading: '/ɪmˈpruːv/', partOfSpeech: 'глагол', translation: 'улучшать(ся)' },
    ],
    sentences: [
      {
        text: 'I’ve been learning German since September.',
        translation: 'Я учу немецкий с сентября.',
        note: 'Точка старта → since + Present Perfect Continuous.',
      },
      {
        text: 'We’ve been waiting for you for twenty minutes.',
        translation: 'Мы ждём тебя уже двадцать минут.',
        note: 'Отрезок времени → for twenty minutes.',
      },
      {
        text: 'She’s been working really hard lately.',
        translation: 'Она очень усердно работает в последнее время.',
        note: 'lately — частый маркер Present Perfect Continuous.',
      },
    ],
  },
  {
    key: 'en_b1_second_cond',
    level: 'B1',
    order: 2,
    title: 'Second Conditional: «Если бы сейчас...»',
    subtitle: 'Воображаемые ситуации в настоящем и советы (If I were you, I would...)',
    estimatedMin: 7,
    grammarFocus: 'English Second Conditional (If + Past Simple, would/could/might + V1) for hypothetical present/future situations',
    rules: [
      {
        title: 'Нереальное «если бы» про настоящее/будущее',
        formula: 'If + Past Simple (V2 / were),  would / could / might + V1',
        explanation:
          'Глагол стоит в Past Simple, но смысл — про СЕЙЧАС или БУДУЩЕЕ (просто ситуация воображаемая или маловероятная).',
      },
    ],
    pitfalls: [
      'Никогда не ставьте «would» в часть с «If»! Правильно: «If I had more time, I would travel», не «If I would have...».',
    ],
    vocab: [
      { term: 'if I were you', reading: '/ɪf aɪ wɜː juː/', partOfSpeech: 'выражение', translation: 'на твоём месте' },
      { term: 'afford', reading: '/əˈfɔːd/', partOfSpeech: 'глагол', translation: 'позволить себе (по цене)' },
      { term: 'honestly', reading: '/ˈɒnɪstli/', partOfSpeech: 'наречие', translation: 'честно говоря' },
      { term: 'opportunity', reading: '/ˌɒpəˈtjuːnəti/', partOfSpeech: 'существительное', translation: 'возможность' },
      { term: 'hesitate', reading: '/ˈhezɪteɪt/', partOfSpeech: 'глагол', translation: 'колебаться, сомневаться' },
    ],
    sentences: [
      {
        text: 'If I had more free time, I would travel every month.',
        translation: 'Если бы у меня было больше свободного времени, я бы путешествовал каждый месяц.',
        note: 'If + Past Simple (had), would + V1.',
      },
      {
        text: 'If I were you, I wouldn’t hesitate.',
        translation: 'На твоём месте я бы не колебался.',
        note: 'Устойчивое «If I were you» для советов.',
      },
      {
        text: 'What would you do if you lived in another country?',
        translation: 'Что бы ты делал, если бы жил в другой стране?',
        note: 'Гипотетический вопрос в Second Conditional.',
      },
    ],
  },
  {
    key: 'en_b1_passive',
    level: 'B1',
    order: 3,
    title: 'Пассивный залог (Passive Voice)',
    subtitle: 'be (в нужном времени) + V3 — деловая речь, новости и технологии',
    estimatedMin: 7,
    grammarFocus: 'English Passive Voice across tenses (is done, was done, has been done, will be done, can be done)',
    rules: [
      {
        title: 'Единая формула для всех времён',
        formula: 'BE (в нужном времени) + V3 (Past Participle) [+ by исполнитель]',
        explanation:
          'Меняется только глагол «be», а 3-я форма смыслового глагола остаётся неизменной.',
        table: {
          headers: ['Время', 'Формула Passive', 'Пример'],
          rows: [
            ['Present Simple', 'is / are + V3', 'English is spoken worldwide.'],
            ['Past Simple', 'was / were + V3', 'The app was built in 2026.'],
            ['Present Perfect', 'has / have been + V3', 'The bug has been fixed.'],
            ['Modal', 'must / can be + V3', 'It can be done today.'],
          ],
        },
      },
    ],
    pitfalls: [
      'Не забывайте «been» в Present Perfect Passive: «The email has been sent» (не «has sent»).',
    ],
    vocab: [
      { term: 'release', reading: '/rɪˈliːs/', partOfSpeech: 'глагол', translation: 'выпускать, релизить' },
      { term: 'update', reading: '/ʌpˈdeɪt/', partOfSpeech: 'глагол', translation: 'обновлять' },
      { term: 'require', reading: '/rɪˈkwaɪə/', partOfSpeech: 'глагол', translation: 'требовать' },
      { term: 'solve', reading: '/sɒlv/', partOfSpeech: 'глагол', translation: 'решать (проблему)' },
      { term: 'worldwide', reading: '/ˈwɜːldwaɪd/', partOfSpeech: 'наречие', translation: 'по всему миру' },
    ],
    sentences: [
      {
        text: 'The new feature has already been released.',
        translation: 'Новая функция уже выпущена.',
        note: 'Present Perfect Passive: has been + V3.',
      },
      {
        text: 'This issue can be solved in ten minutes.',
        translation: 'Эту проблему можно решить за десять минут.',
        note: 'Модальный пассив: can be + V3.',
      },
      {
        text: 'The movie was filmed in Switzerland.',
        translation: 'Фильм был снят в Швейцарии.',
        note: 'Past Simple Passive: was + V3.',
      },
    ],
  },
  {
    key: 'en_b1_gerund_inf',
    level: 'B1',
    order: 4,
    title: 'Герундий (V-ing) vs Инфинитив (to + V)',
    subtitle: 'enjoy doing vs decide to do — и глаголы, меняющие смысл (stop / remember)',
    estimatedMin: 8,
    grammarFocus: 'English gerunds (-ing) vs to-infinitives after common verbs and meaning-changing verbs (stop, remember, try)',
    rules: [
      {
        title: 'Три главных правила выбора',
        formula: 'После предлогов → всегда V-ing  |  После прилагательных → to + V  |  После глаголов → по списку',
        explanation:
          'V-ing любят: enjoy, avoid, mind, finish, suggest, keep, consider. «to + V» любят: want, decide, hope, plan, promise, manage, afford.',
        table: {
          headers: ['Глагол', '+ V-ing', '+ to + V'],
          rows: [
            ['stop', 'бросить привычку (stop smoking)', 'остановиться, чтобы... (stop to rest)'],
            ['remember', 'помнить прошлое (remember meeting)', 'не забыть сделать (remember to call)'],
            ['try', 'попробовать как эксперимент', 'постараться, приложить усилие'],
          ],
        },
      },
    ],
    pitfalls: [
      'После «suggest» никогда не ставьте «to»: правильно «I suggest going...» или «I suggest that we go...».',
    ],
    vocab: [
      { term: 'avoid', reading: '/əˈvɔɪd/', partOfSpeech: 'глагол', translation: 'избегать (+ V-ing)' },
      { term: 'manage', reading: '/ˈmænɪdʒ/', partOfSpeech: 'глагол', translation: 'суметь, справиться (+ to V)' },
      { term: 'suggest', reading: '/səˈdʒest/', partOfSpeech: 'глагол', translation: 'предлагать (+ V-ing)' },
      { term: 'mind', reading: '/maɪnd/', partOfSpeech: 'глагол', translation: 'возражать (+ V-ing)' },
      { term: 'consider', reading: '/kənˈsɪdə/', partOfSpeech: 'глагол', translation: 'обдумывать (+ V-ing)' },
    ],
    sentences: [
      {
        text: 'I really enjoy watching movies together.',
        translation: 'Мне действительно нравится смотреть фильмы вместе.',
        note: 'enjoy + V-ing.',
      },
      {
        text: 'We managed to finish everything on time.',
        translation: 'Мы сумели закончить всё вовремя.',
        note: 'manage + to + V.',
      },
      {
        text: 'Remember to lock the door before leaving.',
        translation: 'Не забудь запереть дверь перед уходом.',
        note: 'remember to (не забыть) + предлог before + V-ing (leaving).',
      },
    ],
  },
  {
    key: 'en_b1_reported',
    level: 'B1',
    order: 5,
    title: 'Косвенная речь (Reported Speech)',
    subtitle: 'Как пересказать чужие слова и вопросы (He said that..., She asked if...)',
    estimatedMin: 8,
    grammarFocus: 'English reported speech backshift of tenses, say vs tell, and indirect questions word order',
    rules: [
      {
        title: 'Сдвиг времён назад (Backshift) и порядок в вопросах',
        formula: 'Present → Past  |  will → would  |  can → could  |  Вопрос: прямой порядок (без do/did!)',
        explanation:
          'Запомните разницу: «say (to someone)» vs «tell someone» (без to!). В косвенных вопросах порядок слов становится ПРЯМЫМ: «She asked where I lived» (а не «where did I live»).',
      },
    ],
    pitfalls: [
      'Не говорите «He told to me» или «He said me» — правильно: «He told me» / «He said to me».',
    ],
    vocab: [
      { term: 'mention', reading: '/ˈmenʃn/', partOfSpeech: 'глагол', translation: 'упоминать' },
      { term: 'explain', reading: '/ɪkˈspleɪn/', partOfSpeech: 'глагол', translation: 'объяснять' },
      { term: 'wonder', reading: '/ˈwʌndə/', partOfSpeech: 'глагол', translation: 'интересоваться, задаваться вопросом' },
      { term: 'admit', reading: '/ədˈmɪt/', partOfSpeech: 'глагол', translation: 'признавать' },
      { term: 'remind', reading: '/rɪˈmaɪnd/', partOfSpeech: 'глагол', translation: 'напоминать' },
    ],
    sentences: [
      {
        text: 'She told me she was really busy that day.',
        translation: 'Она сказала мне, что была очень занята в тот день.',
        note: 'tell + me; am → was.',
      },
      {
        text: 'He asked me if I had seen his message.',
        translation: 'Он спросил меня, видел ли я его сообщение.',
        note: 'Косвенный вопрос с «if» и прямым порядком слов.',
      },
      {
        text: 'I wonder where they went.',
        translation: 'Интересно, куда они пошли.',
        note: 'Прямой порядок слов «they went» вместо «did they go».',
      },
    ],
  },
  {
    key: 'en_b1_relatives_used_to',
    level: 'B1',
    order: 6,
    title: 'Relative Clauses и used to / be used to',
    subtitle: 'who, which, that, whose — и три разных значения «used to»',
    estimatedMin: 7,
    grammarFocus: 'English defining/non-defining relative clauses and the contrast between used to + V, be used to + V-ing, and get used to + V-ing',
    rules: [
      {
        title: 'Три конструкции с «used to»',
        formula: 'used to + V1 (раньше делал)  |  be used to + V-ing (привык к)  |  get used to + V-ing (привыкаю к)',
        explanation:
          'В Relative Clauses: «who» для людей, «which» для вещей, «whose» (чей), «that» подходит вместо who/which, если нет запятых.',
      },
    ],
    pitfalls: [
      '«I’m used to waking up early» (я привык рано вставать — сейчас!) vs «I used to wake up early» (раньше вставал, а теперь нет!).',
    ],
    vocab: [
      { term: 'used to', reading: '/ˈjuːst tuː/', partOfSpeech: 'конструкция', translation: 'раньше (обычно делал)' },
      { term: 'get used to', reading: '/ɡet ˈjuːst tuː/', partOfSpeech: 'выражение', translation: 'привыкать к (+ V-ing)' },
      { term: 'whose', reading: '/huːz/', partOfSpeech: 'местоимение', translation: 'чей, которого' },
      { term: 'reliable', reading: '/rɪˈlaɪəbl/', partOfSpeech: 'прилагательное', translation: 'надёжный' },
      { term: 'eventually', reading: '/ɪˈventʃuəli/', partOfSpeech: 'наречие', translation: 'в конце концов' },
    ],
    sentences: [
      {
        text: 'I used to hate mornings, but now I’m used to getting up early.',
        translation: 'Раньше я ненавидел утро, но сейчас привык вставать рано.',
        note: 'Контраст: used to + V1 vs be used to + V-ing.',
      },
      {
        text: 'That’s the friend who helped me move.',
        translation: 'Это тот друг, который помог мне с переездом.',
        note: 'who для людей.',
      },
      {
        text: 'This is a tool that saves me hours every week.',
        translation: 'Это инструмент, который экономит мне часы каждую неделю.',
        note: 'Defining relative clause с «that».',
      },
    ],
  },

  // ============================================================================
  // B2 — UPPER-INTERMEDIATE & NUANCE
  // ============================================================================
  {
    key: 'en_b2_cond_3_wish',
    level: 'B2',
    order: 1,
    title: 'Third / Mixed Conditionals и I wish / If only',
    subtitle: 'Сожаления о прошлом и связь прошлого решения с настоящим',
    estimatedMin: 8,
    grammarFocus: 'English Third Conditional, Mixed Conditionals, and I wish / If only for present and past regrets',
    rules: [
      {
        title: 'Нереальное прошлое и сожаления',
        formula: 'Third: If + had + V3, would have + V3  |  Mixed: If + had + V3, would + V1 (now)  |  I wish + Past / had + V3',
        explanation:
          'Third Conditional меняет прошлое. Mixed Conditional связывает прошлое действие с результатом СЕЙЧАС: «If I had slept more, I wouldn’t be so tired now».',
      },
    ],
    pitfalls: [
      'После «I wish» про настоящее ставьте Past Simple («I wish I knew»), а про прошлое — Past Perfect («I wish I had known»).',
    ],
    vocab: [
      { term: 'if only', reading: '/ɪf ˈəʊnli/', partOfSpeech: 'выражение', translation: 'если бы только' },
      { term: 'regret', reading: '/rɪˈɡret/', partOfSpeech: 'глагол', translation: 'сожалеть' },
      { term: 'otherwise', reading: '/ˈʌðəwaɪz/', partOfSpeech: 'наречие', translation: 'иначе, в противном случае' },
      { term: 'in hindsight', reading: '/ɪn ˈhaɪndsaɪt/', partOfSpeech: 'выражение', translation: 'задним числом, оглядываясь назад' },
      { term: 'turn out', reading: '/tɜːn aʊt/', partOfSpeech: 'фразовый глагол', translation: 'оказаться, обернуться' },
    ],
    sentences: [
      {
        text: 'If I had started earlier, I would have finished by now.',
        translation: 'Если бы я начал раньше, я бы уже закончил к этому времени.',
        note: 'Third Conditional: had + V3 → would have + V3.',
      },
      {
        text: 'If I had learned German at school, I would speak it fluently now.',
        translation: 'Если бы я учил немецкий в школе, сейчас бы говорил свободно.',
        note: 'Mixed Conditional: прошлое условие → результат сейчас.',
      },
      {
        text: 'I wish I had more time to read every day.',
        translation: 'Жаль, что у меня нет больше времени читать каждый день.',
        note: 'I wish + Past Simple о настоящем.',
      },
    ],
  },
  {
    key: 'en_b2_past_modals',
    level: 'B2',
    order: 2,
    title: 'Модальные догадки о прошлом (must have / should have)',
    subtitle: 'must have done, might have done, can’t have done, should have done',
    estimatedMin: 7,
    grammarFocus: 'English past modals of deduction and regret (must have, might have, can’t have, should have + V3)',
    rules: [
      {
        title: 'Формула: Модальный + have + V3',
        formula: 'must have V3 (точно) · might have V3 (возможно) · can’t have V3 (не может быть) · should have V3 (надо было)',
        explanation:
          'Одна из самых живых конструкций B2 — звучит абсолютно естественно в повседневных разговорах.',
      },
    ],
    pitfalls: [
      'Противоположность «He must have forgotten» (он точно забыл) — это «He can’t have forgotten» (не может быть, чтобы забыл), а НЕ «mustn’t have»!',
    ],
    vocab: [
      { term: 'must have', reading: '/mʌst hæv/', partOfSpeech: 'конструкция', translation: 'должно быть (+ V3)' },
      { term: 'should have', reading: '/ʃʊd hæv/', partOfSpeech: 'конструкция', translation: 'следовало бы (+ V3)' },
      { term: 'overlook', reading: '/ˌəʊvəˈlʊk/', partOfSpeech: 'глагол', translation: 'упустить из виду' },
      { term: 'misunderstand', reading: '/ˌmɪsʌndəˈstænd/', partOfSpeech: 'глагол', translation: 'неправильно понять' },
      { term: 'apparently', reading: '/əˈpærəntli/', partOfSpeech: 'наречие', translation: 'по-видимому, судя по всему' },
    ],
    sentences: [
      {
        text: 'You must have been exhausted after that flight.',
        translation: 'Ты, должно быть, был вымотан после того перелёта.',
        note: 'Уверенная догадка о прошлом: must have + V3.',
      },
      {
        text: 'I should have backed up the files before updating.',
        translation: 'Мне стоило сделать бэкап файлов перед обновлением.',
        note: 'Сожаление/критика прошлого: should have + V3.',
      },
      {
        text: 'She can’t have left already — her jacket is still here.',
        translation: 'Не может быть, что она уже ушла — её куртка всё ещё здесь.',
        note: 'Невозможность в прошлом → can’t have + V3.',
      },
    ],
  },
  {
    key: 'en_b2_future_perfect',
    level: 'B2',
    order: 3,
    title: 'Future Perfect и Future Continuous',
    subtitle: '«К пятнице я уже закончу» (will have done) и «Завтра в 8 я буду лететь»',
    estimatedMin: 7,
    grammarFocus: 'English Future Perfect (will have + V3, by + time) and Future Continuous (will be + V-ing)',
    rules: [
      {
        title: 'Точка результата vs Процесс в будущем',
        formula: 'Future Perfect: will have + V3 (к сроку: by Friday)  |  Future Continuous: will be + V-ing (в процессе в момент)',
        explanation:
          'Future Perfect — идеальное время для дедлайнов и целей. Future Continuous также используют для вежливых вопросов о планах: «Will you be using the car tonight?».',
      },
    ],
    pitfalls: [
      'Предлог дедлайна «к пятнице» = «by Friday» (не «until Friday»!).',
    ],
    vocab: [
      { term: 'by the time', reading: '/baɪ ðə taɪm/', partOfSpeech: 'союз', translation: 'к тому времени как' },
      { term: 'deadline', reading: '/ˈdedlaɪn/', partOfSpeech: 'существительное', translation: 'крайний срок' },
      { term: 'accomplish', reading: '/əˈkʌmplɪʃ/', partOfSpeech: 'глагол', translation: 'выполнить, достичь' },
      { term: 'wrap up', reading: '/ræp ʌp/', partOfSpeech: 'фразовый глагол', translation: 'завершать, закругляться' },
      { term: 'head out', reading: '/hed aʊt/', partOfSpeech: 'фразовый глагол', translation: 'отправляться, выходить' },
    ],
    sentences: [
      {
        text: 'By next summer, I will have reached B2 in German.',
        translation: 'К следующему лету я уже достигну уровня B2 по немецкому.',
        note: 'Дедлайн «By next summer» + will have + V3.',
      },
      {
        text: 'This time tomorrow, we’ll be watching a movie together.',
        translation: 'Завтра в это же время мы будем смотреть фильм вместе.',
        note: 'Процесс в конкретный момент будущего → will be + V-ing.',
      },
      {
        text: 'Will you be working late tonight?',
        translation: 'Ты будешь сегодня работать допоздна?',
        note: 'Вежливый вопрос о планах.',
      },
    ],
  },
  {
    key: 'en_b2_connectors',
    level: 'B2',
    order: 4,
    title: 'Продвинутые связки речи (Discourse Markers)',
    subtitle: 'although vs despite, however, whereas, provided that, on the other hand',
    estimatedMin: 7,
    grammarFocus: 'English B2 linking words: although/even though + clause vs despite/in spite of + noun/V-ing, whereas, provided that',
    rules: [
      {
        title: 'Although vs Despite — главная ловушка B2',
        formula: 'Although / Even though + [Подлежащее + Глагол]  |  Despite / In spite of + [Существительное / V-ing]',
        explanation:
          'Оба переводятся «несмотря на / хотя», но после «despite» никогда не ставится «of» и нельзя ставить обычное предложение без «the fact that».',
      },
    ],
    pitfalls: [
      'Никогда не пишите «despite of»! Либо «despite», либо «in spite of».',
    ],
    vocab: [
      { term: 'despite', reading: '/dɪˈspaɪt/', partOfSpeech: 'предлог', translation: 'несмотря на (+ сущ./V-ing)' },
      { term: 'however', reading: '/haʊˈevə/', partOfSpeech: 'наречие', translation: 'однако' },
      { term: 'whereas', reading: '/weərˈæz/', partOfSpeech: 'союз', translation: 'тогда как, в то время как' },
      { term: 'provided that', reading: '/prəˈvaɪdɪd ðæt/', partOfSpeech: 'союз', translation: 'при условии что' },
      { term: 'nevertheless', reading: '/ˌnevəðəˈles/', partOfSpeech: 'наречие', translation: 'тем не менее' },
    ],
    sentences: [
      {
        text: 'Despite feeling tired, he finished the workout.',
        translation: 'Несмотря на усталость, он закончил тренировку.',
        note: 'Despite + V-ing (feeling).',
      },
      {
        text: 'English grammar is fairly simple at first, whereas German has four cases.',
        translation: 'Английская грамматика вначале довольно проста, тогда как в немецком четыре падежа.',
        note: 'Контраст двух фактов через «whereas».',
      },
      {
        text: 'I can join you tonight, provided that we start after eight.',
        translation: 'Я смогу присоединиться вечером, при условии что начнём после восьми.',
        note: 'Условие B2 → provided that.',
      },
    ],
  },
  {
    key: 'en_b2_causative',
    level: 'B2',
    order: 5,
    title: 'Каузатив: have / get something done',
    subtitle: 'Когда работу делает кто-то другой (подстричься, починить ноутбук)',
    estimatedMin: 6,
    grammarFocus: 'English causative structure have/get + object + past participle (V3)',
    rules: [
      {
        title: 'Сделать руками специалиста',
        formula: 'have / get + [Объект] + [V3]',
        explanation:
          '«I cut my hair» звучит так, будто вы сами взяли ножницы. А «I had my hair cut» / «I got my hair cut» — вам сделали стрижку в салоне.',
      },
    ],
    pitfalls: [
      'Обращайте внимание на порядок слов: «have + объект + V3» («I had my car repaired»), а НЕ «I had repaired my car» (это Past Perfect!).',
    ],
    vocab: [
      { term: 'get something fixed', reading: '/ɡet ˈsʌmθɪŋ fɪkst/', partOfSpeech: 'выражение', translation: 'отдать в ремонт / починить' },
      { term: 'deliver', reading: '/dɪˈlɪvə/', partOfSpeech: 'глагол', translation: 'доставлять' },
      { term: 'renew', reading: '/rɪˈnjuː/', partOfSpeech: 'глагол', translation: 'продлевать, обновлять документ' },
      { term: 'service', reading: '/ˈsɜːvɪs/', partOfSpeech: 'глагол', translation: 'обслуживать (технику)' },
      { term: 'tailor', reading: '/ˈteɪlə/', partOfSpeech: 'глагол', translation: 'подогнать по размеру' },
    ],
    sentences: [
      {
        text: 'I need to get my laptop screen fixed this week.',
        translation: 'Мне нужно отдать экран ноутбука в ремонт на этой неделе.',
        note: 'get + объект (my laptop screen) + V3 (fixed).',
      },
      {
        text: 'We had the groceries delivered straight to our door.',
        translation: 'Нам доставили продукты прямо к двери.',
        note: 'Past causative: had + объект + delivered.',
      },
      {
        text: 'I’m having my passport renewed next month.',
        translation: 'Я продлеваю паспорт в следующем месяце.',
        note: 'Continuous causative: am having + объект + renewed.',
      },
    ],
  },
  {
    key: 'en_b2_inversion',
    level: 'B2',
    order: 6,
    title: 'Инверсия и выразительная речь',
    subtitle: 'Never have I..., Not only did he..., Rarely do we... — эффект носителя',
    estimatedMin: 7,
    grammarFocus: 'English negative/restrictive inversion (Never have I, Not only...but also, Rarely do, Little did I know)',
    rules: [
      {
        title: 'Отрицательное наречие в начале → порядок как в вопросе!',
        formula: '[Never / Rarely / Not only / Little] + [Вспом. глагол] + [Подлежащее] + [Глагол]',
        explanation:
          'Вынося отрицательное или ограничительное слово в начало фразы ради акцента, мы переворачиваем вспомогательный глагол и подлежащее.',
      },
    ],
    pitfalls: [
      'Если в обычной фразе нет вспомогательного глагола, добавляйте do/does/did: «Little did I know...» (а не «Little I knew»).',
    ],
    vocab: [
      { term: 'not only ... but also', reading: '/nɒt ˈəʊnli bʌt ˈɔːlsəʊ/', partOfSpeech: 'конструкция', translation: 'не только ..., но и ...' },
      { term: 'little did I know', reading: '/ˈlɪtl dɪd aɪ nəʊ/', partOfSpeech: 'выражение', translation: 'я и не подозревал' },
      { term: 'seldom', reading: '/ˈseldəm/', partOfSpeech: 'наречие', translation: 'редко' },
      { term: 'impressive', reading: '/ɪmˈpresɪv/', partOfSpeech: 'прилагательное', translation: 'впечатляющий' },
      { term: 'smoothly', reading: '/ˈsmuːðli/', partOfSpeech: 'наречие', translation: 'гладко, без сбоев' },
    ],
    sentences: [
      {
        text: 'Never have I seen such a clean design.',
        translation: 'Никогда ещё я не видел такого чистого дизайна.',
        note: 'Never в начале → инверсия «have I seen».',
      },
      {
        text: 'Not only did she finish early, but she also helped the whole team.',
        translation: 'Она не только закончила раньше, но и помогла всей команде.',
        note: 'Not only + did + she + finish.',
      },
      {
        text: 'Little did I know how useful this habit would become.',
        translation: 'Я и не подозревал, насколько полезной станет эта привычка.',
        note: 'Эффектное выражение для историй на уровне B2/C1.',
      },
    ],
  },
];
