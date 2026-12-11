import type { CurriculumLesson } from '@/features/language/curriculum/types';

export const DE_CURRICULUM: readonly CurriculumLesson[] = [
  // ============================================================================
  // A1 — БАЗА И КАРКАС РЕЧИ
  // ============================================================================
  {
    key: 'de_a1_v2',
    level: 'A1',
    order: 1,
    title: 'Порядок слов и правило V2',
    subtitle: 'Главный закон немецкого: спрягаемый глагол всегда на 2-м месте',
    estimatedMin: 6,
    grammarFocus: 'German V2 word order in main clauses, inversion after time/place adverbs, and W-questions / Ja-Nein questions',
    rules: [
      {
        title: 'Глагол всегда на 2-й позиции (V2)',
        formula: '[Позиция 1: Кто / Когда / Где] + [ГЛАГОЛ] + [Всё остальное]',
        explanation:
          'В обычном предложении глагол жёстко приклеен ко второму месту. Если вы ставите время («Сегодня») на 1-е место, подлежащее («я») сразу уходит на 3-е место после глагола.',
        table: {
          headers: ['Поз. 1', 'Поз. 2 (Глагол)', 'Поз. 3+', 'Перевод'],
          rows: [
            ['Ich', 'lerne', 'heute Deutsch.', 'Я учу сегодня немецкий.'],
            ['Heute', 'lerne', 'ich Deutsch.', 'Сегодня я учу немецкий.'],
            ['Wo', 'wohnst', 'du jetzt?', 'Где ты сейчас живёшь?'],
          ],
        },
      },
      {
        title: 'Вопросы без вопросительного слова (Ja/Nein)',
        formula: '[ГЛАГОЛ] + [Подлежащее] + [Остальное]?',
        explanation: 'Чтобы задать вопрос «да/нет», просто вынесите глагол на 1-е место.',
      },
    ],
    pitfalls: [
      'Не говорите «Heute ich lerne Deutsch» — между «Heute» и «ich» обязан стоять глагол: «Heute lerne ich Deutsch».',
      'Позиция 1 — это один целый член предложения, а не одно слово: «Am Samstag» занимает 1-ю позицию целиком.',
    ],
    vocab: [
      { term: 'heute', reading: '[ˈhɔʏ̯tə]', partOfSpeech: 'наречие', translation: 'сегодня' },
      { term: 'morgen', reading: '[ˈmɔʁɡn̩]', partOfSpeech: 'наречие', translation: 'завтра' },
      { term: 'wohnen', reading: '[ˈvoːnən]', partOfSpeech: 'глагол', translation: 'жить, проживать' },
      { term: 'arbeiten', reading: '[ˈaʁbaɪ̯tn̩]', partOfSpeech: 'глагол', translation: 'работать' },
      { term: 'lernen', reading: '[ˈlɛʁnən]', partOfSpeech: 'глагол', translation: 'учить, учиться' },
    ],
    sentences: [
      {
        text: 'Heute arbeite ich von zu Hause.',
        translation: 'Сегодня я работаю из дома.',
        note: 'Инверсия: «Heute» на 1-м месте, глагол «arbeite» на 2-м.',
      },
      {
        text: 'Am Samstag fahre ich nach Berlin.',
        translation: 'В субботу я еду в Берлин.',
        note: '«Am Samstag» целиком считается 1-й позицией.',
      },
      {
        text: 'Kommst du morgen mit?',
        translation: 'Ты пойдёшь завтра с нами?',
        note: 'Ja/Nein вопрос начинается прямо с глагола.',
      },
    ],
  },
  {
    key: 'de_a1_articles',
    level: 'A1',
    order: 2,
    title: 'Артикли der / die / das и ein / kein',
    subtitle: 'Род существительных, неопределённый артикль и отрицание kein',
    estimatedMin: 7,
    grammarFocus: 'German definite articles der/die/das, indefinite ein/eine, negative kein/keine, plural die',
    rules: [
      {
        title: 'Три рода + множественное число',
        formula: 'der (м.р.) · die (ж.р.) · das (ср.р.) · die (мн.ч.)',
        explanation:
          'Всегда учите немецкое существительное сразу вместе с артиклем! Во множественном числе у всех родов артикль всегда «die».',
        table: {
          headers: ['Род', 'Определённый', 'Неопределённый', 'Отрицание'],
          rows: [
            ['Мужской', 'der Tisch', 'ein Tisch', 'kein Tisch'],
            ['Женский', 'die Lampe', 'eine Lampe', 'keine Lampe'],
            ['Средний', 'das Buch', 'ein Buch', 'kein Buch'],
            ['Мн. число', 'die Bücher', '— Bücher', 'keine Bücher'],
          ],
        },
      },
      {
        title: 'Подсказки по окончаниям',
        explanation:
          '-ung, -heit, -keit, -schaft, -tion → всегда DIE. -chen, -lein, -ment, -um → всегда DAS. -er (профессии), дни недели, месяцы → DER.',
      },
    ],
    pitfalls: [
      'Род в немецком часто не совпадает с русским: das Mädchen (девочка — ср.р.), der Tisch (стол), die Zeit (время — ж.р.).',
      'Для отрицания существительного с «ein» или без артикля используйте «kein», а не «nicht»: «Ich habe keine Zeit».',
    ],
    vocab: [
      { term: 'die Zeit', reading: '[diː tsaɪ̯t]', partOfSpeech: 'существительное', translation: 'время' },
      { term: 'die Frage', reading: '[diː ˈfʁaːɡə]', partOfSpeech: 'существительное', translation: 'вопрос' },
      { term: 'das Problem', reading: '[das pʁoˈbleːm]', partOfSpeech: 'существительное', translation: 'проблема' },
      { term: 'der Schlüssel', reading: '[deːɐ̯ ˈʃlʏsl̩]', partOfSpeech: 'существительное', translation: 'ключ' },
      { term: 'kein / keine', reading: '[kaɪ̯n]', partOfSpeech: 'артикль', translation: 'никакой, нет (перед сущ.)' },
    ],
    sentences: [
      {
        text: 'Das ist ein gutes Buch.',
        translation: 'Это хорошая книга.',
        note: 'Средний род: das Buch → ein Buch.',
      },
      {
        text: 'Ich habe heute leider keine Zeit.',
        translation: 'У меня сегодня, к сожалению, нет времени.',
        note: 'Отрицание существительного «die Zeit» через «keine».',
      },
      {
        text: 'Hast du eine Frage?',
        translation: 'У тебя есть вопрос?',
        note: 'Женский род: die Frage → eine Frage.',
      },
    ],
  },
  {
    key: 'de_a1_present',
    level: 'A1',
    order: 3,
    title: 'Спряжение глаголов (Präsens), sein и haben',
    subtitle: 'Окончания -e, -st, -t, -en и два главных глагола языка',
    estimatedMin: 7,
    grammarFocus: 'German present tense conjugation, regular and stem-changing verbs, sein and haben',
    rules: [
      {
        title: 'Стандартные окончания Präsens',
        formula: 'ich -e · du -st · er/sie/es -t · wir -en · ihr -t · sie/Sie -en',
        explanation:
          'Уберите -en от инфинитива (machen → mach-) и добавьте окончание лица. У сильных глаголов в «du» и «er/sie/es» часто меняется корневая гласная (fahren → du fährst, sprechen → er spricht).',
        table: {
          headers: ['Лицо', 'machen', 'sein (быть)', 'haben (иметь)'],
          rows: [
            ['ich', 'mache', 'bin', 'habe'],
            ['du', 'machst', 'bist', 'hast'],
            ['er / sie / es', 'macht', 'ist', 'hat'],
            ['wir / sie / Sie', 'machen', 'sind', 'haben'],
            ['ihr', 'macht', 'seid', 'habt'],
          ],
        },
      },
    ],
    pitfalls: [
      'В отличие от русского, глагол «sein» (быть) нельзя опускать: «Ich bin müde» (Я уставший), а не «Ich müde».',
      'Не путайте «ihr seid» (вы есть) и «seit» (с какого-то времени).',
    ],
    vocab: [
      { term: 'sprechen', reading: '[ˈʃpʁɛçn̩]', partOfSpeech: 'глагол', translation: 'говорить (du sprichst)' },
      { term: 'lesen', reading: '[ˈleːzn̩]', partOfSpeech: 'глагол', translation: 'читать (du liest)' },
      { term: 'fahren', reading: '[ˈfaːʁən]', partOfSpeech: 'глагол', translation: 'ехать (du fährst)' },
      { term: 'müde', reading: '[ˈmyːdə]', partOfSpeech: 'прилагательное', translation: 'уставший' },
      { term: 'bereit', reading: '[bəˈʁaɪ̯t]', partOfSpeech: 'прилагательное', translation: 'готовый' },
    ],
    sentences: [
      {
        text: 'Er spricht sehr gut Deutsch.',
        translation: 'Он очень хорошо говорит по-немецки.',
        note: 'Сильный глагол sprechen меняет e → i в 3-м лице.',
      },
      {
        text: 'Wir sind heute abends frei.',
        translation: 'Мы сегодня вечером свободны.',
        note: 'Глагол-связка «sind» обязателен.',
      },
      {
        text: 'Sie liest jeden Abend ein Kapitel.',
        translation: 'Она читает каждый вечер по главе.',
        note: 'Сильный глагол lesen → sie liest.',
      },
    ],
  },
  {
    key: 'de_a1_akkusativ',
    level: 'A1',
    order: 4,
    title: 'Винительный падеж (Akkusativ)',
    subtitle: 'Кого? Что? — меняется ТОЛЬКО мужской род (der → den)',
    estimatedMin: 7,
    grammarFocus: 'German accusative case for direct objects (der -> den, ein -> einen, kein -> keinen) and accusative prepositions (für, ohne, durch, gegen, um)',
    rules: [
      {
        title: 'Правило одного изменения: der → den',
        formula: 'der → den · ein → einen · kein → keinen (die / das / Pl. не меняются!)',
        explanation:
          'Akkusativ используется для прямого дополнения (видеть кого? купить что? иметь что?) и после предлогов für, ohne, durch, gegen, um.',
        table: {
          headers: ['Род', 'Nominativ (Кто?)', 'Akkusativ (Кого/Что?)'],
          rows: [
            ['Мужской', 'der / ein / mein', 'den / einen / meinen'],
            ['Женский', 'die / eine / meine', 'die / eine / meine'],
            ['Средний', 'das / ein / mein', 'das / ein / mein'],
            ['Мн. число', 'die / keine', 'die / keine'],
          ],
        },
      },
    ],
    pitfalls: [
      'После глагола «haben» и «es gibt» (есть/имеется) ВСЕГДА идёт Akkusativ: «Ich habe einen Hund», «Hier gibt es einen Park».',
    ],
    vocab: [
      { term: 'brauchen', reading: '[ˈbʁaʊ̯xn̩]', partOfSpeech: 'глагол', translation: 'нуждаться в (Akk.)' },
      { term: 'suchen', reading: '[ˈzuːxn̩]', partOfSpeech: 'глагол', translation: 'искать (Akk.)' },
      { term: 'kaufen', reading: '[ˈkaʊ̯fn̩]', partOfSpeech: 'глагол', translation: 'покупать (Akk.)' },
      { term: 'der Kaffee', reading: '[deːɐ̯ ˈkafe]', partOfSpeech: 'существительное', translation: 'кофе' },
      { term: 'ohne', reading: '[ˈoːnə]', partOfSpeech: 'предлог', translation: 'без (+ Akk.)' },
    ],
    sentences: [
      {
        text: 'Ich trinke morgens einen schwarzen Kaffee.',
        translation: 'Я пью по утрам чёрный кофе.',
        note: 'der Kaffee → einen Kaffee (Akkusativ).',
      },
      {
        text: 'Ich suche meinen Schlüssel.',
        translation: 'Я ищу свой ключ.',
        note: 'der Schlüssel → meinen Schlüssel.',
      },
      {
        text: 'Das Geschenk ist für meinen Bruder.',
        translation: 'Этот подарок для моего брата.',
        note: 'Предлог «für» всегда требует Akkusativ.',
      },
    ],
  },
  {
    key: 'de_a1_modals',
    level: 'A1',
    order: 5,
    title: 'Модальные глаголы и рамка предложения',
    subtitle: 'können, müssen, möchten, wollen, dürfen, sollen — инфинитив в конец',
    estimatedMin: 8,
    grammarFocus: 'German modal verbs (können, müssen, möchten, wollen, dürfen, sollen) with Satzklammer (infinitive at the end)',
    rules: [
      {
        title: 'Глагольная рамка (Satzklammer)',
        formula: '[Поз. 1] + [Модальный глагол] + [...середина...] + [Инфинитив в КОНЦЕ]',
        explanation:
          'Модальный глагол стоит на 2-м месте и спрягается, а смысловой глагол уходит в самый конец предложения в начальной форме (-en). У «ich» и «er/sie/es» нет окончаний (-e/-t)!',
        table: {
          headers: ['Глагол', 'ich / er', 'Значение'],
          rows: [
            ['können', 'kann', 'мочь, уметь'],
            ['müssen', 'muss', 'быть должным (необходимость)'],
            ['möchten', 'möchte', 'хотел бы (вежливо)'],
            ['wollen', 'will', 'хотеть (твёрдо)'],
            ['dürfen', 'darf', 'иметь разрешение'],
            ['sollen', 'soll', 'следует (совет / поручение)'],
          ],
        },
      },
    ],
    pitfalls: [
      '«Ich muss nicht» = «мне не обязательно», а НЕ «мне нельзя»! «Мне нельзя» = «Ich darf nicht».',
      'Не забывайте убирать инфинитив в самый конец: «Ich möchte heute alle Aufgaben erledigen».',
    ],
    vocab: [
      { term: 'erledigen', reading: '[ɛɐ̯ˈleːdɪɡn̩]', partOfSpeech: 'глагол', translation: 'выполнить, сделать дела' },
      { term: 'die Aufgabe', reading: '[diː ˈaʊ̯fɡaːbə]', partOfSpeech: 'существительное', translation: 'задача, задание' },
      { term: 'dürfen', reading: '[ˈdʏʁfn̩]', partOfSpeech: 'глагол', translation: 'сметь, иметь право' },
      { term: 'leider', reading: '[ˈlaɪ̯dɐ]', partOfSpeech: 'наречие', translation: 'к сожалению' },
      { term: 'sofort', reading: '[zoˈfɔʁt]', partOfSpeech: 'наречие', translation: 'сразу, немедленно' },
    ],
    sentences: [
      {
        text: 'Ich möchte heute alle meine Aufgaben erledigen.',
        translation: 'Я сегодня хочу сделать все свои задачи.',
        note: 'Классическая рамка: «möchte» на 2-м месте, «erledigen» в конце.',
      },
      {
        text: 'Hier darf man nicht parken.',
        translation: 'Здесь нельзя парковаться.',
        note: 'Запрет выражается через «nicht dürfen».',
      },
      {
        text: 'Kannst du mir kurz helfen?',
        translation: 'Можешь мне ненадолго помочь?',
        note: 'В вопросе модальный глагол на 1-м месте, «helfen» в конце.',
      },
    ],
  },
  {
    key: 'de_a1_perfekt',
    level: 'A1',
    order: 6,
    title: 'Прошедшее время для речи (Perfekt)',
    subtitle: 'haben / sein на 2-м месте + Partizip II (ge-...-t / ge-...-en) в конце',
    estimatedMin: 8,
    grammarFocus: 'German Perfekt past tense with haben vs sein and Partizip II formation (ge-...-t, ge-...-en, inseparable prefixes)',
    rules: [
      {
        title: 'Формула разговорного прошедшего',
        formula: '[Поз. 1] + [haben / sein] + [...] + [Partizip II в конце]',
        explanation:
          'В разговорной речи немцы почти всегда используют Perfekt. С «sein» идут глаголы движения (gehen, fahren, fliegen) и смены состояния (aufwachen, bleiben, werden). С «haben» — все остальные (~85%).',
        table: {
          headers: ['Тип глагола', 'Инфинитив', 'Partizip II'],
          rows: [
            ['Слабый', 'machen / kaufen', 'gemacht / gekauft'],
            ['Сильный', 'sehen / gehen', 'gesehen / gegangen'],
            ['Отделяемая приставка', 'einkaufen / aufstehen', 'eingekauft / aufgestanden'],
            ['Неотделяемая (be-, ver-, er-) / -ieren', 'verstehen / studieren', 'verstanden / studiert (без ge-!)'],
          ],
        },
      },
    ],
    pitfalls: [
      'Глаголы на -ieren (studieren, telefonieren) и с приставками be-, ge-, er-, ver-, zer- НИКОГДА не берут «ge-»!',
    ],
    vocab: [
      { term: 'gestern', reading: '[ˈɡɛstɐn]', partOfSpeech: 'наречие', translation: 'вчера' },
      { term: 'einkaufen', reading: '[ˈaɪ̯nkaʊ̯fn̩]', partOfSpeech: 'глагол', translation: 'делать покупки (eingekauft)' },
      { term: 'aufstehen', reading: '[ˈaʊ̯fʃteːən]', partOfSpeech: 'глагол', translation: 'вставать (aufgestanden)' },
      { term: 'treffen', reading: '[ˈtʁɛfn̩]', partOfSpeech: 'глагол', translation: 'встречать (getroffen)' },
      { term: 'bleiben', reading: '[ˈblaɪ̯bn̩]', partOfSpeech: 'глагол', translation: 'оставаться (ist geblieben)' },
    ],
    sentences: [
      {
        text: 'Gestern habe ich einen Freund getroffen.',
        translation: 'Вчера я встретил друга.',
        note: 'haben + Partizip II «getroffen» в самом конце.',
      },
      {
        text: 'Ich bin heute früh aufgestanden.',
        translation: 'Я сегодня рано встал.',
        note: 'Смена состояния → вспомогательный глагол «bin» (sein).',
      },
      {
        text: 'Wir haben alles schnell verstanden.',
        translation: 'Мы всё быстро поняли.',
        note: 'Приставка ver- неотделяемая → «verstanden» без ge-.',
      },
    ],
  },

  // ============================================================================
  // A2 — ПОВСЕДНЕВНАЯ РЕЧЬ
  // ============================================================================
  {
    key: 'de_a2_dativ',
    level: 'A2',
    order: 1,
    title: 'Дательный падеж (Dativ)',
    subtitle: 'Кому? Чему? Где? — меняются все артикли: dem, der, dem, den + -n',
    estimatedMin: 8,
    grammarFocus: 'German dative case articles (dem/der/dem/den+n), dative verbs (helfen, danken, gefallen, gehören), and dative prepositions (aus, bei, mit, nach, seit, von, zu)',
    rules: [
      {
        title: 'Артикли в Dativ',
        formula: 'der/das → dem · die → der · Pl. die → den (+ -n к сущ.)',
        explanation:
          'Dativ отвечает на вопрос «Кому?» и обязателен после глаголов helfen, danken, gefallen, passen, gehören, а также после 7 предлогов: aus, bei, mit, nach, seit, von, zu.',
        table: {
          headers: ['Род', 'Nominativ', 'Dativ', 'Пример с «mit»'],
          rows: [
            ['Мужской', 'der / ein', 'dem / einem', 'mit dem Bus'],
            ['Средний', 'das / ein', 'dem / einem', 'mit dem Auto'],
            ['Женский', 'die / eine', 'der / einer', 'mit der Bahn'],
            ['Мн. число', 'die', 'den (+ -n)', 'mit den Freunden'],
          ],
        },
      },
    ],
    pitfalls: [
      'В русском «я помогаю брату / мне нравится фильм» — это тоже Дательный! В немецком: «Der Film gefällt mir» (букв. фильм нравится мне).',
    ],
    vocab: [
      { term: 'helfen', reading: '[ˈhɛlfn̩]', partOfSpeech: 'глагол', translation: 'помогать (+ Dat.)' },
      { term: 'gefallen', reading: '[ɡəˈfalən]', partOfSpeech: 'глагол', translation: 'нравиться (+ Dat.)' },
      { term: 'danken', reading: '[ˈdaŋkn̩]', partOfSpeech: 'глагол', translation: 'благодарить (+ Dat.)' },
      { term: 'seit', reading: '[zaɪ̯t]', partOfSpeech: 'предлог', translation: 'с тех пор как (+ Dat.)' },
      { term: 'gegenüber', reading: '[ˌɡeːɡn̩ˈyːbɐ]', partOfSpeech: 'предлог', translation: 'напротив (+ Dat.)' },
    ],
    sentences: [
      {
        text: 'Ich fahre jeden Tag mit der U-Bahn zur Arbeit.',
        translation: 'Я езжу каждый день на метро на работу.',
        note: 'mit + die U-Bahn → mit der U-Bahn; zu + der → zur.',
      },
      {
        text: 'Dieser Film gefällt mir wirklich gut.',
        translation: 'Этот фильм мне действительно очень нравится.',
        note: 'Глагол gefallen требует Dativ (mir).',
      },
      {
        text: 'Ich wohne seit zwei Jahren in München.',
        translation: 'Я живу в Мюнхене уже два года.',
        note: 'seit + Dativ множественного числа (zwei Jahren).',
      },
    ],
  },
  {
    key: 'de_a2_wechsel',
    level: 'A2',
    order: 2,
    title: 'Предлоги места: Wo? (Dativ) vs Wohin? (Akkusativ)',
    subtitle: 'in, an, auf, unter, über, vor, hinter, neben, zwischen',
    estimatedMin: 8,
    grammarFocus: 'German two-way prepositions (Wechselpräpositionen): Dativ for static location (Wo?) vs Akkusativ for movement/direction (Wohin?)',
    rules: [
      {
        title: 'Главный тест: Покой или Движение?',
        formula: 'Wo? (Где? Покой) → DATIV  |  Wohin? (Куда? Движение) → AKKUSATIV',
        explanation:
          'Одни и те же 9 предлогов меняют падеж в зависимости от вопроса. Также обратите внимание на пары глаголов: liegen (лежать, Dat) / legen (класть, Akk), stehen / stellen, sitzen / setzen.',
        table: {
          headers: ['Вопрос', 'Падеж', 'Пример'],
          rows: [
            ['Wo? (Где?)', 'Dativ', 'Das Buch liegt auf dem Tisch.'],
            ['Wohin? (Куда?)', 'Akkusativ', 'Ich lege das Buch auf den Tisch.'],
            ['Wo? (Где?)', 'Dativ', 'Wir sind im (in dem) Kino.'],
            ['Wohin? (Куда?)', 'Akkusativ', 'Wir gehen ins (in das) Kino.'],
          ],
        },
      },
    ],
    pitfalls: [
      'Сокращения: in + dem = im, an + dem = am, in + das = ins, an + das = ans.',
    ],
    vocab: [
      { term: 'legen', reading: '[ˈleːɡn̩]', partOfSpeech: 'глагол', translation: 'класть (Wohin? + Akk)' },
      { term: 'liegen', reading: '[ˈliːɡn̩]', partOfSpeech: 'глагол', translation: 'лежать (Wo? + Dat)' },
      { term: 'stellen', reading: '[ˈʃtɛlən]', partOfSpeech: 'глагол', translation: 'ставить (Wohin? + Akk)' },
      { term: 'stehen', reading: '[ˈʃteːən]', partOfSpeech: 'глагол', translation: 'стоять (Wo? + Dat)' },
      { term: 'zwischen', reading: '[ˈtsvɪʃn̩]', partOfSpeech: 'предлог', translation: 'между' },
    ],
    sentences: [
      {
        text: 'Ich stelle die Tasse auf den Tisch.',
        translation: 'Я ставлю чашку на стол.',
        note: 'Движение (куда?) → auf den Tisch (Akkusativ).',
      },
      {
        text: 'Die Tasse steht schon auf dem Tisch.',
        translation: 'Чашка уже стоит на столе.',
        note: 'Покой (где?) → auf dem Tisch (Dativ).',
      },
      {
        text: 'Heute Abend gehen wir ins Kino.',
        translation: 'Сегодня вечером мы идём в кино.',
        note: 'Wohin? → in das = ins Kino.',
      },
    ],
  },
  {
    key: 'de_a2_nebensaetze',
    level: 'A2',
    order: 3,
    title: 'Придаточные предложения: weil, dass, wenn',
    subtitle: 'Спрягаемый глагол улетает в самый конец придаточного!',
    estimatedMin: 8,
    grammarFocus: 'German subordinate clauses with weil, dass, wenn, ob — verb-final word order and comma rules',
    rules: [
      {
        title: 'Глагол в самом конце после союза',
        formula: 'Главное, + [weil / dass / wenn / ob] + [Подлежащее] + [...] + [ГЛАГОЛ]',
        explanation:
          'После подчинительных союзов (weil — потому что, dass — что, wenn — если/когда, ob — ли) ставится запятая, а спрягаемый глагол уходит в самый конец. Если придаточное стоит ПЕРВЫМ, главное начинается сразу с глагола (глагол, глагол!).',
        table: {
          headers: ['Союз', 'Значение', 'Пример'],
          rows: [
            ['weil', 'потому что', 'Ich bleibe zu Hause, weil ich müde bin.'],
            ['dass', 'что', 'Ich weiß, dass du recht hast.'],
            ['wenn', 'если / когда', 'Wenn ich Zeit habe, rufe ich dich an.'],
            ['ob', 'ли', 'Ich frage mich, ob er heute kommt.'],
          ],
        },
      },
    ],
    pitfalls: [
      'Сравните «weil» (глагол в конец) и «denn» (обычный порядок слов!): «..., weil ich müde bin» vs «..., denn ich bin müde».',
    ],
    vocab: [
      { term: 'weil', reading: '[vaɪ̯l]', partOfSpeech: 'союз', translation: 'потому что (глагол в конец)' },
      { term: 'dass', reading: '[das]', partOfSpeech: 'союз', translation: 'что (союз)' },
      { term: 'wenn', reading: '[vɛn]', partOfSpeech: 'союз', translation: 'если; когда (повтор./будущ.)' },
      { term: 'ob', reading: '[ɔp]', partOfSpeech: 'союз', translation: 'ли (косвенный вопрос)' },
      { term: 'recht haben', reading: '[ʁɛçt ˈhaːbn̩]', partOfSpeech: 'выражение', translation: 'быть правым' },
    ],
    sentences: [
      {
        text: 'Ich lerne Deutsch, weil ich in Europa arbeiten möchte.',
        translation: 'Я учу немецкий, потому что хочу работать в Европе.',
        note: 'Модальный глагол «möchte» ушёл в самый конец после инфинитива.',
      },
      {
        text: 'Wenn das Wetter gut ist, gehen wir spazieren.',
        translation: 'Если погода будет хорошей, мы пойдём гулять.',
        note: 'Правило «глагол — запятая — глагол»: «ist, gehen».',
      },
      {
        text: 'Ich hoffe, dass alles klappt.',
        translation: 'Я надеюсь, что всё получится.',
        note: 'После «dass» глагол «klappt» в конце.',
      },
    ],
  },
  {
    key: 'de_a2_reflexive',
    level: 'A2',
    order: 4,
    title: 'Возвратные глаголы (Reflexive Verben)',
    subtitle: 'sich freuen, sich interessieren, sich erinnern — и управление предлогами',
    estimatedMin: 7,
    grammarFocus: 'German reflexive verbs with mich/dich/sich/uns/euch and common prepositional phrases',
    rules: [
      {
        title: 'Возвратные местоимения',
        formula: 'ich → mich (mir) · du → dich (dir) · er/sie/es/sie/Sie → sich · wir → uns · ihr → euch',
        explanation:
          'В русском частица «-ся» приклеена к глаголу, а в немецком это отдельное слово «sich», которое меняется по лицам. Если у глагола уже есть прямое дополнение (Akk), возвратное местоимение в 1/2 лице уходит в Dativ: «Ich wasche mir die Hände».',
      },
    ],
    pitfalls: [
      '«sich freuen auf (+ Akk)» = радоваться чему-то БУДУЩЕМУ (ждать с нетерпением). «sich freuen über (+ Akk)» = радоваться тому, что уже есть/произошло.',
    ],
    vocab: [
      { term: 'sich freuen auf', reading: '[zɪç ˈfʁɔʏ̯ən aʊ̯f]', partOfSpeech: 'глагол', translation: 'ждать с радостью (+ Akk.)' },
      { term: 'sich interessieren für', reading: '[zɪç ɪntəʁɛˈsiːʁən]', partOfSpeech: 'глагол', translation: 'интересоваться (+ Akk.)' },
      { term: 'sich erinnern an', reading: '[zɪç ɛɐ̯ˈɪnɐn an]', partOfSpeech: 'глагол', translation: 'вспоминать о (+ Akk.)' },
      { term: 'sich beeilen', reading: '[zɪç bəˈaɪ̯lən]', partOfSpeech: 'глагол', translation: 'торопиться' },
      { term: 'sich entspannen', reading: '[zɪç ɛntˈʃpanən]', partOfSpeech: 'глагол', translation: 'расслабляться' },
    ],
    sentences: [
      {
        text: 'Ich freue mich sehr auf das Wochenende.',
        translation: 'Я очень жду выходных.',
        note: 'Будущее событие → sich freuen auf + Akk.',
      },
      {
        text: 'Interessierst du dich für Musik?',
        translation: 'Ты интересуешься музыкой?',
        note: 'du → dich.',
      },
      {
        text: 'Nach der Arbeit möchte ich mich kurz entspannen.',
        translation: 'После работы я хочу немного расслабиться.',
        note: 'Местоимение «mich» стоит сразу после подлежащего «ich».',
      },
    ],
  },
  {
    key: 'de_a2_comparison',
    level: 'A2',
    order: 5,
    title: 'Сравнение: Komparativ и Superlativ',
    subtitle: 'schneller als, genauso gut wie, am besten',
    estimatedMin: 6,
    grammarFocus: 'German comparative (-er + als), equality (so ... wie), superlative (am ...-sten), and irregulars (gut/besser/am besten, gern/lieber/am liebsten)',
    rules: [
      {
        title: 'Сравнение и равенство',
        formula: 'Равенство: (genau)so + прил. + wie  |  Сравнение: прил.-er + als  |  Превосходная: am прил.-sten',
        explanation:
          'Короткие слова с a, o, u часто получают умлаут: alt → älter, groß → größer, jung → jünger.',
        table: {
          headers: ['База', 'Komparativ (als)', 'Superlativ (am ...)'],
          rows: [
            ['gut (хороший)', 'besser', 'am besten'],
            ['gern (охотно)', 'lieber', 'am liebsten'],
            ['viel (много)', 'mehr', 'am meisten'],
            ['hoch (высокий)', 'höher', 'am höchsten'],
          ],
        },
      },
    ],
    pitfalls: [
      'Никогда не путайте «wie» (как — для равенства) и «als» (чем — для неравенства): «besser als» (лучше, чем), «so gut wie» (такой же хороший, как).',
    ],
    vocab: [
      { term: 'lieber', reading: '[ˈliːbɐ]', partOfSpeech: 'наречие', translation: 'охотнее, лучше бы' },
      { term: 'am liebsten', reading: '[am ˈliːpstn̩]', partOfSpeech: 'выражение', translation: 'больше всего (нравится)' },
      { term: 'genauso ... wie', reading: '[ɡəˈnaʊ̯zo viː]', partOfSpeech: 'конструкция', translation: 'точно так же ..., как' },
      { term: 'teuer', reading: '[ˈtɔʏ̯ɐ]', partOfSpeech: 'прилагательное', translation: 'дорогой (teurer)' },
      { term: 'günstig', reading: '[ˈɡʏnstɪç]', partOfSpeech: 'прилагательное', translation: 'выгодный, недорогой' },
    ],
    sentences: [
      {
        text: 'Deutsch ist am Anfang schwerer als Englisch.',
        translation: 'Немецкий вначале сложнее, чем английский.',
        note: 'Неравенство → Komparativ + als.',
      },
      {
        text: 'Ich trinke lieber Tee als Kaffee.',
        translation: 'Я охотнее пью чай, чем кофе.',
        note: 'gern → lieber.',
      },
      {
        text: 'Am liebsten schaue ich abends Filme.',
        translation: 'Больше всего я люблю смотреть вечером фильмы.',
        note: 'am liebsten на 1-м месте + инверсия глагола «schaue».',
      },
    ],
  },
  {
    key: 'de_a2_konjunktiv2',
    level: 'A2',
    order: 6,
    title: 'Вежливость и мечты: Konjunktiv II',
    subtitle: 'würde + инфинитив, hätte, wäre, könnte, sollte',
    estimatedMin: 7,
    grammarFocus: 'German Konjunktiv II for polite requests, advice, and wishes (würde + infinitive, hätte, wäre, könnte, sollte)',
    rules: [
      {
        title: 'Как сказать «я бы...» и «не могли бы вы...»',
        formula: 'würde + Инфинитив (для обычных глаголов) | hätte, wäre, könnte, sollte (свои формы!)',
        explanation:
          'Для вежливых просьб и желаний используйте «könnte» (мог бы), «hätte» (имел бы), «wäre» (был бы), «sollte» (следовало бы). Для остальных глаголов — «würde + инфинитив в конце».',
      },
    ],
    pitfalls: [
      'Не говорите «Ich würde haben» или «Ich würde sein» — вместо этого всегда используйте короткие формы «Ich hätte» и «Ich wäre»!',
    ],
    vocab: [
      { term: 'würde', reading: '[ˈvʏʁdə]', partOfSpeech: 'глагол', translation: 'бы (вспомог. Konj. II)' },
      { term: 'hätte', reading: '[ˈhɛtə]', partOfSpeech: 'глагол', translation: 'имел бы' },
      { term: 'wäre', reading: '[ˈvɛːʁə]', partOfSpeech: 'глагол', translation: 'был бы' },
      { term: 'könnte', reading: '[ˈkœntə]', partOfSpeech: 'глагол', translation: 'мог бы' },
      { term: 'der Ratschlag', reading: '[deːɐ̯ ˈʁaːtʃlaːk]', partOfSpeech: 'существительное', translation: 'совет' },
    ],
    sentences: [
      {
        text: 'Könnten Sie mir bitte helfen?',
        translation: 'Не могли бы вы мне, пожалуйста, помочь?',
        note: 'Максимально вежливая просьба через Konjunktiv II.',
      },
      {
        text: 'Ich hätte gern einen Tisch für zwei Personen.',
        translation: 'Я бы хотел столик на двоих.',
        note: '«Ich hätte gern...» — стандартная фраза в кафе и ресторанах.',
      },
      {
        text: 'An deiner Stelle würde ich eine Pause machen.',
        translation: 'На твоём месте я бы сделал перерыв.',
        note: 'würde на 2-м месте, «machen» в конце.',
      },
    ],
  },

  // ============================================================================
  // B1 — СВОБОДНАЯ РАЗГОВОРНАЯ РЕЧЬ
  // ============================================================================
  {
    key: 'de_b1_adjectives',
    level: 'B1',
    order: 1,
    title: 'Склонение прилагательных',
    subtitle: 'Простая логика окончаний -e / -en / -er / -es после der, ein и без артикля',
    estimatedMin: 9,
    grammarFocus: 'German adjective declension after definite articles, indefinite articles, and zero article',
    rules: [
      {
        title: 'Золотое правило «Сигнала рода»',
        formula: 'Если артикль УЖЕ показал род → прилагательному -e (Nom/Akk) или -en (везде остальное). Если нет → прилагательное берёт окончание артикля!',
        explanation:
          'В Dativ и множественном числе с артиклем прилагательное ВСЕГДА имеет окончание -en! В Nominativ после der/die/das — всегда -e. После ein/mein у мужского и среднего рода в Nominativ нет окончания, поэтому прилагательное берёт сигнал: «ein guter Tag», «ein gutes Buch».',
        table: {
          headers: ['Падеж', 'После der/die/das', 'После ein/mein', 'Без артикля'],
          rows: [
            ['Nom (м / ж / ср)', '-e / -e / -e', '-er / -e / -es', '-er / -e / -es'],
            ['Akk (м / ж / ср)', '-en / -e / -e', '-en / -e / -es', '-en / -e / -es'],
            ['Dativ (все)', '-en', '-en', '-em / -er / -em'],
            ['Plural (все)', '-en', '-en (keine/meine)', '-e / -e / -en'],
          ],
        },
      },
    ],
    pitfalls: [
      'В Dativ с любым артиклем (dem, der, einem, meinem) не думайте долго — там всегда -en: «mit dem neuen Kollegen».',
    ],
    vocab: [
      { term: 'gemütlich', reading: '[ɡəˈmyːtlɪç]', partOfSpeech: 'прилагательное', translation: 'уютный' },
      { term: 'zuverlässig', reading: '[ˈtsuːfɛɐ̯lɛsɪç]', partOfSpeech: 'прилагательное', translation: 'надёжный' },
      { term: 'spannend', reading: '[ˈʃpanənt]', partOfSpeech: 'прилагательное', translation: 'захватывающий' },
      { term: 'nützlich', reading: '[ˈnʏtslɪç]', partOfSpeech: 'прилагательное', translation: 'полезный' },
      { term: 'frisch', reading: '[fʁɪʃ]', partOfSpeech: 'прилагательное', translation: 'свежий' },
    ],
    sentences: [
      {
        text: 'Wir haben einen spannenden Film gesehen.',
        translation: 'Мы посмотрели захватывающий фильм.',
        note: 'Akkusativ мужского рода → einen spannenden Film.',
      },
      {
        text: 'Ich wohne in einer gemütlichen Wohnung.',
        translation: 'Я живу в уютной квартире.',
        note: 'Dativ с артиклем → всегда -en (gemütlichen).',
      },
      {
        text: 'Kaltes Wasser schmeckt im Sommer am besten.',
        translation: 'Холодная вода летом вкуснее всего.',
        note: 'Без артикля прилагательное берёт сигнал от «das» → kaltes.',
      },
    ],
  },
  {
    key: 'de_b1_infinitiv_zu',
    level: 'B1',
    order: 2,
    title: 'Инфинитив с zu (um ... zu, ohne ... zu)',
    subtitle: '«чтобы сделать», «не делая», «я пытаюсь...», «важно...»',
    estimatedMin: 7,
    grammarFocus: 'German infinitive clauses with zu, um...zu, ohne...zu, statt...zu, and separable verbs with zu',
    rules: [
      {
        title: 'Когда ставится «zu + инфинитив»',
        formula: 'Главное, + [um / ohne / statt] + [...] + zu + Инфинитив',
        explanation:
          'Используйте «zu» после глаголов versuchen, anfangen, vergessen, hoffen, planen и конструкций es ist wichtig / ich habe Lust. У глаголов с отделяемой приставкой «zu» влезает ВНУТРЬ: «aufzustehen», «einzukaufen»!',
      },
    ],
    pitfalls: [
      'После модальных глаголов (können, müssen, wollen) и глаголов gehen, sehen, hören, lassen частица «zu» НЕ ставится!',
      '«um ... zu» работает только если подлежащее в обеих частях ОДНО И ТО ЖЕ. Если разные — нужен союз «damit».',
    ],
    vocab: [
      { term: 'versuchen', reading: '[fɛɐ̯ˈzuːxn̩]', partOfSpeech: 'глагол', translation: 'пытаться (+ zu)' },
      { term: 'vergessen', reading: '[fɛɐ̯ˈɡɛsn̩]', partOfSpeech: 'глагол', translation: 'забывать (+ zu)' },
      { term: 'vorhaben', reading: '[ˈfoːɐ̯haːbn̩]', partOfSpeech: 'глагол', translation: 'планировать (+ zu)' },
      { term: 'um ... zu', reading: '[ʊm tsuː]', partOfSpeech: 'конструкция', translation: 'чтобы (сделать)' },
      { term: 'statt ... zu', reading: '[ʃtat tsuː]', partOfSpeech: 'конструкция', translation: 'вместо того чтобы' },
    ],
    sentences: [
      {
        text: 'Ich lerne jeden Tag, um schneller Deutsch zu sprechen.',
        translation: 'Я занимаюсь каждый день, чтобы быстрее заговорить по-немецки.',
        note: 'Цель (одно подлежащее) → um ... zu + Infinitiv.',
      },
      {
        text: 'Er hat vergessen, mich anzurufen.',
        translation: 'Он забыл мне позвонить.',
        note: 'Отделяемая приставка an- → an-zu-rufen.',
      },
      {
        text: 'Es ist wichtig, regelmäßig Pausen zu machen.',
        translation: 'Важно регулярно делать перерывы.',
        note: 'Безличная конструкция «Es ist wichtig, ... zu».',
      },
    ],
  },
  {
    key: 'de_b1_passiv',
    level: 'B1',
    order: 3,
    title: 'Страдательный залог (Passiv)',
    subtitle: 'werden + Partizip II — когда важнее само действие, а не исполнитель',
    estimatedMin: 8,
    grammarFocus: 'German passive voice (Vorgangspassiv) in present (wird gemacht), past (wurde gemacht), and with modal verbs (muss gemacht werden)',
    rules: [
      {
        title: 'Формула Passiv',
        formula: 'Präsens: werden + Partizip II  |  Präteritum: wurden + Partizip II  |  С модальным: muss + Partizip II + werden',
        explanation:
          'Исполнитель (если нужен) вводится через «von (+ Dat)» для людей/организаций или «durch (+ Akk)» для причины/средства.',
        table: {
          headers: ['Время', 'Актив', 'Пассив (Passiv)'],
          rows: [
            ['Настоящее', 'Man baut das Haus.', 'Das Haus wird gebaut.'],
            ['Прошедшее', 'Man baute das Haus.', 'Das Haus wurde gebaut.'],
            ['С модальным', 'Man muss das prüfen.', 'Das muss geprüft werden.'],
          ],
        },
      },
    ],
    pitfalls: [
      'Не путайте «wird + Infinitiv» (будущее время: er wird kommen) и «wird + Partizip II» (пассив: es wird gemacht)!',
    ],
    vocab: [
      { term: 'werden', reading: '[ˈveːɐ̯dn̩]', partOfSpeech: 'глагол', translation: 'становиться; вспомог. для Passiv' },
      { term: 'reparieren', reading: '[ʁepaˈʁiːʁən]', partOfSpeech: 'глагол', translation: 'чинить, ремонтировать' },
      { term: 'überprüfen', reading: '[ˌyːbɐˈpʁyːfn̩]', partOfSpeech: 'глагол', translation: 'проверять' },
      { term: 'liefern', reading: '[ˈliːfɐn]', partOfSpeech: 'глагол', translation: 'доставлять' },
      { term: 'herstellen', reading: '[ˈheːɐ̯ʃtɛlən]', partOfSpeech: 'глагол', translation: 'производить' },
    ],
    sentences: [
      {
        text: 'Das Paket wird morgen geliefert.',
        translation: 'Посылка будет доставлена завтра.',
        note: 'Vorgangspassiv Präsens: wird + geliefert.',
      },
      {
        text: 'Die Straße wurde letztes Jahr renoviert.',
        translation: 'Улицу отремонтировали в прошлом году.',
        note: 'Passiv Präteritum: wurde + renoviert.',
      },
      {
        text: 'Dieses Problem muss sofort gelöst werden.',
        translation: 'Эта проблема должна быть решена немедленно.',
        note: 'Модальный глагол + Partizip II + werden.',
      },
    ],
  },
  {
    key: 'de_b1_relativ',
    level: 'B1',
    order: 4,
    title: 'Относительные предложения (Relativsätze)',
    subtitle: '«человек, который...», «город, в котором...» — без слова «welcher»',
    estimatedMin: 8,
    grammarFocus: 'German relative clauses using der/die/das/den/dem/denen with verb-final order',
    rules: [
      {
        title: 'Как выбрать относительное местоимение',
        formula: 'РОД и ЧИСЛО ← от слова в главном  |  ПАДЕЖ ← от глагола внутри придаточного!',
        explanation:
          'Местоимения совпадают с определёнными артиклями, кроме Dativ Plural (**denen**) и Genitiv (**dessen / deren**). Глагол уходит в конец!',
      },
    ],
    pitfalls: [
      'Проверяйте падеж именно внутри придаточного: «der Freund, **den** ich gestern getroffen habe» (встретил кого? → Akkusativ), но «der Freund, **dem** ich geholfen habe» (помог кому? → Dativ).',
    ],
    vocab: [
      { term: 'denen', reading: '[ˈdeːnən]', partOfSpeech: 'местоимение', translation: 'которым (Dat. Pl.)' },
      { term: 'empfehlen', reading: '[ɛmˈpfeːlən]', partOfSpeech: 'глагол', translation: 'рекомендовать' },
      { term: 'vertrauen', reading: '[fɛɐ̯ˈtʁaʊ̯ən]', partOfSpeech: 'глагол', translation: 'доверять (+ Dat.)' },
      { term: 'der Kollege', reading: '[deːɐ̯ kɔˈleːɡə]', partOfSpeech: 'существительное', translation: 'коллега' },
      { term: 'die Erfahrung', reading: '[diː ɛɐ̯ˈfaːʁʊŋ]', partOfSpeech: 'существительное', translation: 'опыт' },
    ],
    sentences: [
      {
        text: 'Das ist der Film, den ich dir empfohlen habe.',
        translation: 'Это тот фильм, который я тебе рекомендовал.',
        note: 'der Film (м.р.) + рекомендовать кого/что (Akk) → den.',
      },
      {
        text: 'Die Leute, mit denen ich arbeite, sind sehr nett.',
        translation: 'Люди, с которыми я работаю, очень приятные.',
        note: 'mit + Dativ Plural → mit denen.',
      },
      {
        text: 'Das Café, in dem wir gestern waren, ist super.',
        translation: 'Кафе, в котором мы вчера были, отличное.',
        note: 'das Café (ср.р.) + Wo? (Dat) → in dem.',
      },
    ],
  },
  {
    key: 'de_b1_connectors',
    level: 'B1',
    order: 5,
    title: 'Сложные союзы: obwohl, trotzdem, deshalb, während',
    subtitle: 'Как связывать мысли красиво и не путать порядок слов',
    estimatedMin: 8,
    grammarFocus: 'German connectors: subordinating (obwohl, während, bevor, nachdem) vs adverbial (trotzdem, deshalb, deswegen)',
    rules: [
      {
        title: 'Две группы союзов — разный порядок слов!',
        formula: 'obwohl / während / bevor → Глагол в КОНЕЦ  |  trotzdem / deshalb → Глагол СРАЗУ ПОСЛЕ (Поз. 2)!',
        explanation:
          '«obwohl» (хотя) и «trotzdem» (несмотря на это) выражают один и тот же контраст, но ведут себя по-разному в грамматике.',
        table: {
          headers: ['Союз', 'Перевод', 'Позиция глагола'],
          rows: [
            ['obwohl', 'хотя', 'В самом конце (..., obwohl es regnet.)'],
            ['trotzdem', 'несмотря на это', 'Сразу после (Trotzdem gehe ich raus.)'],
            ['deshalb / deswegen', 'поэтому', 'Сразу после (Deshalb lerne ich.)'],
            ['während', 'в то время как', 'В самом конце'],
          ],
        },
      },
    ],
    pitfalls: [
      'После «trotzdem» и «deshalb» нельзя ставить подлежащее перед глаголом: правильно «Deshalb habe ich...», не «Deshalb ich habe...».',
    ],
    vocab: [
      { term: 'obwohl', reading: '[ɔpˈvoːl]', partOfSpeech: 'союз', translation: 'хотя (глагол в конец)' },
      { term: 'trotzdem', reading: '[ˈtʁɔtsdeːm]', partOfSpeech: 'наречие', translation: 'несмотря на это (глагол сразу)' },
      { term: 'deshalb', reading: '[ˈdɛshalp]', partOfSpeech: 'наречие', translation: 'поэтому (глагол сразу)' },
      { term: 'während', reading: '[ˈvɛːʁənt]', partOfSpeech: 'союз', translation: 'в то время как; во время' },
      { term: 'bevor', reading: '[bəˈfoːɐ̯]', partOfSpeech: 'союз', translation: 'прежде чем' },
    ],
    sentences: [
      {
        text: 'Obwohl ich müde war, habe ich das Projekt beendet.',
        translation: 'Хотя я был уставшим, я закончил проект.',
        note: 'obwohl → глагол «war» в конце придаточного.',
      },
      {
        text: 'Es regnet stark, trotzdem gehen wir spazieren.',
        translation: 'Идёт сильный дождь, несмотря на это мы идём гулять.',
        note: 'trotzdem на 1-й позиции → глагол «gehen» сразу на 2-й.',
      },
      {
        text: 'Ich hatte wenig Zeit, deshalb habe ich ein Taxi genommen.',
        translation: 'У меня было мало времени, поэтому я взял такси.',
        note: 'deshalb + глагол «habe».',
      },
    ],
  },
  {
    key: 'de_b1_praeteritum',
    level: 'B1',
    order: 6,
    title: 'Präteritum и Plusquamperfekt',
    subtitle: 'Прошедшее в историях, новостях и «предпрошедшее» с nachdem',
    estimatedMin: 8,
    grammarFocus: 'German Präteritum for narratives and modal verbs, plus Plusquamperfekt (hatte/war + Partizip II) with nachdem',
    rules: [
      {
        title: 'Когда немцы говорят в Präteritum',
        formula: 'sein → war · haben → hatte · модальные → konnte, musste, wollte, durfte',
        explanation:
          'В устной речи для sein, haben и всех модальных глаголов используют Präteritum (а не Perfekt). А Plusquamperfekt (hatte/war + Partizip II) показывает действие, которое случилось РАНЬШЕ другого прошлого события (часто с союзом «nachdem»).',
      },
    ],
    pitfalls: [
      'После «nachdem» (после того как) в прошлом почти всегда идёт Plusquamperfekt: «Nachdem ich gegessen hatte, ging ich raus».',
    ],
    vocab: [
      { term: 'nachdem', reading: '[naːxˈdeːm]', partOfSpeech: 'союз', translation: 'после того как' },
      { term: 'damals', reading: '[ˈdaːmaːls]', partOfSpeech: 'наречие', translation: 'тогда, в те времена' },
      { term: 'plötzlich', reading: '[ˈplœtslɪç]', partOfSpeech: 'наречие', translation: 'внезапно' },
      { term: 'bemerken', reading: '[bəˈmɛʁkn̩]', partOfSpeech: 'глагол', translation: 'замечать' },
      { term: 'entscheiden', reading: '[ɛntˈʃaɪ̯dn̩]', partOfSpeech: 'глагол', translation: 'решать (entschied)' },
    ],
    sentences: [
      {
        text: 'Gestern wollte ich früher schlafen gehen, aber ich musste arbeiten.',
        translation: 'Вчера я хотел лечь пораньше, но мне пришлось работать.',
        note: 'Модальные глаголы в прошлом звучат естественно именно в Präteritum.',
      },
      {
        text: 'Nachdem er die Nachricht gelesen hatte, rief er sofort an.',
        translation: 'После того как он прочитал сообщение, он сразу позвонил.',
        note: 'Сначала прочитал (Plusquamperfekt), потом позвонил (Präteritum).',
      },
      {
        text: 'Damals wusste ich noch nicht, wie einfach das ist.',
        translation: 'Тогда я ещё не знал, как это просто.',
        note: 'wissen → wusste.',
      },
    ],
  },

  // ============================================================================
  // B2 — УВЕРЕННЫЙ УРОВЕНЬ И НЮАНСЫ
  // ============================================================================
  {
    key: 'de_b2_double_connectors',
    level: 'B2',
    order: 1,
    title: 'Двойные союзы (Zweiteilige Konnektoren)',
    subtitle: 'je ... desto, sowohl ... als auch, weder ... noch, zwar ... aber',
    estimatedMin: 8,
    grammarFocus: 'German two-part connectors (je...desto, sowohl...als auch, weder...noch, zwar...aber, nicht nur...sondern auch)',
    rules: [
      {
        title: 'Стильная аргументация на B2',
        formula: 'je + Komparativ ... (ГЛАГОЛ в конце), desto + Komparativ + ГЛАГОЛ ...',
        explanation:
          'Двойные союзы сразу поднимают речь на уровень B2/C1 — идеально для дискуссий, писем и экзаменов.',
        table: {
          headers: ['Конструкция', 'Перевод', 'Нюанс'],
          rows: [
            ['je ..., desto ...', 'чем ..., тем ...', 'После «je» глагол в конец, после «desto + комп.» сразу глагол!'],
            ['sowohl ... als auch', 'как ..., так и ...', 'Объединяет два плюса'],
            ['weder ... noch', 'ни ..., ни ...', 'Уже содержит отрицание (без nicht!)'],
            ['zwar ..., aber ...', 'хотя и ..., но ...', 'Признаёте факт и добавляете контраст'],
          ],
        },
      },
    ],
    pitfalls: [
      'После «je ... desto» в обеих частях обязательно нужна сравнительная степень (Komparativ): «Je mehr ich übe, desto besser spreche ich».',
    ],
    vocab: [
      { term: 'je ... desto', reading: '[jeː ˈdɛsto]', partOfSpeech: 'союз', translation: 'чем ..., тем ...' },
      { term: 'sowohl ... als auch', reading: '[zoˈvoːl als aʊ̯x]', partOfSpeech: 'союз', translation: 'как ..., так и ...' },
      { term: 'weder ... noch', reading: '[ˈveːdɐ nɔx]', partOfSpeech: 'союз', translation: 'ни ..., ни ...' },
      { term: 'zwar ... aber', reading: '[tsvaːɐ̯ ˈaːbɐ]', partOfSpeech: 'союз', translation: 'правда/хотя и ..., но ...' },
      { term: 'üben', reading: '[ˈyːbn̩]', partOfSpeech: 'глагол', translation: 'тренироваться, практиковать' },
    ],
    sentences: [
      {
        text: 'Je mehr man spricht, desto sicherer fühlt man sich.',
        translation: 'Чем больше говоришь, тем увереннее себя чувствуешь.',
        note: 'Классическая конструкция je ... desto с правильным порядком глаголов.',
      },
      {
        text: 'Die App ist sowohl praktisch als auch übersichtlich.',
        translation: 'Приложение как практичное, так и наглядное.',
        note: 'sowohl ... als auch.',
      },
      {
        text: 'Das war zwar anstrengend, aber es hat sich gelohnt.',
        translation: 'Это было, конечно, утомительно, но оно того стоило.',
        note: 'zwar ... aber + sich lohnen.',
      },
    ],
  },
  {
    key: 'de_b2_konjunktiv2_past',
    level: 'B2',
    order: 2,
    title: 'Konjunktiv II в прошлом и «als ob»',
    subtitle: '«Если бы я знал...», «Ты мог бы сказать!» и нереальные сравнения',
    estimatedMin: 8,
    grammarFocus: 'German past Konjunktiv II (hätte/wäre + Partizip II), modal past Konjunktiv II (hätte ... können), and als ob clauses',
    rules: [
      {
        title: 'Нереальное прошлое',
        formula: 'hätte / wäre + Partizip II  |  С модальным: hätte + Инфинитив + модальный инфинитив',
        explanation:
          'Выражает сожаление о прошлом или упущенную возможность. Союз «wenn» можно опустить, вынеся «hätte/wäre» на 1-е место: «Hätte ich das gewusst, ...»!',
      },
    ],
    pitfalls: [
      'С модальным глаголом в прошлом Konj. II ставится ДВОЙНОЙ инфинитив в конце: «Du hättest mir das früher sagen können!» (не gekonnt!).',
    ],
    vocab: [
      { term: 'als ob', reading: '[als ɔp]', partOfSpeech: 'союз', translation: 'как будто (+ Konj. II)' },
      { term: 'bereuen', reading: '[bəˈʁɔʏ̯ən]', partOfSpeech: 'глагол', translation: 'сожалеть о чём-то' },
      { term: 'verpassen', reading: '[fɛɐ̯ˈpasn̩]', partOfSpeech: 'глагол', translation: 'упустить, опоздать на' },
      { term: 'rechtzeitig', reading: '[ˈʁɛçttsaɪ̯tɪç]', partOfSpeech: 'наречие', translation: 'вовремя, заблаговременно' },
      { term: 'anders', reading: '[ˈandɐs]', partOfSpeech: 'наречие', translation: 'иначе, по-другому' },
    ],
    sentences: [
      {
        text: 'Hätte ich das früher gewusst, wäre ich sofort gekommen.',
        translation: 'Если бы я знал это раньше, я бы сразу пришёл.',
        note: 'Бессоюзное условие: «Hätte» на 1-м месте заменяет «Wenn ich... hätte».',
      },
      {
        text: 'Wir hätten den Zug fast verpasst.',
        translation: 'Мы чуть не опоздали на поезд.',
        note: 'hätten + Partizip II (verpasst).',
      },
      {
        text: 'Er tut so, als ob er nichts gehört hätte.',
        translation: 'Он делает вид, будто ничего не слышал.',
        note: 'После «als ob» идёт Konjunktiv II, глагол в конце.',
      },
    ],
  },
  {
    key: 'de_b2_partizip',
    level: 'B2',
    order: 3,
    title: 'Причастия как прилагательные (Partizip I & II)',
    subtitle: '«читающий человек» (актив) vs «написанное письмо» (пассив/результат)',
    estimatedMin: 8,
    grammarFocus: 'German Partizip I (-end, active/ongoing) and Partizip II (passive/completed) used as attributive adjectives',
    rules: [
      {
        title: 'Partizip I vs Partizip II перед существительным',
        formula: 'Partizip I: Инфинитив + d + окончание (активно, сейчас)  |  Partizip II: + окончание (завершено / пассивно)',
        explanation:
          'Позволяет компактно заменять длинные Relativsätze. Причастие склоняется точно так же, как обычное прилагательное.',
        table: {
          headers: ['Форма', 'Значение', 'Пример'],
          rows: [
            ['Partizip I', 'делающий (актив)', 'das schlafende Kind (спящий ребёнок)'],
            ['Partizip II', 'сделанный (пассив/результат)', 'die geschlossene Tür (закрытая дверь)'],
            ['Распространённое', 'с зависимыми словами', 'ein vor zwei Tagen bestelltes Paket'],
          ],
        },
      },
    ],
    pitfalls: [
      'В длинных немецких конструкциях ищите существительное в самом конце группы: «die [gestern von mir geschriebene] E-Mail».',
    ],
    vocab: [
      { term: 'steigend', reading: '[ˈʃtaɪ̯ɡn̩t]', partOfSpeech: 'причастие', translation: 'растущий' },
      { term: 'entscheidend', reading: '[ɛntˈʃaɪ̯dn̩t]', partOfSpeech: 'причастие', translation: 'решающий' },
      { term: 'abgeschlossen', reading: '[ˈapɡəʃlɔsn̩]', partOfSpeech: 'причастие', translation: 'завершённый' },
      { term: 'überzeugend', reading: '[yːbɐˈtsɔʏ̯ɡn̩t]', partOfSpeech: 'причастие', translation: 'убедительный' },
      { term: 'gebraucht', reading: '[ɡəˈbʁaʊ̯xt]', partOfSpeech: 'причастие', translation: 'б/у, подержанный' },
    ],
    sentences: [
      {
        text: 'Die steigenden Preise betreffen viele Menschen.',
        translation: 'Растущие цены затрагивают многих людей.',
        note: 'Partizip I (steigend) + окончание -en.',
      },
      {
        text: 'Das gestern bestellte Buch ist schon angekommen.',
        translation: 'Заказанная вчера книга уже пришла.',
        note: 'Распространённое Partizip II перед существительным.',
      },
      {
        text: 'Er hat ein sehr überzeugendes Argument gebracht.',
        translation: 'Он привёл очень убедительный аргумент.',
        note: 'Partizip I в роли прилагательного.',
      },
    ],
  },
  {
    key: 'de_b2_pronominal',
    level: 'B2',
    order: 4,
    title: 'Управление глаголов и da-/wo- наречия',
    subtitle: 'darauf, damit, worüber, wofür — как говорить о вещах и ссылаться на фразы',
    estimatedMin: 8,
    grammarFocus: 'German verbs with fixed prepositions and pronominal adverbs (da(r)- / wo(r)-) for things vs prepositions + pronouns for people',
    rules: [
      {
        title: 'Вещи/ситуации (da-/wo-) vs Люди (предлог + местоимение)',
        formula: 'Вещь/факт: da(r) + предлог (darauf, damit)  |  Человек: предлог + ihn/ihm/wen/wem (auf ihn)',
        explanation:
          'Если предлог начинается на гласную (auf, an, über, um), вставляется соединительная -r-: da-r-auf, wo-r-über. Перед придаточным «dass» или «zu» немцы почти всегда ставят «da(r)-» как мостик!',
      },
    ],
    pitfalls: [
      'Никогда не говорите «darauf» про человека! Про друга: «Ich warte auf ihn». Про автобус или событие: «Ich warte darauf».',
    ],
    vocab: [
      { term: 'darauf', reading: '[daˈʁaʊ̯f]', partOfSpeech: 'наречие', translation: 'на это, этого (о вещи/факте)' },
      { term: 'worüber', reading: '[voˈʁyːbɐ]', partOfSpeech: 'наречие', translation: 'о чём?' },
      { term: 'abhängen von', reading: '[ˈaphɛŋən fɔn]', partOfSpeech: 'глагол', translation: 'зависеть от (+ Dat.)' },
      { term: 'achten auf', reading: '[ˈaxtn̩ aʊ̯f]', partOfSpeech: 'глагол', translation: 'обращать внимание на (+ Akk.)' },
      { term: 'sich gewöhnen an', reading: '[zɪç ɡəˈvøːnən an]', partOfSpeech: 'глагол', translation: 'привыкать к (+ Akk.)' },
    ],
    sentences: [
      {
        text: 'Es hängt davon ab, wie viel Zeit wir haben.',
        translation: 'Это зависит от того, сколько у нас времени.',
        note: '«davon» служит мостиком к придаточному вопросу.',
      },
      {
        text: 'Worüber habt ihr so lange gesprochen?',
        translation: 'О чём вы так долго говорили?',
        note: 'sprechen über (вещь/тема) → Worüber?',
      },
      {
        text: 'Ich habe mich schnell daran gewöhnt, früh aufzustehen.',
        translation: 'Я быстро привык к тому, чтобы рано вставать.',
        note: 'sich gewöhnen an + daran + инфинитивный оборот.',
      },
    ],
  },
  {
    key: 'de_b2_subjektive_modals',
    level: 'B2',
    order: 5,
    title: 'Предположения и слухи: субъективные модальные',
    subtitle: 'muss (100% точно), dürfte (вероятно), könnte (возможно), soll (говорят)',
    estimatedMin: 8,
    grammarFocus: 'German subjective modal verbs for deduction and hearsay (muss, dürfte, könnte, mag, soll, will) in present and past',
    rules: [
      {
        title: 'Шкала уверенности и слухи',
        formula: 'Модальный глагол + Инфинитив (о настоящем)  |  + Partizip II + haben/sein (о прошлом)',
        explanation:
          'Позволяет звучать как носитель, выражая догадки или пересказывая чужие слова без лишних вводных.',
        table: {
          headers: ['Глагол', 'Оттенок смысла', 'Пример'],
          rows: [
            ['muss', 'почти 100% уверен', 'Er muss krank sein. (Он точно болен.)'],
            ['dürfte', 'вероятно (~75%)', 'Das dürfte kein Problem sein.'],
            ['könnte', 'возможно (~50%)', 'Sie könnte noch im Büro sein.'],
            ['soll', 'говорят, что... (слухи)', 'Der Film soll genial sein.'],
          ],
        },
      },
    ],
    pitfalls: [
      '«Er soll reich sein» = «Говорят, он богат» (чужие слова), а «Er will reich sein» = «Он утверждает, что богат» (с сомнением).',
    ],
    vocab: [
      { term: 'dürfte', reading: '[ˈdʏʁftə]', partOfSpeech: 'глагол', translation: 'должно быть, вероятно' },
      { term: 'angeblich', reading: '[ˈanɡeːplɪç]', partOfSpeech: 'наречие', translation: 'якобы, по слухам' },
      { term: 'vermutlich', reading: '[fɛɐ̯ˈmuːtlɪç]', partOfSpeech: 'наречие', translation: 'предположительно' },
      { term: 'offensichtlich', reading: '[ˈɔfn̩zɪçtlɪç]', partOfSpeech: 'прилагательное', translation: 'очевидный' },
      { term: 'behaupten', reading: '[bəˈhaʊ̯ptn̩]', partOfSpeech: 'глагол', translation: 'утверждать' },
    ],
    sentences: [
      {
        text: 'Das neue Restaurant soll wirklich hervorragend sein.',
        translation: 'Говорят, новый ресторан действительно превосходный.',
        note: 'Субъективное «soll» передаёт отзывы других людей.',
      },
      {
        text: 'Er muss den Termin vergessen haben.',
        translation: 'Он, должно быть, забыл о встрече.',
        note: 'Уверенная догадка о прошлом: muss + Partizip II + haben.',
      },
      {
        text: 'Das dürfte ungefähr zwanzig Minuten dauern.',
        translation: 'Это, вероятно, займёт около двадцати минут.',
        note: 'Вежливая оценка через «dürfte».',
      },
    ],
  },
  {
    key: 'de_b2_nomen_verb',
    level: 'B2',
    order: 6,
    title: 'Номинализация и Nomen-Verb-Verbindungen',
    subtitle: 'eine Entscheidung treffen, eine Rolle spielen, zur Verfügung stehen',
    estimatedMin: 8,
    grammarFocus: 'German noun-verb collocations (Funktionsverbgefüge) and nominalization for professional and B2/C1 German',
    rules: [
      {
        title: 'Устойчивые связки «Существительное + Глагол»',
        formula: 'eine Entscheidung treffen (= entscheiden) · zur Verfügung stehen (= verfügbar sein)',
        explanation:
          'В деловом, новостном и продвинутом немецком часто используют устойчивую пару вместо одного глагола. Глагол в такой паре теряет прямое значение и работает как связка — учить их нужно парами.',
        table: {
          headers: ['Связка B2', 'Простой эквивалент', 'Перевод'],
          rows: [
            ['eine Entscheidung treffen', 'entscheiden', 'принять решение'],
            ['eine Rolle spielen', 'wichtig sein', 'играть роль'],
            ['in Frage kommen', 'möglich sein', 'подходить, рассматриваться'],
            ['zur Verfügung stehen', 'verfügbar sein', 'быть в распоряжении'],
          ],
        },
      },
    ],
    pitfalls: [
      'Не переводите глагол дословно с русского: «принять решение» — это «treffen» (не nehmen!), а «сделать вывод» — «einen Schluss ziehen».',
    ],
    vocab: [
      { term: 'eine Entscheidung treffen', reading: '[ɛntˈʃaɪ̯dʊŋ ˈtʁɛfn̩]', partOfSpeech: 'выражение', translation: 'принять решение' },
      { term: 'zur Verfügung stehen', reading: '[tsuːɐ̯ fɛɐ̯ˈfyːɡʊŋ]', partOfSpeech: 'выражение', translation: 'быть в распоряжении' },
      { term: 'in Frage kommen', reading: '[ɪn ˈfʁaːɡə ˈkɔmən]', partOfSpeech: 'выражение', translation: 'подходить, приниматься в расчёт' },
      { term: 'Einfluss nehmen auf', reading: '[ˈaɪ̯nflʊs ˈneːmən]', partOfSpeech: 'выражение', translation: 'оказывать влияние на' },
      { term: 'Rücksicht nehmen auf', reading: '[ˈʁʏkzɪçt ˈneːmən]', partOfSpeech: 'выражение', translation: 'считаться с, учитывать' },
    ],
    sentences: [
      {
        text: 'Wir müssen bald eine klare Entscheidung treffen.',
        translation: 'Мы должны скоро принять чёткое решение.',
        note: 'Устойчивая пара: Entscheidung + treffen.',
      },
      {
        text: 'Für Rückfragen stehe ich Ihnen gerne zur Verfügung.',
        translation: 'Если возникнут вопросы, я охотно к вашим услугам.',
        note: 'Золотой стандарт деловых писем на немецком.',
      },
      {
        text: 'Für mich kommt diese Lösung leider nicht in Frage.',
        translation: 'Для меня это решение, к сожалению, не подходит.',
        note: 'nicht in Frage kommen — не рассматриваться.',
      },
    ],
  },
];
