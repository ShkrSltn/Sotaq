import type { CheatSheetTopic } from '@/features/language/cheatsheet/types';

export const DE_CHEATSHEET: readonly CheatSheetTopic[] = [
  // ============================================================================
  // A1 — ФУНДАМЕНТ (9 тем)
  // ============================================================================
  {
    id: 'de_01_phonetics',
    level: 'A1',
    order: 1,
    title: 'Алфавит, умлауты, чтение и ударение',
    summary: 'Буквосочетания ei/ie/eu/ch/sch/sp/st, умлауты ä/ö/ü и ß',
    formula: 'ei = [ай] · ie = [ии] · eu/äu = [ой] · s перед гласной = [з] · v = [ф] · w = [в] · z = [ц]',
    explanation:
      'Немецкий читается почти строго по правилам. Ударение почти всегда падает на 1-й корневой слог (кроме слов с неотделяемыми приставками be-, ver-, er-, ge- и заимствований на -ieren, -tion).',
    table: {
      headers: ['Буквы', 'Звук', 'Пример'],
      rows: [
        ['ei / ie', '[ай] / длинное [и:]', 'mein [майн] / sieben [зиибен]'],
        ['eu / äu', '[ой]', 'heute [хойтэ] / Häuser [хойзер]'],
        ['sch / sp- / st-', '[ш] / [шп-] / [шт-] в начале корня', 'Schule, sprechen, stehen'],
        ['ch', '[х] после a/o/u/au · мягкое [хь] после e/i/ä/ö/ü', 'Buch [бух] / ich [ихь]'],
        ['ä / ö / ü / ß', '[э] / губы в «о» сказать «э» / губы в «у» сказать «и» / [сс]', 'spät, schön, müde, Straße'],
      ],
    },
    examples: [
      { text: 'Ich heiße Alex und komme aus der Schweiz.', translation: 'Меня зовут Алекс, и я из Швейцарии.' },
      { text: 'Schönen Abend noch!', translation: 'Хорошего вечера!' },
    ],
    pitfalls: [
      'Буква «h» после гласной не читается, а просто удлиняет её: gehen [геен], fahren [фаарен].',
      '«ß» (Эсцет) ставится после долгих гласных и дифтонгов (Straße, heißen), а «ss» — после кратких (Wasser, müssen).',
    ],
  },
  {
    id: 'de_02_word_order_v2',
    level: 'A1',
    order: 2,
    title: 'Порядок слов: правило V2, инверсия и вопросы',
    summary: 'Главный закон немецкого синтаксиса: спрягаемый глагол строго на 2-м месте',
    formula: 'Повествование: [Поз. 1] + [ГЛАГОЛ] + [Поз. 3+]  |  W-вопрос: [W-слово] + [ГЛАГОЛ]  |  Да/Нет: [ГЛАГОЛ] + [Кто]?',
    explanation:
      'На 1-й позиции может стоять любой ОДИН член предложения (подлежащее, время, место, обстоятельство). Если там не подлежащее — подлежащее уходит сразу на 3-ю позицию после глагола (инверсия).',
    table: {
      headers: ['Тип', 'Поз. 1', 'Поз. 2 (Глагол)', 'Поз. 3+'],
      rows: [
        ['Прямой', 'Ich', 'lerne', 'heute Deutsch.'],
        ['Инверсия', 'Heute', 'lerne', 'ich Deutsch.'],
        ['W-вопрос', 'Wann', 'fährst', 'du nach Berlin?'],
        ['Ja/Nein', '—', 'Hast', 'du heute Zeit?'],
      ],
    },
    examples: [
      { text: 'Am Wochenende fahren wir in die Berge.', translation: 'На выходных мы едем в горы.' },
      { text: 'Kommst du heute Abend mit?', translation: 'Ты пойдёшь сегодня вечером с нами?' },
    ],
    pitfalls: [
      '«Heute ich gehe...» — грубая ошибка. После любого слова на 1-м месте обязан стоять глагол: «Heute gehe ich...».',
    ],
  },
  {
    id: 'de_03_gender_plural',
    level: 'A1',
    order: 3,
    title: 'Род существительных (der/die/das) и множественное число',
    summary: 'Надёжные правила определения рода по суффиксам и 5 типов множественного числа',
    formula: 'der: -er, -ling, -ismus, дни/месяцы/сезоны  |  die: -ung, -heit, -keit, -schaft, -tion, -tät, -ik  |  das: -chen, -lein, -ment, -um, инфинитивы',
    explanation:
      'Все существительные в немецком пишутся с Заглавной буквы. Род часто предсказуем по окончанию. Во множественном числе артикль ВСЕГДА «die».',
    table: {
      headers: ['Род', 'Надёжные маркеры', 'Примеры'],
      rows: [
        ['der (м.р.)', 'Дни, месяцы, погода, алкоголь (кроме das Bier), -er, -ig, -ling, -or', 'der Montag, der Regen, der Lehrer, der Motor'],
        ['die (ж.р.)', '-ung, -heit, -keit, -schaft, -tion, -tät, -ik, -ei, ~80% слов на -e', 'die Zeitung, die Freiheit, die Musik, die Lampe'],
        ['das (ср.р.)', '-chen, -lein, -ment, -um, -nis, языки, цвета, глаголы-сущ.', 'das Mädchen, das Zentrum, das Deutsch, das Essen'],
      ],
    },
    examples: [
      { text: 'Die Wohnung hat zwei große Zimmer.', translation: 'В квартире две большие комнаты.' },
      { text: 'Das Lesen hilft beim Sprachenlernen.', translation: 'Чтение помогает в изучении языков.' },
    ],
    pitfalls: [
      'Учите каждое новое существительное сразу с артиклем и формой множественного числа (der Tisch – die Tische, das Buch – die Bücher).',
    ],
  },
  {
    id: 'de_04_articles',
    level: 'A1',
    order: 4,
    title: 'Артикли: определённый, неопределённый, нулевой и kein',
    summary: 'der/die/das vs ein/eine vs отсутствие артикля и отрицание kein',
    formula: 'Впервые/любой → ein(e)  |  Конкретный/известный → der/die/das  |  Профессии/вещества/мн.ч. → без артикля',
    explanation:
      'Нулевой артикль (без артикля) используется с профессиями и национальностями после sein/werden («Ich bin Entwickler»), неисчисляемыми веществами («Ich trinke Wasser»), странами без артикля и множественным числом неопределённых предметов.',
    table: {
      headers: ['Род', 'Определённый', 'Неопределённый', 'Отрицание'],
      rows: [
        ['м.р.', 'der', 'ein', 'kein'],
        ['ж.р.', 'die', 'eine', 'keine'],
        ['ср.р.', 'das', 'ein', 'kein'],
        ['мн.ч.', 'die', '— (нет!)', 'keine'],
      ],
    },
    examples: [
      { text: 'Ich bin Programmierer und trinke gern Kaffee.', translation: 'Я программист и люблю пить кофе.' },
      { text: 'Ich habe leider kein Auto.', translation: 'У меня, к сожалению, нет машины.' },
    ],
    pitfalls: [
      'Страны с артиклем (нужно запомнить): die Schweiz, die Türkei, die Ukraine, die USA (Pl.), der Iran.',
    ],
  },
  {
    id: 'de_05_pronouns_nom',
    level: 'A1',
    order: 5,
    title: 'Личные и притяжательные местоимения',
    summary: 'ich/du/er/sie/es/wir/ihr/sie/Sie + mein/dein/sein/ihr/unser/euer',
    formula: 'Притяжательные получают те же окончания, что и «ein / kein» (в ж.р. и мн.ч. + -e)',
    explanation:
      '«Sie» с большой буквы — вежливое «Вы» (к одному или нескольким людям), всегда спрягается как множественное число (wir/sie). «ihr» — неформальное «вы» (группа друзей).',
    table: {
      headers: ['Личное (Nom)', 'Akkusativ', 'Dativ', 'Притяжательное'],
      rows: [
        ['ich (я)', 'mich', 'mir', 'mein / meine'],
        ['du (ты)', 'dich', 'dir', 'dein / deine'],
        ['er (он)', 'ihn', 'ihm', 'sein / seine'],
        ['sie (она)', 'sie', 'ihr', 'ihr / ihre'],
        ['es (оно)', 'es', 'ihm', 'sein / seine'],
        ['wir (мы)', 'uns', 'uns', 'unser / unsere'],
        ['ihr (вы)', 'euch', 'euch', 'euer / eure'],
        ['sie / Sie (они/Вы)', 'sie / Sie', 'ihnen / Ihnen', 'ihr / Ihr'],
      ],
    },
    examples: [
      { text: 'Ist das dein Laptop oder ihr Laptop?', translation: 'Это твой ноутбук или её ноутбук?' },
      { text: 'Können Sie mir bitte helfen?', translation: 'Вы не могли бы мне помочь?' },
    ],
    pitfalls: [
      'В «euer» при добавлении окончания выпадает вторая «e»: euer Buch, но eure Tasche (не euere!).',
    ],
  },
  {
    id: 'de_06_praesens',
    level: 'A1',
    order: 6,
    title: 'Спряжение глаголов в настоящем времени (Präsens)',
    summary: 'Регулярные окончания, чередование гласных (e→i/ie, a→ä) и sein/haben/werden',
    formula: 'ich -e · du -st · er/sie/es -t · wir -en · ihr -t · sie/Sie -en',
    explanation:
      'Если основа заканчивается на -t, -d (arbeiten, finden), перед -st и -t вставляется -e- (du arbeitest, er arbeitet). У сильных глаголов в 2-м и 3-м лице ед.ч. меняется корневая гласная: fahren → fährst, sprechen → spricht, sehen → sieht.',
    table: {
      headers: ['Лицо', 'sein', 'haben', 'werden', 'fahren (сильный)'],
      rows: [
        ['ich', 'bin', 'habe', 'werde', 'fahre'],
        ['du', 'bist', 'hast', 'wirst', 'fährst'],
        ['er/sie/es', 'ist', 'hat', 'wird', 'fährt'],
        ['wir/sie/Sie', 'sind', 'haben', 'werden', 'fahren'],
        ['ihr', 'seid', 'habt', 'werdet', 'fahrt'],
      ],
    },
    examples: [
      { text: 'Er spricht drei Sprachen und arbeitet in Zürich.', translation: 'Он говорит на трёх языках и работает в Цюрихе.' },
      { text: 'Wann wirst du fertig?', translation: 'Когда ты закончишь?' },
    ],
    pitfalls: [
      'В немецком нет Present Continuous: «Я сейчас читаю» = просто «Ich lese gerade».',
    ],
  },
  {
    id: 'de_07_akkusativ',
    level: 'A1',
    order: 7,
    title: 'Винительный падеж (Akkusativ) и его предлоги',
    summary: 'Меняется только мужской род (der→den) + 7 предлогов строго с Akkusativ',
    formula: 'der → den · ein → einen · kein → keinen · mein → meinen  |  Предлоги: für, ohne, durch, gegen, um, bis, entlang',
    explanation:
      'Используется для прямого объекта действия (haben, sehen, kaufen, suchen, brauchen, lieben, es gibt) и всегда после 7 предлогов Akkusativ.',
    table: {
      headers: ['Предлог (+ Akk)', 'Значение', 'Пример'],
      rows: [
        ['für', 'для, за', 'Das ist für meinen Freund.'],
        ['ohne', 'без', 'Ich trinke Kaffee ohne Zucker.'],
        ['durch', 'через, сквозь', 'Wir gehen durch den Park.'],
        ['gegen', 'против; около (времени)', 'Ich komme gegen 18 Uhr.'],
        ['um', 'вокруг; в (точное время)', 'Der Film beginnt um 20 Uhr.'],
      ],
    },
    examples: [
      { text: 'Gibt es hier einen guten Supermarkt?', translation: 'Есть ли здесь хороший супермаркет?' },
      { text: 'Ich brauche einen neuen Adapter.', translation: 'Мне нужен новый адаптер.' },
    ],
    pitfalls: [
      'После «es gibt» (имеется) ВСЕГДА идёт Akkusativ: «Es gibt einen Unterschied» (не ein Unterschied!).',
    ],
  },
  {
    id: 'de_08_modals_negation',
    level: 'A1',
    order: 8,
    title: 'Модальные глаголы, рамка и отрицание nicht vs kein',
    summary: 'können/müssen/möchten/wollen/dürfen/sollen + куда ставить nicht',
    formula: '[Модальный на Поз. 2] + [...] + [Инфинитив в КОНЦЕ]  |  kein перед сущ. · nicht перед тем, что отрицаем (или в конце)',
    explanation:
      'Модальные глаголы не имеют окончания в 1-м и 3-м лице ед.ч. (ich kann, er kann). Частица «nicht» стоит: перед прилагательным («nicht müde»), перед предлогом («nicht im Büro»), перед 2-й частью глагола («nicht gehen») или в самом конце предложения («Ich schlafe nicht»).',
    table: {
      headers: ['Модальный', 'ich / er', 'Смысл', 'Отрицание'],
      rows: [
        ['können', 'kann', 'мочь, уметь', 'nicht können (не мочь)'],
        ['müssen', 'muss', 'должен (нужно)', 'nicht müssen (НЕ обязательно!)'],
        ['dürfen', 'darf', 'разрешено', 'nicht dürfen (НЕЛЬЗЯ / запрет!)'],
        ['sollen', 'soll', 'следует (чужая воля)', 'nicht sollen (не стоит)'],
        ['wollen / möchten', 'will / möchte', 'хотеть / хотел бы', 'nicht wollen'],
      ],
    },
    examples: [
      { text: 'Du musst heute nicht arbeiten, aber du darfst hier nicht rauchen.', translation: 'Тебе не обязательно сегодня работать, но курить здесь нельзя.' },
      { text: 'Ich habe heute nicht viel Zeit, deshalb gehe ich nicht ins Kino.', translation: 'У меня сегодня немного времени, поэтому я не иду в кино.' },
    ],
    pitfalls: [
      '«Ich muss nicht» ≠ «мне нельзя»! Запрет — всегда «nicht dürfen».',
    ],
  },
  {
    id: 'de_09_prefixes_imperativ_perfekt',
    level: 'A1',
    order: 9,
    title: 'Приставки, повелительное (Imperativ) и Perfekt',
    summary: 'Отделяемые приставки, просьбы/команды и главное разговорное прошедшее время',
    formula: 'Отделяемая: Ich stehe früh AUF  |  Perfekt: haben / sein + Partizip II в конце',
    explanation:
      'Отделяемые приставки (ab-, an-, auf-, aus-, ein-, mit-, vor-, zu-, zurück-) в настоящем времени улетают в конец. Неотделяемые (be-, emp-, ent-, er-, ge-, miss-, ver-, zer-) никогда не отделяются и в Perfekt не берут «ge-». Imperativ: du → основа без -st (Komm! Fahr!), ihr → как Präsens (Kommt!), Sie → Глагол + Sie (Kommen Sie!).',
    table: {
      headers: ['Тип в Perfekt', 'Вспомог. глагол', 'Пример'],
      rows: [
        ['Обычный глагол', 'haben (~85%)', 'Ich habe das Buch gelesen.'],
        ['Движение / смена состояния', 'sein (gehen, fahren, fliegen, bleiben, aufstehen, werden)', 'Wir sind nach Wien gefahren.'],
        ['Отделяемая приставка', 'ge- ВНУТРИ', 'Er hat eingekauft. / Sie ist aufgestanden.'],
        ['Неотделяемая / -ieren', 'БЕЗ ge-', 'Ich habe es verstanden / studiert.'],
      ],
    },
    examples: [
      { text: 'Ruf mich bitte an, wenn du angekommen bist!', translation: 'Позвони мне, пожалуйста, когда приедешь!' },
      { text: 'Wir haben gestern einen tollen Film geschaut.', translation: 'Мы вчера посмотрели классный фильм.' },
    ],
    pitfalls: [
      'Глаголы «sein», «bleiben» и «passieren» всегда образуют Perfekt с «sein»: «Was ist passiert?», «Ich bin zu Hause geblieben».',
    ],
  },

  // ============================================================================
  // A2 — ПОВСЕДНЕВНАЯ ГРАММАТИКА (8 тем)
  // ============================================================================
  {
    id: 'de_10_dativ',
    level: 'A2',
    order: 10,
    title: 'Дательный падеж (Dativ): артикли и глаголы',
    summary: 'Кому? Чему? Где? — полная таблица и список главных глаголов с Dativ',
    formula: 'der/das → dem (einem) · die → der (einer) · Pl. die → den (+ -n к существительному!)',
    explanation:
      'Многие глаголы, которые в русском требуют другого падежа, в немецком строго управляют Dativ: helfen (помогать), danken (благодарить), gefallen (нравиться), gehören (принадлежать), passen (подходить), schmecken (быть вкусным), folgen (следовать), vertrauen (доверять), fehlen (не хватать), gratulieren (поздравлять).',
    table: {
      headers: ['Род', 'Nominativ', 'Akkusativ', 'Dativ'],
      rows: [
        ['Мужской', 'der / ein', 'den / einen', 'dem / einem'],
        ['Средний', 'das / ein', 'das / ein', 'dem / einem'],
        ['Женский', 'die / eine', 'die / eine', 'der / einer'],
        ['Мн. число', 'die / keine', 'die / keine', 'den / keinen (+ -n)'],
      ],
    },
    examples: [
      { text: 'Kannst du dem neuen Kollegen helfen?', translation: 'Можешь помочь новому коллеге?' },
      { text: 'Die Pizza schmeckt den Kindern sehr gut.', translation: 'Пицца очень нравится детям.' },
    ],
    pitfalls: [
      'Во множественном числе в Dativ к существительному добавляется «-n» (если оно уже не кончается на -n или -s): die Kinder → den Kindern, die Freunde → den Freunden.',
    ],
  },
  {
    id: 'de_11_dativ_time_preps',
    level: 'A2',
    order: 11,
    title: 'Предлоги Dativ и все предлоги времени',
    summary: 'aus, bei, mit, nach, seit, von, zu, gegenüber + am/im/um/vor/seit/ab',
    formula: 'Запомни рифму Dativ: aus, bei, mit, nach, seit, von, zu — immer mit dem Dativ du!',
    explanation:
      'Частые слияния: bei + dem = beim, von + dem = vom, zu + dem = zum, zu + der = zur. Для времени: «am» — дни/даты/части дня (am Montag, am Abend, НО in der Nacht!), «im» — месяцы/сезоны, «um» — точные часы.',
    table: {
      headers: ['Предлог времени', 'Когда ставится', 'Пример'],
      rows: [
        ['um (+ Akk)', 'Точное время', 'um 19:30 Uhr'],
        ['am (an+dem)', 'Дни недели, даты, время суток', 'am Freitag, am Morgen (но: in der Nacht)'],
        ['im (in+dem)', 'Месяцы, времена года', 'im Juli, im Winter'],
        ['seit (+ Dat)', 'С прошлого момента до СЕЙЧАС', 'seit einem Monat (уже месяц)'],
        ['vor (+ Dat)', 'Тому назад', 'vor zwei Wochen (2 недели назад)'],
        ['ab (+ Dat)', 'Начиная с (будущее)', 'ab morgen (с завтрашнего дня)'],
      ],
    },
    examples: [
      { text: 'Nach der Arbeit gehe ich direkt zum Sport.', translation: 'После работы я иду прямо на спорт.' },
      { text: 'Ich lerne seit drei Monaten intensiv Deutsch.', translation: 'Я интенсивно учу немецкий уже три месяца.' },
    ],
    pitfalls: [
      '«zu» — направление к человеку/зданию («zum Arzt»), «nach» — к городам/странам без артикля и «nach Hause» (домой).',
    ],
  },
  {
    id: 'de_12_wechselpraepositionen',
    level: 'A2',
    order: 12,
    title: 'Предлоги двойного управления (Wechselpräpositionen)',
    summary: 'in, an, auf, über, unter, vor, hinter, neben, zwischen — Wo? (Dat) vs Wohin? (Akk)',
    formula: 'Wo? (Где? Покой) → DATIV  |  Wohin? (Куда? Направление) → AKKUSATIV',
    explanation:
      'Четыре пары глаголов работают в связке с этим правилом: legen (класть, Akk) / liegen (лежать, Dat), stellen (ставить, Akk) / stehen (стоять, Dat), setzen (сажать, Akk) / sitzen (сидеть, Dat), hängen (вешать, Akk — слабый / висеть, Dat — сильный: hing/gehangen).',
    table: {
      headers: ['Куда? (Akkusativ, переходный)', 'Где? (Dativ, состояние)'],
      rows: [
        ['Ich lege das Handy auf den Tisch.', 'Das Handy liegt auf dem Tisch.'],
        ['Ich stelle die Flasche in den Kühlschrank.', 'Die Flasche steht im Kühlschrank.'],
        ['Ich setze mich auf den Stuhl.', 'Ich sitze auf dem Stuhl.'],
        ['Ich hänge das Bild an die Wand.', 'Das Bild hängt an der Wand.'],
      ],
    },
    examples: [
      { text: 'Wir treffen uns vor dem Kino.', translation: 'Мы встретимся перед кинотеатром (Wo? → Dativ).' },
      { text: 'Geh bitte in das Zimmer nebenan.', translation: 'Зайди, пожалуйста, в соседнюю комнату (Wohin? → Akkusativ).' },
    ],
    pitfalls: [
      'В переносном значении (не о месте) чаще используется Akkusativ: «Ich warte auf dich», «Ich denke an dich».',
    ],
  },
  {
    id: 'de_13_nebensaetze',
    level: 'A2',
    order: 13,
    title: 'Придаточные предложения: weil, dass, wenn, ob, als',
    summary: 'Спрягаемый глагол уходит в самый конец + когда als, а когда wenn',
    formula: 'Главное, + [Союз] + [Кто] + [...] + [Спрягаемый ГЛАГОЛ в КОНЦЕ]',
    explanation:
      'Если придаточное стоит в начале предложения, оно целиком занимает Позицию 1, поэтому сразу после запятой стоит глагол главного предложения («Глагол, Глагол!»). Разница «als» vs «wenn»: «als» — ОДНОКРАТНОЕ событие в прошлом («Когда я был ребёнком...»), «wenn» — настоящее, будущее или ПОВТОРЯЮЩЕЕСЯ прошлое («Каждый раз, когда...»).',
    table: {
      headers: ['Союз', 'Значение', 'Пример'],
      rows: [
        ['weil / da', 'потому что / так как', '..., weil ich heute frei habe.'],
        ['dass', 'что', 'Ich glaube, dass das klappt.'],
        ['wenn', 'если; когда (наст./буд./повтор)', 'Wenn ich Zeit habe, lese ich.'],
        ['als', 'когда (1 раз в прошлом)', 'Als ich in Berlin war, regnete es.'],
        ['ob', 'ли (косвенный да/нет вопрос)', 'Weißt du, ob er kommt?'],
      ],
    },
    examples: [
      { text: 'Als ich gestern nach Hause kam, war niemand da.', translation: 'Когда я вчера пришёл домой, никого не было.' },
      { text: 'Ich weiß nicht, ob das heute noch möglich ist.', translation: 'Я не знаю, возможно ли это ещё сегодня.' },
    ],
    pitfalls: [
      'С отделяемой приставкой в придаточном глагол снова СКЛЕИВАЕТСЯ в конце: «..., weil ich früh aufstehe» (не stehe auf!).',
    ],
  },
  {
    id: 'de_14_reflexive',
    level: 'A2',
    order: 14,
    title: 'Возвратные глаголы (Reflexive Verben)',
    summary: 'mich/dich/sich/uns/euch и случаи Dativ (mir/dir)',
    formula: 'Без второго дополнения → Akk (mich/dich)  |  Если есть ещё объект в Akk → Dat (mir/dir)',
    explanation:
      'В 3-м лице (er/sie/es/sie/Sie) и в wir/ihr формы Akk и Dat совпадают (sich, uns, euch). Разница видна только в «ich» (mich vs mir) и «du» (dich vs dir).',
    table: {
      headers: ['Akkusativ (нет другого объекта)', 'Dativ (есть объект в Akk)'],
      rows: [
        ['Ich dusche mich.', 'Ich wasche mir die Hände.'],
        ['Du interessierst dich für Kunst.', 'Du putzt dir die Zähne.'],
        ['Ich merke mich — НЕВЕРНО!', 'Ich merke mir das Wort. (запоминаю себе)'],
      ],
    },
    examples: [
      { text: 'Ich kann mir diese Regel endlich merken!', translation: 'Я наконец-то могу запомнить это правило!' },
      { text: 'Wir unterhalten uns oft auf Deutsch.', translation: 'Мы часто общаемся на немецком.' },
    ],
    pitfalls: [
      '«sich merken» (запомнить) и «sich vorstellen» (представить себе) ВСЕГДА требуют Dativ: «Stell dir vor!» (Представь себе!).',
    ],
  },
  {
    id: 'de_15_comparison',
    level: 'A2',
    order: 15,
    title: 'Степени сравнения (Komparativ и Superlativ)',
    summary: 'so ... wie, -er als, am -sten + все важные исключения',
    formula: 'Равенство: (genau)so + прил. + wie  |  Сравнение: -er + als  |  Максимум: am -sten / der/die/das -ste',
    explanation:
      'Если прилагательное стоит перед существительным, к нему добавляется ещё и падежное окончание: «ein schnelleres Auto», «der beste Freund».',
    table: {
      headers: ['База', 'Komparativ', 'Superlativ'],
      rows: [
        ['gut (хороший)', 'besser', 'am besten / der beste'],
        ['gern (охотно)', 'lieber', 'am liebsten'],
        ['viel (много)', 'mehr', 'am meisten'],
        ['hoch (высокий)', 'höher', 'am höchsten'],
        ['nah (близкий)', 'näher', 'am nächsten'],
        ['alt / groß / jung', 'älter / größer / jünger', 'am ältesten / am größten / am jüngsten'],
      ],
    },
    examples: [
      { text: 'Heute ist es viel wärmer als gestern.', translation: 'Сегодня намного теплее, чем вчера.' },
      { text: 'Er ist genauso groß wie sein Bruder.', translation: 'Он точно такого же роста, как его брат.' },
    ],
    pitfalls: [
      'После -d, -t, -s, -ß, -z в Superlativ вставляется -e-: am ältesten, am interessantesten (кроме groß → am größten).',
    ],
  },
  {
    id: 'de_16_praeteritum',
    level: 'A2',
    order: 16,
    title: 'Прошедшее письменное и рассказы (Präteritum)',
    summary: 'war, hatte, модальные в прошлом + окончания слабых и сильных глаголов',
    formula: 'Слабые: основа + -te, -test, -te, -ten, -tet, -ten  |  Сильные: меняют корень (1 и 3 л. ед.ч. БЕЗ окончания!)',
    explanation:
      'В устной речи немцы используют Präteritum для sein (war), haben (hatte), werden (wurde), es gibt (es gab) и всех модальных глаголов (konnte, musste, wollte, durfte, sollte — без умлаута!). Для остальных глаголов Präteritum — стандарт книг, статей и новостей.',
    table: {
      headers: ['Глагол', 'ich / er (Präteritum)', 'wir / sie'],
      rows: [
        ['sein / haben', 'war / hatte', 'waren / hatten'],
        ['können / müssen', 'konnte / musste', 'konnten / mussten'],
        ['machen (слабый)', 'machte', 'machten'],
        ['gehen / kommen (сильные)', 'ging / kam', 'gingen / kamen'],
      ],
    },
    examples: [
      { text: 'Früher hatte ich weniger Zeit, aber ich wollte immer reisen.', translation: 'Раньше у меня было меньше времени, но я всегда хотел путешествовать.' },
      { text: 'Es gab gestern ein kleines Problem.', translation: 'Вчера была небольшая проблема.' },
    ],
    pitfalls: [
      'У модальных глаголов в Präteritum умлаут пропадает: können → konnte, müssen → musste, dürfen → durfte.',
    ],
  },
  {
    id: 'de_17_konjunktiv2_present',
    level: 'A2',
    order: 17,
    title: 'Konjunktiv II в настоящем (Вежливость и «я бы...»)',
    summary: 'würde + Infinitiv, hätte, wäre, könnte, sollte, dürfte',
    formula: 'Обычные глаголы: würde + Инфинитив в конце  |  Особые: wäre, hätte, könnte, müsste, dürfte, sollte, wüsste',
    explanation:
      'Выражает вежливые просьбы («Könnten Sie...»), советы («Du solltest...»), нереальные желания («Wenn ich mehr Zeit hätte...») и мягкие формулировки («Ich hätte gern...»).',
    examples: [
      { text: 'Wenn ich reich wäre, würde ich ein Haus am Meer kaufen.', translation: 'Если бы я был богат, я бы купил дом у моря.' },
      { text: 'Du solltest mehr schlafen.', translation: 'Тебе стоило бы больше спать.' },
    ],
    pitfalls: [
      'Не стройте «würde» с sein/haben/модальными: говорите «Ich wäre froh», а не «Ich würde froh sein».',
    ],
  },

  // ============================================================================
  // B1 — СВОБОДНАЯ РЕЧЬ (8 тем)
  // ============================================================================
  {
    id: 'de_18_adjective_declension',
    level: 'B1',
    order: 18,
    title: 'Склонение прилагательных (Полная сводная таблица)',
    summary: 'Все 3 типа склонения в одной понятной системе',
    formula: 'Артикль уже показал род/падеж → -e (5 базовых ячеек Nom/Akk) или -en (везде остальное). Нет сигнала → прилагательное берёт окончание артикля!',
    explanation:
      'Запомните 2 якоря: 1) В Dativ, Genitiv и Plural с ЛЮБЫМ артиклем всегда **-en**! 2) Единственные места с **-e** после der/die/das: Nom (м/ж/ср) и Akk (ж/ср).',
    table: {
      headers: ['Падеж', 'После der/die/das (Слабое)', 'После ein/mein/kein (Смешанное)', 'Без артикля (Сильное)'],
      rows: [
        ['Nom (м / ж / ср / Pl)', '-e / -e / -e / -en', '-er / -e / -es / -en', '-er / -e / -es / -e'],
        ['Akk (м / ж / ср / Pl)', '-en / -e / -e / -en', '-en / -e / -es / -en', '-en / -e / -es / -e'],
        ['Dat (м / ж / ср / Pl)', '-en / -en / -en / -en', '-en / -en / -en / -en', '-em / -er / -em / -en'],
        ['Gen (м / ж / ср / Pl)', '-en / -en / -en / -en', '-en / -en / -en / -en', '-en / -er / -en / -er'],
      ],
    },
    examples: [
      { text: 'Ein guter Freund hilft in schwierigen Situationen.', translation: 'Хороший друг помогает в сложных ситуациях.' },
      { text: 'Ich trinke gern frischen Orangensaft.', translation: 'Я люблю пить свежий апельсиновый сок.' },
    ],
    pitfalls: [
      'После viele, einige, mehrere, wenige, zwei (без артикля) используется СИЛЬНОЕ склонение: «viele interessante Ideen» (не interessanten!).',
    ],
  },
  {
    id: 'de_19_genitiv',
    level: 'B1',
    order: 19,
    title: 'Родительный падеж (Genitiv) и его предлоги',
    summary: 'Чей? + wegen, trotz, während, statt, innerhalb, außerhalb',
    formula: 'м.р./ср.р.: des / eines (+ -(e)s к сущ.)  |  ж.р./мн.ч.: der / einer',
    explanation:
      'Показывает принадлежность («das Auto meines Vaters») и обязателен в грамотной речи после предлогов wegen (из-за), trotz (несмотря на), während (во время), (an)statt (вместо), innerhalb (внутри/в пределах), außerhalb (вне).',
    table: {
      headers: ['Род', 'Genitiv', 'Пример'],
      rows: [
        ['Мужской', 'des / eines ...-(e)s', 'wegen des schlechten Wetters'],
        ['Средний', 'des / eines ...-(e)s', 'während des Urlaubs'],
        ['Женский', 'der / einer', 'trotz der Kälte'],
        ['Мн. число', 'der / meiner', 'statt der alten Schuhe'],
      ],
    },
    examples: [
      { text: 'Trotz des Regens sind wir spazieren gegangen.', translation: 'Несмотря на дождь, мы пошли гулять.' },
      { text: 'Innerhalb einer Woche habe ich viel gelernt.', translation: 'В течение одной недели я многому научился.' },
    ],
    pitfalls: [
      'К коротким односложным существительным м.р./ср.р. чаще добавляется -es (des Tages, des Kindes), к длинным — -s (des Urlaubs).',
    ],
  },
  {
    id: 'de_20_infinitiv_zu',
    level: 'B1',
    order: 20,
    title: 'Инфинитивные обороты с zu (um...zu, ohne...zu, statt...zu)',
    summary: 'Когда ставить zu, куда девать отделяемую приставку и um...zu vs damit',
    formula: '[Главное], + (um / ohne / statt) + [...] + zu + Инфинитив',
    explanation:
      '«um ... zu» (чтобы), «ohne ... zu» (не делая), «statt ... zu» (вместо того чтобы) работают, только если в обеих частях ОДНО подлежащее. Если подлежащие разные — используйте союз «damit» (глагол в конце).',
    examples: [
      { text: 'Ich spare Geld, um im Sommer nach Japan zu fliegen.', translation: 'Я коплю деньги, чтобы летом полететь в Японию.' },
      { text: 'Ich erkläre es langsam, damit du alles verstehst.', translation: 'Я объясняю медленно, чтобы ты всё понял (разные лица → damit).' },
      { text: 'Er ging weg, ohne ein Wort zu sagen.', translation: 'Он ушёл, не сказав ни слова.' },
    ],
    pitfalls: [
      'БЕЗ «zu» употребляются: модальные глаголы, werden, bleiben, lassen, gehen, kommen, fahren, sehen, hören, fühlen.',
    ],
  },
  {
    id: 'de_21_passiv',
    level: 'B1',
    order: 21,
    title: 'Страдательный залог: Vorgangspassiv и Zustandspassiv',
    summary: 'Процесс (werden + Partizip II) vs Результат/состояние (sein + Partizip II)',
    formula: 'Процесс: wird / wurde / ist ... worden + Partizip II  |  Состояние: ist / war + Partizip II',
    explanation:
      'Vorgangspassiv описывает сам процесс («Дверь закрывают» — Die Tür wird geschlossen). Zustandspassiv описывает уже готовое состояние («Дверь закрыта» — Die Tür ist geschlossen). Исполнитель: «von (+ Dat)» — человек/организация, «durch (+ Akk)» — причина/средство.',
    table: {
      headers: ['Время', 'Vorgangspassiv (Процесс)'],
      rows: [
        ['Präsens', 'Das Haus wird gebaut.'],
        ['Präteritum', 'Das Haus wurde gebaut.'],
        ['Perfekt', 'Das Haus ist gebaut worden. (не geworden!)'],
        ['С модальным', 'Das Haus muss gebaut werden.'],
        ['Zustandspassiv', 'Das Haus ist schon gebaut. (уже построено)'],
      ],
    },
    examples: [
      { text: 'Der Fehler wurde gestern vom Team behoben.', translation: 'Ошибка была исправлена командой вчера.' },
      { text: 'Das Geschäft ist sonntags geschlossen.', translation: 'Магазин закрыт по воскресеньям (Zustandspassiv).' },
    ],
    pitfalls: [
      'В Perfekt Passiv всегда «worden» (без ge-): «Ich bin informiert worden».',
    ],
  },
  {
    id: 'de_22_relativsaetze',
    level: 'B1',
    order: 22,
    title: 'Относительные предложения (Relativsätze)',
    summary: 'der/die/das/denen/dessen/deren + особые случаи wo и was',
    formula: 'Род и число ← от главного слова  |  Падеж ← от глагола внутри придаточного  |  Глагол в КОНЕЦ',
    explanation:
      'После слов alles, nichts, etwas, viel, das (или целого предложения) вместо der/die/das ставится «was»! После названий городов/стран/мест — «wo».',
    table: {
      headers: ['Падеж', 'м.р.', 'ж.р.', 'ср.р.', 'Мн.ч.'],
      rows: [
        ['Nom', 'der', 'die', 'das', 'die'],
        ['Akk', 'den', 'die', 'das', 'die'],
        ['Dat', 'dem', 'der', 'dem', 'denen'],
        ['Gen', 'dessen', 'deren', 'dessen', 'deren'],
      ],
    },
    examples: [
      { text: 'Das ist die Kollegin, deren Idee gewonnen hat.', translation: 'Это коллега, чья идея победила (Genitiv ж.р. → deren).' },
      { text: 'Alles, was du sagst, macht Sinn.', translation: 'Всё, что ты говоришь, имеет смысл.' },
    ],
    pitfalls: [
      'Относительное придаточное ВСЕГДА выделяется запятыми с обеих сторон.',
    ],
  },
  {
    id: 'de_23_all_connectors',
    level: 'B1',
    order: 23,
    title: 'Все типы союзов по порядку слов (0 / 1 / Конец)',
    summary: 'Единая карта немецких союзов: какие не меняют порядок, какие дают инверсию, какие шлют глагол в конец',
    formula: 'Поз. 0 (ADUSO): aber, denn, und, sondern, oder  |  Поз. 1 (Инверсия): deshalb, trotzdem, sonst, dann  |  Конец: weil, obwohl, während, bevor, nachdem, falls',
    explanation:
      'Это одна из самых важных таблиц всего немецкого языка: зная группу союза, вы никогда не ошибётесь с местом глагола.',
    table: {
      headers: ['Группа', 'Союзы', 'Порядок слов'],
      rows: [
        ['Позиция 0 (ADUSO)', 'aber, denn, und, sondern, oder', 'Обычный: ..., denn ich bin müde.'],
        ['Позиция 1 (Наречия)', 'deshalb, deswegen, trotzdem, danach, dann, sonst, außerdem, allerdings', 'Сразу ГЛАГОЛ: Trotzdem gehe ich raus.'],
        ['Подчинительные', 'weil, da, dass, obwohl, wenn, als, ob, während, bevor, nachdem, sobald, solange, seitdem, damit, falls', 'Глагол в КОНЕЦ: ..., obwohl es spät ist.'],
      ],
    },
    examples: [
      { text: 'Es war spät, aber wir haben weitergearbeitet.', translation: 'Было поздно, но мы продолжили работать (Поз. 0).' },
      { text: 'Es war spät, trotzdem haben wir weitergearbeitet.', translation: 'Было поздно, тем не менее мы продолжили (Поз. 1).' },
      { text: 'Obwohl es spät war, haben wir weitergearbeitet.', translation: 'Хотя было поздно, мы продолжили (Глагол в конец).' },
    ],
    pitfalls: [
      '«aber» vs «sondern»: «sondern» ставится ТОЛЬКО после отрицания («не A, а B»): «Das ist nicht schwer, sondern ungewohnt».',
    ],
  },
  {
    id: 'de_24_plusquamperfekt',
    level: 'B1',
    order: 24,
    title: 'Plusquamperfekt и согласование времён',
    summary: 'Предпрошедшее (hatte/war + Partizip II) для событий «до того как»',
    formula: 'Nachdem + Plusquamperfekt (hatte/war + Partizip II), + Präteritum / Perfekt',
    explanation:
      'Показывает, какое из двух прошлых действий случилось раньше. Чаще всего работает в паре с союзами «nachdem» (после того как) и «bevor» (прежде чем).',
    examples: [
      { text: 'Nachdem wir gegessen hatten, gingen wir spazieren.', translation: 'После того как мы поели, мы пошли гулять.' },
      { text: 'Als ich am Bahnhof ankam, war der Zug schon abgefahren.', translation: 'Когда я прибыл на вокзал, поезд уже уехал.' },
    ],
    pitfalls: [
      'Если главная часть в настоящем/будущем, после «nachdem» идёт Perfekt, а не Plusquamperfekt.',
    ],
  },
  {
    id: 'de_25_futur1_tekamolo',
    level: 'B1',
    order: 25,
    title: 'Futur I и порядок слов в середине (TeKaMoLo + Dat/Akk)',
    summary: 'Будущее/прогноз (werden + Infinitiv) и идеальный порядок обстоятельств и дополнений',
    formula: 'Te-Ka-Mo-Lo: Temporal (Когда?) → Kausal (Почему?) → Modal (Как?) → Lokal (Где/Куда?)',
    explanation:
      'Порядок двух дополнений: 1) Оба существительные → **Dativ перед Akkusativ** («Ich gebe dem Freund das Buch»). 2) Одно местоимение → **местоимение ПЕРВЫМ** («Ich gebe es dem Freund»). 3) Оба местоимения → **Akkusativ перед Dativ** («Ich gebe es ihm»).',
    table: {
      headers: ['Te (Когда)', 'Ka (Почему)', 'Mo (Как)', 'Lo (Куда/Где)'],
      rows: [
        ['heute', 'wegen der Arbeit', 'mit dem Zug', 'nach München'],
        ['morgen', 'aus Interesse', 'gern', 'ins Museum'],
      ],
    },
    examples: [
      { text: 'Ich fahre heute wegen der Arbeit mit dem Zug nach München.', translation: 'Я еду сегодня из-за работы на поезде в Мюнхен (TeKaMoLo).' },
      { text: 'Ich werde dir das Buch morgen geben.', translation: 'Я отдам тебе книгу завтра (Futur I).' },
    ],
    pitfalls: [
      'В немецком для обычных планов на будущее чаще хватает Präsens + слова времени («Morgen fliege ich»), а Futur I усиливает обещание или прогноз («Es wird bestimmt klappen»).',
    ],
  },

  // ============================================================================
  // B2 — УВЕРЕННЫЙ УРОВЕНЬ (7 тем)
  // ============================================================================
  {
    id: 'de_26_double_connectors',
    level: 'B2',
    order: 26,
    title: 'Двойные союзы (Zweiteilige Konnektoren)',
    summary: 'je...desto, sowohl...als auch, weder...noch, entweder...oder, zwar...aber',
    formula: 'je + Komparativ ... (глагол в конец), desto + Komparativ + ГЛАГОЛ ...',
    explanation:
      'Позволяют выстраивать чёткую, взрослую и убедительную аргументацию в речи и письмах.',
    table: {
      headers: ['Конструкция', 'Перевод', 'Пример'],
      rows: [
        ['je ..., desto/umso ...', 'чем ..., тем ...', 'Je öfter du übst, desto leichter wird es.'],
        ['sowohl ... als auch', 'как ..., так и ...', 'Ich spreche sowohl Englisch als auch Deutsch.'],
        ['weder ... noch', 'ни ..., ни ...', 'Er hat weder Zeit noch Lust.'],
        ['entweder ... oder', 'либо ..., либо ...', 'Entweder fahren wir heute, oder wir bleiben hier.'],
        ['nicht nur ..., sondern auch', 'не только ..., но и ...', 'Es ist nicht nur schnell, sondern auch stabil.'],
        ['zwar ..., aber ...', 'хотя и ..., но ...', 'Das ist zwar teuer, aber sehr gut.'],
      ],
    },
    examples: [
      { text: 'Je klarer das Ziel ist, desto schneller kommt man voran.', translation: 'Чем яснее цель, тем быстрее продвигаешься вперёд.' },
    ],
    pitfalls: [
      'В «weder ... noch» отрицание уже встроено — не добавляйте «nicht» или «kein»!',
    ],
  },
  {
    id: 'de_27_konjunktiv2_past',
    level: 'B2',
    order: 27,
    title: 'Konjunktiv II в прошлом и «als ob»',
    summary: 'hätte/wäre + Partizip II, двойной инфинитив с модальными и нереальные сравнения',
    formula: 'hätte / wäre + Partizip II  |  С модальным: hätte + Инфинитив + модальный инфинитив',
    explanation:
      'Описывает упущенные возможности и сожаления о прошлом. При опущении «wenn» вспомогательный глагол выносится на 1-е место: «Hätte ich das gewusst, ...». После «als ob» (как будто) глагол уходит в конец в Konjunktiv II.',
    examples: [
      { text: 'Hätte ich mehr Zeit gehabt, wäre ich länger geblieben.', translation: 'Если бы у меня было больше времени, я бы остался подольше.' },
      { text: 'Du hättest mir das wirklich früher sagen können!', translation: 'Ты правда мог бы сказать мне об этом раньше!' },
      { text: 'Es sieht so aus, als ob es gleich regnen würde.', translation: 'Похоже, будто сейчас пойдёт дождь.' },
    ],
    pitfalls: [
      'С модальным глаголом в прошлом Konj. II никогда не используется «gekonnt/gemusst» — только двойной инфинитив («hätte machen müssen»).',
    ],
  },
  {
    id: 'de_28_partizip_attributes',
    level: 'B2',
    order: 28,
    title: 'Причастия как определения (Partizip I & II)',
    summary: 'Сжатие придаточных предложений в компактные причастные группы',
    formula: 'Partizip I (Инфинитив + d + оконч.) = актив/процесс  |  Partizip II (+ оконч.) = пассив/завершённость',
    explanation:
      '«Der Mann, der gerade telefoniert» → «Der gerade telefonierende Mann». «Das Paket, das gestern geliefert wurde» → «Das gestern gelieferte Paket». Все поясняющие слова стоят МЕЖДУ артиклем и причастием.',
    examples: [
      { text: 'Die schnell wachsende Stadt zieht viele Fachkräfte an.', translation: 'Быстро растущий город привлекает много специалистов.' },
      { text: 'Alle rechtzeitig eingereichten Anträge werden geprüft.', translation: 'Все поданные вовремя заявки будут рассмотрены.' },
    ],
    pitfalls: [
      'Gerundiv («zu + Partizip I»): «eine leicht zu lösende Aufgabe» = задача, которую легко решить (= die gelöst werden kann).',
    ],
  },
  {
    id: 'de_29_verb_preps_da_wo',
    level: 'B2',
    order: 29,
    title: 'Управление глаголов и наречия da(r)- / wo(r)-',
    summary: 'Топ глаголов с фиксированными предлогами + мостики darauf, damit, worüber',
    formula: 'Вещь / факт / перед dass-zu: da(r) + предлог  |  Человек: предлог + местоимение (auf ihn / mit wem)',
    explanation:
      'Если предлог начинается на гласную (an, auf, aus, in, über, um), вставляется -r-: daran, darauf, darüber, worum.',
    table: {
      headers: ['Глагол + предлог + падеж', 'Значение', 'da-/wo- форма'],
      rows: [
        ['warten auf (+ Akk)', 'ждать кого/чего', 'darauf / worauf'],
        ['achten auf (+ Akk)', 'обращать внимание на', 'darauf / worauf'],
        ['sich freuen auf / über (+ Akk)', 'ждать с радостью / радоваться', 'darauf / darüber'],
        ['abhängen von (+ Dat)', 'зависеть от', 'davon / wovon'],
        ['teilnehmen an (+ Dat)', 'участвовать в', 'daran / woran'],
        ['sich beschäftigen mit (+ Dat)', 'заниматься чем-то', 'damit / womit'],
      ],
    },
    examples: [
      { text: 'Worum geht es in diesem Artikel?', translation: 'О чём идёт речь в этой статье?' },
      { text: 'Es kommt darauf an, wie konsequent man lernt.', translation: 'Всё зависит от того, насколько последовательно учишься.' },
    ],
    pitfalls: [
      'Никогда не заменяйте человека на «da(r)-»: про подругу — «Ich freue mich auf sie», про отпуск — «Ich freue mich darauf».',
    ],
  },
  {
    id: 'de_30_subjective_modals',
    level: 'B2',
    order: 30,
    title: 'Субъективные модальные глаголы (Догадки и слухи)',
    summary: 'Шкала уверенности (muss → dürfte → könnte → kann nicht) и передача слухов (soll / will)',
    formula: 'О настоящем: Мод. + Infinitiv  |  О прошлом: Мод. + Partizip II + haben/sein',
    explanation:
      'Позволяет точно оценивать вероятность события или дистанцироваться от чужих утверждений.',
    table: {
      headers: ['Глагол', 'Степень / смысл', 'Пример'],
      rows: [
        ['muss', '~95–100% уверен', 'Das muss ein Missverständnis sein.'],
        ['dürfte', '~75% вероятно', 'Er dürfte schon zu Hause sein.'],
        ['kann / könnte / mag', '~40–50% возможно', 'Sie könnte den Bus verpasst haben.'],
        ['kann nicht', '~0% невозможно', 'Das kann nicht wahr sein!'],
        ['soll', 'говорят, что... (чужие слова)', 'Die Serie soll genial sein.'],
        ['will', 'утверждает, что... (скепсис)', 'Er will alles allein gemacht haben.'],
      ],
    },
    examples: [
      { text: 'Er muss sein Handy im Büro vergessen haben.', translation: 'Он, должно быть, забыл телефон в офисе.' },
      { text: 'Dieses Buch soll sehr hilfreich sein.', translation: 'Говорят, эта книга очень полезная.' },
    ],
    pitfalls: [
      'Отличайте «Er soll kommen» (ему велели прийти — объективно) от «Er soll klug sein» (говорят, он умён — субъективно).',
    ],
  },
  {
    id: 'de_31_nominalization_nv',
    level: 'B2',
    order: 31,
    title: 'Номинализация и Nomen-Verb-Verbindungen',
    summary: 'Перевод глаголов в существительные и главные деловые связки B2/C1',
    formula: 'weil es regnet → wegen des Regens  |  bevor man startet → vor dem Start',
    explanation:
      'В официальном и академическом немецком целые придаточные часто сворачивают в предложную группу с существительным (номинализация), а одиночные глаголы заменяют устойчивыми парами Nomen-Verb.',
    table: {
      headers: ['Nomen-Verb-Verbindung', 'Смысл', 'Простой глагол'],
      rows: [
        ['eine Entscheidung treffen', 'принять решение', 'entscheiden'],
        ['zur Verfügung stehen / stellen', 'быть / предоставить в распоряжение', 'verfügbar sein'],
        ['in Frage kommen / stellen', 'подходить / ставить под сомнение', 'möglich sein / anzweifeln'],
        ['Rücksicht nehmen auf (+ Akk)', 'считаться с, учитывать', 'berücksichtigen'],
        ['einen Beitrag leisten zu (+ Dat)', 'внести вклад в', 'beitragen'],
        ['in Betracht ziehen', 'принять во внимание', 'erwägen'],
      ],
    },
    examples: [
      { text: 'Wir sollten auch diese Option in Betracht ziehen.', translation: 'Нам стоит рассмотреть и этот вариант.' },
      { text: 'Nach dem Abschluss des Studiums zog sie nach Hamburg.', translation: 'После окончания учёбы она переехала в Гамбург.' },
    ],
    pitfalls: [
      'В таких парах нельзя менять глагол на синоним: только «eine Entscheidung treffen», только «eine Frage stellen».',
    ],
  },
  {
    id: 'de_32_lassen_passiv_alt',
    level: 'B2',
    order: 32,
    title: 'Глагол lassen и альтернативы Passiv',
    summary: '4 значения lassen + как сказать пассив через -bar, sein + zu и sich lassen',
    formula: 'sich lassen + Infinitiv = können + Passiv  |  sein + zu + Infinitiv = müssen/können + Passiv',
    explanation:
      'Четыре роли «lassen»: 1) оставить («Ich lasse das Buch hier»); 2) позволить («Lass mich kurz überlegen»); 3) поручить специалисту («Ich lasse mir die Haare schneiden»); 4) пассив возможности («Das lässt sich leicht lösen» = Это легко решается).',
    table: {
      headers: ['Альтернатива Passiv', 'Эквивалент', 'Пример'],
      rows: [
        ['sich lassen + Infinitiv', 'kann ... werden', 'Das Problem lässt sich lösen.'],
        ['sein + zu + Infinitiv', 'muss / kann ... werden', 'Die Regeln sind zu beachten.'],
        ['Прилагательные на -bar / -lich', 'kann ... werden', 'Das Wasser ist trinkbar (можно пить).'],
      ],
    },
    examples: [
      { text: 'Ich lasse mein Fahrrad morgen reparieren.', translation: 'Я отдам завтра велосипед в ремонт.' },
      { text: 'Diese Methode lässt sich sofort anwenden.', translation: 'Этот метод можно применить сразу.' },
    ],
    pitfalls: [
      'В Perfekt с другим инфинитивом «lassen» образует двойной инфинитив: «Ich habe mein Auto waschen lassen» (не gelassen!).',
    ],
  },

  // ============================================================================
  // C1 — ПРОДВИНУТЫЙ И СПРАВОЧНИК (5 тем)
  // ============================================================================
  {
    id: 'de_33_konjunktiv1',
    level: 'C1',
    order: 33,
    title: 'Косвенная речь и Konjunktiv I',
    summary: 'Язык новостей, интервью и академических цитат (er sei, sie habe, es gebe)',
    formula: 'Основа инфинитива + -e, -est, -e, -en, -et, -en  |  Если совпадает с Präsens → замена на Konjunktiv II!',
    explanation:
      'Konjunktiv I показывает, что вы нейтрально передаёте чужие слова, не ручаясь за их истинность. В 3-м лице ед.ч. почти всегда видна чёткая форма: sein → er sei, haben → er habe, können → er könne, kommen → er komme. Во мн.ч. совпадает с обычным Präsens, поэтому переходят на Konjunktiv II (sie kämen / würden kommen).',
    examples: [
      { text: 'Der Experte erklärte, die Lage sei stabil und werde sich weiter verbessern.', translation: 'Эксперт пояснил, что ситуация стабильна и будет дальше улучшаться.' },
      { text: 'Sie sagte, sie habe den Brief schon abgeschickt.', translation: 'Она сказала, что уже отправила письмо.' },
    ],
    pitfalls: [
      'В живой разговорной речи Konjunktiv I почти не используют (кроме «er sei»), там достаточно обычного «dass» + Indikativ.',
    ],
  },
  {
    id: 'de_34_modal_particles',
    level: 'C1',
    order: 34,
    title: 'Модальные частицы живой речи (Modalpartikeln)',
    summary: 'doch, ja, mal, halt, eben, bloß, wohl, eigentlich — то, что делает речь «немецкой»',
    formula: 'Стоят в середине предложения, не несут ударения и передают эмоцию/отношение говорящего',
    explanation:
      'Без них немецкий звучит сухо и как учебник; с ними — живо и естественно.',
    table: {
      headers: ['Частица', 'Оттенок эмоции', 'Пример'],
      rows: [
        ['doch', '«ведь / же» (напоминание, мягкий упрёк)', 'Das weißt du doch! (Ты же это знаешь!)'],
        ['mal', 'смягчение просьбы («-ка / разок»)', 'Schau mal her! (Глянь-ка сюда!)'],
        ['ja', 'удивление или очевидный факт', 'Das ist ja fantastisch! (Да это же круто!)'],
        ['halt / eben', 'смирение («ну уж так вышло»)', 'Das ist halt so. (Ну вот так оно есть.)'],
        ['eigentlich', '«вообще-то / кстати» (смягчает вопрос)', 'Woher kommst du eigentlich?'],
        ['wohl', 'предположение («наверное»)', 'Er hat es wohl vergessen.'],
      ],
    },
    examples: [
      { text: 'Komm doch mal vorbei, wenn du Zeit hast!', translation: 'Заглядывай-ка как-нибудь, когда будет время!' },
    ],
    pitfalls: [
      'Модальные частицы нельзя ставить на 1-е место и нельзя отвечать ими отдельно.',
    ],
  },
  {
    id: 'de_35_futur2',
    level: 'C1',
    order: 35,
    title: 'Futur II (Завершённое будущее и догадка о прошлом)',
    summary: 'werden + Partizip II + haben/sein — «к пятнице я уже сделаю» / «он наверняка уже приехал»',
    formula: 'werden (Поз. 2) + [...] + Partizip II + haben / sein (в КОНЦЕ)',
    explanation:
      'Используется в двух случаях: 1) действие завершится к определённому моменту в будущем («Bis morgen werde ich das Buch gelesen haben»); 2) сильная догадка о прошлом («Er wird den Zug wohl verpasst haben»).',
    examples: [
      { text: 'Bis Ende des Jahres werde ich das B2-Niveau erreicht haben.', translation: 'К концу года я уже достигну уровня B2.' },
      { text: 'Sie wird inzwischen sicher angekommen sein.', translation: 'Она к этому времени наверняка уже приехала.' },
    ],
  },
  {
    id: 'de_36_c1_prepositions',
    level: 'C1',
    order: 36,
    title: 'Продвинутые предлоги стиля B2–C1',
    summary: 'aufgrund, anhand, mithilfe, infolge, angesichts, hinsichtlich, mangels (+ Genitiv)',
    formula: 'Почти все сложные предлоги C1 требуют Genitiv (и заменяют целые придаточные!)',
    explanation:
      'Идеальны для презентаций, рабочих писем, экзаменов Goethe/TestDaF и чтения качественной прессы.',
    table: {
      headers: ['Предлог (+ Gen)', 'Перевод', 'Пример'],
      rows: [
        ['aufgrund', 'на основании, из-за', 'aufgrund der neuen Daten'],
        ['anhand', 'на основе, с помощью (примера)', 'anhand eines Beispiels'],
        ['mithilfe', 'с помощью', 'mithilfe dieser App'],
        ['angesichts', 'ввиду, перед лицом', 'angesichts der aktuellen Lage'],
        ['hinsichtlich', 'в отношении, касательно', 'hinsichtlich der Kosten'],
        ['infolge', 'вследствие', 'infolge des Unwetters'],
        ['mangels', 'из-за нехватки', 'mangels Erfahrung'],
      ],
    },
    examples: [
      { text: 'Anhand dieses Beispiels versteht man die Regel sofort.', translation: 'На основе этого примера правило понятно сразу.' },
    ],
  },
  {
    id: 'de_37_irregular_verbs',
    level: 'C1',
    order: 37,
    title: 'Сводная таблица топ-40 сильных глаголов',
    summary: 'Главные неправильные глаголы: Infinitiv – Präsens (er) – Präteritum – Perfekt',
    explanation:
      'Храните эту таблицу под рукой: эти глаголы покрывают ~80% всех сильных форм в повседневной немецкой речи.',
    table: {
      headers: ['Infinitiv', 'er (Präs.)', 'Präteritum', 'Perfekt', 'Перевод'],
      rows: [
        ['beginnen', 'beginnt', 'begann', 'hat begonnen', 'начинать'],
        ['bleiben', 'bleibt', 'blieb', 'ist geblieben', 'оставаться'],
        ['bringen', 'bringt', 'brachte', 'hat gebracht', 'приносить'],
        ['denken', 'denkt', 'dachte', 'hat gedacht', 'думать'],
        ['essen', 'isst', 'aß', 'hat gegessen', 'есть'],
        ['fahren', 'fährt', 'fuhr', 'ist gefahren', 'ехать'],
        ['finden', 'findet', 'fand', 'hat gefunden', 'находить'],
        ['fliegen', 'fliegt', 'flog', 'ist geflogen', 'летать'],
        ['geben', 'gibt', 'gab', 'hat gegeben', 'давать'],
        ['gehen', 'geht', 'ging', 'ist gegangen', 'идти'],
        ['helfen', 'hilft', 'half', 'hat geholfen', 'помогать'],
        ['kennen', 'kennt', 'kannte', 'hat gekannt', 'знать (быть знакомым)'],
        ['kommen', 'kommt', 'kam', 'ist gekommen', 'приходить'],
        ['lassen', 'lässt', 'ließ', 'hat gelassen', 'оставлять, позволять'],
        ['lesen', 'liest', 'las', 'hat gelesen', 'читать'],
        ['liegen', 'liegt', 'lag', 'hat gelegen', 'лежать'],
        ['nehmen', 'nimmt', 'nahm', 'hat genommen', 'брать'],
        ['schlafen', 'schläft', 'schlief', 'hat geschlafen', 'спать'],
        ['schreiben', 'schreibt', 'schrieb', 'hat geschrieben', 'писать'],
        ['sehen', 'sieht', 'sah', 'hat gesehen', 'видеть'],
        ['sprechen', 'spricht', 'sprach', 'hat gesprochen', 'говорить'],
        ['stehen', 'steht', 'stand', 'hat gestanden', 'стоять'],
        ['treffen', 'trifft', 'traf', 'hat getroffen', 'встречать'],
        ['trinken', 'trinkt', 'trank', 'hat getrunken', 'пить'],
        ['tun', 'tut', 'tat', 'hat getan', 'делать'],
        ['vergessen', 'vergisst', 'vergaß', 'hat vergessen', 'забывать'],
        ['verlieren', 'verliert', 'verlor', 'hat verloren', 'терять'],
        ['verstehen', 'versteht', 'verstand', 'hat verstanden', 'понимать'],
        ['wissen', 'weiß', 'wusste', 'hat gewusst', 'знать (факт)'],
        ['ziehen', 'zieht', 'zog', 'hat/ist gezogen', 'тянуть / переезжать'],
      ],
    },
    examples: [
      { text: 'Ich habe es gewusst, aber ich habe es vergessen.', translation: 'Я знал это, но забыл.' },
    ],
  },
];
