import type { CheatSheetTopic } from '@/features/language/cheatsheet/types';

export const DE_CHEATSHEET: readonly CheatSheetTopic[] = [
  // ============================================================================
  // A1 — ФУНДАМЕНТ (9 тем)
  // ============================================================================
  {
    id: 'de_01_phonetics',
    level: 'A1',
    order: 1,
    title: 'Как читать немецкие слова (умлауты, сочетания и ударение)',
    summary: 'Немецкий читается почти как пишется — нужно запомнить всего 8 сочетаний букв',
    explanation:
      'В отличие от английского, в немецком почти нет сюрпризов с чтением. Выучив один раз пары букв из таблицы ниже, вы сможете правильно прочитать 95% незнакомых немецких слов. Ударение почти всегда падает на **первый слог корня** (например: **А́**rbeit, **М**о́ntag).',
    steps: [
      'Буква **h** после гласной (gehen, fahren, wohnen) вообще **не читается** — она просто делает гласную длиннее: [ге́ен], [фа́арен].',
      'Буква **s** перед гласной звучит звонко как русская **[з]** (sieben = зи́ибен), а в конце слова как **[с]** (Haus = хаус).',
      'Буквы **v** и **w** легко не путать: **w** — это всегда **[в]** (Wasser = ва́ссер), а **v** в немецких словах — это **[ф]** (Vater = фа́тер).',
      'Буква **z** — это всегда чёткая **[ц]** (Zeit = цайт, Zürich = Цю́рих).',
    ],
    table: {
      headers: ['Буквы', 'Как звучит', 'Пример и чтение'],
      rows: [
        ['ei', 'всегда [ай]', 'mein [майн] — мой'],
        ['ie', 'длинное [ии]', 'sieben [зи́ибен] — семь'],
        ['eu / äu', 'всегда [ой]', 'heute [хо́йтэ] — сегодня'],
        ['sch', 'твёрдое [ш]', 'Schule [шу́ле] — школа'],
        ['sp- / st-', 'в начале корня: [шп-] / [шт-]', 'sprechen [шпре́хьен], stehen [ште́ен]'],
        ['ch (после a, o, u)', 'как русское [х]', 'Buch [бух] — книга'],
        ['ch (после e, i, ä, ö, ü)', 'мягкое [хь] (как шёпот)', 'ich [ихь] — я, nicht [нихьт] — не'],
        ['ä', 'как русское [э]', 'spät [шпэт] — поздно'],
        ['ö', 'губы сложите как на «о», а скажите «э»', 'schön [шён] — красиво'],
        ['ü', 'губы сложите как на «у», а скажите «и»', 'müde [мю́дэ] — уставший'],
        ['ß (эсцет)', 'двойное [сс] после долгой гласной', 'Straße [штра́ссэ] — улица'],
      ],
    },
    compare: [
      {
        wrong: 'читать «ie» как [ие] или [ай]',
        right: '«ei» = [ай] (mein), «ie» = [ии] (sieben)',
        why: 'Простой лайфхак: какая буква стоит ВТОРОЙ, так и звучит (e-i → аЙ, i-e → длинное И).',
      },
    ],
    examples: [
      { text: 'Ich heiße Alex und komme aus der Schweiz.', translation: 'Меня зовут Алекс, и я из Швейцарии.', note: 'ei = [ай], ß = [сс], sch = [ш], w = [в], z = [ц].' },
      { text: 'Schönen Abend noch!', translation: 'Хорошего вечера!' },
    ],
  },
  {
    id: 'de_02_word_order_v2',
    level: 'A1',
    order: 2,
    title: 'Порядок слов: железное правило 2-го места (V2)',
    summary: 'В обычном немецком предложении глагол ВСЕГДА стоит на 2-м месте — это главный закон языка',
    formulaChips: ['1. Кто / Когда / Где', '→', '2. ГЛАГОЛ', '→', '3. Всё остальное'],
    explanation:
      'В русском можно сказать и «Сегодня я работаю», и «Я сегодня работаю» — оба варианта нормальные. В немецком так нельзя: **глагол намертво приклеен ко 2-му месту**. Если вы начинаете фразу со слова «Сегодня» (Сегодня = 1-е место), то сразу после него обязан идти глагол, а слово «я» уходит на 3-е место.',
    steps: [
      '**Обычное предложение:** Кто (1) + Глагол (2) + Остальное. Например: **Ich arbeite** heute.',
      '**Если в начале стоит время или место (инверсия):** Время (1) + Глагол (2) + Кто (3). Например: **Heute arbeite ich**.',
      '**1-е место — это одна целая смысловая группа**, а не одно слово. «Am Samstag» (В субботу) — это целиком 1-е место, поэтому сразу после него стоит глагол: **Am Samstag fahre** ich.',
      '**Вопрос «да/нет»:** просто поставьте глагол на 1-е место: **Hast** du heute Zeit? (У тебя есть сегодня время?).',
    ],
    table: {
      headers: ['Тип фразы', '1-е место', '2-е место (Глагол)', '3-е место и дальше'],
      rows: [
        ['Обычная', 'Ich', 'lerne', 'heute Deutsch.'],
        ['Со временем в начале', 'Heute', 'lerne', 'ich Deutsch.'],
        ['С группой слов в начале', 'Am Samstag', 'fahre', 'ich nach Berlin.'],
        ['Вопрос с «где/когда/кто»', 'Wann', 'kommst', 'du nach Hause?'],
        ['Вопрос «да / нет»', '—', 'Hast', 'du heute Zeit?'],
      ],
    },
    compare: [
      {
        wrong: 'Heute ich arbeite von zu Hause.',
        right: 'Heute arbeite ich von zu Hause.',
        why: '«Heute» заняло 1-е место → на 2-м месте обязан стоять глагол «arbeite», а «ich» уходит на 3-е.',
      },
    ],
    examples: [
      { text: 'Am Wochenende fahren wir in die Berge.', translation: 'На выходных мы едем в горы.', note: '«Am Wochenende» (1) + «fahren» (2) + «wir» (3).' },
      { text: 'Kommst du heute Abend mit?', translation: 'Ты пойдёшь сегодня вечером с нами?', note: 'Вопрос да/нет начинается прямо с глагола.' },
    ],
  },
  {
    id: 'de_03_gender_plural',
    level: 'A1',
    order: 3,
    title: 'Род существительных (der / die / das) и множественное число',
    summary: 'Как угадывать род по окончанию слова и не сойти с ума',
    explanation:
      'В немецком, как и в русском, у каждого предмета есть род: мужской (**der**), женский (**die**) и средний (**das**). Но род часто **не совпадает с русским** (например, девочка — *das Mädchen*, стол — *der Tisch*, время — *die Zeit*). Поэтому золотое правило: **всегда учите новое слово сразу с артиклем**. А ещё 60–70% слов легко угадываются по суффиксу!',
    steps: [
      'Все существительные в немецком **всегда пишутся с Заглавной буквы** (даже в середине предложения).',
      'Во **множественном числе** артикль у ВСЕХ родов одинаковый — всегда **die** (die Tische, die Lampen, die Bücher).',
      'В сложных словах род всегда определяется по **ПОСЛЕДНЕМУ слову**: der Tisch (стол) + die Lampe (лампа) = **die** Tischlampe.',
    ],
    table: {
      headers: ['Род', 'Почти 100% подсказки', 'Примеры'],
      rows: [
        ['der (мужской)', 'Мужчины, профессии на -er, дни недели, месяцы, сезоны, погода, машины', 'der Lehrer, der Montag, der Regen, der BMW'],
        ['die (женский)', 'Окончания -ung, -heit, -keit, -schaft, -tion, -tät, -ik, -ei, ~80% слов на -e', 'die Zeitung, die Freiheit, die Musik, die Frage'],
        ['das (средний)', 'Окончания -chen, -lein, -ment, -um, -nis; языки, цвета, глаголы в роли сущ.', 'das Mädchen, das Zentrum, das Deutsch, das Essen'],
      ],
    },
    examples: [
      { text: 'Die Wohnung hat zwei große Zimmer.', translation: 'В квартире две большие комнаты.', note: '-ung → всегда женский род (die Wohnung).' },
      { text: 'Das Lesen hilft beim Sprachenlernen.', translation: 'Чтение помогает в изучении языков.', note: 'Глагол «lesen» стал существительным → всегда средний род (das).' },
    ],
  },
  {
    id: 'de_04_articles',
    level: 'A1',
    order: 4,
    title: 'Артикли: der/die/das, ein/eine, без артикля и kein',
    summary: 'Когда ставить «этот конкретный», когда «какой-то один», а когда вообще ничего',
    formulaChips: ['Впервые / любой → ein(e)', 'Конкретный → der/die/das', 'Нет предмета → kein(e)'],
    explanation:
      'Представьте, что вы рассказываете историю. Когда предмет появляется **впервые** («Я купил *один* ноутбук») — ставьте **ein / eine**. Когда говорите о нём **дальше** («*Этот* ноутбук очень быстрый») — ставьте **der / die / das**. А если предмета **нет** — вместо «ein» просто прилепите букву «k»: получится **kein / keine**.',
    steps: [
      '**ein / eine** работает ТОЛЬКО в единственном числе (потому что буквально значит «один»). Во множественном числе неопределённого артикля нет: *Ich kaufe Äpfel* (Я покупаю яблоки).',
      '**Вообще без артикля** говорим про: профессии (*Ich bin Entwickler*), вещества и жидкости (*Ich trinke Wasser*), и большинство стран/городов (*Ich wohne in Berlin*).',
      '**kein / keine** используется для отрицания существительных (вместо «nicht ein»): *Ich habe **keine** Zeit* (У меня нет времени).',
    ],
    table: {
      headers: ['Род', 'Конкретный', 'Любой один', 'Нет (отрицание)'],
      rows: [
        ['Мужской', 'der Tisch', 'ein Tisch', 'kein Tisch'],
        ['Женский', 'die Lampe', 'eine Lampe', 'keine Lampe'],
        ['Средний', 'das Buch', 'ein Buch', 'kein Buch'],
        ['Мн. число', 'die Bücher', '— Bücher', 'keine Bücher'],
      ],
    },
    compare: [
      {
        wrong: 'Ich habe nicht Zeit.',
        right: 'Ich habe keine Zeit.',
        why: '«die Zeit» — существительное без артикля, поэтому его отрицают словом «kein(e)», а не «nicht».',
      },
    ],
    examples: [
      { text: 'Ich bin Programmierer und trinke gern Kaffee.', translation: 'Я программист и люблю пить кофе.', note: 'Профессия и напиток — без артикля.' },
      { text: 'Ich habe leider kein Auto.', translation: 'У меня, к сожалению, нет машины.' },
    ],
  },
  {
    id: 'de_05_pronouns_nom',
    level: 'A1',
    order: 5,
    title: 'Личные и притяжательные местоимения (я, меня, мне, мой)',
    summary: 'Вся таблица местоимений в одном месте + разница между ihr и Sie',
    explanation:
      'В немецком есть три разных «вы» — и это часто сбивает в начале. Всё просто: **du** — один друг на «ты»; **ihr** — несколько друзей («ребята, вы»); **Sie** (всегда с Большой буквы!) — вежливое «Вы» к незнакомцу, врачу, начальнику или группе людей официально.',
    steps: [
      '**Притяжательные** (mein, dein, sein, ihr, unser, euer) получают те же окончания, что и артикль **ein**: перед женским родом и во множественном числе добавляется **-e** (*mein Buch*, но *mein**e** Tasche*, *mein**e** Freunde*).',
      'У слова **euer** (ваш) при добавлении окончания выпадает вторая «e»: *euer Auto*, но *eu**re** Wohnung* (не euere!).',
      'Не путайте три **sie**: *sie* (она — глагол на -t), *sie* (они — глагол на -en), *Sie* (Вы вежливо — глагол на -en). Понять легко по окончанию глагола!',
    ],
    table: {
      headers: ['Кто? (Nom)', 'Кого? (Akk)', 'Кому? (Dat)', 'Чей?'],
      rows: [
        ['ich (я)', 'mich (меня)', 'mir (мне)', 'mein / meine'],
        ['du (ты)', 'dich (тебя)', 'dir (тебе)', 'dein / deine'],
        ['er (он)', 'ihn (его)', 'ihm (ему)', 'sein / seine'],
        ['sie (она)', 'sie (её)', 'ihr (ей)', 'ihr / ihre'],
        ['es (оно)', 'es (его)', 'ihm (ему)', 'sein / seine'],
        ['wir (мы)', 'uns (нас)', 'uns (нам)', 'unser / unsere'],
        ['ihr (вы, друзья)', 'euch (вас)', 'euch (вам)', 'euer / eure'],
        ['sie (они) / Sie (Вы)', 'sie / Sie', 'ihnen / Ihnen', 'ihr / Ihr'],
      ],
    },
    examples: [
      { text: 'Ist das dein Laptop oder ihr Laptop?', translation: 'Это твой ноутбук или её ноутбук?' },
      { text: 'Können Sie mir bitte helfen?', translation: 'Вы не могли бы мне помочь?' },
    ],
  },
  {
    id: 'de_06_praesens',
    level: 'A1',
    order: 6,
    title: 'Настоящее время (Präsens) и глаголы sein / haben / werden',
    summary: 'Как менять окончания глаголов по лицам + 3 главных глагола языка',
    formulaChips: ['ich → -e', 'du → -st', 'er/sie/es → -t', 'wir/sie/Sie → -en', 'ihr → -t'],
    explanation:
      'В немецком **одно** настоящее время (нет разделения на Present Simple и Present Continuous, как в английском). Фраза *Ich arbeite* значит и «Я работаю вообще», и «Я работаю прямо сейчас». Чтобы проспрягать обычный глагол, просто отрежьте **-en** в конце (*machen → mach-*) и приклейте окончание лица.',
    steps: [
      'Если основа кончается на **-t** или **-d** (*arbeiten, finden*), для удобства произношения вставляется **-e-**: *du arbeit**e**st*, *er arbeit**e**t*.',
      'У части популярных глаголов («сильных») в лицах **du** и **er/sie/es** меняется гласная в корне: *fahren → du f**ä**hrst*, *sprechen → er spr**i**cht*, *lesen → sie l**ie**st*. У *ich / wir / ihr* ничего не меняется!',
      'Глагол **sein** (быть) в немецком **нельзя опускать**: по-русски мы говорим «Я устал», по-немецки обязательно «Я **есть** уставший» — *Ich **bin** müde*.',
    ],
    table: {
      headers: ['Лицо', 'machen (обычный)', 'sein (быть)', 'haben (иметь)', 'werden (становиться)'],
      rows: [
        ['ich', 'mache', 'bin', 'habe', 'werde'],
        ['du', 'machst', 'bist', 'hast', 'wirst'],
        ['er / sie / es', 'macht', 'ist', 'hat', 'wird'],
        ['wir / sie / Sie', 'machen', 'sind', 'haben', 'werden'],
        ['ihr', 'macht', 'seid', 'habt', 'werdet'],
      ],
    },
    compare: [
      {
        wrong: 'Ich müde heute.',
        right: 'Ich bin heute müde.',
        why: 'В немецком предложении обязан быть глагол — связку «sein» (bin/bist/ist) никогда не выбрасывают.',
      },
    ],
    examples: [
      { text: 'Er spricht drei Sprachen und arbeitet in Zürich.', translation: 'Он говорит на трёх языках и работает в Цюрихе.' },
      { text: 'Wann wirst du fertig?', translation: 'Когда ты закончишь?' },
    ],
  },
  {
    id: 'de_07_akkusativ',
    level: 'A1',
    order: 7,
    title: 'Винительный падеж (Akkusativ) — самый лёгкий падеж',
    summary: 'Отвечает на вопрос «Кого? Что?» — и меняется в нём ТОЛЬКО мужской род!',
    formulaChips: ['der → den', 'ein → einen', 'kein → keinen', 'mein → meinen'],
    explanation:
      'Не пугайтесь слова «падеж» — в Akkusativ нужно запомнить буквально **одно изменение**: у мужского рода артикль получает букву **-n** (*der → den*, *ein → einen*, *mein → meinen*). Женский род (*die*), средний род (*das*) и множественное число (*die*) вообще **не меняются**!',
    steps: [
      '**Когда нужен Akkusativ?** Когда вы делаете действие НАД предметом или человеком: *иметь что (haben)*, *видеть кого (sehen)*, *покупать что (kaufen)*, *искать что (suchen)*, *любить кого (lieben)*, *нуждаться в чём (brauchen)*.',
      '**После конструкции «es gibt»** (есть / имеется) ВСЕГДА идёт Akkusativ: *Hier gibt es **einen** Park*.',
      '**После 5 частых предлогов** ВСЕГДА идёт Akkusativ: **für** (для), **ohne** (без), **durch** (через), **gegen** (против / около времени), **um** (вокруг / в часах).',
    ],
    table: {
      headers: ['Предлог (+ Akk)', 'Перевод', 'Живой пример'],
      rows: [
        ['für', 'для, за', 'Das ist für meinen Freund. (для моего друга)'],
        ['ohne', 'без', 'Ich trinke Kaffee ohne Zucker. (без сахара)'],
        ['durch', 'через, сквозь', 'Wir gehen durch den Park. (через парк)'],
        ['gegen', 'против; около (времени)', 'Ich komme gegen 18 Uhr. (около 18 часов)'],
        ['um', 'вокруг; в (точное время)', 'Der Film beginnt um 20 Uhr. (в 20 часов)'],
      ],
    },
    compare: [
      {
        wrong: 'Ich habe ein Hund. / Ich suche mein Schlüssel.',
        right: 'Ich habe einen Hund. / Ich suche meinen Schlüssel.',
        why: 'der Hund и der Schlüssel — мужского рода, а после haben и suchen всегда идёт Akkusativ → einen / meinen.',
      },
    ],
    examples: [
      { text: 'Gibt es hier einen guten Supermarkt?', translation: 'Есть ли здесь хороший супермаркет?' },
      { text: 'Ich brauche einen neuen Adapter.', translation: 'Мне нужен новый адаптер.' },
    ],
  },
  {
    id: 'de_08_modals_negation',
    level: 'A1',
    order: 8,
    title: 'Модальные глаголы и отрицание nicht vs kein',
    summary: '«Могу, должен, хочу» + куда улетает второй глагол и куда ставить «nicht»',
    formulaChips: ['1. Кто', '→', '2. Модальный глагол', '→', '3. Остальное', '→', 'КОНЕЦ: 2-й глагол'],
    explanation:
      'Когда в предложении два глагола (например, «Я **хочу** сегодня **сделать** задачи»), модальный глагол (*хочу*) остаётся на 2-м месте и меняется по лицам, а второй глагол (*сделать*) улетает в **самый конец предложения** в начальной форме на **-en**. Получается «рамка», внутри которой лежит вся остальная фраза.',
    steps: [
      'У модальных глаголов в **ich** и **er/sie/es** формы полностью совпадают и **нет окончаний** -e/-t (*ich kann*, *er kann*; *ich muss*, *er muss*).',
      '**Ловушка с отрицанием:** *nicht müssen* значит «**не обязательно**» (можешь не делать), а «**нельзя / запрещено**» — это всегда *nicht dürfen*!',
      '**Куда ставить nicht:** ставьте его прямо ПЕРЕД тем словом, которое отрицаете (*nicht heute*, *nicht müde*, *nicht im Büro*). Если отрицаете само действие — ставьте в конец (или перед последним глаголом): *Ich komme heute **nicht**.*',
    ],
    table: {
      headers: ['Глагол', 'ich / er', 'Что значит', 'Если добавить «nicht»'],
      rows: [
        ['können', 'kann', 'мочь, уметь', 'не мочь / не уметь'],
        ['müssen', 'muss', 'должен (нужно)', 'НЕ обязательно (можно не делать!)'],
        ['dürfen', 'darf', 'можно (разрешено)', 'НЕЛЬЗЯ (строгий запрет!)'],
        ['sollen', 'soll', 'следует (совет/поручение)', 'не стоит'],
        ['wollen', 'will', 'хотеть (твёрдо)', 'не хотеть'],
        ['möchten', 'möchte', 'хотел бы (вежливо)', 'не хотел бы'],
      ],
    },
    compare: [
      {
        wrong: 'Ich möchte erledigen heute alle Aufgaben.',
        right: 'Ich möchte heute alle Aufgaben erledigen.',
        why: 'Второй глагол (erledigen) всегда уходит в самый конец предложения.',
      },
      {
        wrong: 'Hier musst du nicht rauchen. (если хочешь сказать «нельзя»)',
        right: 'Hier darfst du nicht rauchen.',
        why: '«musst nicht» значит «не обязан», а запрет всегда выражается через «darfst nicht».',
      },
    ],
    examples: [
      { text: 'Du musst heute nicht arbeiten, aber du darfst hier nicht parken.', translation: 'Тебе не обязательно сегодня работать, но парковаться здесь нельзя.' },
    ],
  },
  {
    id: 'de_09_prefixes_imperativ_perfekt',
    level: 'A1',
    order: 9,
    title: 'Приставки, просьбы (Imperativ) и прошлое время (Perfekt)',
    summary: 'Почему приставки отрываются в конец и как говорить о прошлом в живой речи',
    formulaChips: ['1. Кто', '→', '2. haben / sein', '→', '3. Остальное', '→', 'КОНЕЦ: ge-...-t / ge-...-en'],
    explanation:
      'В живой разговорной речи немцы почти всегда рассказывают о прошлом через **Perfekt**. Он строится так же, как рамка с модальными: на 2-м месте стоит помощник **haben** (в 85% случаев) или **sein** (если это движение куда-то или смена состояния), а в самый конец уходит 3-я форма глагола (Partizip II).',
    steps: [
      '**Отделяемые приставки** (ab-, an-, auf-, aus-, ein-, mit-, vor-, zu-, zurück-) в настоящем времени отрываются и улетают в конец: *aufstehen* → *Ich stehe um 8 Uhr **auf***.',
      '**Неотделяемые приставки** (be-, emp-, ent-, er-, ge-, miss-, ver-, zer-) и глаголы на **-ieren** в прошлом **НИКОГДА не берут ge-**: *verstehen → verstanden*, *studieren → studiert*.',
      '**Как выбрать haben или sein?** С **sein** идут: движение из точки А в точку Б (*gehen, fahren, fliegen, kommen*), смена состояния (*aufstehen, einschlafen, werden*) + три исключения (*sein, bleiben, passieren*). Всё остальное — с **haben**.',
      '**Повелительное (просьба/приказ):** к другу на «ты» уберите -st (*Komm! Mach!*); к компании друзей — как в настоящем (*Kommt!*); вежливо — *Kommen Sie bitte!*',
    ],
    table: {
      headers: ['Тип глагола', 'Инфинитив', 'В Perfekt (прошлое)'],
      rows: [
        ['Обычный (слабый)', 'machen / kaufen', 'hat gemacht / hat gekauft'],
        ['Сильный (неправильный)', 'sehen / treffen', 'hat gesehen / hat getroffen'],
        ['Движение / смена состояния', 'fahren / aufstehen', 'ist gefahren / ist aufgestanden'],
        ['Отделяемая приставка', 'einkaufen / anrufen', 'hat eingekauft / hat angerufen (ge- ВНУТРИ!)'],
        ['Неотделяемая / -ieren', 'verstehen / studieren', 'hat verstanden / hat studiert (БЕЗ ge-!)'],
      ],
    },
    compare: [
      {
        wrong: 'Ich habe nach Berlin gefahren.',
        right: 'Ich bin nach Berlin gefahren.',
        why: 'fahren — движение из пункта А в пункт Б, поэтому помощник всегда «sein» (bin), а не «haben».',
      },
    ],
    examples: [
      { text: 'Ruf mich bitte an, wenn du angekommen bist!', translation: 'Позвони мне, пожалуйста, когда приедешь!' },
      { text: 'Wir haben gestern einen tollen Film geschaut.', translation: 'Мы вчера посмотрели классный фильм.' },
    ],
  },

  // ============================================================================
  // A2 — ПОВСЕДНЕВНАЯ ГРАММАТИКА (8 тем)
  // ============================================================================
  {
    id: 'de_10_dativ',
    level: 'A2',
    order: 10,
    title: 'Дательный падеж (Dativ) — «Кому? Чему?»',
    summary: 'Меняются все артикли (dem / der / dem / den + n) — и список главных глаголов',
    formulaChips: ['der / das → dem', 'die (ж.р.) → der', 'die (мн.ч.) → den + n'],
    explanation:
      'Dativ — это наш русский Дательный падеж («Кому?» — *помогаю другу, нравится мне, звоню маме*). Хорошая новость: мужской и средний род здесь **одинаковые** (оба превращаются в **dem / einem**). Самая частая непривычка: женский род *die* превращается в **der** (но это всё ещё женский род, просто в Dativ!).',
    steps: [
      'Во **множественном числе** к самому существительному тоже приклеивается **-n** (если там ещё нет -n или -s): *die Freunde → mit den Freunde**n***, *die Kinder → den Kinder**n***.',
      'Запомните главные глаголы, после которых ВСЕГДА нужен Dativ: **helfen** (помогать), **danken** (благодарить), **gefallen** (нравиться), **gehören** (принадлежать), **passen** (подходить), **schmecken** (быть вкусным), **vertrauen** (доверять), **fehlen** (не хватать).',
    ],
    table: {
      headers: ['Род', 'Кто? (Nom)', 'Кого? (Akk)', 'Кому? (Dat)'],
      rows: [
        ['Мужской', 'der / ein', 'den / einen', 'dem / einem'],
        ['Средний', 'das / ein', 'das / ein', 'dem / einem'],
        ['Женский', 'die / eine', 'die / eine', 'der / einer'],
        ['Мн. число', 'die / keine', 'die / keine', 'den / keinen (+ -n к сущ.)'],
      ],
    },
    compare: [
      {
        wrong: 'Ich helfe mein Bruder.',
        right: 'Ich helfe meinem Bruder.',
        why: 'После «helfen» (помогать кому?) нужен Dativ: mein → meinem.',
      },
    ],
    examples: [
      { text: 'Dieser Film gefällt mir wirklich gut.', translation: 'Этот фильм мне действительно нравится.', note: 'gefallen + Dativ (mir).' },
      { text: 'Die Pizza schmeckt den Kindern sehr gut.', translation: 'Пицца очень нравится детям.', note: 'Dativ мн.ч.: den Kindern.' },
    ],
  },
  {
    id: 'de_11_dativ_time_preps',
    level: 'A2',
    order: 11,
    title: 'Предлоги Dativ и все предлоги времени',
    summary: '7 предлогов, после которых ВСЕГДА Dativ + шпаргалка am / im / um / seit / vor',
    formulaChips: ['aus', 'bei', 'mit', 'nach', 'seit', 'von', 'zu', '→ ВСЕГДА Dativ'],
    explanation:
      'Есть 7 предлогов, с которыми вообще не надо думать о падеже — после них **всегда** идёт Dativ. В речи предлог и артикль часто склеиваются в одно короткое слово: **bei + dem = beim**, **von + dem = vom**, **zu + dem = zum**, **zu + der = zur**.',
    steps: [
      '**Куда пойти?** К человеку или зданию — **zu** (*zum Arzt, zur Arbeit*); в город/страну без артикля или домой — **nach** (*nach Berlin, nach Hause*).',
      '**Предлоги времени:** **um** — точные часы (*um 19 Uhr*); **am** — дни, даты и время суток (*am Montag, am Abend*, но исключение: *in der Nacht*); **im** — месяцы и сезоны (*im Sommer, im Mai*).',
      '**seit** (с тех пор как) в немецком используется с **настоящим временем**, потому что действие всё ещё продолжается: *Ich wohne seit 2 Jahren hier* (= Я живу здесь уже 2 года).',
    ],
    table: {
      headers: ['Предлог', 'Значение', 'Пример'],
      rows: [
        ['mit', 'с (кем/чем), на транспорте', 'mit dem Zug, mit meiner Freundin'],
        ['aus', 'из (внутри здания / страны)', 'aus der Ukraine, aus dem Haus'],
        ['bei', 'у (кого-то / в компании)', 'bei meinen Eltern, bei Google'],
        ['nach', 'после; в (город/страну)', 'nach der Arbeit, nach München'],
        ['seit', 'уже (с какого-то момента до сейчас)', 'seit einem Monat'],
        ['von', 'от, о', 'vom Bahnhof, von meinem Freund'],
        ['zu', 'к (человеку / месту)', 'zum Arzt, zur Schule'],
      ],
    },
    examples: [
      { text: 'Nach der Arbeit gehe ich direkt zum Sport.', translation: 'После работы я иду прямо на спорт.' },
      { text: 'Ich lerne seit drei Monaten intensiv Deutsch.', translation: 'Я интенсивно учу немецкий уже три месяца.' },
    ],
  },
  {
    id: 'de_12_wechselpraepositionen',
    level: 'A2',
    order: 12,
    title: 'Предлоги места: Где? (Dativ) vs Куда? (Akkusativ)',
    summary: 'in, an, auf, über, unter, vor, hinter, neben, zwischen — один простой тест',
    formulaChips: ['Wo? (Где? Покой) → DATIV', 'или', 'Wohin? (Куда? Движение) → AKKUSATIV'],
    explanation:
      '9 предлогов места умеют работать с обоими падежами. Всё решает один вопрос: предмет **уже лежит/стоит на месте** (нет перемещения → **Dativ**) или вы его **перемещаете туда** (есть направление → **Akkusativ**)? Заодно запомните слияния: **in + dem = im**, **in + das = ins**, **an + dem = am**, **an + das = ans**.',
    table: {
      headers: ['Куда? (Движение → Akkusativ)', 'Где? (На месте → Dativ)'],
      rows: [
        ['Ich lege das Handy auf den Tisch. (кладу)', 'Das Handy liegt auf dem Tisch. (лежит)'],
        ['Ich stelle die Tasse auf den Tisch. (ставлю)', 'Die Tasse steht auf dem Tisch. (стоит)'],
        ['Ich setze mich auf den Stuhl. (сажусь)', 'Ich sitze auf dem Stuhl. (сижу)'],
        ['Wir gehen ins (in das) Kino. (идём в кино)', 'Wir sind im (in dem) Kino. (мы в кино)'],
      ],
    },
    compare: [
      {
        wrong: 'Ich gehe im Park. (если имеешь в виду «иду в парк»)',
        right: 'Ich gehe in den Park.',
        why: '«im Park» значит «гуляю внутри парка» (Где?). А «иду в парк» (Куда?) — это Akkusativ: «in den Park».',
      },
    ],
    examples: [
      { text: 'Wir treffen uns vor dem Kino.', translation: 'Мы встретимся перед кинотеатром.', note: 'Встречаемся в точке (Где?) → vor dem Kino (Dativ).' },
    ],
  },
  {
    id: 'de_13_nebensaetze',
    level: 'A2',
    order: 13,
    title: 'Придаточные предложения: weil, dass, wenn, ob, als',
    summary: 'После этих союзов глагол улетает в самый конец — и разница между als и wenn',
    formulaChips: ['Главное,', '→', 'weil / dass / wenn', '→', 'Кто + остальное', '→', 'ГЛАГОЛ в КОНЦЕ'],
    explanation:
      'В немецком есть союзы-«магниты»: как только вы сказали **weil** (потому что), **dass** (что), **wenn** (если/когда), **ob** (ли) или **als** (когда в прошлом) — спрягаемый глагол этой части **улетает в самый конец**. Запятая перед таким союзом ставится **всегда**.',
    steps: [
      '**Если придаточное стоит в начале**, оно целиком занимает 1-е место, поэтому сразу после запятой стоит глагол главного предложения (получается стык «**глагол, глагол**»): *Wenn ich Zeit **habe, rufe** ich dich an.*',
      '**Отделяемая приставка** в конце снова склеивается с глаголом: *..., weil ich früh **aufstehe*** (не *stehe auf*!).',
      '**als vs wenn («когда»):** **als** — только ОДИН раз в прошлом (*Когда я был ребёнком / Когда я вчера пришёл*). Во всех остальных случаях (настоящее, будущее, повторяющееся прошлое «каждый раз когда») — всегда **wenn**.',
    ],
    table: {
      headers: ['Союз', 'Перевод', 'Пример'],
      rows: [
        ['weil', 'потому что', 'Ich bleibe hier, weil ich müde bin.'],
        ['dass', 'что', 'Ich weiß, dass du recht hast.'],
        ['wenn', 'если; когда (наст./буд./повтор)', 'Wenn ich Zeit habe, lese ich.'],
        ['als', 'когда (1 раз в прошлом)', 'Als ich in Berlin war, regnete es.'],
        ['ob', 'ли (в косвенном вопросе)', 'Weißt du, ob er heute kommt?'],
      ],
    },
    compare: [
      {
        wrong: 'Ich lerne Deutsch, weil ich wohne in Deutschland.',
        right: 'Ich lerne Deutsch, weil ich in Deutschland wohne.',
        why: 'После «weil» глагол «wohne» обязан уйти в самый конец.',
      },
    ],
    examples: [
      { text: 'Als ich gestern nach Hause kam, war niemand da.', translation: 'Когда я вчера пришёл домой, никого не было.', note: 'Один раз в прошлом → als, стык «kam, war».' },
    ],
  },
  {
    id: 'de_14_reflexive',
    level: 'A2',
    order: 14,
    title: 'Возвратные глаголы (как русское «-ся»)',
    summary: 'mich / dich / sich / uns / euch — и когда вместо mich нужно mir',
    explanation:
      'В русском мы просто приклеиваем «-ся» в конец глагола (*интересоваться, радоваться*). В немецком это отдельное слово **sich**, которое меняется под лицо: для **ich** это **mich**, для **du** это **dich**, для остальных почти везде **sich** (или uns/euch).',
    steps: [
      'Если в предложении **нет другого предмета**, ставим Akkusativ: *Ich dusche **mich*** (Я моюсь).',
      'Если появляется **конкретный предмет** («мою *руки*», «запоминаю *слово*»), то в **ich** и **du** возвратное слово уходит в Dativ (**mir / dir**): *Ich wasche **mir** die Hände*, *Ich merke **mir** das Wort*.',
      'Обратите внимание на предлоги: *sich freuen **auf*** = ждать с радостью (будущее), *sich freuen **über*** = радоваться тому, что уже случилось.',
    ],
    compare: [
      {
        wrong: 'Ich merke mich dieses Wort.',
        right: 'Ich merke mir dieses Wort.',
        why: 'У глагола уже есть объект «dieses Wort» → для «себе» нужен Dativ (mir).',
      },
    ],
    examples: [
      { text: 'Ich freue mich sehr auf das Wochenende.', translation: 'Я очень жду выходных.' },
      { text: 'Stell dir vor, das hat sofort geklappt!', translation: 'Представь себе, это сразу сработало!' },
    ],
  },
  {
    id: 'de_15_comparison',
    level: 'A2',
    order: 15,
    title: 'Сравнение: «быстрее чем», «такой же как», «самый лучший»',
    summary: 'Простые формулы Komparativ / Superlativ + не путать als и wie',
    formulaChips: ['Равенство: so ... wie', 'Сравнение: -er als', 'Максимум: am -sten'],
    explanation:
      'Чтобы сравнить два предмета, просто добавьте **-er** к прилагательному (*schnell → schneller*). Если слово короткое и в нём есть a/o/u, часто добавляются точки-умлаут (*alt → älter*, *groß → größer*, *jung → jünger*).',
    steps: [
      '**wie** = «как» (когда вещи ОДИНАКОВЫЕ): *genauso gut **wie*** (такой же хороший, как).',
      '**als** = «чем» (когда вещи РАЗНЫЕ): *besser **als*** (лучше, чем).',
      '**am ...-sten** используется в конце фразы (*am besten*), а перед существительным ставится артикль (*der beste Film*).',
    ],
    table: {
      headers: ['Обычная форма', 'Сравнение (als)', 'Максимум (am ...)'],
      rows: [
        ['gut (хороший)', 'besser (лучше)', 'am besten (лучше всего)'],
        ['gern (охотно)', 'lieber (охотнее)', 'am liebsten (больше всего люблю)'],
        ['viel (много)', 'mehr (больше)', 'am meisten (больше всего)'],
        ['hoch (высокий)', 'höher (выше)', 'am höchsten (выше всего)'],
        ['alt / groß', 'älter / größer', 'am ältesten / am größten'],
      ],
    },
    compare: [
      {
        wrong: 'Deutsch ist schwerer wie Englisch.',
        right: 'Deutsch ist schwerer als Englisch.',
        why: 'При неравенстве («сложнее, чем») в немецком всегда «als», а «wie» — только при равенстве («так же, как»).',
      },
    ],
    examples: [
      { text: 'Ich trinke lieber Tee als Kaffee.', translation: 'Я охотнее пью чай, чем кофе.' },
      { text: 'Am liebsten schaue ich abends Filme.', translation: 'Больше всего я люблю смотреть вечером фильмы.' },
    ],
  },
  {
    id: 'de_16_praeteritum',
    level: 'A2',
    order: 16,
    title: 'Прошедшее в одно слово (Präteritum)',
    summary: 'war, hatte, модальные в прошлом — и когда вместо Perfekt говорят именно так',
    explanation:
      'Хотя в обычной речи немцы любят Perfekt (*Ich habe gemacht*), есть **три случая**, где даже в устной речи почти всегда используют короткий Präteritum (в одно слово): глагол **sein (war)**, глагол **haben (hatte)** и **все модальные глаголы** (*konnte, musste, wollte, durfte, sollte*). Остальные глаголы в Präteritum вы чаще встретите в книгах, статьях и новостях.',
    steps: [
      'У модальных глаголов в Präteritum **пропадают точки-умлауты**: *können → k**o**nnte*, *müssen → m**u**sste*, *dürfen → d**u**rfte*.',
      'У обычных (слабых) глаголов просто добавляется **-te**: *machen → mach**te***, *arbeiten → arbeit**ete***.',
      'У сильных глаголов меняется корень, а у **ich** и **er/sie/es** вообще **нет окончания**: *ich ging, er ging*; *ich kam, er kam*.',
    ],
    table: {
      headers: ['Глагол', 'ich / er / sie', 'wir / sie / Sie'],
      rows: [
        ['sein (быть)', 'war', 'waren'],
        ['haben (иметь)', 'hatte', 'hatten'],
        ['können / müssen', 'konnte / musste', 'konnten / mussten'],
        ['wollen / dürfen', 'wollte / durfte', 'wollten / durften'],
        ['es gibt (есть)', 'es gab (было)', '—'],
      ],
    },
    examples: [
      { text: 'Gestern hatte ich keine Zeit, weil ich arbeiten musste.', translation: 'Вчера у меня не было времени, потому что мне пришлось работать.' },
      { text: 'Es gab gestern ein kleines Problem.', translation: 'Вчера была небольшая проблема.' },
    ],
  },
  {
    id: 'de_17_konjunktiv2_present',
    level: 'A2',
    order: 17,
    title: 'Как сказать «я бы...» и вежливо попросить (Konjunktiv II)',
    summary: 'würde + глагол, а для главных глаголов — короткие формы wäre, hätte, könnte, sollte',
    formulaChips: ['Обычный глагол: würde + ... + Инфинитив', 'или', 'Свои формы: wäre · hätte · könnte · sollte'],
    explanation:
      'Konjunktiv II — это русская частица **«бы»**. Он нужен для трёх вещей: 1) **вежливых просьб** (*Не могли бы вы...*), 2) **советов** (*Тебе стоило бы...*), 3) **мечтаний и условий** (*Если бы у меня было время, я бы...*).',
    steps: [
      'Для большинства глаголов просто возьмите **würde** (на 2-е место) + инфинитив в конец: *Ich **würde** gern nach Japan **fliegen*** (Я бы охотно слетал в Японию).',
      'Для **sein, haben и модальных** «würde» НЕ используют — у них свои короткие формы: **wäre** (был бы), **hätte** (имел бы), **könnte** (мог бы), **sollte** (следовало бы).',
      'В кафе и магазинах фраза **«Ich hätte gern...»** (Я бы хотел...) звучит в 10 раз вежливее и естественнее, чем «Ich will...».',
    ],
    compare: [
      {
        wrong: 'Ich würde gern mehr Zeit haben.',
        right: 'Ich hätte gern mehr Zeit.',
        why: 'С «haben» и «sein» немцы не используют «würde» — сразу говорят «hätte» и «wäre».',
      },
    ],
    examples: [
      { text: 'Könnten Sie mir bitte helfen?', translation: 'Не могли бы вы мне, пожалуйста, помочь?' },
      { text: 'An deiner Stelle würde ich eine Pause machen.', translation: 'На твоём месте я бы сделал перерыв.' },
    ],
  },

  // ============================================================================
  // B1 — СВОБОДНАЯ РЕЧЬ (8 тем)
  // ============================================================================
  {
    id: 'de_18_adjective_declension',
    level: 'B1',
    order: 18,
    title: 'Окончания прилагательных — вся логика за 1 минуту',
    summary: 'Не нужно зубрить 48 ячеек — вся система держится на 2 простых правилах',
    explanation:
      'Почему у прилагательных в немецком меняются окончания (*gut**er***, *gut**e***, *gut**es***, *gut**en***)? Потому что немецкий хочет **ровно один раз** показать род и падеж существительного. Если артикль перед прилагательным это УЖЕ показал (*der, die, das, dem, den*) — прилагательное расслабляется и берёт простое **-e** или **-en**. Если артикль этого НЕ показал (*ein* у мужского и среднего рода, или артикля вообще нет) — прилагательное берёт работу на себя и надевает окончание артикля!',
    steps: [
      '**Правило №1 (покрывает 70% всех случаев):** В **Dativ**, **Genitiv** и **Множественном числе** после ЛЮБОГО артикля (*der, ein, mein, kein*) окончание прилагательного **ВСЕГДА -en**! Даже думать не нужно: *mit dem neu**en** Auto*, *meine gut**en** Freunde*.',
      '**Правило №2 (после der/die/das):** В Nominativ (Кто?) у всех 3 родов — просто **-e** (*der gut**e** Mann, die gut**e** Frau, das gut**e** Buch*). В Akkusativ — то же самое, кроме мужского рода (**den gut**en** Mann**).',
      '**Правило №3 (после ein/mein/kein):** Слово «ein» не показывает, мужской род или средний — поэтому прилагательное подсказывает: *ein gut**er** Tag* (как de**r**), *ein gut**es** Buch* (как da**s**).',
    ],
    table: {
      headers: ['Падеж', 'После der/die/das', 'После ein/mein/kein', 'Вообще без артикля'],
      rows: [
        ['Nom (м / ж / ср)', '-e / -e / -e', '-er / -e / -es', '-er / -e / -es'],
        ['Akk (м / ж / ср)', '-en / -e / -e', '-en / -e / -es', '-en / -e / -es'],
        ['Dat (любой род)', 'всегда -en', 'всегда -en', '-em / -er / -em'],
        ['Мн. число (любой падеж)', 'всегда -en', 'всегда -en', 'Nom/Akk -e · Dat -en'],
      ],
    },
    examples: [
      { text: 'Ein guter Freund hilft in schwierigen Situationen.', translation: 'Хороший друг помогает в сложных ситуациях.', note: 'ein guter (подсказка м.р.), in schwierigen (Dativ → -en).' },
      { text: 'Ich trinke gern frischen Orangensaft.', translation: 'Я люблю пить свежий апельсиновый сок.', note: 'Без артикля в Akk м.р. → окончание от «den» → frischen.' },
    ],
  },
  {
    id: 'de_19_genitiv',
    level: 'B1',
    order: 19,
    title: 'Родительный падеж (Genitiv) — «Чей?» и 6 важных предлогов',
    summary: 'des / der + -(e)s к слову — нужен для wegen, trotz, während, statt',
    formulaChips: ['м.р. и ср.р. → des / eines + -(e)s', 'ж.р. и мн.ч. → der / einer'],
    explanation:
      'Genitiv — это наш Родительный падеж («машина *отца*», «из-за *дождя*»). Запомнить формы легко: у мужского и среднего рода артикль **des / eines**, а к самому существительному добавляется **-s** (или **-es** у коротких слов: *des Tages*). У женского и множественного — просто **der / einer** (без изменений слова).',
    steps: [
      'Главные предлоги, после которых в грамотном немецком идёт Genitiv: **wegen** (из-за), **trotz** (несмотря на), **während** (во время), **(an)statt** (вместо), **innerhalb** (в течение / внутри), **außerhalb** (вне).',
      'С именами людей артикль не нужен — просто добавьте **-s** к имени: *Alex**’** Auto* / *Annas Buch*.',
    ],
    table: {
      headers: ['Род', 'Форма Genitiv', 'Живой пример'],
      rows: [
        ['Мужской', 'des / eines ...-(e)s', 'wegen des starken Regens (из-за сильного дождя)'],
        ['Средний', 'des / eines ...-(e)s', 'während des Urlaubs (во время отпуска)'],
        ['Женский', 'der / einer', 'trotz der Kälte (несмотря на холод)'],
        ['Мн. число', 'der / meiner', 'statt der alten Schuhe (вместо старых ботинок)'],
      ],
    },
    examples: [
      { text: 'Trotz des Regens sind wir spazieren gegangen.', translation: 'Несмотря на дождь, мы пошли гулять.' },
      { text: 'Innerhalb einer Woche habe ich viel gelernt.', translation: 'В течение одной недели я многому научился.' },
    ],
  },
  {
    id: 'de_20_infinitiv_zu',
    level: 'B1',
    order: 20,
    title: 'Частица zu перед глаголом (um...zu, ohne...zu, statt...zu)',
    summary: 'Как сказать «я пытаюсь сделать», «чтобы сделать», «не делая», «вместо того чтобы»',
    formulaChips: ['Главное,', '→', 'um / ohne / statt', '→', 'остальное', '→', 'zu + Глагол'],
    explanation:
      'Если в предложении есть второй глагол, но первый глагол **НЕ модальный** (*я пытаюсь выучить*, *я забыл позвонить*, *важно отдохнуть*), перед вторым глаголом в конце ставится частица **zu**. Это почти как английское «to» (*try **to** learn*, *forget **to** call*).',
    steps: [
      '**Когда «zu» НЕ нужна:** после модальных глаголов (*können, müssen, wollen*), а также после *gehen, fahren, sehen, hören, lassen, bleiben* (*Ich gehe schwimmen* — без zu!).',
      '**У глаголов с отделяемой приставкой** «zu» влезает прямо МЕЖДУ приставкой и корнем: *anrufen → an**zu**rufen*, *einkaufen → ein**zu**kaufen*.',
      '**um ... zu vs damit («чтобы»):** если действие делает **один и тот же человек** («Я учусь, чтобы [я] говорить лучше») — ставьте **um ... zu**. Если **разные люди** («Я объясняю, чтобы *ты* понял») — только союз **damit**!',
    ],
    compare: [
      {
        wrong: 'Ich erkläre langsam, um du alles zu verstehen.',
        right: 'Ich erkläre langsam, damit du alles verstehst.',
        why: 'Два разных человека (я объясняю → ты понимаешь), поэтому «um...zu» нельзя — нужен союз «damit».',
      },
    ],
    examples: [
      { text: 'Ich lerne jeden Tag, um schneller Deutsch zu sprechen.', translation: 'Я занимаюсь каждый день, чтобы быстрее заговорить по-немецки.' },
      { text: 'Er hat vergessen, mich anzurufen.', translation: 'Он забыл мне позвонить.', note: 'Отделяемая приставка an- → an-zu-rufen.' },
    ],
  },
  {
    id: 'de_21_passiv',
    level: 'B1',
    order: 21,
    title: 'Страдательный залог (Passiv): когда важно действие, а не кто его сделал',
    summary: '«Дом строится» (werden + Partizip II) vs «Дом уже построен» (sein + Partizip II)',
    formulaChips: ['Процесс: werden + Partizip II', 'или', 'Готовый результат: sein + Partizip II'],
    explanation:
      'В русском мы часто говорим «Посылку доставят завтра» или «Улицу ремонтируют» (без «кто»). В немецком для этого нужен **Passiv**. Главное — различать **процесс** (через глагол **werden**: *Дверь закрывают*) и **уже готовое состояние** (через **sein**: *Дверь закрыта*).',
    steps: [
      'Если всё-таки нужно сказать, **кем** сделано действие, используйте **von (+ Dativ)** для людей/компаний (*vom Team*), и **durch (+ Akkusativ)** для причины/средства (*durch ein Update*).',
      'В прошедшем Perfekt Passiv используется **worden** (БЕЗ приставки ge-!): *Das Problem ist gelöst **worden***.',
    ],
    table: {
      headers: ['Время', 'Passiv (Процесс)', 'Перевод'],
      rows: [
        ['Настоящее', 'Das Haus wird gebaut.', 'Дом строится.'],
        ['Прошедшее (Prät.)', 'Das Haus wurde gebaut.', 'Дом строился / был построен.'],
        ['Прошедшее (Perf.)', 'Das Haus ist gebaut worden.', 'Дом был построен.'],
        ['С модальным', 'Das muss geprüft werden.', 'Это должно быть проверено.'],
        ['Состояние (Zustand)', 'Das Geschäft ist geschlossen.', 'Магазин закрыт (уже).'],
      ],
    },
    examples: [
      { text: 'Das Paket wird morgen geliefert.', translation: 'Посылка будет доставлена завтра.' },
      { text: 'Der Fehler wurde gestern vom Team behoben.', translation: 'Ошибка была исправлена командой вчера.' },
    ],
  },
  {
    id: 'de_22_relativsaetze',
    level: 'B1',
    order: 22,
    title: 'Относительные предложения («человек, который...»)',
    summary: 'Как правильно выбрать der / die / das / den / dem / denen без путаницы',
    formulaChips: ['1. Род и число ← от главного слова', '+', '2. Падеж ← от глагола внутри придаточного'],
    explanation:
      'В русском мы говорим «который / которую / которому». В немецком вместо «который» используют те же слова, что и артикли (**der, die, das, den, dem...**), а глагол внутри такой части уходит в самый конец. Чтобы выбрать правильное слово, ответьте на 2 вопроса: 1) какого рода предмет в главной части? 2) какой падеж требует глагол внутри придаточной части?',
    steps: [
      'Всего 2 слова отличаются от обычных артиклей: в **Dativ множественного числа** это **denen** (*с которыми* = *mit denen*), а в **Genitiv** («чей/чья») — **dessen** (м.р./ср.р.) и **deren** (ж.р./мн.ч.).',
      'После слов **alles, nichts, etwas, viel** (или если поясняете всю фразу целиком) всегда ставится **was**: *Alles, **was** du sagst...*',
    ],
    table: {
      headers: ['Падеж внутри придаточного', 'м.р.', 'ж.р.', 'ср.р.', 'Мн. число'],
      rows: [
        ['Nom (кто сам делает)', 'der', 'die', 'das', 'die'],
        ['Akk (кого/что)', 'den', 'die', 'das', 'die'],
        ['Dat (кому/где)', 'dem', 'der', 'dem', 'denen'],
        ['Gen (чей/чья)', 'dessen', 'deren', 'dessen', 'deren'],
      ],
    },
    examples: [
      { text: 'Das ist der Film, den ich dir empfohlen habe.', translation: 'Это фильм, который я тебе советовал.', note: 'der Film (м.р.) + советовать ЧТО (Akk) → den.' },
      { text: 'Die Leute, mit denen ich arbeite, sind sehr nett.', translation: 'Люди, с которыми я работаю, очень приятные.', note: 'mit + Dativ Plural → mit denen.' },
    ],
  },
  {
    id: 'de_23_all_connectors',
    level: 'B1',
    order: 23,
    title: 'Все немецкие союзы: 3 группы по порядку слов',
    summary: 'Раз и навсегда: какие союзы не двигают глагол, какие ставят его сразу после себя, а какие — в конец',
    explanation:
      'Все союзы в немецком делятся ровно на **3 корзины**. Если вы знаете, в какой корзине слово — вы никогда не ошибётесь с порядком слов. Например, *aber*, *trotzdem* и *obwohl* передают один и тот же контраст, но лежат в разных корзинах!',
    table: {
      headers: ['Корзина', 'Слова', 'Где стоит глагол?'],
      rows: [
        ['Корзина 0 (ADUSO)', 'aber (но), denn (потому что), und (и), sondern (а), oder (или)', 'Ничего не меняется! «..., denn ich bin müde.»'],
        ['Корзина 1 (Наречия)', 'deshalb / deswegen (поэтому), trotzdem (несмотря на это), dann (потом), sonst (иначе), außerdem (кроме того)', 'Глагол СРАЗУ ПОСЛЕ слова! «Trotzdem gehe ich raus.»'],
        ['Корзина «Конец»', 'weil, dass, obwohl (хотя), wenn, als, ob, während (пока), bevor (до), nachdem (после), sobald (как только), falls (если вдруг)', 'Глагол улетает в САМЫЙ КОНЕЦ! «..., obwohl es spät ist.»'],
      ],
    },
    compare: [
      {
        wrong: 'Es regnet, trotzdem ich gehe spazieren.',
        right: 'Es regnet, trotzdem gehe ich spazieren.',
        why: '«trotzdem» — из Корзины 1 (занимает 1-е место), поэтому сразу за ним идёт глагол «gehe».',
      },
    ],
    examples: [
      { text: 'Das ist nicht schwer, sondern einfach ungewohnt.', translation: 'Это не сложно, а просто непривычно.', note: 'После отрицания «не А, а Б» вместо aber ставим sondern.' },
    ],
  },
  {
    id: 'de_24_plusquamperfekt',
    level: 'B1',
    order: 24,
    title: 'Предпрошедшее время (Plusquamperfekt)',
    summary: 'Когда в прошлом случилось два события подряд — как показать, что было РАНЬШЕ',
    formulaChips: ['Событие 1 (раньше): hatte / war + Partizip II', '→', 'Событие 2 (позже): Präteritum / Perfekt'],
    explanation:
      'Представьте: вы пришли на вокзал, а поезд **уже уехал** до вашего прихода. Второе событие (пришли) — обычное прошедшее, а первое (уехал ещё раньше) — **Plusquamperfekt**. Строится проще простого: берёте Perfekt и меняете *habe/bin* на **hatte/war**!',
    examples: [
      { text: 'Als ich am Bahnhof ankam, war der Zug schon abgefahren.', translation: 'Когда я приехал на вокзал, поезд уже ушёл.' },
      { text: 'Nachdem wir gegessen hatten, gingen wir spazieren.', translation: 'После того как мы поели, мы пошли гулять.', note: 'После «nachdem» в прошлом почти всегда Plusquamperfekt.' },
    ],
  },
  {
    id: 'de_25_futur1_tekamolo',
    level: 'B1',
    order: 25,
    title: 'Будущее время (Futur I) и порядок слов TeKaMoLo',
    summary: 'Как красиво расставить «когда, почему, как, куда» и два дополнения в длинной фразе',
    formulaChips: ['Te (Когда)', '→', 'Ka (Почему)', '→', 'Mo (Как)', '→', 'Lo (Где/Куда)'],
    explanation:
      'В немецком для обычных планов на будущее часто хватает настоящего времени (*Morgen fliege ich*). А **Futur I** (*werden + глагол в конце*) используют для **обещаний, твёрдых решений и прогнозов** (*Es wird bestimmt klappen*). А чтобы длинная середина предложения звучала как у носителя, помните слово **Te-Ka-Mo-Lo**.',
    steps: [
      '**TeKaMoLo:** сначала **Когда** (*heute*), потом **Почему** (*wegen der Arbeit*), потом **Как** (*mit dem Zug*), и в конце **Куда/Где** (*nach München*).',
      '**Порядок «Кому» и «Что»:** если оба слова — существительные, сначала **Кому (Dat)**, потом **Что (Akk)**: *Ich gebe **dem Freund das Buch***.',
      '**Если одно из них местоимение** (es, ihm) — местоимение всегда лезет ВПЕРЁД. Если **оба местоимения** — сначала **Akk**, потом **Dat**: *Ich gebe **es ihm***.',
    ],
    examples: [
      { text: 'Ich fahre heute wegen der Arbeit mit dem Zug nach München.', translation: 'Я еду сегодня из-за работы на поезде в Мюнхен.' },
      { text: 'Ich werde dir das Buch morgen geben.', translation: 'Я обязательно отдам тебе книгу завтра.' },
    ],
  },

  // ============================================================================
  // B2 — УВЕРЕННЫЙ УРОВЕНЬ (7 тем)
  // ============================================================================
  {
    id: 'de_26_double_connectors',
    level: 'B2',
    order: 26,
    title: 'Двойные союзы («чем..., тем...», «как..., так и...»)',
    summary: '6 красивых парных конструкций, которые сразу выводят речь на уровень B2',
    formulaChips: ['je + сравн. ... Глагол', ',', 'desto + сравн. + Глагол ...'],
    explanation:
      'Парные союзы позволяют звучать убедительно и структурированно. Единственная конструкция со своим особым порядком слов — **je ..., desto ...** («чем ..., тем ...»): в первой половине глагол уходит в конец, а во второй стоит **сразу после** «desto + сравнительное слово».',
    table: {
      headers: ['Пара', 'Перевод', 'Живой пример'],
      rows: [
        ['je ..., desto ...', 'чем ..., тем ...', 'Je mehr ich übe, desto besser spreche ich.'],
        ['sowohl ... als auch', 'как ..., так и ...', 'Ich spreche sowohl Englisch als auch Deutsch.'],
        ['weder ... noch', 'ни ..., ни ... (без nicht!)', 'Er hat weder Zeit noch Lust.'],
        ['entweder ... oder', 'либо ..., либо ...', 'Entweder fahren wir heute, oder wir bleiben.'],
        ['nicht nur ..., sondern auch', 'не только ..., но и ...', 'Es ist nicht nur schnell, sondern auch stabil.'],
        ['zwar ..., aber ...', 'хотя и ..., но ...', 'Das war zwar schwer, aber es hat sich gelohnt.'],
      ],
    },
    examples: [
      { text: 'Je klarer das Ziel ist, desto schneller kommt man voran.', translation: 'Чем яснее цель, тем быстрее продвигаешься вперёд.' },
    ],
  },
  {
    id: 'de_27_konjunktiv2_past',
    level: 'B2',
    order: 27,
    title: '«Если бы я знал тогда...» (Konjunktiv II в прошлом и als ob)',
    summary: 'Сожаления о прошлом, упущенные шансы и сравнения «как будто»',
    formulaChips: ['hätte / wäre', '+', 'Partizip II в конце'],
    explanation:
      'Если в настоящем Konjunktiv II — это *«я бы сделал»*, то в прошлом — *«я бы **тогда** сделал (но не сделал)»*. Строится очень просто: возьмите обычный Perfekt и поменяйте *habe/bin* на **hätte/wäre**! А слово «wenn» можно красиво выбросить, поставив **Hätte / Wäre** на 1-е место.',
    steps: [
      'С **модальным глаголом** в прошлом Konj. II в конце стоят два инфинитива подряд: *Du **hättest** mir das früher **sagen können*** (= Ты мог бы сказать мне это раньше!).',
      'После **als ob** (как будто) глагол уходит в конец в Konjunktiv II: *Er tut so, **als ob** er nichts gehört **hätte*** (Он делает вид, будто ничего не слышал).',
    ],
    examples: [
      { text: 'Hätte ich das früher gewusst, wäre ich sofort gekommen.', translation: 'Если бы я знал это раньше, я бы сразу пришёл.' },
      { text: 'Wir hätten den Zug fast verpasst.', translation: 'Мы чуть не опоздали на поезд.' },
    ],
  },
  {
    id: 'de_28_partizip_attributes',
    level: 'B2',
    order: 28,
    title: 'Причастия перед существительным («спящий» vs «заказанный»)',
    summary: 'Как сжимать длинные «который...» в короткое определение перед словом',
    formulaChips: ['Partizip I: Глагол + d + оконч. (делает сам)', 'или', 'Partizip II + оконч. (с ним сделали)'],
    explanation:
      'Вместо длинного *«посылка, которую мы вчера заказали»* в новостях и продвинутом немецком говорят коротко: *«**вчера заказанная** посылка»* (*das gestern bestellte Paket*). **Partizip I** (*lesend, schlafend*) означает, что предмет делает действие **сам** прямо сейчас; **Partizip II** (*geschlossen, bestellt*) — действие **уже сделано** над ним.',
    steps: [
      'Причастие перед существительным получает точно такие же окончания, как обычное прилагательное (*das schlafend**e** Kind*, *ein überzeugend**es** Argument*).',
      'Если видите длинную немецкую группу между артиклем и существительным — просто **ищите существительное в конце** и переводите с конца!',
    ],
    examples: [
      { text: 'Die schnell wachsende Stadt zieht viele Fachkräfte an.', translation: 'Быстро растущий город привлекает много специалистов.' },
      { text: 'Das gestern bestellte Buch ist schon angekommen.', translation: 'Заказанная вчера книга уже пришла.' },
    ],
  },
  {
    id: 'de_29_verb_preps_da_wo',
    level: 'B2',
    order: 29,
    title: 'Глаголы с предлогами и слова-мостики da(r)- / wo(r)-',
    summary: 'Зачем немцы говорят darauf, damit, worüber — и почему нельзя так говорить про людей',
    formulaChips: ['О вещи / событии → da(r)- / wo(r)-', 'О человеке → предлог + ihn / ihr / wen'],
    explanation:
      'Многие немецкие глаголы привязаны к своему предлогу (*ждать чего-то = warten **auf***, *зависеть от = abhängen **von***). Если речь про **вещь или ситуацию**, немцы не говорят «auf es» («на это») — они склеивают **da + предлог** (получается **darauf**), а в вопросе **wo + предлог** (**worauf** = на что?). Если предлог начинается на гласную, для благозвучия вставляют **-r-** (*da-r-auf, wo-r-über*).',
    table: {
      headers: ['Глагол + предлог', 'Перевод', 'О вещи / в вопросе'],
      rows: [
        ['warten auf (+ Akk)', 'ждать', 'darauf / worauf'],
        ['achten auf (+ Akk)', 'обращать внимание на', 'darauf / worauf'],
        ['abhängen von (+ Dat)', 'зависеть от', 'davon / wovon'],
        ['teilnehmen an (+ Dat)', 'участвовать в', 'daran / woran'],
        ['sich gewöhnen an (+ Akk)', 'привыкать к', 'daran / woran'],
        ['sprechen über (+ Akk)', 'говорить о', 'darüber / worüber'],
      ],
    },
    compare: [
      {
        wrong: 'Ich warte darauf. (если ждёшь своего друга!)',
        right: 'Ich warte auf ihn. (про друга) / Ich warte darauf. (про автобус или ответ)',
        why: 'Слова на da(r)- и wo(r)- работают ТОЛЬКО для вещей, фактов и событий — никогда для живых людей!',
      },
    ],
    examples: [
      { text: 'Es hängt davon ab, wie viel Zeit wir haben.', translation: 'Это зависит от того, сколько у нас времени.' },
      { text: 'Worüber habt ihr so lange gesprochen?', translation: 'О чём вы так долго говорили?' },
    ],
  },
  {
    id: 'de_30_subjective_modals',
    level: 'B2',
    order: 30,
    title: 'Догадки и слухи через модальные глаголы',
    summary: 'Как сказать «он точно дома», «наверняка успеет» и «говорят, фильм крутой»',
    explanation:
      'На уровне B2 модальные глаголы получают второе, разговорное значение — **оценку вероятности** (как в английском *must be / might be*) и **передачу чужих слов**. Если догадка про настоящее — ставите обычный инфинитив; если про прошлое — **Partizip II + haben/sein** в конце.',
    table: {
      headers: ['Глагол', 'Что значит в догадке', 'Пример'],
      rows: [
        ['muss', 'почти 100% уверен («должно быть»)', 'Er muss schon zu Hause sein.'],
        ['dürfte', 'скорее всего (~75%, «вероятно»)', 'Das dürfte kein Problem sein.'],
        ['könnte / mag', 'возможно (~50%, «может быть»)', 'Sie könnte im Stau stehen.'],
        ['kann nicht', '0% («не может быть!»)', 'Das kann nicht wahr sein!'],
        ['soll', 'говорят, что... (чужие отзывы)', 'Der Film soll genial sein.'],
        ['will', 'утверждает, что... (вы не верите)', 'Er will alles allein gemacht haben.'],
      ],
    },
    examples: [
      { text: 'Er muss sein Handy im Büro vergessen haben.', translation: 'Он, должно быть, забыл телефон в офисе.' },
      { text: 'Das neue Restaurant soll wirklich hervorragend sein.', translation: 'Говорят, новый ресторан действительно потрясающий.' },
    ],
  },
  {
    id: 'de_31_nominalization_nv',
    level: 'B2',
    order: 31,
    title: 'Деловой стиль: номинализация и Nomen-Verb-Verbindungen',
    summary: 'Устойчивые пары «существительное + глагол», которые звучат на B2/C1',
    explanation:
      'В деловом немецком и статьях вместо одного глагола часто используют красивую связку: не *entscheiden*, а **eine Entscheidung treffen** (принять решение); не *verfügbar sein*, а **zur Verfügung stehen** (быть в распоряжении). Учить их нужно целиком парами, потому что глагол в них нельзя менять на другой.',
    table: {
      headers: ['Связка B2', 'Перевод', 'Простой аналог'],
      rows: [
        ['eine Entscheidung treffen', 'принять решение', 'entscheiden'],
        ['zur Verfügung stehen', 'быть в распоряжении', 'verfügbar sein'],
        ['in Frage kommen', 'подходить, рассматриваться', 'möglich sein'],
        ['in Betracht ziehen', 'принять во внимание', 'erwägen'],
        ['Rücksicht nehmen auf (+ Akk)', 'считаться с, учитывать', 'berücksichtigen'],
        ['einen Beitrag leisten zu', 'внести вклад в', 'beitragen'],
      ],
    },
    examples: [
      { text: 'Wir sollten auch diese Option in Betracht ziehen.', translation: 'Нам стоит рассмотреть и этот вариант.' },
      { text: 'Für Rückfragen stehe ich Ihnen gerne zur Verfügung.', translation: 'Если возникнут вопросы, я к вашим услугам.' },
    ],
  },
  {
    id: 'de_32_lassen_passiv_alt',
    level: 'B2',
    order: 32,
    title: '4 значения глагола lassen и простые замены Passiv',
    summary: 'Как сказать «отдал в ремонт», «легко решается» и «нужно соблюдать» без тяжёлого Passiv',
    explanation:
      'Глагол **lassen** — настоящий швейцарский нож в немецком. А ещё через него и суффикс **-bar** можно говорить пассивные фразы намного короче и живее.',
    steps: [
      '**lassen = оставить:** *Ich lasse meine Jacke hier* (Я оставлю куртку здесь).',
      '**lassen = позволить:** *Lass mich kurz überlegen* (Дай мне секунду подумать).',
      '**lassen = сделать чужими руками (сервис):** *Ich lasse mein Auto reparieren* (Я отдаю машину в ремонт).',
      '**sich lassen + глагол = «можно сделать»:** *Das Problem **lässt sich** leicht lösen* (= Проблема легко решается).',
      '**sein + zu + глагол = «нужно / можно сделать»:** *Die Regeln **sind zu beachten*** (= Правила нужно соблюдать).',
    ],
    examples: [
      { text: 'Diese Methode lässt sich sofort anwenden.', translation: 'Этот метод можно применить сразу.' },
      { text: 'Ich lasse mir morgen die Haare schneiden.', translation: 'Завтра я иду стричься.' },
    ],
  },

  // ============================================================================
  // C1 — ПРОДВИНУТЫЙ И СПРАВОЧНИК (5 тем)
  // ============================================================================
  {
    id: 'de_33_konjunktiv1',
    level: 'C1',
    order: 33,
    title: 'Косвенная речь в новостях (Konjunktiv I)',
    summary: 'Зачем в газетах пишут «er sei», «sie habe», «es gebe» — и как это читать',
    explanation:
      'Если журналист хочет передать чьи-то слова **нейтрально** (мол, «по его словам, ситуация стабильна, но я сам это не проверял»), он ставит глагол в **Konjunktiv I**. В обычной болтовне с друзьями он почти не нужен, но для чтения новостей, книг и сдачи C1 знать его обязательно.',
    steps: [
      'В 3-м лице ед.ч. (er/sie/es) форма почти всегда видна сразу: **sein → sei**, **haben → habe**, **können → könne**, **kommen → komme** (просто убирается -t в конце и остаётся -e).',
      'Если форма Konjunktiv I совпадает с обычным настоящим (например, *sie kommen* — они приходят), немцы заменяют её на Konjunktiv II (*sie kämen / würden kommen*), чтобы было видно, что это цитата.',
    ],
    examples: [
      { text: 'Der Experte erklärte, die Lage sei stabil und werde sich weiter verbessern.', translation: 'Эксперт пояснил, что ситуация стабильна и будет дальше улучшаться.' },
    ],
  },
  {
    id: 'de_34_modal_particles',
    level: 'C1',
    order: 34,
    title: 'Слова-эмоции живой речи (doch, ja, mal, halt, eben)',
    summary: 'Маленькие частицы, без которых немецкий звучит как робот из учебника',
    explanation:
      'Модальные частицы почти не переводятся буквально, но задают **интонацию**: смягчают просьбу, выражают удивление, дружелюбие или лёгкое раздражение. Они всегда стоят в середине фразы и никогда не принимают на себя ударение.',
    table: {
      headers: ['Частица', 'Какую эмоцию добавляет', 'Живой пример'],
      rows: [
        ['doch', '«ведь / же» (напоминание или дружеский упрёк)', 'Das weißt du doch! (Ты же это знаешь!)'],
        ['mal', 'смягчает просьбу («-ка / разок»)', 'Schau mal her! (Глянь-ка сюда!)'],
        ['ja', 'удивление или очевидный факт', 'Das ist ja super! (Да это же супер!)'],
        ['halt / eben', 'смирение («ну вот так вышло»)', 'Das ist halt so. (Ну уж так оно есть.)'],
        ['eigentlich', '«кстати / вообще-то» (делает вопрос мягче)', 'Woher kommst du eigentlich?'],
        ['wohl', 'предположение («наверное»)', 'Er hat es wohl vergessen.'],
      ],
    },
    examples: [
      { text: 'Komm doch mal vorbei, wenn du Zeit hast!', translation: 'Заглядывай-ка как-нибудь, когда будет время!' },
    ],
  },
  {
    id: 'de_35_futur2',
    level: 'C1',
    order: 35,
    title: 'Завершённое будущее (Futur II)',
    summary: '«К концу года я уже достигну B2» и «Она наверняка уже доехала»',
    formulaChips: ['werden (Поз. 2)', '+', 'остальное', '+', 'Partizip II + haben/sein'],
    explanation:
      'Futur II используется в двух ситуациях: 1) когда вы говорите, что какое-то дело **уже будет закончено** к будущей дате (*Bis morgen werde ich es geschafft haben*); 2) когда вы **почти уверены**, что что-то уже произошло в прошлом (*Sie wird sicher schon angekommen sein*).',
    examples: [
      { text: 'Bis Ende des Jahres werde ich das B2-Niveau erreicht haben.', translation: 'К концу года я уже достигну уровня B2.' },
      { text: 'Sie wird inzwischen sicher angekommen sein.', translation: 'Она к этому времени наверняка уже приехала.' },
    ],
  },
  {
    id: 'de_36_c1_prepositions',
    level: 'C1',
    order: 36,
    title: 'Продвинутые предлоги C1 (+ Genitiv)',
    summary: 'aufgrund, anhand, mithilfe, angesichts, hinsichtlich, infolge, mangels',
    explanation:
      'Эти предлоги заменяют целые длинные придаточные предложения и делают письменный и рабочий немецкий точным и лаконичным. Почти все они требуют **Genitiv**.',
    table: {
      headers: ['Предлог (+ Gen)', 'Что значит', 'Пример'],
      rows: [
        ['aufgrund', 'на основании, из-за', 'aufgrund der neuen Daten'],
        ['anhand', 'на основе (примера/данных)', 'anhand eines Beispiels'],
        ['mithilfe', 'с помощью', 'mithilfe dieser App'],
        ['angesichts', 'ввиду, учитывая', 'angesichts der aktuellen Lage'],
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
    title: 'Справочник: топ-30 самых нужных сильных глаголов',
    summary: 'Все главные формы под рукой: Infinitiv – он (сейчас) – Präteritum – Perfekt',
    explanation:
      'Эти 30 глаголов покрывают около 80% всех нестандартных глагольных форм в обычной немецкой речи. Удобно подглядывать сюда во время письма или разбора фраз.',
    table: {
      headers: ['Глагол', 'er (сейчас)', 'Präteritum', 'Perfekt', 'Перевод'],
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
        ['kennen', 'kennt', 'kannte', 'hat gekannt', 'быть знакомым'],
        ['kommen', 'kommt', 'kam', 'ist gekommen', 'приходить'],
        ['lassen', 'lässt', 'ließ', 'hat gelassen', 'оставлять / позволять'],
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
