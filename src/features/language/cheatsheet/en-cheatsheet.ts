import type { CheatSheetTopic } from '@/features/language/cheatsheet/types';

export const EN_CHEATSHEET: readonly CheatSheetTopic[] = [
  // ============================================================================
  // A1 — ФУНДАМЕНТ (8 тем)
  // ============================================================================
  {
    id: 'en_01_svo_to_be',
    level: 'A1',
    order: 1,
    title: 'Порядок слов (SVO) и глагол to be (am / is / are)',
    summary: 'Строгая очередь слов в предложении и почему в английском нельзя пропускать глагол «быть»',
    formulaChips: ['Кто', '→', 'Глагол', '→', 'Кого / Что', '→', 'Где', '→', 'Когда'],
    explanation:
      'В русском можно сказать «Я дома» — и глагол не нужен. В английском **в каждом предложении обязан быть глагол**. Если действия нет (вы просто описываете состояние, профессию или место), ставьте глагол-связку **to be** (**am / is / are**). И помните про порядок слов: в английском его нельзя свободно перемешивать — слова всегда идут по рельсам **Кто → Делает → Что → Где → Когда**.',
    steps: [
      '**Кто + am / is / are:** с **I** всегда **am**, с **he / she / it** всегда **is**, с **you / we / they** всегда **are**.',
      '**Отрицание:** просто добавьте **not** после am / is / are (**I’m not**, **he isn’t**, **they aren’t**).',
      '**Вопрос:** просто вынесите **Am / Is / Are** в самое начало: **Are you ready?** (Ты готов?).',
      '**Безличные фразы** (погода, время, ощущения): в русском «Холодно», а в английском нужно формальное подлежащее **It**: **It is cold.**',
    ],
    table: {
      headers: ['Кто', 'Утверждение', 'Отрицание', 'Вопрос'],
      rows: [
        ['I (я)', 'I am (I’m)', 'I’m not', 'Am I...?'],
        ['he / she / it (он / она / оно)', 'He is (He’s)', 'He isn’t', 'Is he...?'],
        ['you / we / they (ты / мы / они)', 'They are (They’re)', 'They aren’t', 'Are they...?'],
      ],
    },
    compare: [
      {
        wrong: 'I ready. / Yesterday at home I worked.',
        right: 'I am ready. / I worked at home yesterday.',
        why: 'Глагол «am» обязателен. А место («at home») почти всегда идёт ПЕРЕД временем («yesterday»).',
      },
    ],
    examples: [
      { text: 'I work calmly at home every morning.', translation: 'Я спокойно работаю дома каждое утро.', note: 'Порядок: Как (calmly) → Где (at home) → Когда (every morning).' },
      { text: 'It is really quiet here.', translation: 'Здесь очень тихо.', note: 'Формальное «It is» вместо русского безличного «тихо».' },
    ],
  },
  {
    id: 'en_02_pronouns',
    level: 'A1',
    order: 2,
    title: 'Все местоимения в одной таблице',
    summary: 'I / me / my / mine / myself — как больше никогда в них не путаться',
    formulaChips: ['my + книга (перед сущ.)', 'This book is mine (самостоятельно)'],
    explanation:
      'В английском нет падежей у существительных, но у местоимений есть 5 форм. Самая частая путаница — между **my** и **mine**. Всё просто: если после слова идёт предмет — берите **my / your / her** (*my phone*). Если предмет уже назван и слово стоит само по себе в конце — берите **mine / yours / hers** (*This phone is mine*).',
    steps: [
      '**Кого / Кому (me, him, her, us, them):** ставьте после глаголов и предлогов: *Call **me***, *with **him***, *for **them***.',
      '**Чей + предмет (my, your, his, her, its, our, their):** всегда требует существительное после себя (*our plan*).',
      '**Чей самостоятельно (mine, yours, his, hers, ours, theirs):** заменяет всю связку (*Not your bag, **mine***).',
      '**Себя / сам (-self / -selves):** когда действие направлено на себя (*I taught **myself***) или «сделал сам» (*I fixed it **myself***).',
    ],
    table: {
      headers: ['Кто', 'Кого / Кому', 'Чей (+ сущ.)', 'Чей (сам)', 'Себя / сам'],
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
    compare: [
      {
        wrong: 'The dog wagged it’s tail.',
        right: 'The dog wagged its tail.',
        why: '«its» БЕЗ апострофа = его/её (чей). «it’s» С апострофом = всегда сокращение от «it is» или «it has».',
      },
    ],
    examples: [
      { text: 'That laptop isn’t mine, it’s hers.', translation: 'Этот ноутбук не мой, он её.', note: 'Стоят самостоятельно без слова laptop → mine / hers.' },
      { text: 'I fixed the issue myself.', translation: 'Я сам починил эту проблему.', note: 'Усиление «сам» → myself.' },
    ],
  },
  {
    id: 'en_03_present_simple',
    level: 'A1',
    order: 3,
    title: 'Present Simple: привычки, факты и помощник do/does',
    summary: 'Как говорить о том, что происходит регулярно, и зачем нужны do и does',
    formulaChips: ['He / She / It + глагол-s', 'Do / Does + Кто + глагол?', 'don’t / doesn’t + глагол'],
    explanation:
      '**Present Simple** — это время для **привычек, фактов, рутины и расписаний** (не для того, что происходит прямо сейчас в эту секунду!). В утверждении глагол почти не меняется — только для **he / she / it** приклеивается **-s** (*he works*). А чтобы задать вопрос или сказать «не», на помощь приходят глаголы-помощники **do** и **does**.',
    steps: [
      '**Главный магнит для -s:** как только в предложении появляется **does** или **doesn’t**, оно **забирает -s на себя**, и основной глагол остаётся чистым: *Does he **work**?* (не works!).',
      '**Слова-маркеры частотности** (*always, usually, often, sometimes, rarely, never*): ставьте их **ПЕРЕД** обычным глаголом (*I **always** wake up early*), но **ПОСЛЕ** am/is/are (*He is **always** on time*).',
      '**Официальные расписания** (поезда, самолёты, уроки, кино): даже если это про завтра, используйте Present Simple: *The flight **leaves** at 8:15*.',
    ],
    compare: [
      {
        wrong: 'He doesn’t knows. / Does she speaks German?',
        right: 'He doesn’t know. / Does she speak German?',
        why: '«Does / doesn’t» уже забрало окончание -s на себя. Второй раз -s ставить нельзя!',
      },
    ],
    examples: [
      { text: 'The train leaves at 8:15 every morning.', translation: 'Поезд отправляется в 8:15 каждое утро.', note: 'Расписание → Present Simple.' },
      { text: 'Does she speak German?', translation: 'Она говорит по-немецки?', note: 'Does в начале, а speak без -s.' },
    ],
  },
  {
    id: 'en_04_articles',
    level: 'A1',
    order: 4,
    title: 'Артикли: a / an / the / без артикля',
    summary: 'Простая логика вместо зубрёжки: один любой, этот конкретный или вообще',
    formulaChips: ['a / an = один любой', 'the = этот конкретный', 'нет артикля = вообще / мн.ч.'],
    explanation:
      'Артикли пугают только потому, что их нет в русском. Но логика у них элементарная. **a / an** буквально значит «один какой-то» (вы упоминаете предмет впервые). **the** буквально значит «этот самый, о котором мы оба знаем». А если вы говорите о чём-то **вообще** (*I love coffee*, *Dogs are friendly*) — артикль не нужен.',
    steps: [
      '**a или an — смотрим на ЗВУК, а не на букву:** перед гласным звуком — **an** (**an** hour [а́уэ], **an** apple), перед согласным звуком — **a** (**a** university [ю-], **a** book).',
      '**Профессии — всегда с a / an:** *She is **an** engineer* (в русском «Она инженер», в английском артикль обязателен).',
      '**Когда всегда ставится «the»:** единственные в мире вещи (*the sun, the internet*), превосходная степень (*the best*), порядковые (*the first*), музыкальные инструменты (*play the piano*), реки/моря/горы (*the Alps*), страны во мн.ч. или со словами Republic/Kingdom (*the USA, the UK, the Netherlands*).',
      '**Без артикля (устойчивые фразы):** *at home, at work, go to bed, by car, on foot, have breakfast, play tennis*, языки и большинство стран/городов (*in Germany*).',
    ],
    table: {
      headers: ['Артикль', 'Когда нужен', 'Примеры'],
      rows: [
        ['a / an', 'Впервые, 1 из многих, профессии (только ед.ч.!)', 'a designer, an idea, an hour'],
        ['the', 'Повторно, конкретный, уникальный, «самый...»', 'the sun, the best film, the room we booked'],
        ['нет артикля', 'Обобщения, языки, еда, спорт, обычные страны', 'Music helps me · in Germany · have breakfast'],
      ],
    },
    compare: [
      {
        wrong: 'She is engineer. / I have a hour.',
        right: 'She is an engineer. / I have an hour.',
        why: 'Перед профессией нужен a/an. В слове «hour» буква h немая, звук гласный [ауэ] → поэтому «an».',
      },
    ],
    examples: [
      { text: 'She is an engineer living in the Netherlands.', translation: 'Она инженер, живущая в Нидерландах.', note: 'an engineer (профессия) + the Netherlands (страна во мн.ч.).' },
    ],
  },
  {
    id: 'en_05_quantifiers',
    level: 'A1',
    order: 5,
    title: 'Много / мало / немного (some, any, much, many, few, little)',
    summary: 'Как делить слова на «можно посчитать» и «нельзя посчитать» + хитрые ловушки',
    formulaChips: ['Можно посчитать → many / (a) few', 'Нельзя посчитать → much / (a) little', 'Для всего → a lot of / some / any'],
    explanation:
      'В английском все предметы делятся на **исчисляемые** (1 книга, 2 книги — *books*) и **неисчисляемые** (вода, время, деньги, советы — *water, time, money, advice*). Неисчисляемые **всегда в единственном числе** и с ними нельзя ставить «a» или «-s».',
    steps: [
      '**some vs any:** **some** — в обычных утверждениях (*I have some ideas*) и вежливых предложениях (*Would you like some tea?*). **any** — в вопросах и отрицаниях (*Do you have any time? I don’t have any*).',
      '**many vs much:** в обычной речи проще говорить **a lot of** — оно подходит ко всему в утверждениях! А **many** (штуки) и **much** (жидкости/абстракции) чаще используют в вопросах и отрицаниях (*How much time?*, *Not many people*).',
      '**Тонкая разница a few / a little vs few / little:** с артиклем **a** = «немного, но **хватит**» (позитив). БЕЗ артикля **a** = «мало, **не хватает**» (негатив).',
      '**Слова-ловушки (в русском мн.ч., а в английском НЕисчисляемые!):** *advice* (советы), *news* (новости), *information*, *money* (деньги), *luggage* (багаж), *furniture* (мебель), *hair* (волосы), *progress*, *research*. С ними всегда глагол **is**!',
    ],
    table: {
      headers: ['Слово', 'Штуки (можно посчитать)', 'Масса (нельзя посчитать)', 'Оттенок'],
      rows: [
        ['a few / a little', 'a few friends', 'a little time', 'немного, но достаточно (+)'],
        ['few / little', 'few friends', 'little time', 'мало, не хватает (−)'],
        ['many / much', 'many tasks', 'much work', 'много (чаще в ? и −)'],
        ['a lot of / plenty of', 'a lot of ideas', 'a lot of water', 'много (универсально в +)'],
      ],
    },
    compare: [
      {
        wrong: 'He gave me a good advice. / The news are great.',
        right: 'He gave me good advice (a piece of advice). / The news is great.',
        why: '«advice» и «news» неисчисляемые: без «a», без множественного числа и с глаголом «is».',
      },
    ],
    examples: [
      { text: 'We have a little time left, so don’t worry.', translation: 'У нас осталось немного времени, так что не переживай.', note: 'a little = немного, но нам хватит.' },
      { text: 'News travels fast, and this advice is really useful.', translation: 'Новости разносятся быстро, и этот совет очень полезен.', note: 'News и advice → глагол в ед.ч. (travels / is).' },
    ],
  },
  {
    id: 'en_06_present_continuous_stative',
    level: 'A1',
    order: 6,
    title: 'Present Continuous vs Simple и глаголы состояния (Stative Verbs)',
    summary: 'Когда добавлять -ing, а каким глаголам это запрещено',
    formulaChips: ['Прямо сейчас / временный период / личный план', '→', 'am / is / are + глагол-ing'],
    explanation:
      'Если **Present Simple** — это «вообще и регулярно» (*I drink coffee*), то **Present Continuous** (**am/is/are + V-ing**) — это **процесс прямо сейчас** (*I’m drinking coffee*), временная ситуация (*I’m staying in Berlin this week*) или **твёрдый личный план** на ближайшее будущее (*I’m flying tomorrow*).',
    steps: [
      '**Как отличить:** спросите себя — «Это происходит прямо сейчас в процессе или это привычка вообще?». Процесс → **-ing**. Привычка → **Simple**.',
      '**Глаголы состояния (Stative Verbs) НЕ любят -ing:** чувства, мысли и владение нельзя «делать в процессе»: *know, understand, believe, remember, want, need, prefer, love, hate, own, belong, seem, mean*.',
      '**Исключения со сменой смысла:** *I **think*** (я считаю / мнение) vs *I’**m thinking** about...* (я сейчас обдумываю). *I **have** a car* (владею) vs *I’**m having** dinner* (ужинаю — действие!).',
    ],
    compare: [
      {
        wrong: 'I am knowing him for years. / I am wanting a coffee.',
        right: 'I know him. / I want a coffee.',
        why: '«know» и «want» — глаголы состояния, их не ставят в Continuous.',
      },
    ],
    examples: [
      { text: 'I’m flying to Berlin on Friday.', translation: 'Я лечу в Берлин в пятницу.', note: 'Билет куплен, личный план → Present Continuous.' },
      { text: 'I’m thinking about learning a third language.', translation: 'Я подумываю выучить третий язык.', note: 'Здесь think = процесс размышления → можно -ing.' },
    ],
  },
  {
    id: 'en_07_past_simple_there',
    level: 'A1',
    order: 7,
    title: 'Past Simple (прошлое) и конструкция There is / There are',
    summary: 'Как рассказывать о вчерашнем дне и говорить, что где-то что-то есть или было',
    formulaChips: ['Обычный глагол: + -ed / V2', 'Вопрос и −: did / didn’t + V1', 'There is (1) / There are (много)'],
    explanation:
      '**Past Simple** — это простое завершённое действие в прошлом (*вчера, на прошлой неделе, в 2022 году*). К правильным глаголам добавляется **-ed** (*worked*), а у неправильных берётся **2-я форма** (*went, saw*). А конструкция **There is / There are** нужна, когда вы впервые сообщаете, что где-то что-то находится: в русском мы начинаем с места («На столе книга»), а в английском — с **There is** (*There is a book on the table*).',
    steps: [
      '**Вопросы и отрицания в Past Simple:** приходит помощник **did / didn’t** и **забирает прошлое время на себя**, поэтому глагол возвращается в 1-ю форму: *Did you **go**?* (не went!).',
      '**Глагол to be (was / were) — самостоятельный:** ему **did** НЕ нужен! *I **was** tired*, *I **wasn’t** ready*, ***Were** you there?*',
      '**There is / are в прошлом:** просто меняйте is/are на **was/were**: *There **was** a café here*, *There **weren’t** many people*.',
    ],
    compare: [
      {
        wrong: 'Did you went there? / Did you were at home?',
        right: 'Did you go there? / Were you at home?',
        why: 'После «did» глагол всегда чистый (go). А с «was/were» помощник «did» вообще не используется.',
      },
    ],
    examples: [
      { text: 'There weren’t many people at the cinema yesterday.', translation: 'Вчера в кинотеатре было немного людей.', note: 'Множественное число в прошлом → There weren’t.' },
      { text: 'When did you move to this city?', translation: 'Когда ты переехал в этот город?', note: 'Did + чистый глагол move.' },
    ],
  },
  {
    id: 'en_08_all_future_basics',
    level: 'A1',
    order: 8,
    title: 'Будущее время: 4 способа (will vs going to vs -ing)',
    summary: 'Почему в английском не всегда говорят «will» и как выбрать нужный вариант за секунду',
    formulaChips: ['Спонтанно → will', 'Задумал заранее → going to', 'Договорились → Present Cont.', 'Расписание → Present Simple'],
    explanation:
      'Новички везде ставят **will**, но носители различают, **насколько заранее вы это решили**. Если идея пришла в голову **прямо сейчас** в разговоре («Ладно, я позвоню ему») — это **will**. Если вы уже **думали об этом раньше** («Собираюсь выучить немецкий») — это **be going to**. Если уже **назначена встреча или куплен билет** — **Present Continuous**.',
    table: {
      headers: ['Форма', 'Когда использовать', 'Пример'],
      rows: [
        ['will + V1', 'Решение прямо сейчас, обещание, прогноз', 'I’ll text you later. (Напишу тебе позже)'],
        ['be going to + V1', 'Заранее обдуманный план; очевидные признаки', 'I’m going to learn German. · Look at the clouds — it’s going to rain.'],
        ['Present Continuous', 'Твёрдая договорённость (дата/время/билет)', 'We’re meeting at 7pm. (Мы встречаемся в 7)'],
        ['Present Simple', 'Официальное расписание (транспорт, кино)', 'The flight departs at 10:00.'],
      ],
    },
    compare: [
      {
        wrong: 'I already bought tickets, I will fly to Rome on Friday.',
        right: 'I already bought tickets, I’m flying to Rome on Friday.',
        why: 'Билеты уже куплены — это твёрдый план, а не спонтанное решение, поэтому естественнее Present Continuous.',
      },
    ],
    examples: [
      { text: 'Hold on, I’ll grab my charger and we’re leaving in five minutes.', translation: 'Подожди, я схвачу зарядку, и мы выходим через 5 минут.', note: '«I’ll grab» — спонтанно сейчас; «we’re leaving» — уже решённый план.' },
    ],
  },

  // ============================================================================
  // A2 — ПОВСЕДНЕВНАЯ ГРАММАТИКА (7 тем)
  // ============================================================================
  {
    id: 'en_09_present_perfect_vs_past',
    level: 'A2',
    order: 9,
    title: 'Present Perfect vs Past Simple (самая важная разница)',
    summary: 'Когда говорить «I have done», а когда «I did» — без головной боли',
    formulaChips: ['Результат / опыт к СЕЙЧАС → have/has + V3', 'Конкретное прошлое (когда?) → Past Simple (V2)'],
    explanation:
      'Главный секрет **Present Perfect** (**have/has + V3**): он про **НАСТОЯЩЕЕ**, а не про прошлое! Он отвечает на вопрос **«Что мы имеем к этому моменту?»** (ваш жизненный опыт, свежая новость, результат налицо). Как только в предложении появляется **закрытое время в прошлом** (*вчера, час назад, в 2022, прошлой зимой*) — связь с настоящим обрывается, и нужен только **Past Simple**.',
    steps: [
      '**Present Perfect (have/has + V3):** когда время **не указано** или **ещё не закончилось** (*today, this week, ever, never, just, already, yet, recently*). Пример: *I’ve lost my keys* (и сейчас не могу открыть дверь!).',
      '**Past Simple (V2):** когда вы отвечаете на вопрос **«Когда?»** (*yesterday, 2 hours ago, last week, in 2021, when I was a kid*). Пример: *I lost my keys yesterday.*',
      '**Типичный диалог:** сначала новость в Perfect (*I’ve been to Zurich!*), а потом детали в Past Simple (*Really? When did you go? — I went last winter.*).',
      '**been to vs gone to:** *He’s **been** to Italy* = съездил и **вернулся**. *He’s **gone** to Italy* = уехал и **всё ещё там**.',
    ],
    compare: [
      {
        wrong: 'I have seen this movie yesterday.',
        right: 'I saw this movie yesterday.',
        why: '«Yesterday» — закрытый прошлый день. С ним Present Perfect запрещён, нужен только Past Simple.',
      },
    ],
    examples: [
      { text: 'I’ve been to Zurich twice. I went there last winter.', translation: 'Я был в Цюрихе дважды. Я ездил туда прошлой зимой.', note: 'Сначала опыт за жизнь (have been), потом точное время (went).' },
      { text: 'She hasn’t replied yet.', translation: 'Она ещё не ответила.', note: 'Результат на данный момент (yet) → Present Perfect.' },
    ],
  },
  {
    id: 'en_10_modals_present',
    level: 'A2',
    order: 10,
    title: 'Модальные глаголы: can, must, have to, should, might',
    summary: 'Как выразить умение, обязанность, запрет, совет и вероятность',
    formulaChips: ['Модальный глагол', '→', 'Чистый глагол V1 (без «to» и без «-s»!)'],
    explanation:
      'Модальные глаголы — это «регуляторы отношения»: могу, должен, стоит, возможно. Они невероятно простые: **не меняются по лицам** (никакого *he cans* или *she musts*!) и после них сразу идёт **чистый глагол без «to»** (*You should go*). Единственные исключения с «to» — это **have to**, **ought to** и **be able to**.',
    steps: [
      '**must vs have to:** **must** — когда вы сами так решили (*I must call mom*). **have to** — внешнее правило или обстоятельства (*I have to wear a badge at work*). В прошлом и будущем вместо must всегда используется **had to / will have to**.',
      '**ОГРОМНАЯ разница в отрицании:** **mustn’t** = строго **НЕЛЬЗЯ** (запрет). **don’t have to** = **НЕ ОБЯЗАТЕЛЬНО** (хочешь — делай, хочешь — нет).',
      '**Степень уверенности (догадки):** **must** = почти 100% да (*He must be tired*), **might / may / could** = 50/50 (*It might rain*), **can’t** = 0%, точно нет (*That can’t be true!*).',
    ],
    table: {
      headers: ['Глагол', 'Смысл', 'Пример'],
      rows: [
        ['can / be able to', 'умение / возможность', 'I’ll be able to join tomorrow.'],
        ['must / have to', 'должен (сам / по правилам)', 'I have to finish this by 6pm.'],
        ['mustn’t', 'ЗАПРЕЩЕНО (нельзя!)', 'You mustn’t share your password.'],
        ['don’t have to / needn’t', 'НЕ ОБЯЗАТЕЛЬНО', 'You don’t have to stay late.'],
        ['should / ought to', 'совет («стоит / лучше бы»)', 'You should try this shortcut.'],
        ['may / might / could', 'возможно (~50%)', 'It might rain later.'],
      ],
    },
    compare: [
      {
        wrong: 'You mustn’t come if you’re busy.',
        right: 'You don’t have to come if you’re busy.',
        why: '«mustn’t» значит «тебе запрещено приходить». Если имеете в виду «не обязательно», говорите «don’t have to».',
      },
    ],
    examples: [
      { text: 'You mustn’t share your password, and you don’t have to memorize it if you use a manager.', translation: 'Нельзя делиться паролем, но запоминать его необязательно, если пользуешься менеджером.' },
    ],
  },
  {
    id: 'en_11_past_continuous',
    level: 'A2',
    order: 11,
    title: 'Past Continuous: фон и прерванное действие в прошлом',
    summary: 'was / were + V-ing — как нарисовать «кинокадр» из прошлого',
    formulaChips: ['Длинный фон (was/were + V-ing)', '+', 'when', '+', 'Короткое событие (Past Simple)'],
    explanation:
      'Представьте сцену из фильма: на фоне что-то **долго шло** (*Я слушал подкаст...*), и вдруг **бац — короткое событие** (*...когда ты позвонил*). Вот длинный фон — это **Past Continuous** (**was/were + V-ing**), а короткий «бац» — **Past Simple**.',
    steps: [
      '**Точный момент в прошлом:** если вы говорите, что делали в конкретную минуту (*At 8pm yesterday I **was coding***), нужен Past Continuous.',
      '**Два параллельных фона:** связка **while** (пока): *While I **was cooking**, she **was setting** the table.*',
      '**Фон + прерывание:** связка **when** (когда): *I **was walking** home when it **started** to rain.*',
    ],
    compare: [
      {
        wrong: 'When you called, I listened to a podcast.',
        right: 'When you called, I was listening to a podcast.',
        why: '«listened» звучит так, будто вы сначала взяли трубку, а потом включили подкаст. Для фона процесса нужно «was listening».',
      },
    ],
    examples: [
      { text: 'I was listening to a podcast when you called.', translation: 'Я слушал подкаст, когда ты позвонил.', note: 'Длинный фон (was listening) + короткое событие (called).' },
    ],
  },
  {
    id: 'en_12_comparatives_adverbs',
    level: 'A2',
    order: 12,
    title: 'Сравнения, «чем..., тем...» и too / enough',
    summary: 'big → bigger, interesting → more interesting, исключения и куда ставить enough',
    formulaChips: ['Короткое слово → + -er / the -est', 'Длинное слово → more / the most', 'the + сравн..., the + сравн...'],
    explanation:
      'Чтобы сравнить два предмета: к **коротким** прилагательным (1–2 слога) клеим **-er** (*fast → faster*), перед **длинными** ставим **more** (*more useful*). Для «самый...» — **the ...-est** или **the most ...**. Чтобы сказать «такой же как» — используйте **as ... as** (*as fast as*).',
    steps: [
      '**3 главных исключения:** **good** → better → the best · **bad** → worse → the worst · **far** → farther/further → the farthest/furthest.',
      '**Конструкция «Чем..., тем...»:** просто ставьте **The + сравнение** в обе части: ***The more** you practice, **the easier** it gets.*',
      '**Порядок слов с too и enough:** **too** всегда ПЕРЕД прилагательным (*too cold*). А **enough** хитрый: **ПОСЛЕ** прилагательного (*fast **enough***), но **ПЕРЕД** существительным (***enough** time*).',
      '**Усилители «намного / чуть-чуть»:** перед сравнением можно ставить **much / far / a lot** (*much better*) или **a bit / slightly** (*a bit cheaper*). Никогда не говорите *more better*!',
    ],
    compare: [
      {
        wrong: 'It’s enough fast. / This is more better.',
        right: 'It’s fast enough. / This is much better.',
        why: '«enough» стоит ПОСЛЕ прилагательного (fast enough). А «better» уже сравнительное — «more» к нему добавлять нельзя.',
      },
    ],
    examples: [
      { text: 'The more you practice, the easier it gets.', translation: 'Чем больше практикуешься, тем легче становится.' },
      { text: 'It’s fast enough, and we have enough space.', translation: 'Это достаточно быстро, и у нас достаточно места.', note: 'fast enough (после прил.), но enough space (перед сущ.).' },
    ],
  },
  {
    id: 'en_13_prepositions',
    level: 'A2',
    order: 13,
    title: 'Предлоги времени и места: in / on / at, by vs until',
    summary: 'Визуальная пирамида AT → ON → IN и разница между «к пятнице» и «до пятницы»',
    formulaChips: ['AT = точка (время / адрес)', 'ON = поверхность / день', 'IN = внутри объёма / месяц / год'],
    explanation:
      'Представьте пирамиду от самого узкого к самому широкому. **AT** — это точечное время (*at 7pm*) и конкретная точка-место (*at the station*). **ON** — это один день/дата (*on Monday*) и плоская поверхность (*on the table*). **IN** — это большой период (*in May, in 2026*) и пространство внутри (*in the room, in Berlin*).',
    steps: [
      '**by vs until (частая ошибка!):** **by** = **дедлайн, не позже** (*Finish it **by** Friday* — можно и в среду!). **until** = **длится непрерывно до момента** (*I’ll work **until** 6pm*).',
      '**during vs for:** **during** + событие/существительное (*during the movie* — во время фильма). **for** + отрезок времени (*for two hours* — в течение двух часов).',
      '**through vs across:** **through** = сквозь объём (*through the tunnel, through the forest*). **across** = по поверхности с одной стороны на другую (*across the street*).',
    ],
    table: {
      headers: ['Предлог', 'Время', 'Место / Движение'],
      rows: [
        ['at', 'at 7pm, at night, at the weekend', 'at home, at work, at the station'],
        ['on', 'on Monday, on May 5th, on my birthday', 'on the table, on the 2nd floor, on the bus'],
        ['in', 'in May, in 2026, in the morning, in 10 min', 'in Berlin, in the room, in the car'],
        ['by / until', 'by Friday (к сроку) · until Friday (вплоть до)', 'by the window (рядом с окном)'],
        ['through / across', '—', 'through the tunnel (сквозь) · across the street (через)'],
      ],
    },
    compare: [
      {
        wrong: 'I’ll finish the report until Friday. / I slept during 8 hours.',
        right: 'I’ll finish the report by Friday. / I slept for 8 hours.',
        why: 'Дедлайн — всегда «by». Отрезок времени в часах/днях — всегда «for», а не «during».',
      },
    ],
    examples: [
      { text: 'I’ll finish the report by Friday, so I’m working until 7pm today.', translation: 'Я закончу отчёт к пятнице, поэтому сегодня работаю до 7 вечера.' },
    ],
  },
  {
    id: 'en_14_cond_0_1',
    level: 'A2',
    order: 14,
    title: 'Условные предложения: Zero и First Conditional (Если...)',
    summary: 'Главный секрет: почему после «if» и «when» нельзя ставить «will»',
    formulaChips: ['Zero (всегда правда): If + Present, Present', 'First (реально в будущем): If + Present, will + V1'],
    explanation:
      'В русском мы говорим «Если завтра **пойдёт** дождь, я **останусь** дома» — оба глагола в будущем. В английском это строгий запрет: **после союзов времени и условия «will» не ставится!** В части с **if / when / as soon as / unless** всегда стоит обычное **Present Simple**, а **will** живёт только во второй части.',
    steps: [
      '**Zero Conditional (законы природы и привычки):** *If you heat ice, it melts.* (Обе части в Present Simple).',
      '**First Conditional (реальный план на будущее):** *If it **rains** tomorrow, we **will stay** home.*',
      '**unless = «если НЕ»:** *Unless we leave now* (= If we don’t leave now). Отрицание уже внутри слова *unless*, второе *not* не нужно!',
      '**in case = «на случай, если»:** *Take an umbrella **in case** it rains.* (Тоже Present Simple после него).',
    ],
    compare: [
      {
        wrong: 'If I will have time tomorrow, I will call you.',
        right: 'If I have time tomorrow, I will call you.',
        why: 'После «if» (а также when, as soon as, before, until) будущее время «will» НЕ используется — ставьте Present Simple.',
      },
    ],
    examples: [
      { text: 'Take an umbrella in case it rains.', translation: 'Возьми зонт на случай, если пойдёт дождь.' },
      { text: 'Unless we leave now, we’ll miss the bus.', translation: 'Если мы не выйдем сейчас, мы опоздаем на автобус.', note: 'Unless = if ... not.' },
    ],
  },
  {
    id: 'en_15_phrasal_verbs',
    level: 'A2',
    order: 15,
    title: 'Фразовые глаголы: как они работают и топ самых нужных',
    summary: 'Глагол + короткий предлог, который полностью меняет смысл (give up, figure out, put off)',
    formulaChips: ['turn off the TV = turn the TV off', 'С местоимением ТОЛЬКО ВНУТРИ: turn it off!'],
    explanation:
      'Носители английского редко говорят книжные слова вроде *postpone* или *extinguish* — в живой речи они используют **фразовые глаголы** (*put off*, *put out*). Главная хитрость: многие фразовые глаголы можно **разделять** словом посередине (*turn the music down*), а если вместо слова стоит местоимение (**it / him / them**), его **ОБЯЗАТЕЛЬНО** ставить внутрь: **turn it down**!',
    steps: [
      '**Разделяемые (местоимение только внутри!):** *turn on/off, pick up, put off, give up, figure out, look up*. Правильно: *figure **it** out*, *pick **him** up*.',
      '**Неразделяемые (всегда вместе):** *look after* (присматривать), *look forward to* (ждать с нетерпением), *run into* (случайно встретить), *get over* (пережить), *come across* (наткнуться). Правильно: *look after **him*** (нельзя *look him after*).',
    ],
    table: {
      headers: ['Фразовый глагол', 'Значение', 'Живой пример'],
      rows: [
        ['figure out', 'разобраться, понять', 'Let’s figure it out together.'],
        ['put off', 'откладывать на потом', 'Don’t put off this task.'],
        ['carry on / keep on', 'продолжать', 'Carry on with your work.'],
        ['come across', 'случайно наткнуться', 'I came across a great article.'],
        ['get along (with)', 'ладить с кем-то', 'We get along really well.'],
        ['bring up', 'поднять тему; вырастить', 'Good point, glad you brought it up.'],
        ['end up', 'в итоге оказаться', 'We ended up staying all night.'],
      ],
    },
    compare: [
      {
        wrong: 'I’ll figure out it. / Turn off it.',
        right: 'I’ll figure it out. / Turn it off.',
        why: 'Местоимения (it, them, him) в разделяемых фразовых глаголах всегда встают СТРОГО внутрь.',
      },
    ],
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
    title: 'Present Perfect Continuous vs Simple (процесс vs результат)',
    summary: '«Я учу это уже 2 часа» против «Я выучил 50 слов»',
    formulaChips: ['Как долго идёт процесс? → have/has been + V-ing', 'Сколько уже готово? → have/has + V3'],
    explanation:
      'Оба времени связывают прошлое с настоящим, но фокус разный. **Present Perfect Continuous** (**have/has been + V-ing**) подчёркивает **длительность процесса** — вы начали раньше и всё ещё в процессе (или только что закончили, и это видно: *I’ve been running* — весь в поту). **Present Perfect Simple** (**have/has + V3**) подчёркивает **готовый результат или цифру**.',
    steps: [
      '**Вопрос «Как долго?» (How long?):** почти всегда **Continuous** (*How long **have you been studying** German?*).',
      '**Вопрос «Сколько штук / раз?» (How many?):** всегда **Simple** (*I’**ve learned** 50 words this week.*).',
      '**Глаголы состояния (know, have, be):** даже с «How long?» остаются в **Simple**! *I’**ve known** him for 5 years* (не *have been knowing*).',
    ],
    compare: [
      {
        wrong: 'I am studying German for 6 months.',
        right: 'I have been studying German for 6 months.',
        why: 'Если действие началось в прошлом и длится ДО сих пор («уже 6 месяцев»), нельзя говорить «I am studying» — нужен Present Perfect Continuous.',
      },
    ],
    examples: [
      { text: 'How long have you been studying German?', translation: 'Как давно ты учишь немецкий?', note: 'Длительность процесса → have been studying.' },
      { text: 'I’ve already learned fifty new words this week.', translation: 'Я уже выучил пятьдесят новых слов на этой неделе.', note: 'Конкретная цифра/результат → have learned.' },
    ],
  },
  {
    id: 'en_17_past_perfect',
    level: 'B1',
    order: 17,
    title: 'Past Perfect: «прошлое до прошлого»',
    summary: 'had + V3 — как показать, что одно событие в прошлом случилось раньше другого',
    formulaChips: ['Событие 1 (раньше): had + V3', '→', 'Событие 2 (позже): Past Simple (V2)'],
    explanation:
      'Представьте две точки на линии прошлого. Вы пришли в кинотеатр в 19:10, но фильм начался в 19:00. Чтобы слушатель сразу понял, что фильм начался **ЕЩЁ ДО** вашего прихода, для более раннего события ставят **Past Perfect** (**had + V3**): *When I arrived, the film **had already started**.*',
    steps: [
      '**Простое правило:** если события идут строго по порядку (*I woke up, made coffee, and left*) — Past Perfect **не нужен**, хватит обычного Past Simple.',
      '**Когда он реально нужен:** когда вы прыгаете назад во времени или говорите **by the time** (к тому времени как), **already**, **before**.',
      '**Past Perfect Continuous (had been + V-ing):** показывает, как долго тянулся процесс до той точки в прошлом (*I was exhausted because I **had been driving** for 6 hours*).',
    ],
    compare: [
      {
        wrong: 'When we got to the café, it already closed.',
        right: 'When we got to the café, it had already closed.',
        why: 'Кафе закрылось ДО того, как вы пришли → «had already closed».',
      },
    ],
    examples: [
      { text: 'By the time we got to the café, they had already closed.', translation: 'К тому времени как мы дошли до кафе, они уже закрылись.' },
      { text: 'She had been living in Berlin for three years before she moved.', translation: 'Она прожила в Берлине три года, прежде чем переехала.' },
    ],
  },
  {
    id: 'en_18_second_cond',
    level: 'B1',
    order: 18,
    title: 'Second Conditional: мечты, советы и «если бы сейчас...»',
    summary: 'If + Past Simple, would + V1 — воображаемые ситуации в настоящем',
    formulaChips: ['If + Past Simple (V2 / were)', '→', 'would / could / might + V1'],
    explanation:
      'Когда вы фантазируете о том, **чего сейчас нет** («Если бы у меня было больше времени...», «Если бы мы жили в одном городе...»), в английском время сдвигается на один шаг назад: после **If** ставится **Past Simple** (хотя речь про СЕЙЧАС!), а во второй части — **would + глагол**.',
    steps: [
      '**Главный совет:** формула **If I were you, I would...** (На твоём месте я бы...).',
      '**was или were?** В формальном английском со всеми лицами (даже *I / he / she / it*) ставят **were**: *If I **were** rich...*. В разговорной речи *was* тоже встречается, но *If I were you* — всегда с **were**.',
      '**Не только would:** вместо *would* можно ставить **could** (мог бы) или **might** (возможно, сделал бы).',
    ],
    compare: [
      {
        wrong: 'If I would have more time, I would travel more.',
        right: 'If I had more time, I would travel more.',
        why: 'После «If» НИКОГДА не ставится «would»! В части с «If» — только Past Simple (had).',
      },
    ],
    examples: [
      { text: 'If we lived closer, we would meet every weekend.', translation: 'Если бы мы жили ближе, мы бы виделись каждые выходные.' },
    ],
  },
  {
    id: 'en_19_passive_all',
    level: 'B1',
    order: 19,
    title: 'Пассивный залог (Passive Voice): все времена в одной таблице',
    summary: 'Одна формула BE + V3, которая работает в любом времени',
    formulaChips: ['BE (в нужном времени)', '+', 'V3 (3-я форма глагола)', '+ by (кем)'],
    explanation:
      'В английском пассив используют в разы чаще, чем в русском — особенно в IT, новостях и деловых письмах (*The bug was fixed*, *Your order is being processed*). Вам не нужно учить 8 разных формул: суть всегда одна — **глагол BE в нужном времени + V3**. Меняется только **be**, а **V3** стоит на месте!',
    steps: [
      '**by vs with:** кем сделано — **by** (*written **by** a developer*). Чем/каким инструментом — **with** (*cut **with** a knife*).',
      '**Лайфхак для Continuous Passive:** видите слово «прямо сейчас обрабатывается» → просто вставьте **being** перед V3 (*is **being** updated*).',
      '**С модальными глаголами:** *can / must / should + **be** + V3* (*This **can be done** today*).',
    ],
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
      { text: 'Your request is currently being processed.', translation: 'Ваш запрос сейчас обрабатывается.', note: 'Процесс прямо сейчас → is being + V3.' },
    ],
  },
  {
    id: 'en_20_gerund_infinitive',
    level: 'B1',
    order: 20,
    title: 'Когда ставить V-ing, когда to + V, а когда чистый глагол',
    summary: 'Чёткие правила без угадывания + 4 глагола, которые меняют смысл',
    formulaChips: ['После предлога → V-ing', 'Цель / после прил. → to V', 'make / let / модальные → голый V1'],
    explanation:
      'Когда в английском идут два глагола подряд, второй нужно как-то оформить: с **-ing** (*enjoy reading*), с **to** (*want to read*) или вообще **голым** (*let me read*). Вместо слепой зубрёжки запомните 3 железных правила ниже — они закрывают 80% случаев.',
    steps: [
      '**Всегда V-ing (герундий):** после **ЛЮБОГО предлога** (*good **at** coding*, *thank you **for** coming*, *look forward **to** seeing you*), в роли подлежащего (***Learning** languages is fun*), и после глаголов удовольствия/избегания (*enjoy, avoid, mind, finish, suggest, recommend, keep, miss, admit*).',
      '**Всегда to + V (инфинитив):** чтобы назвать **цель** (*I came here **to learn***), после **прилагательных** (*easy **to use***, *happy **to help***), и после глаголов планов/решений (*want, decide, hope, plan, promise, offer, refuse, manage, afford*).',
      '**Всегда голый V1 (без to):** после **let** (позволить), **make** (заставить/рассмешить), **had better** (лучше бы) и **would rather** (предпочёл бы): *He **made me laugh***, *She **let me go***.',
    ],
    table: {
      headers: ['Глагол (меняет смысл!)', '+ V-ing', '+ to + V'],
      rows: [
        ['stop', 'бросить / прекратить (stop worrying)', 'остановиться ради чего-то (stop to rest)'],
        ['remember / forget', 'воспоминание о прошлом', 'не забыть сделать задачу'],
        ['try', 'попробовать как эксперимент', 'постараться, приложить усилие'],
        ['regret', 'сожалеть о сделанном в прошлом', 'с сожалением сообщить (формально)'],
      ],
    },
    compare: [
      {
        wrong: 'I look forward to see you. / He made me to wait.',
        right: 'I look forward to seeing you. / He made me wait.',
        why: 'В «look forward to» слово «to» — это предлог (после него V-ing). А после «make» частица «to» не ставится.',
      },
    ],
    examples: [
      { text: 'Try restarting the server — it might fix the issue.', translation: 'Попробуй перезапустить сервер — это может решить проблему.', note: 'Эксперимент → try + V-ing.' },
      { text: 'He made me laugh, and she let me choose the movie.', translation: 'Он рассмешил меня, а она позволила мне выбрать фильм.', note: 'make / let + кто + голый глагол.' },
    ],
  },
  {
    id: 'en_21_reported_speech',
    level: 'B1',
    order: 21,
    title: 'Косвенная речь и вежливые вопросы (Reported Speech)',
    summary: 'Как пересказать чужие слова и почему в «Could you tell me...» порядок слов прямой',
    formulaChips: ['Пересказ прошлого: время на шаг назад', 'Косвенный вопрос: ... + wh-/if + Кто + Глагол (без do/does!)'],
    explanation:
      'Когда вы пересказываете в прошлом то, что кто-то сказал (*Он сказал, что занят*), в английском действует правило **сдвига времени на шаг назад** (Backshift): *«I am busy»* превращается в *He said he **was** busy*. А вторая суперполезная вещь — **косвенные вопросы** (*Не подскажете, где...?*): внутри них порядок слов **обычный прямой**, без *do / does / did*!',
    steps: [
      '**Как сдвигаются времена:** Present → Past · Past / Present Perfect → Past Perfect (**had + V3**) · **will → would** · **can → could**.',
      '**Когда можно НЕ сдвигать:** если факт всё ещё актуален прямо сейчас (*She said she lives in Berlin* — и она до сих пор там живёт).',
      '**say vs tell:** после **tell** ВСЕГДА нужно указать, КОМУ (*He **told me** that...*). После **say** — без человека (*He **said** that...*, или *said **to me***).',
      '**Косвенные вопросы (Could you tell me / I wonder / She asked):** после вопросительного слова (или **if / whether** для вопросов да/нет) ставьте **Кто + Глагол** как в обычном утверждении!',
    ],
    compare: [
      {
        wrong: 'Could you tell me what time does the movie start?',
        right: 'Could you tell me what time the movie starts?',
        why: '«Could you tell me» уже сделало фразу вопросом. Вторая часть идёт с прямым порядком слов — без «does»!',
      },
    ],
    examples: [
      { text: 'Could you tell me what time the movie starts?', translation: 'Не подскажете, во сколько начинается фильм?', note: 'Прямой порядок: the movie starts.' },
      { text: 'He promised he would send the files the next day.', translation: 'Он пообещал, что пришлёт файлы на следующий день.', note: 'will → would при пересказе.' },
    ],
  },
  {
    id: 'en_22_relatives_used_to',
    level: 'B1',
    order: 22,
    title: 'Определительные придаточные (who/which/that) и used to',
    summary: 'Когда нельзя ставить «that», и разница между «раньше делал» и «привык делать»',
    formulaChips: ['С запятыми (доп. инфо) → ТОЛЬКО who / which', 'used to + V1 = раньше', 'be/get used to + V-ing = привык'],
    explanation:
      'В этой теме две частые ловушки уровня B1. Первая — слова **who / which / that**: если придаточное выделено **запятыми** (это просто добавочная деталь, которую можно выкинуть), слово **that** ставить **ЗАПРЕЩЕНО** — только **who** (люди) или **which** (вещи). Вторая — путаница между **used to** (прошлые привычки) и **be used to** (привычка сейчас).',
    steps: [
      '**used to + V1 (раньше было, сейчас нет):** *I **used to live** in Almaty* (Раньше я жил в Алматы). Отрицание: *I **didn’t use to** like coffee*.',
      '**would + V1 (воспоминания):** тоже про повторяющиеся действия в прошлом (*We **would walk** by the sea*), но **не работает с состояниями** (*live, have, love* — для них только *used to*).',
      '**be used to + V-ing / сущ. (уже привык):** *I **am used to** waking up early.* (После **to** здесь идёт **-ing**!).',
      '**get used to + V-ing / сущ. (привыкать — процесс):** *I finally **got used to** working remotely.*',
    ],
    compare: [
      {
        wrong: 'My brother, that lives in Berlin, is a doctor. / I am used to wake up early.',
        right: 'My brother, who lives in Berlin, is a doctor. / I am used to waking up early.',
        why: 'После запятой «that» нельзя (нужно «who»). В «be used to» слово «to» — предлог, поэтому после него V-ing.',
      },
    ],
    examples: [
      { text: 'My brother, who lives in Berlin, speaks fluent German.', translation: 'Мой брат, который живёт в Берлине, свободно говорит по-немецки.', note: 'Есть запятые → только who.' },
      { text: 'It took a month, but I finally got used to working remotely.', translation: 'Это заняло месяц, но я наконец привык работать удалённо.', note: 'get used to + V-ing.' },
    ],
  },

  // ============================================================================
  // B2 — УВЕРЕННЫЙ УРОВЕНЬ (7 тем)
  // ============================================================================
  {
    id: 'en_23_third_mixed_cond',
    level: 'B2',
    order: 23,
    title: 'Third Conditional и Mixed Conditionals (вся система условных)',
    summary: '«Если бы тогда сделал...» и как связать прошлое с настоящим',
    formulaChips: ['3rd (прошлое): If had V3 → would have V3', 'Mix 1 (прошлое → сейчас): If had V3 → would V1', 'Mix 2 (вообще → прошлое): If V2 → would have V3'],
    explanation:
      '**Third Conditional** — это машина времени для сожалений о прошлом, которое уже не изменить (*Если бы я знал тогда, я бы сказал тебе*). А **Mixed Conditionals** просто смешивают две половинки от 2-го и 3-го типа: например, **поступок в прошлом** влияет на **результат прямо сейчас** (*Если бы я вчера лёг пораньше, я бы сейчас не хотел спать*).',
    table: {
      headers: ['Тип', 'Формула', 'Пример'],
      rows: [
        ['0 (факт)', 'If Present, Present', 'If you heat ice, it melts.'],
        ['1 (реально)', 'If Present, will + V1', 'If it rains, we’ll stay in.'],
        ['2 (сейчас нереально)', 'If Past Simple, would + V1', 'If I knew, I’d tell you.'],
        ['3 (прошлое нереально)', 'If had V3, would have V3', 'If I had known, I would have told you.'],
        ['Mix 1 (прошлое → сейчас)', 'If had V3, would + V1', 'If I had slept well, I wouldn’t be tired now.'],
        ['Mix 2 (характер → прошлое)', 'If Past Simple, would have V3', 'If I weren’t afraid of heights, I would have jumped.'],
      ],
    },
    compare: [
      {
        wrong: 'If I would have known, I would have told you.',
        right: 'If I had known, I would have told you.',
        why: 'В части с «If» никогда не бывает «would» — в 3-м типе там всегда «had + V3».',
      },
    ],
    examples: [
      { text: 'If I weren’t afraid of heights, I would have tried skydiving last summer.', translation: 'Если бы я не боялся высоты (вообще), я бы прыгнул с парашютом прошлым летом.', note: 'Mix 2: постоянный факт сейчас (weren’t) → действие в прошлом (would have tried).' },
    ],
  },
  {
    id: 'en_24_wish_rather_time',
    level: 'B2',
    order: 24,
    title: 'I wish, If only, would rather и It’s high time',
    summary: 'Как выразить сожаление, раздражение или «уже давно пора» — везде сдвиг времени назад',
    formulaChips: ['О настоящем: I wish + Past Simple', 'О прошлом: I wish + had V3', 'Раздражение: I wish + someone would V1'],
    explanation:
      'Вся группа этих выражений работает по одному красивому принципу: **чтобы показать «эх, жаль, что не так»**, глагол сдвигается **на шаг назад в прошлое**. О настоящем говорим через Past Simple (*I wish I **knew*** = жаль, что я сейчас не знаю), о прошлом — через Past Perfect (*I wish I **had started** earlier* = жаль, что не начал раньше).',
    steps: [
      '**Раздражение (I wish ... would):** когда бесит чужая привычка или погода, и вы хотите, чтобы это изменилось: *I wish it **would stop** raining!* (Со словом *I* так не говорят — себя нельзя «раздражённо попросить» через would).',
      '**It’s (high) time + Past Simple:** «Уже давно пора...»: *It’s high time we **left**.* (Хоть и Past Simple, смысл — прямо сейчас!).',
      '**I’d rather (я бы предпочёл):** если про себя — чистый глагол (*I’d rather **stay** home*). Если про **другого человека** — Past Simple (*I’d rather you **didn’t tell** anyone*).',
    ],
    examples: [
      { text: 'I wish it would stop raining!', translation: 'Хоть бы дождь уже перестал!', note: 'Раздражение по поводу ситуации → would + V1.' },
      { text: 'I’d rather you didn’t tell anyone yet.', translation: 'Я бы предпочёл, чтобы ты пока никому не говорил.', note: 'Другой человек (you) → Past Simple (didn’t tell).' },
    ],
  },
  {
    id: 'en_25_past_modals',
    level: 'B2',
    order: 25,
    title: 'Модальные глаголы в прошлом (must have / should have / needn’t have)',
    summary: 'Догадки о том, что уже случилось, упрёки и разница «не было нужно» vs «сделал зря»',
    formulaChips: ['must / might / can’t / should', '+', 'have + V3'],
    explanation:
      'Чтобы перенести догадку или совет в **прошлое**, просто приклейте **have + V3** после модального глагола: **must have done** = наверняка сделал (99%), **might / could have done** = возможно, сделал (50%), **can’t have done** = точно не мог сделать (0%), **should have done** = надо было сделать (упрёк или сожаление).',
    steps: [
      '**Главный нюанс B2 — didn’t need to vs needn’t have:**',
      '**didn’t need to do** = не было нужно (и вы, скорее всего, и **не делали**): *I didn’t need to wake up early, so I slept in.*',
      '**needn’t have done** = вы **СДЕЛАЛИ**, но потом оказалось **ЗРЯ**: *You **needn’t have bought** tickets — I already got them!*',
    ],
    compare: [
      {
        wrong: 'He must went home already.',
        right: 'He must have gone home already.',
        why: 'После модального глагола нельзя ставить Past Simple (went). Прошлое делается только через «have + V3».',
      },
    ],
    examples: [
      { text: 'You needn’t have bought tickets — I already got them!', translation: 'Зря ты купил билеты — я их уже взял!', note: 'Действие сделано зря → needn’t have + V3.' },
      { text: 'He might have missed the train.', translation: 'Возможно, он опоздал на поезд.', note: 'Догадка о прошлом (50%) → might have + V3.' },
    ],
  },
  {
    id: 'en_26_all_12_tenses',
    level: 'B2',
    order: 26,
    title: 'Единая карта всех 12 времён английского',
    summary: 'Не 12 разных правил, а простая таблица 3 времени × 4 оттенка смысла',
    formulaChips: ['3 времени: Past · Present · Future', '×', '4 оттенка: Факт · Процесс · Результат · Длительность'],
    explanation:
      'Пугающая цифра «12 времён» на деле — элементарная матрица **3 × 4**. Вы сначала выбираете **время** (Прошлое / Настоящее / Будущее), а потом **оттенок**: обычный факт (**Simple**), процесс в момент (**Continuous**), готовый результат к точке (**Perfect**) или сколько процесс длится к этой точке (**Perfect Continuous**).',
    steps: [
      '**Future Continuous (will be + V-ing):** процесс в конкретный момент будущего (*Tomorrow at 5pm I’**ll be flying** to Rome*).',
      '**Future Perfect (will have + V3):** будет уже готово **к** сроку в будущем (*By Friday I **will have finished** the project*).',
      '**Future Perfect Continuous (will have been + V-ing):** к моменту в будущем исполнится сколько-то времени процессу (*By December I **will have been studying** German for a year*).',
    ],
    table: {
      headers: ['Оттенок смысла', 'Past (Прошлое)', 'Present (Настоящее)', 'Future (Будущее)'],
      rows: [
        ['Simple (факт)', 'I worked (V2)', 'I work (V1 / Vs)', 'I will work'],
        ['Continuous (процесс)', 'I was working', 'I am working', 'I will be working'],
        ['Perfect (результат к точке)', 'I had worked', 'I have worked', 'I will have worked'],
        ['Perf. Cont. (длительность к точке)', 'I had been working', 'I have been working', 'I will have been working'],
      ],
    },
    examples: [
      { text: 'By December, I will have been studying German for a full year.', translation: 'К декабрю исполнится ровно год, как я учу немецкий.', note: 'Точка в будущем (by December) + длительность (for a year) → Future Perfect Continuous.' },
    ],
  },
  {
    id: 'en_27_discourse_markers',
    level: 'B2',
    order: 27,
    title: 'Связки речи: although vs despite, however, whereas, therefore',
    summary: 'Как звучать связно и взросло — и не путать союзы с предлогами',
    formulaChips: ['Although / Even though + Кто + Глагол', 'Despite / In spite of + Сущ. / V-ing'],
    explanation:
      'Уровень B2 слышно сразу по связкам: вместо бесконечных *but*, *and* и *so* появляются **although**, **despite**, **however**, **whereas** и **therefore**. Главная грамматическая ошибка здесь одна — путаница между **although** (после него нужно целое предложение с глаголом) и **despite / in spite of** (после них только существительное или **-ing**).',
    steps: [
      '**Контраст:** *although / even though* (хотя + глагол), *despite / in spite of* (несмотря на + сущ. / V-ing / *the fact that...*), *however / nevertheless* (однако / тем не менее), *whereas* (в то время как).',
      '**Причина и следствие:** *therefore / consequently* (следовательно), *due to / owing to* (из-за + существительное).',
      '**Добавление аргумента:** *moreover / furthermore / besides* (более того / к тому же).',
    ],
    compare: [
      {
        wrong: 'Despite it was raining, we went out. / Despite of the rain...',
        right: 'Despite the rain (Despite the fact that it was raining), we went out.',
        why: 'После «despite» никогда нет «of» (of есть только в «in spite of») и нельзя сразу ставить «it was».',
      },
    ],
    examples: [
      { text: 'Despite the tight deadline, the launch went smoothly.', translation: 'Несмотря на сжатые сроки, запуск прошёл гладко.', note: 'Despite + существительное (the tight deadline).' },
      { text: 'The plan is ambitious; nevertheless, it’s totally achievable.', translation: 'План амбициозный; тем не менее, он вполне достижим.' },
    ],
  },
  {
    id: 'en_28_causative',
    level: 'B2',
    order: 28,
    title: 'Каузатив: have / get something done («мне сделали»)',
    summary: 'Почему «I cut my hair» значит «подстриг себя сам», а правильно — «I had my hair cut»',
    formulaChips: ['have / get + предмет + V3 (сделали для меня)', 'have + кто + V1', 'get + кто + to V1'],
    explanation:
      'В русском мы говорим «Я подстригся» или «Я починил машину», даже если делал это мастер. В английском *I fixed my car* значит, что **вы сами лежали под машиной с гаечным ключом**. Чтобы сказать, что вы **отдали в сервис / наняли кого-то**, используйте формулу **have / get + предмет + V3**: *I **had my car fixed*** (или разговорнее *I **got my car fixed***).',
    steps: [
      '**Услуга (предмет + V3):** *I’m **getting my car serviced** tomorrow* (Завтра отдаю машину на ТО). *She **had her phone repaired*** (Ей починили телефон).',
      '**Поручить человеку:** **have + кто + V1** (нейтрально/по работе: *I’ll have my assistant call you*).',
      '**Уговорить человека:** **get + кто + to V1** (тут появляется **to**!: *I finally **got him to watch** that movie*).',
      '**Заставить (make):** в активе без *to* (*He made me wait*), но в пассиве **to возвращается** (*I was made **to** wait*).',
    ],
    compare: [
      {
        wrong: 'I cut my hair at the salon yesterday.',
        right: 'I had my hair cut (got my hair cut) at the salon yesterday.',
        why: '«I cut my hair» означает, что вы сами взяли ножницы и подстригли себя.',
      },
    ],
    examples: [
      { text: 'I’m getting my car serviced tomorrow.', translation: 'Завтра я отдаю машину на техобслуживание.' },
      { text: 'I finally got him to watch that movie with me.', translation: 'Я наконец уговорил его посмотреть этот фильм со мной.', note: 'get + someone + to V.' },
    ],
  },
  {
    id: 'en_29_participle_clauses',
    level: 'B2',
    order: 29,
    title: 'Причастные обороты (Participle Clauses)',
    summary: 'Как убирать лишние «because / when / who» и говорить коротко и красиво',
    formulaChips: ['V-ing = активно / одновременно', 'V3 = пассивно', 'Having + V3 = сначала сделав...'],
    explanation:
      'Вместо длинного «Because he had finished all his tasks, he went for a walk» носители уровня B2/C1 сворачивают первую часть в короткий оборот: ***Having finished** all his tasks, he went for a walk.* Это звучит чисто, ёмко и естественно.',
    steps: [
      '**V-ing (актив):** кто-то сам делает действие (*Feeling tired, I went to bed early* = Так как чувствовал усталость...).',
      '**V3 (пассив):** действие сделано над предметом (***Built** in 2026, the app runs on web and mobile* = Созданное в 2026...).',
      '**Having + V3 (сначала закончив):** подчёркивает, что первое действие завершилось ДО второго (***Having read** the docs, she fixed the bug*).',
      '**Железное правило:** исполнитель в обороте и подлежащее в главной части **должны совпадать!** Иначе получится смешная ошибка (*Walking down the street, a tree fell on him* — получается, дерево гуляло по улице).',
    ],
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
    title: 'Инверсия для сильного акцента (Never have I..., Not only did...)',
    summary: 'Как перевернуть порядок слов ради мощного риторического эффекта',
    formulaChips: ['Отрицательное слово в начале', '→', 'Вспом. глагол (have / did / had)', '→', 'Кто', '→', 'Глагол'],
    explanation:
      'Обычно мы говорим *I have never seen such a view.* Но если вы выносите **Never**, **Rarely**, **Not only** или **Only after** в самое начало ради драматического акцента, сразу после него включается **порядок слов как в вопросе**: *Never **have I** seen such a view!*',
    table: {
      headers: ['Начало фразы', 'Пример с инверсией'],
      rows: [
        ['Never / Seldom / Rarely', 'Never have I seen such a view.'],
        ['Not only ... but also', 'Not only did he call, but he also sent notes.'],
        ['No sooner ... than', 'No sooner had we arrived than it started raining.'],
        ['Hardly / Scarcely ... when', 'Hardly had I sat down when the phone rang.'],
        ['Little did ...', 'Little did I know how fast I would improve.'],
        ['Only after / Only when', 'Only after trying it did I understand why.'],
      ],
    },
    compare: [
      {
        wrong: 'Not only he called, but he also sent notes.',
        right: 'Not only did he call, but he also sent notes.',
        why: 'После «Not only» в начале фразы обязательно нужен вспомогательный глагол перед подлежащим (did he call).',
      },
    ],
    examples: [
      { text: 'Under no circumstances should you give up now.', translation: 'Ни при каких обстоятельствах нельзя сдаваться сейчас.' },
    ],
  },
  {
    id: 'en_31_inverted_cond_subjunctive',
    level: 'C1',
    order: 31,
    title: 'Условные без «if» (Had I known) и Subjunctive Mood',
    summary: 'Деловой и книжный C1: выкидываем «if» и ставим голый глагол после «suggest / insist»',
    formulaChips: ['1st: Should you need...', '2nd: Were I to...', '3rd: Had I known...', 'Subjunctive: suggest that he BE'],
    explanation:
      'В деловых письмах, договорах и продвинутой речи слово **if** часто вообще убирают, вынося вперёд **Should / Were / Had** (*Should you have any questions...* = Если у вас возникнут вопросы...). А в конструкциях требования и рекомендаций (**suggest, recommend, insist, demand, it is essential that**) используется **Subjunctive** — чистый глагол **без -s** даже для *he / she / it*!',
    steps: [
      '**1-й тип без if:** *Should you need help, call me.* (= If you need help...).',
      '**2-й тип без if:** *Were I to start over, I’d do it faster.* (= If I started over...).',
      '**3-й тип без if:** *Had we left earlier, we wouldn’t have hit traffic.* (= If we had left earlier...).',
      '**Subjunctive (сослагательное):** *It is essential that he **be** on time.* / *They insisted that she **attend** the meeting.* (Никаких *is* и *attends* — голый инфинитив!).',
    ],
    examples: [
      { text: 'Should you have any questions, feel free to reach out.', translation: 'Если у вас возникнут вопросы, смело обращайтесь.' },
      { text: 'Had we left ten minutes earlier, we wouldn’t have hit traffic.', translation: 'Выйди мы на десять минут раньше, мы бы не попали в пробку.' },
    ],
  },
  {
    id: 'en_32_cleft_sentences',
    level: 'C1',
    order: 32,
    title: 'Расщеплённые предложения (Cleft Sentences) для выделения главного',
    summary: '«Именно это...» и «Что действительно важно, так это...»',
    formulaChips: ['It is / was + [Фокус] + that / who...', 'What + [фраза] + is / was + [Фокус]'],
    explanation:
      'В русском мы просто выделяем важное слово интонацией или словом «именно». В английском для этого используют **расщеплённые предложения** (Cleft Sentences) — вы буквально «разрезаете» фразу пополам, чтобы подсветить нужный кусок прожектором.',
    steps: [
      '**It-cleft («Именно...»):** *Her advice helped me* → ***It was** her advice **that** helped me.* (Подсветили, что именно её совет, а не что-то другое).',
      '**What-cleft («То, что мне нужно — это...»):** *I need a break* → ***What** I need **is** a break.*',
      '**All-cleft («Всё, чего я хочу — это...»):** ***All** I want **is** five minutes of silence.*',
    ],
    examples: [
      { text: 'What really makes a difference is daily consistency.', translation: 'Что действительно решает — так это ежедневная регулярность.' },
      { text: 'It was her advice that helped me solve it.', translation: 'Именно её совет помог мне решить это.' },
    ],
  },
  {
    id: 'en_33_distancing_impersonal',
    level: 'C1',
    order: 33,
    title: 'Дистанцирование и безличный пассив (It is said that / He is believed to...)',
    summary: 'Как аккуратно ссылаться на чужие мнения, новости и исследования',
    formulaChips: ['It is said / believed that...', '↔', 'Кто + is said / believed + to V1 (сейчас) / to have V3 (в прошлом)'],
    explanation:
      'В новостях, статьях и аналитике авторы редко утверждают что-то в лоб — они дистанцируются: «Считается, что...», «Полагают, что он...». В английском для этого есть два равнозначных шаблона с глаголами **say, think, believe, know, report, expect**.',
    steps: [
      '**Вариант 1 (проще):** *It is widely believed **that** this method works.*',
      '**Вариант 2 (красивее и компактнее — про настоящее):** *This method **is widely believed to work**.*',
      '**Вариант 2 (про прошлое — добавляем have + V3):** *He **is thought to have lived** in Munich for five years.* (Полагают, что он жил там раньше).',
    ],
    examples: [
      { text: 'This method is widely believed to accelerate language acquisition.', translation: 'Широко считается, что этот метод ускоряет усвоение языка.' },
      { text: 'He is thought to have lived in Munich for five years.', translation: 'Полагают, что он прожил в Мюнхене пять лет.', note: 'Событие в прошлом → to have lived.' },
    ],
  },
  {
    id: 'en_34_irregular_verbs',
    level: 'C1',
    order: 34,
    title: 'Топ-50 неправильных глаголов по звуковым паттернам',
    summary: 'Сгруппированы по рифме и звучанию — запоминаются в 3 раза быстрее алфавитного списка',
    explanation:
      'Учить неправильные глаголы по алфавиту — мучение, потому что мозг не видит связей. Но на самом деле большинство из них подчиняются **8 простым звуковым рифмам** (например, *buy–bought–bought*, *bring–brought–brought*, *think–thought–thought*). Прочитайте каждую строку вслух — и формы начнут всплывать сами!',
    table: {
      headers: ['Звуковой паттерн', 'Глаголы (V1 – V2 – V3)'],
      rows: [
        ['Не меняются (A – A – A)', 'cut-cut-cut · put-put-put · let-let-let · set-set-set · cost-cost-cost · hit-hit-hit · read-read[red]-read[red]'],
        ['i → a → u', 'begin-began-begun · drink-drank-drunk · sing-sang-sung · swim-swam-swum · run-ran-run'],
        ['-ought / -aught', 'buy-bought-bought · bring-brought-brought · think-thought-thought · catch-caught-caught · teach-taught-taught'],
        ['-eep → -ept', 'keep-kept-kept · sleep-slept-slept · feel-felt-felt · leave-left-left · meet-met-met'],
        ['-end → -ent', 'send-sent-sent · spend-spent-spent · lend-lent-lent · build-built-built'],
        ['-ow → -ew → -own', 'know-knew-known · grow-grew-grown · throw-threw-thrown · fly-flew-flown · draw-drew-drawn'],
        ['-ake → -ook → -aken', 'take-took-taken · make-made-made · wake-woke-woken · break-broke-broken · speak-spoke-spoken'],
        ['-ive / -ide / -ite', 'drive-drove-driven · write-wrote-written · ride-rode-ridden · rise-rose-risen · give-gave-given'],
        ['Самые частые особые', 'be-was/were-been · do-did-done · go-went-gone · have-had-had · see-saw-seen · eat-ate-eaten · get-got-got/gotten · choose-chose-chosen · find-found-found · hear-heard-heard · lose-lost-lost · pay-paid-paid · say-said-said · tell-told-told · understand-understood-understood · win-won-won'],
      ],
    },
    examples: [
      { text: 'I’ve chosen the path, begun the work, and kept going.', translation: 'Я выбрал путь, начал работу и продолжил идти.' },
    ],
  },
];
