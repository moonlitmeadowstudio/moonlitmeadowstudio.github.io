/* ============ Поиск слов — production engine for Yandex Games ============ */
(function () {
  "use strict";

  const SAVE = "poisk_slov_save_v2";
  const HINT_COST = 20;
  const LEVEL_REWARDS = [0, 10, 20, 30];
  const LEADERBOARD_TOTAL = "totalScore";
  const LEADERBOARD_CACHE_MS = 120000;
  const CAMPAIGN_LEVEL_COUNT = 125;
  const FILL_RU = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ";
  const FILL_EN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const DIRS = [[1,0],[0,1],[1,1],[-1,1],[1,-1],[-1,0],[0,-1],[-1,-1]];
  const HLC = [
    "oklch(0.84 0.105 28)",
    "oklch(0.85 0.105 92)",
    "oklch(0.83 0.105 150)",
    "oklch(0.83 0.105 205)",
    "oklch(0.82 0.105 280)",
    "oklch(0.84 0.105 340)",
  ];
  const STYLE_THEMES = {
    cream: {
      label: { ru: "Крем", en: "Cream" },
      vars: {
        "--paper": "oklch(0.971 0.014 78)", "--paper-2": "oklch(0.945 0.020 76)",
        "--card": "oklch(0.995 0.006 85)", "--ink": "oklch(0.305 0.028 58)",
        "--ink-soft": "oklch(0.505 0.022 60)", "--ink-mute": "oklch(0.64 0.018 62)",
        "--line": "oklch(0.885 0.016 74)", "--honey": "oklch(0.745 0.142 66)",
        "--honey-deep": "oklch(0.64 0.155 55)", "--honey-soft": "oklch(0.93 0.05 72)",
      },
    },
    sky: {
      label: { ru: "Небо", en: "Sky" },
      vars: {
        "--paper": "oklch(0.972 0.012 235)", "--paper-2": "oklch(0.945 0.016 235)",
        "--card": "oklch(0.996 0.004 235)", "--ink": "oklch(0.30 0.03 252)",
        "--ink-soft": "oklch(0.50 0.025 252)", "--ink-mute": "oklch(0.63 0.02 252)",
        "--line": "oklch(0.88 0.014 235)", "--honey": "oklch(0.70 0.105 175)",
        "--honey-deep": "oklch(0.58 0.115 178)", "--honey-soft": "oklch(0.925 0.04 175)",
      },
    },
    night: {
      label: { ru: "Ночь", en: "Night" },
      vars: {
        "--paper": "oklch(0.255 0.018 264)", "--paper-2": "oklch(0.305 0.024 264)",
        "--card": "oklch(0.325 0.024 264)", "--ink": "oklch(0.955 0.008 264)",
        "--ink-soft": "oklch(0.78 0.015 264)", "--ink-mute": "oklch(0.66 0.02 264)",
        "--line": "oklch(0.42 0.022 264)", "--honey": "oklch(0.655 0.135 300)",
        "--honey-deep": "oklch(0.555 0.145 300)", "--honey-soft": "oklch(0.925 0.05 300)",
      },
    },
  };
  const SHOP_PRODUCTS = {
    coins_100: { coins: 100, fallbackTitle: { ru: "100 монет", en: "100 coins" } },
    coins_300: { coins: 300, fallbackTitle: { ru: "300 монет", en: "300 coins" } },
    coins_1000: { coins: 1000, fallbackTitle: { ru: "1000 монет", en: "1000 coins" } },
    coins_2000: { coins: 2000, fallbackTitle: { ru: "2000 монет", en: "2000 coins" } },
    coins_5000: { coins: 5000, fallbackTitle: { ru: "5000 монет", en: "5000 coins" } },
    coins_10000: { coins: 10000, fallbackTitle: { ru: "10000 монет", en: "10000 coins" } },
  };
  const EXTRA_WORDS_RU = [
    "СЛОВО","ПОИСК","БУКВА","СЕТКА","ЛИНИЯ","ПУТЬ","ХОД","ЦЕЛЬ","ИГРА","ОЧКИ",
    "ПРИЗ","КЛЮЧ","ЗНАК","ШАГ","ТЕМА","ПЛАН","УСПЕХ","ПАЗЛ","ФИНИШ","СТАРТ",
    "СЕКРЕТ","НАХОДКА","ЗАДАЧА","СМЕКАЛКА","ВНИМАНИЕ","ПАМЯТЬ","ЛОГИКА","ОТВЕТ",
  ];

  const I18N = {
    ru: {
      appName: "Поиск слов",
      loading: "Загрузка",
      logoLetter: "С",
      titleTop: "Поиск",
      titleBottom: "слов!",
      tagline: "Найди все спрятанные слова в сетке букв",
      level: "Уровень",
      play: "Играть",
      dailyLabel: "Сегодня",
      themeLabel: "Тема",
      dailyTitle: "Задание на сегодня",
      dailyFresh: "Новая сетка каждый день",
      dailyDone: "Сегодня пройдено",
      dailyPlay: "Играть",
      leaderboard: "Рейтинг",
      leaderboardTitle: "Рейтинг игроков",
      leaderboardTotal: "Общий",
      leaderboardLoading: "Загрузка рейтинга",
      leaderboardUnavailable: "Рейтинг доступен на Яндекс Играх",
      leaderboardEmpty: "Пока нет результатов",
      leaderboardPlayer: "Игрок",
      shop: "Магазин",
      shopTitle: "Монеты",
      shopText: "Покупки начисляются через SDK Яндекс Игр и сохраняются в данных игрока.",
      buy: "Купить",
      shopUnavailable: "Магазин доступен на Яндекс Играх",
      purchaseReady: "Монеты начислены",
      purchaseFailed: "Покупка не завершена",
      time: "Время",
      found: "Найдено",
      score: "Очки",
      hint: "Подсказка",
      rewardHint: "Подсказка",
      coinWord: "монет",
      difficulty: "Сложность",
      diffEasy: "Легко",
      diffNormal: "Средне",
      diffHard: "Сложно",
      diffExpert: "Эксперт",
      winTitle: "Отлично!",
      winLevel: "Уровень пройден",
      winDaily: "Сегодня пройдено",
      next: "Дальше",
      menu: "В меню",
      noCoins: "Недостаточно монет",
      noAd: "Реклама пока недоступна",
      freeHint: "Слово найдено",
      finalLevel: "Финальный уровень",
    },
    en: {
      appName: "Word search",
      loading: "Loading",
      logoLetter: "W",
      titleTop: "Word",
      titleBottom: "search!",
      tagline: "Find every hidden word in the letter grid",
      level: "Level",
      play: "Play",
      dailyLabel: "Today",
      themeLabel: "Theme",
      dailyTitle: "Today challenge",
      dailyFresh: "A fresh grid every day",
      dailyDone: "Completed today",
      dailyPlay: "Play",
      leaderboard: "Leaderboard",
      leaderboardTitle: "Player leaderboard",
      leaderboardTotal: "Total",
      leaderboardLoading: "Loading leaderboard",
      leaderboardUnavailable: "Leaderboard is available on Yandex Games",
      leaderboardEmpty: "No scores yet",
      leaderboardPlayer: "Player",
      shop: "Shop",
      shopTitle: "Coins",
      shopText: "Purchases are processed through the Yandex Games SDK and saved to player data.",
      buy: "Buy",
      shopUnavailable: "Shop is available on Yandex Games",
      purchaseReady: "Coins added",
      purchaseFailed: "Purchase was not completed",
      time: "Time",
      found: "Found",
      score: "Score",
      hint: "Hint",
      rewardHint: "Hint",
      coinWord: "coins",
      difficulty: "Difficulty",
      diffEasy: "Easy",
      diffNormal: "Normal",
      diffHard: "Hard",
      diffExpert: "Expert",
      winTitle: "Great!",
      winLevel: "Level complete",
      winDaily: "Today complete",
      next: "Next",
      menu: "Menu",
      noCoins: "Not enough coins",
      noAd: "Ad is not available yet",
      freeHint: "Word found",
      finalLevel: "Final level",
    },
  };

  const LEVEL_TOPICS_RU = [
    { theme:"Старт", size:6, count:4, words:["КОТ","ДОМ","САД","ЛЕС","СОН","МАК"] },
    { theme:"Фрукты", size:7, count:5, words:["КИВИ","ЛИМОН","СЛИВА","ГРУША","БАНАН","ДЫНЯ"] },
    { theme:"Животные", size:8, count:5, words:["КОШКА","ЗАЯЦ","ЛИСА","ВОЛК","ТИГР","СЛОН"] },
    { theme:"Цвета", size:8, count:5, words:["СИНИЙ","БЕЛЫЙ","ЧЁРНЫЙ","ЖЁЛТЫЙ","КРАСНЫЙ","СЕРЫЙ"] },
    { theme:"Города", size:9, count:6, words:["МОСКВА","КАЗАНЬ","ТВЕРЬ","ПЕРМЬ","СОЧИ","ОМСК","ТОМСК"] },
    { theme:"Погода", size:9, count:6, words:["ДОЖДЬ","СНЕГ","ВЕТЕР","ТУМАН","ГРОЗА","РАДУГА","МОЛНИЯ"] },
    { theme:"Море", size:9, count:6, words:["ВОЛНА","ПЛЯЖ","АКУЛА","КОРАБЛЬ","ПРИЛИВ","МЕДУЗА","РАКУШКА"] },
    { theme:"Школа", size:9, count:6, words:["УРОК","КНИГА","ПАРТА","РУЧКА","ДОСКА","ЗВОНОК","ТЕТРАДЬ"] },
    { theme:"Спорт", size:9, count:7, words:["ФУТБОЛ","ХОККЕЙ","ТЕННИС","БЕГ","ЛЫЖИ","БОКС","ШАХМАТЫ"] },
    { theme:"Музыка", size:9, count:7, words:["НОТА","ПЕСНЯ","ГИТАРА","БАРАБАН","СКРИПКА","МЕЛОДИЯ","ХОР"] },
    { theme:"Кухня", words:["СУП","КАША","САЛАТ","ПИРОГ","ЛОЖКА","ТАРЕЛКА","ЧАЙНИК","СКОВОРОДА","ПОВАР"] },
    { theme:"Путешествие", words:["ПОЕЗД","БИЛЕТ","КАРТА","ОТЕЛЬ","ЧЕМОДАН","ВОКЗАЛ","ПАСПОРТ","МАРШРУТ","ТУРИСТ"] },
    { theme:"Профессии", words:["ВРАЧ","ПОВАР","ПИЛОТ","АКТЁР","УЧИТЕЛЬ","ИНЖЕНЕР","ХУДОЖНИК","ФЕРМЕР","МАСТЕР"] },
    { theme:"Техника", words:["РОБОТ","ДРОН","МОТОР","ЭКРАН","КАБЕЛЬ","ПРИНТЕР","ДАТЧИК","БАТАРЕЯ","КНОПКА"] },
    { theme:"Природа", words:["РЕКА","ГОРА","ПОЛЕ","ОЗЕРО","ЦВЕТОК","ДЕРЕВО","КАМЕНЬ","ВОДОПАД","ТРАВА"] },
    { theme:"Сказки", words:["ЗАМОК","КОРОНА","РЫЦАРЬ","ДРАКОН","ФЕЯ","КЛЮЧ","КАРЕТА","ЧУДО","КЛАД"] },
    { theme:"Зима", words:["МОРОЗ","ЛЁД","САНКИ","ЕЛЬ","ШАРФ","СНЕЖОК","КОНЬКИ","СУГРОБ","МЕТЕЛЬ"] },
    { theme:"Лето", words:["СОЛНЦЕ","ПАРК","ПИКНИК","ЯГОДА","КАНИКУЛЫ","ПАЛАТКА","КОСТЁР","ПЛЯЖ","ЖАРА"] },
    { theme:"Театр", words:["СЦЕНА","АКТЁР","ЗАНАВЕС","БИЛЕТ","МАСКА","ПЬЕСА","ОРКЕСТР","ЗАЛ","РОЛЬ"] },
    { theme:"Наука", words:["АТОМ","ОПЫТ","ЛУПА","ФОРМУЛА","МИКРОСКОП","ГРАФИК","ТЕОРИЯ","ПРИБОР","ЛАБОРАНТ"] },
    { theme:"История", words:["КНЯЗЬ","ЛЕТОПИСЬ","МУЗЕЙ","АРХИВ","КРЕПОСТЬ","ДИНАСТИЯ","ПАМЯТНИК","ЭПОХА","ГЕРОЙ"] },
    { theme:"Эмоции", words:["РАДОСТЬ","СМЕХ","ГРУСТЬ","СТРАХ","ГОРДОСТЬ","ИНТЕРЕС","ПОКОЙ","ВОСТОРГ","ЗАБОТА"] },
    { theme:"Дом", words:["КРЫША","ОКНО","ДВЕРЬ","КОВЁР","ДИВАН","КРЕСЛО","ЛАМПА","ПОЛКА","БАЛКОН"] },
    { theme:"Огород", words:["МОРКОВЬ","ОГУРЕЦ","ТОМАТ","КАПУСТА","РЕДИС","ТЫКВА","ГРЯДКА","ЛОПАТА","ТЕПЛИЦА"] },
    { theme:"Транспорт", words:["АВТОБУС","ТРАМВАЙ","САМОЛЁТ","МЕТРО","ТАКСИ","СКУТЕР","РАКЕТА","ПАРОХОД","ВАГОН"] },
    { theme:"Компьютер", words:["КУРСОР","ФАЙЛ","ПАПКА","КНОПКА","ПИКСЕЛЬ","БРАУЗЕР","СЕРВЕР","МОДЕМ","ПАРОЛЬ"] },
    { theme:"Кино", words:["КАДР","СЦЕНА","КАМЕРА","АКТЁР","РЕЖИССЁР","МОНТАЖ","СЦЕНАРИЙ","ПРЕМЬЕРА","ПОСТЕР"] },
    { theme:"География", words:["КАРТА","СТРАНА","ОСТРОВ","ПУСТЫНЯ","ВУЛКАН","ЭКВАТОР","ПОЛЮС","МЕРИДИАН","КОНТИНЕНТ"] },
    { theme:"Лес", words:["СОСНА","БЕРЁЗА","ДУБ","ТРОПА","МХИ","ГРИБ","ОРЕХ","ПОЛЯНА","ЗАПОВЕДНИК"] },
    { theme:"Мастерская", words:["МОЛОТОК","ГВОЗДЬ","ПИЛА","КЛЕЙ","ДРЕЛЬ","ВЕРСТАК","ЛИНЕЙКА","РУБАНОК","ОТВЁРТКА"] },
    { theme:"Космос", words:["ПЛАНЕТА","ЗВЕЗДА","РАКЕТА","СОЛНЦЕ","КОМЕТА","ОРБИТА","ЛУНА","СПУТНИК","АСТЕРОИД"] },
    { theme:"Птицы", words:["ВОРОНА","СОВА","ОРЁЛ","ЛЕБЕДЬ","ЧАЙКА","СИНИЦА","ГОЛУБЬ","ДЯТЕЛ","ФИЛИН"] },
    { theme:"Рыбы", words:["ЩУКА","КАРП","СОМ","ОКУНЬ","СЕЛЬДЬ","ЛОСОСЬ","ФОРЕЛЬ","АКУЛА","СКАТ"] },
    { theme:"Ягоды", words:["МАЛИНА","КЛУБНИКА","СМОРОДИНА","ЧЕРНИКА","КЛЮКВА","БРУСНИКА","ЕЖЕВИКА","РЯБИНА","ВИШНЯ"] },
    { theme:"Напитки", words:["ЧАЙ","КОФЕ","СОК","КВАС","МОРС","КАКАО","ВОДА","ЛИМОНАД","КОМПОТ"] },
    { theme:"Посуда", words:["ЧАШКА","КРУЖКА","ВИЛКА","ЛОЖКА","НОЖ","ТАРЕЛКА","КАСТРЮЛЯ","БОКАЛ","БЛЮДЦЕ"] },
    { theme:"Одежда", words:["ШАПКА","ШАРФ","КУРТКА","ПАЛЬТО","РУБАШКА","ПЛАТЬЕ","НОСКИ","БОТИНКИ","ПЕРЧАТКИ"] },
    { theme:"Обувь", words:["САПОГ","ТУФЛИ","КЕДЫ","БОТИНКИ","КРОССОВКИ","ТАПОК","САНДАЛИИ","ШНУРОК","КАБЛУК"] },
    { theme:"Инструменты", words:["ПИЛА","КЛЮЧ","МОЛОТОК","ДРЕЛЬ","НАПИЛЬНИК","ПЛОСКОГУБЦЫ","РУЛЕТКА","ТОПОР","СТАМЕСКА"] },
    { theme:"Больница", words:["ВРАЧ","ПАЛАТА","АПТЕКА","УКОЛ","БИНТ","ТАБЛЕТКА","ГРАДУСНИК","РЕЦЕПТ","МАСКА"] },
    { theme:"Парк", words:["СКАМЕЙКА","ФОНТАН","АЛЛЕЯ","ГАЗОН","КАЧЕЛИ","ДОРОЖКА","ФОНАРЬ","КЛУМБА","ПРУД"] },
    { theme:"Праздник", words:["ТОРТ","ШАР","ПОДАРОК","СВЕЧА","ГОСТЬ","МУЗЫКА","ТАНЕЦ","БУКЕТ","РАДОСТЬ"] },
    { theme:"Почта", words:["ПИСЬМО","МАРКА","ПОСЫЛКА","КОНВЕРТ","АДРЕС","ЯЩИК","КУРЬЕР","ОТКРЫТКА","ПЕЧАТЬ"] },
    { theme:"Магазин", words:["ЦЕНА","КАССА","ТОВАР","ПОЛКА","ЧЕК","СКИДКА","КОРЗИНА","ВИТРИНА","ПРОДАВЕЦ"] },
    { theme:"Ферма", words:["КОРОВА","ОВЦА","КОЗА","КУРИЦА","ПОЛЕ","СЕНО","ТРАКТОР","АМБАР","МОЛОКО"] },
    { theme:"Пустыня", words:["ПЕСОК","БАРХАН","КАКТУС","ОАЗИС","ВЕРБЛЮД","ЖАРА","МИРАЖ","ПАЛАТКА","КАРАВАН"] },
    { theme:"Горы", words:["ПИК","СКАЛА","ЛАВИНА","ТРОПА","АЛЬПИНИСТ","ВЕРШИНА","УЩЕЛЬЕ","СНЕГ","РЮКЗАК"] },
    { theme:"Река", words:["БЕРЕГ","РУСЛО","МОСТ","ЛОДКА","ТЕЧЕНИЕ","КАМЫШ","ПЛОТ","РЫБАК","ПРИТОК"] },
    { theme:"Озеро", words:["ВОДА","ПРИЧАЛ","ЛОДКА","КАМЫШ","РЫБА","ОТРАЖЕНИЕ","БЕРЕГ","ГЛУБИНА","КУПАНИЕ"] },
    { theme:"Сад", words:["ЯБЛОНЯ","ГРУША","ЦВЕТОК","КЛУМБА","ЛЕЙКА","СЕМЕНА","КУСТ","ТЕПЛИЦА","САДОВНИК"] },
    { theme:"Насекомые", words:["ПЧЕЛА","МУХА","КОМАР","ЖУК","БАБОЧКА","МУРАВЕЙ","СТРЕКОЗА","ОСА","СВЕТЛЯК"] },
    { theme:"Динозавры", words:["РЕКС","ЯЩЕР","КОСТЬ","СЛЕД","МУЗЕЙ","СКЕЛЕТ","ПАРК","ХИЩНИК","ЯЙЦО"] },
    { theme:"Планета", words:["ЗЕМЛЯ","ОКЕАН","МАТЕРИК","АТМОСФЕРА","ПОЛЮС","ЭКВАТОР","КЛИМАТ","ГЛОБУС","ОРБИТА"] },
    { theme:"Энергия", words:["ТОК","ЛАМПА","БАТАРЕЯ","РОЗЕТКА","ПРОВОД","ТУРБИНА","СОЛНЦЕ","ВЕТЕР","ГЕНЕРАТОР"] },
    { theme:"Роботы", words:["ДАТЧИК","МОТОР","КОРПУС","КОМАНДА","СХЕМА","ПРОГРАММА","КОЛЕСО","МОДУЛЬ","СЕНСОР"] },
    { theme:"Интернет", words:["САЙТ","ССЫЛКА","ПОЧТА","ЛОГИН","ПАРОЛЬ","БРАУЗЕР","СЕРВЕР","ФОРУМ","ЧАТ"] },
    { theme:"Книги", words:["РОМАН","СТИХ","ГЛАВА","ОБЛОЖКА","АВТОР","ЧИТАТЕЛЬ","БИБЛИОТЕКА","ЗАКЛАДКА","СТРАНИЦА"] },
    { theme:"Живопись", words:["КИСТЬ","КРАСКА","ХОЛСТ","РАМА","ПАЛИТРА","ПОРТРЕТ","ЭТЮД","МАЗОК","МУЗЕЙ"] },
    { theme:"Фотография", words:["ФОТО","ОБЪЕКТИВ","КАМЕРА","КАДР","ВСПЫШКА","ШТАТИВ","СНИМОК","АЛЬБОМ","ФОКУС"] },
    { theme:"Цирк", words:["АРЕНА","КУПОЛ","КЛОУН","ЖОНГЛЁР","ФОКУС","АКРОБАТ","БИЛЕТ","АПЛОДИСМЕНТЫ","НОМЕР"] },
    { theme:"Зоопарк", words:["КЛЕТКА","ВОЛЬЕР","СЛОН","ЖИРАФ","ЗЕБРА","ЛЕВ","ОБЕЗЬЯНА","ПАНДА","ПАВЛИН"] },
    { theme:"Аквариум", words:["РЫБА","ВОДА","СТЕКЛО","КОМПРЕССОР","ВОДОРОСЛИ","КАМЕНЬ","КОРМ","ГУППИ","УЛИТКА"] },
    { theme:"Стройка", words:["КРАН","КИРПИЧ","БЕТОН","КАСКА","ПЛИТА","ПРОРАБ","ЧЕРТЁЖ","ЛЕСТНИЦА","ФАСАД"] },
    { theme:"Дорога", words:["ЗНАК","АСФАЛЬТ","МОСТ","ТУННЕЛЬ","ПОВОРОТ","ПЕШЕХОД","СВЕТОФОР","ПОЛОСА","ОБОЧИНА"] },
    { theme:"Аэропорт", words:["РЕЙС","БАГАЖ","ПИЛОТ","ТАБЛО","ПАСПОРТ","ПОСАДКА","АНГАР","ТРАП","ТЕРМИНАЛ"] },
    { theme:"Вокзал", words:["ПОЕЗД","ПУТЬ","БИЛЕТ","ПЕРРОН","ВАГОН","КАССА","ТАБЛО","ПАССАЖИР","ПРОВОДНИК"] },
    { theme:"Метро", words:["СТАНЦИЯ","ПОЕЗД","ЖЕТОН","ТУРНИКЕТ","ЭСКАЛАТОР","ПЛАТФОРМА","ЛИНИЯ","ВАГОН","КАРТА"] },
    { theme:"Кафе", words:["КОФЕ","МЕНЮ","СТОЛИК","ДЕСЕРТ","ОФИЦИАНТ","СЧЁТ","ЧАШКА","ПИРОГ","ВИТРИНА"] },
    { theme:"Ресторан", words:["ПОВАР","БЛЮДО","ЗАКАЗ","САЛАТ","СУП","ГАРНИР","КУХНЯ","РЕЦЕПТ","СЕРВИС"] },
    { theme:"Пекарня", words:["ХЛЕБ","БУЛКА","ТЕСТО","ПЕЧЬ","МУКА","КРУАССАН","ПИРОГ","БАТОН","КОРЖ"] },
    { theme:"Аптека", words:["ЛЕКАРСТВО","КАПЛИ","МАЗЬ","БИНТ","РЕЦЕПТ","ВИТРИНА","ФАРМАЦЕВТ","СИРОП","ТАБЛЕТКА"] },
    { theme:"Банк", words:["КАРТА","СЧЁТ","ВКЛАД","КАССА","КРЕДИТ","МОНЕТА","БАНКНОТА","ОПЛАТА","ПИНКОД"] },
    { theme:"Офис", words:["СТОЛ","КРЕСЛО","БУМАГА","ПРИНТЕР","ПАПКА","ЗВОНОК","ЗАДАЧА","ВСТРЕЧА","ПЛАН"] },
    { theme:"Семья", words:["МАМА","ПАПА","БРАТ","СЕСТРА","БАБУШКА","ДЕДУШКА","ДОМ","УЖИН","ПРАЗДНИК"] },
    { theme:"Друзья", words:["ИГРА","СМЕХ","СЕКРЕТ","ПОДАРОК","ВСТРЕЧА","ПРОГУЛКА","ПЛАН","КОМАНДА","ДОВЕРИЕ"] },
    { theme:"Время", words:["ЧАС","МИНУТА","СЕКУНДА","БУДИЛЬНИК","КАЛЕНДАРЬ","СУТКИ","УТРО","ВЕЧЕР","ПОЛДЕНЬ"] },
    { theme:"Форма", words:["КРУГ","КВАДРАТ","РОМБ","ЛИНИЯ","ОВАЛ","ТОЧКА","УГОЛ","КУБ","ШАР"] },
    { theme:"Числа", words:["ОДИН","ДВА","ТРИ","ПЯТЬ","ДЕСЯТЬ","НОЛЬ","СОТНЯ","ТЫСЯЧА","МИЛЛИОН"] },
    { theme:"Буквы", words:["АЗБУКА","БУКВА","СЛОГ","СЛОВО","ФРАЗА","ТЕКСТ","СТРОКА","АЛФАВИТ","ЗНАК"] },
    { theme:"Игрушки", words:["КУБИК","МЯЧ","КУКЛА","ПАЗЛ","РОБОТ","ЮЛА","САМОЛЁТ","МАШИНКА","КОНСТРУКТОР"] },
    { theme:"Настолки", words:["КУБИК","ФИШКА","КАРТА","ПОЛЕ","ХОД","ПРАВИЛО","ПАРТИЯ","ИГРОК","ПОБЕДА"] },
    { theme:"Шахматы", words:["КОРОЛЬ","ФЕРЗЬ","ЛАДЬЯ","СЛОН","КОНЬ","ПЕШКА","ДОСКА","МАТ","РОКИРОВКА"] },
    { theme:"Футбол", words:["МЯЧ","ГОЛ","ВРАТАРЬ","ПАС","УДАР","ПОЛЕ","СУДЬЯ","КОМАНДА","ТАЙМ"] },
    { theme:"Хоккей", words:["ШАЙБА","КЛЮШКА","ЛЁД","ВОРОТА","ВРАТАРЬ","БОРТ","ШЛЕМ","ПАС","МАТЧ"] },
    { theme:"Теннис", words:["РАКЕТКА","МЯЧ","КОРТ","СЕТКА","ПОДАЧА","ГЕЙМ","СЕТ","СУДЬЯ","ТУРНИР"] },
    { theme:"Плавание", words:["БАССЕЙН","ВОДА","ДОРОЖКА","СТАРТ","ФИНИШ","КРОЛЬ","БРАСС","ПЛОВЕЦ","ШАПОЧКА"] },
    { theme:"Бег", words:["СТАРТ","ФИНИШ","ТРЕК","КРОСС","СПРИНТ","МАРАФОН","КЕДЫ","ТЕМП","СЕКУНДА"] },
    { theme:"Йога", words:["КОВРИК","ПОЗА","ДЫХАНИЕ","БАЛАНС","СПИНА","РУКА","НОГА","ПОКОЙ","ГИБКОСТЬ"] },
    { theme:"Танцы", words:["РИТМ","ШАГ","ПАРА","СЦЕНА","МУЗЫКА","ТАКТ","ПОВОРОТ","БАЛЕТ","ВАЛЬС"] },
    { theme:"Комиксы", words:["КАДР","ГЕРОЙ","МАСКА","СЮЖЕТ","ОБЛОЖКА","РЕПЛИКА","ЗЛОДЕЙ","СЕРИЯ","ПЛАЩ"] },
    { theme:"Герои", words:["СМЕЛОСТЬ","ЩИТ","ПЛАЩ","СИЛА","КОМАНДА","ПОМОЩЬ","ПОДВИГ","СПАСЕНИЕ","ДРУГ"] },
    { theme:"Пираты", words:["КОРАБЛЬ","КАРТА","КЛАД","ОСТРОВ","ПАРУС","КАПИТАН","СУНДУК","ЯКОРЬ","ШТУРВАЛ"] },
    { theme:"Замок", words:["БАШНЯ","СТЕНА","ВОРОТА","РЫЦАРЬ","КОРОНА","ТРОН","МОСТ","ФЛАГ","КЛЮЧ"] },
    { theme:"Арктика", words:["ЛЁД","СНЕГ","АЙСБЕРГ","ПОЛЮС","МОРОЗ","СЕВЕР","САНИ","ТЮЛЕНЬ","СИЯНИЕ"] },
    { theme:"Джунгли", words:["ЛИАНА","ТИГР","ПАЛЬМА","БАНАН","ОБЕЗЬЯНА","РЕКА","ЖАРА","ТРОПА","ПОПУГАЙ"] },
    { theme:"Вулкан", words:["ЛАВА","КРАТЕР","ПЕПЕЛ","ДЫМ","ЖАР","КАМЕНЬ","ОГОНЬ","СКЛОН","ИЗВЕРЖЕНИЕ"] },
    { theme:"Минералы", words:["АЛМАЗ","РУБИН","САПФИР","КВАРЦ","ГРАНИТ","МРАМОР","КРИСТАЛЛ","РУДА","ПЕСОК"] },
    { theme:"Металлы", words:["ЗОЛОТО","СЕРЕБРО","МЕДЬ","ЖЕЛЕЗО","СТАЛЬ","ОЛОВО","СВИНЕЦ","НИКЕЛЬ","ТИТАН"] },
    { theme:"Химия", words:["КОЛБА","РЕАКЦИЯ","КИСЛОТА","ЩЁЛОЧЬ","ГАЗ","СОЛЬ","МОЛЕКУЛА","ПРОБИРКА","ОПЫТ"] },
    { theme:"Физика", words:["СИЛА","МАССА","СВЕТ","ЗВУК","ВОЛНА","ТОК","ПОЛЕ","ЛУЧ","ЭНЕРГИЯ"] },
    { theme:"Астрономия", words:["ТЕЛЕСКОП","ОРБИТА","КОМЕТА","ГАЛАКТИКА","ПЛАНЕТА","СПУТНИК","ЗВЕЗДА","ЛУНА","МАРС"] },
    { theme:"Математика", words:["СУММА","ЧИСЛО","УГОЛ","ГРАФИК","ФОРМУЛА","ДРОБЬ","КОРЕНЬ","КРУГ","РАДИУС"] },
    { theme:"Язык", words:["СЛОВО","БУКВА","ЗВУК","ПАДЕЖ","ГЛАГОЛ","СУЩНОСТЬ","ПРИМЕР","ФРАЗА","ТЕКСТ"] },
    { theme:"Карта мира", words:["ЕВРОПА","АЗИЯ","АФРИКА","ОКЕАН","СТРАНА","ГОРОД","ГРАНИЦА","СТОЛИЦА","ОСТРОВ"] },
    { theme:"Россия", words:["МОСКВА","ВОЛГА","УРАЛ","СИБИРЬ","БАЙКАЛ","КАМЧАТКА","КАЗАНЬ","СОЧИ","ТАЙГА"] },
    { theme:"Петербург", words:["НЕВА","МОСТ","КАНАЛ","МУЗЕЙ","ДВОРЕЦ","ПАРК","ФОНТАН","ПРИЧАЛ","ПРОСПЕКТ"] },
    { theme:"Москва", words:["КРЕМЛЬ","МЕТРО","ПАРК","МОСТ","РЕКА","ТЕАТР","МУЗЕЙ","ПЛОЩАДЬ","БУЛЬВАР"] },
    { theme:"Казань", words:["КРЕМЛЬ","ВОЛГА","МЕЧЕТЬ","БАШНЯ","МУЗЕЙ","УЛИЦА","ПАРК","ТЕАТР","СТАДИОН"] },
    { theme:"Сочи", words:["МОРЕ","ГОРЫ","ПЛЯЖ","ПАЛЬМА","ПАРК","ПОРТ","САНАТОРИЙ","КАНАТКА","ОЛИМП"] },
    { theme:"Байкал", words:["ОЗЕРО","ЛЁД","НЕРПА","СКАЛА","ОСТРОВ","ТАЙГА","ВОДА","БЕРЕГ","ГЛУБИНА"] },
    { theme:"Тайга", words:["СОСНА","КЕДР","МЕДВЕДЬ","РЕКА","МОХ","ЯГОДА","ТРОПА","СНЕГ","ШИШКА"] },
    { theme:"Степь", words:["ТРАВА","ВЕТЕР","КОНЬ","ЮРТА","НЕБО","КОВЫЛЬ","СУРОК","ПОЛЕ","ДАЛЬ"] },
    { theme:"Праздники", words:["НОВЫЙГОД","МАСЛЕНИЦА","ПАСХА","ПАРАД","САЛЮТ","ПОДАРОК","ЁЛКА","БЛИН","ПЕСНЯ"] },
    { theme:"Осень", words:["ЛИСТ","ДОЖДЬ","ЗОНТ","ЛУЖА","ВЕТЕР","УРОЖАЙ","ГРИБ","КЛЁН","СЕНТЯБРЬ"] },
    { theme:"Весна", words:["КАПЕЛЬ","ПОЧКА","РУЧЕЙ","ТРАВА","ЦВЕТОК","СОЛНЦЕ","ПТИЦА","ТЕПЛО","АПРЕЛЬ"] },
    { theme:"Новый год", words:["ЁЛКА","ШАР","ГИРЛЯНДА","МОРОЗ","ПОДАРОК","САНИ","СНЕГ","ЗВЕЗДА","КАРНАВАЛ"] },
    { theme:"Пустыня", words:["ПЕСОК","БАРХАН","ОАЗИС","КАКТУС","ВЕРБЛЮД","ЖАРА","ВЕТЕР","МИРАЖ","СЛЕД","КАМЕНЬ","ЗАКАТ","СКОРПИОН"] },
    { theme:"Горы", words:["ПИК","СКАЛА","ДОЛИНА","ТРОПА","ВЕРШИНА","СНЕГ","КАМЕНЬ","ОРЁЛ","ЛАГЕРЬ","ВЫСОТА","ЛЕДНИК","ПОДЪЁМ"] },
    { theme:"Пещера", words:["СВОД","СТЕНА","ТЕМНОТА","ФАКЕЛ","ЭХО","КАМЕНЬ","КРИСТАЛЛ","ХОД","ГРОТ","ЛЕТУЧИЙ","СВЕТ","СПУСК"] },
    { theme:"Остров", words:["БЕРЕГ","ПЕСОК","ПАЛЬМА","ЛАГУНА","РИФ","ПРИЛИВ","КОСТЁР","БУХТА","КАНОЭ","КРАБ","ПАРУС","ВОЛНА"] },
    { theme:"Болото", words:["ТИНА","КАМЫШ","КУВШИНКА","ТОПЬ","ЛЯГУШКА","ТУМАН","КЛЮКВА","МОХ","ВОДА","ТРОПА","ОСОКА","БЕРЕГ"] },
    { theme:"Север", words:["МЕТЕЛЬ","ТУНДРА","НАРТЫ","ПОЛЯРНЫЙ","СИЯНИЕ","МОРОЗ","ЛЬДИНА","СЕВЕР","ПУРГА","ОЛЕНЬ","ЧУМ","ЗИМА"] },
    { theme:"Экспедиция", words:["РЮКЗАК","КАРТА","КОМПАС","ПАЛАТКА","МАРШРУТ","ПРИВАЛ","ОТРЯД","ЗАПАС","ТРОПА","ФОНАРЬ","ДНЕВНИК","ПОХОД"] },
    { theme:"Лагерь", words:["КОСТЁР","ПАЛАТКА","КОТЕЛОК","СПАЛЬНИК","РЮКЗАК","ПРИВАЛ","ДРОВА","ФОНАРИК","КРУЖКА","ТРЕНОГА","ЛЕС","НОЧЬ"] },
    { theme:"Роботы", words:["МОДУЛЬ","СХЕМА","СЕНСОР","КОРПУС","ПРИВОД","КОЛЕСО","КОМАНДА","СИГНАЛ","ПЛАТА","ЧИП","АНТЕННА","ЗАРЯД"] },
    { theme:"Интернет", words:["САЙТ","ПОИСК","ССЫЛКА","СЕРВЕР","ДОМЕН","ПОЧТА","БРАУЗЕР","ПАРОЛЬ","АККАУНТ","КАНАЛ","СЕТЬ","ФАЙЛ"] },
    { theme:"Космодром", words:["РАКЕТА","СТАРТ","АНГАР","ТОПЛИВО","ПУЛЬТ","ОРБИТА","ЭКИПАЖ","МОДУЛЬ","ДВИГАТЕЛЬ","СИГНАЛ","ПОЛЁТ","ШЛЕМ"] },
    { theme:"Лабиринт", words:["ВХОД","ВЫХОД","СТЕНА","ПУТЬ","ПОВОРОТ","ТУПИК","КЛЮЧ","КАРТА","ШАГ","ЗНАК","КОРИДОР","ТАЙНА"] },
    { theme:"Загадки", words:["ВОПРОС","ОТВЕТ","СЕКРЕТ","ПОДСКАЗКА","ЛОГИКА","ЗНАК","ШИФР","КОД","СМЫСЛ","ЗАДАЧА","РЕБУС","ИГРА"] },
    { theme:"Арена", words:["БОЙ","ЩИТ","ШЛЕМ","МЕЧ","КОПЬЁ","ТРИБУНА","ПОБЕДА","СИЛА","ТАКТИКА","РАУНД","ВЫЗОВ","ТУРНИР"] },
    { theme:"Фестиваль", words:["СЦЕНА","СВЕТ","МУЗЫКА","ПЕСНЯ","ТОЛПА","БИЛЕТ","ФЛАГ","ПАРАД","ШАТЁР","ГОСТЬ","ТАНЕЦ","САЛЮТ"] },
    { theme:"Ярмарка", words:["ЛАВКА","ТОВАР","КУПЕЦ","МОНЕТА","СЛАДОСТЬ","ИГРУШКА","ПЛОЩАДЬ","КОЛЕСО","ПРИЗ","КУПОН","ГОНГ","ВИТРИНА"] },
    { theme:"Сад чудес", words:["ФОНТАН","РОЗА","АРКА","ТРОПА","КЛУМБА","ПРУД","ЛИЛИЯ","БЕСЕДКА","САДОВНИК","СКУЛЬПТУРА","ЗЕЛЕНЬ","ТЕНЬ"] },
    { theme:"Гавань", words:["ПОРТ","ПРИЧАЛ","ЯКОРЬ","МАЯК","БУХТА","КАНАТ","ПАЛУБА","ЛОДКА","ПАРУС","ШТОРМ","РЫБАК","КРАН"] },
    { theme:"Станция", words:["ПЕРРОН","ПОЕЗД","БИЛЕТ","ТАБЛО","ВАГОН","РЕЛЬС","СИГНАЛ","КАССА","ЧАСЫ","НОСИЛЬЩИК","ПУТЬ","ПАССАЖИР"] },
    { theme:"Музей", words:["ЗАЛ","ЭКСПОНАТ","РАМКА","ВИТРИНА","КАРТИНА","СКУЛЬПТУРА","ГИД","БИЛЕТ","АРХИВ","КОЛЛЕКЦИЯ","СТЕНД","ПЛАН"] },
    { theme:"Редакция", words:["ТЕКСТ","СТАТЬЯ","ЗАГОЛОВОК","НОВОСТЬ","АВТОР","ПРАВКА","МАКЕТ","ВЫПУСК","ШРИФТ","КОЛОНКА","ФАКТ","ПЕЧАТЬ"] },
    { theme:"Студия", words:["МИКРОФОН","КАМЕРА","СВЕТ","ПУЛЬТ","ЗАПИСЬ","МОНТАЖ","КАДР","СЦЕНА","ЭФИР","ЗВУК","РЕЖИМ","ДУБЛЬ"] },
    { theme:"Киберспорт", words:["МАТЧ","КОМАНДА","РАУНД","ТУРНИР","РЕЙТИНГ","КЛАВИША","МЫШЬ","АРЕНА","СТРИМ","ТАКТИКА","ПОБЕДА","ИГРОК"] },
    { theme:"Квест", words:["ЗАДАНИЕ","КЛЮЧ","СУНДУК","КАРТА","ДИАЛОГ","СЛЕД","ПУТЬ","НАГРАДА","ПЕРСОНАЖ","СЕКРЕТ","ВЫБОР","ФИНАЛ"] },
    { theme:"Финал", words:["ПОБЕДА","ФИНИШ","РЕКОРД","ЗВЕЗДА","НАГРАДА","УСПЕХ","МАСТЕР","ЛИГА","ЧЕМПИОН","СЛАВА","ИТОГ","ТРИУМФ"] },
  ];

  const EXTRA_WORDS_EN = [
    "WORD","SEARCH","LETTER","GRID","LINE","PATH","GOAL","GAME","SCORE","PRIZE",
    "KEY","SIGN","STEP","THEME","PLAN","SUCCESS","PUZZLE","FINISH","START","SECRET",
    "CLUE","ANSWER","LOGIC","MEMORY","FOCUS","TARGET","POINT","LEVEL","BONUS","TOKEN",
  ];

  const LEVEL_TOPICS_EN = [
    { theme:"Start", size:6, count:4, words:["SUN","CAT","MAP","TREE","STAR","HOME"] },
    { theme:"Fruit", size:7, count:5, words:["KIWI","LEMON","PLUM","PEAR","MANGO","APPLE"] },
    { theme:"Animals", size:8, count:5, words:["CAT","RABBIT","FOX","WOLF","TIGER","LION"] },
    { theme:"Colors", size:8, count:5, words:["BLUE","WHITE","BLACK","YELLOW","RED","GREEN"] },
    { theme:"Cities", size:9, count:6, words:["LONDON","PARIS","ROME","TOKYO","DUBAI","BERLIN","MADRID"] },
    { theme:"Weather", size:9, count:6, words:["RAIN","SNOW","WIND","FOG","STORM","THUNDER","CLOUD"] },
    { theme:"Sea", size:9, count:6, words:["WAVE","BEACH","SHARK","SHIP","TIDE","SHELL","JELLYFISH"] },
    { theme:"School", size:9, count:6, words:["CLASS","BOOK","DESK","PEN","BOARD","BELL","LESSON","NOTEBOOK"] },
    { theme:"Sport", size:9, count:7, words:["SOCCER","HOCKEY","TENNIS","RUN","SKI","BOXING","CHESS"] },
    { theme:"Music", size:9, count:7, words:["NOTE","SONG","GUITAR","DRUM","VIOLIN","MELODY","CHOIR"] },
    { theme:"Kitchen", words:["SOUP","SALAD","PIE","SPOON","PLATE","KETTLE","PAN","COOK","OVEN"] },
    { theme:"Travel", words:["TRAIN","TICKET","MAP","HOTEL","BAG","STATION","PASSPORT","ROUTE","TOURIST"] },
    { theme:"Jobs", words:["DOCTOR","COOK","PILOT","ACTOR","TEACHER","ENGINEER","ARTIST","FARMER","MASTER"] },
    { theme:"Tech", words:["ROBOT","DRONE","MOTOR","SCREEN","CABLE","PRINTER","SENSOR","BATTERY","BUTTON"] },
    { theme:"Nature", words:["RIVER","HILL","FIELD","LAKE","FLOWER","TREE","STONE","WATERFALL","GRASS"] },
    { theme:"Fairy Tales", words:["CASTLE","CROWN","KNIGHT","DRAGON","FAIRY","KEY","CARRIAGE","MAGIC","TREASURE"] },
    { theme:"Winter", words:["FROST","ICE","SLED","PINE","SCARF","SNOWBALL","SKATES","DRIFT","BLIZZARD"] },
    { theme:"Summer", words:["SUN","PARK","PICNIC","BERRY","HOLIDAY","TENT","CAMPFIRE","BEACH","HEAT"] },
    { theme:"Theater", words:["STAGE","ACTOR","CURTAIN","TICKET","MASK","PLAY","ORCHESTRA","HALL","ROLE"] },
    { theme:"Science", words:["ATOM","TEST","LENS","FORMULA","MICROSCOPE","GRAPH","THEORY","DEVICE","LAB"] },
    { theme:"History", words:["KING","CHRONICLE","MUSEUM","ARCHIVE","FORTRESS","DYNASTY","MONUMENT","ERA","HERO"] },
    { theme:"Emotions", words:["JOY","LAUGH","SADNESS","FEAR","PRIDE","INTEREST","CALM","DELIGHT","CARE"] },
    { theme:"Home", words:["ROOF","WINDOW","DOOR","RUG","SOFA","CHAIR","LAMP","SHELF","BALCONY"] },
    { theme:"Garden", words:["CARROT","CUCUMBER","TOMATO","CABBAGE","RADISH","PUMPKIN","BED","SHOVEL","GREENHOUSE"] },
    { theme:"Transport", words:["BUS","TRAM","PLANE","METRO","TAXI","SCOOTER","ROCKET","STEAMER","WAGON"] },
    { theme:"Computer", words:["CURSOR","FILE","FOLDER","BUTTON","PIXEL","BROWSER","SERVER","MODEM","PASSWORD"] },
    { theme:"Cinema", words:["FRAME","SCENE","CAMERA","ACTOR","DIRECTOR","EDITING","SCRIPT","PREMIERE","POSTER"] },
    { theme:"Geography", words:["MAP","COUNTRY","ISLAND","DESERT","VOLCANO","EQUATOR","POLE","MERIDIAN","CONTINENT"] },
    { theme:"Forest", words:["PINE","BIRCH","OAK","PATH","MOSS","MUSHROOM","NUT","MEADOW","RESERVE"] },
    { theme:"Workshop", words:["HAMMER","NAIL","SAW","GLUE","DRILL","BENCH","RULER","PLANE","SCREW"] },
    { theme:"Space", words:["PLANET","STAR","ROCKET","SUN","COMET","ORBIT","MOON","SATELLITE","ASTEROID"] },
    { theme:"Birds", words:["CROW","OWL","EAGLE","SWAN","GULL","TIT","DOVE","WOODPECKER","FALCON"] },
    { theme:"Fish", words:["PIKE","CARP","CATFISH","PERCH","HERRING","SALMON","TROUT","SHARK","RAY"] },
    { theme:"Berries", words:["RASPBERRY","STRAWBERRY","CURRANT","BLUEBERRY","CRANBERRY","LINGON","BLACKBERRY","ROWAN","CHERRY"] },
    { theme:"Drinks", words:["TEA","COFFEE","JUICE","COLA","WATER","COCOA","LEMONADE","COMPOTE","SMOOTHIE"] },
    { theme:"Dishes", words:["CUP","MUG","FORK","SPOON","KNIFE","PLATE","POT","GLASS","SAUCER"] },
    { theme:"Clothes", words:["HAT","SCARF","JACKET","COAT","SHIRT","DRESS","SOCKS","BOOTS","GLOVES"] },
    { theme:"Shoes", words:["BOOT","SHOE","SNEAKER","SLIPPER","SANDAL","LACE","HEEL","SOLE","TRAINER"] },
    { theme:"Tools", words:["SAW","WRENCH","HAMMER","DRILL","FILE","PLIERS","TAPE","AXE","CHISEL"] },
    { theme:"Hospital", words:["DOCTOR","WARD","PHARMACY","SHOT","BANDAGE","PILL","THERMOMETER","RECIPE","MASK"] },
    { theme:"Park", words:["BENCH","FOUNTAIN","ALLEY","LAWN","SWING","PATH","LAMP","FLOWERBED","POND"] },
    { theme:"Party", words:["CAKE","BALLOON","GIFT","CANDLE","GUEST","MUSIC","DANCE","BOUQUET","JOY"] },
    { theme:"Mail", words:["LETTER","STAMP","PARCEL","ENVELOPE","ADDRESS","BOX","COURIER","CARD","SEAL"] },
    { theme:"Shop", words:["PRICE","CASH","GOODS","SHELF","CHECK","DISCOUNT","BASKET","WINDOW","SELLER"] },
    { theme:"Farm", words:["COW","SHEEP","GOAT","CHICKEN","FIELD","HAY","BARN","TRACTOR","MILK"] },
    { theme:"Library", words:["BOOK","SHELF","READER","CATALOG","AUTHOR","NOVEL","CARD","BOOKMARK","PAGE"] },
    { theme:"Painting", words:["BRUSH","PAINT","CANVAS","FRAME","PALETTE","PORTRAIT","STUDY","STROKE","MUSEUM"] },
    { theme:"Photo", words:["PHOTO","LENS","CAMERA","FRAME","FLASH","TRIPOD","SHOT","ALBUM","FOCUS"] },
    { theme:"Circus", words:["ARENA","TENT","CLOWN","JUGGLER","TRICK","ACROBAT","TICKET","APPLAUSE","ACT"] },
    { theme:"Zoo", words:["CAGE","AVIARY","ELEPHANT","GIRAFFE","ZEBRA","LION","MONKEY","PANDA","PEACOCK"] },
    { theme:"Aquarium", words:["FISH","WATER","GLASS","COMPRESSOR","ALGAE","STONE","FOOD","GUPPY","SNAIL"] },
    { theme:"Build Site", words:["CRANE","BRICK","CONCRETE","HELMET","SLAB","FOREMAN","DRAWING","LADDER","FACADE"] },
    { theme:"Road", words:["SIGN","ASPHALT","BRIDGE","TUNNEL","TURN","CROSSING","TRAFFIC","LANE","ROADSIDE"] },
    { theme:"Airport", words:["FLIGHT","BAGGAGE","PILOT","BOARD","PASSPORT","LANDING","HANGAR","STAIRS","TERMINAL"] },
    { theme:"Railway", words:["TRAIN","TRACK","TICKET","PLATFORM","WAGON","CASHIER","BOARD","PASSENGER","CONDUCTOR"] },
    { theme:"Metro", words:["STATION","TRAIN","TOKEN","GATE","ESCALATOR","PLATFORM","LINE","WAGON","CARD"] },
    { theme:"Cafe", words:["COFFEE","MENU","TABLE","DESSERT","WAITER","BILL","CUP","PIE","WINDOW"] },
    { theme:"Restaurant", words:["CHEF","DISH","ORDER","SALAD","SOUP","SIDE","KITCHEN","RECIPE","SERVICE"] },
    { theme:"Bakery", words:["BREAD","BUN","DOUGH","OVEN","FLOUR","CROISSANT","PIE","LOAF","CRUST"] },
    { theme:"Pharmacy", words:["MEDICINE","DROPS","OINTMENT","BANDAGE","RECIPE","WINDOW","PHARMACIST","SYRUP","PILL"] },
    { theme:"Bank", words:["CARD","ACCOUNT","DEPOSIT","CASH","CREDIT","COIN","BANKNOTE","PAYMENT","PIN"] },
    { theme:"Office", words:["DESK","CHAIR","PAPER","PRINTER","FOLDER","CALL","TASK","MEETING","PLAN"] },
    { theme:"Family", words:["MOTHER","FATHER","BROTHER","SISTER","GRANDMA","GRANDPA","HOME","DINNER","HOLIDAY"] },
    { theme:"Friends", words:["GAME","LAUGH","SECRET","GIFT","MEETING","WALK","PLAN","TEAM","TRUST"] },
    { theme:"Time", words:["HOUR","MINUTE","SECOND","ALARM","CALENDAR","DAY","MORNING","EVENING","NOON"] },
    { theme:"Shapes", words:["CIRCLE","SQUARE","RHOMBUS","LINE","OVAL","POINT","ANGLE","CUBE","BALL"] },
    { theme:"Numbers", words:["ONE","TWO","THREE","FIVE","TEN","ZERO","HUNDRED","THOUSAND","MILLION"] },
    { theme:"Letters", words:["ALPHABET","LETTER","SYLLABLE","WORD","PHRASE","TEXT","LINE","SIGN","VOWEL"] },
    { theme:"Toys", words:["BLOCK","BALL","DOLL","PUZZLE","ROBOT","TOP","PLANE","CAR","BUILDER"] },
    { theme:"Board Games", words:["DICE","TOKEN","CARD","BOARD","MOVE","RULE","ROUND","PLAYER","VICTORY"] },
    { theme:"Chess", words:["KING","QUEEN","ROOK","BISHOP","KNIGHT","PAWN","BOARD","CHECK","CASTLING"] },
    { theme:"Football", words:["BALL","GOAL","KEEPER","PASS","KICK","FIELD","REFEREE","TEAM","HALF"] },
    { theme:"Hockey", words:["PUCK","STICK","ICE","GOAL","KEEPER","BOARD","HELMET","PASS","MATCH"] },
    { theme:"Tennis", words:["RACKET","BALL","COURT","NET","SERVE","GAME","SET","UMPIRE","TOURNEY"] },
    { theme:"Swimming", words:["POOL","WATER","LANE","START","FINISH","CRAWL","BREAST","SWIMMER","CAP"] },
    { theme:"Running", words:["START","FINISH","TRACK","CROSS","SPRINT","MARATHON","SHOE","PACE","SECOND"] },
    { theme:"Yoga", words:["MAT","POSE","BREATH","BALANCE","BACK","ARM","LEG","CALM","FLEXIBLE"] },
    { theme:"Dance", words:["RHYTHM","STEP","PAIR","STAGE","MUSIC","BEAT","TURN","BALLET","WALTZ"] },
    { theme:"Comics", words:["FRAME","HERO","MASK","PLOT","COVER","PHRASE","VILLAIN","SERIES","CAPE"] },
    { theme:"Heroes", words:["COURAGE","SHIELD","CAPE","POWER","TEAM","HELP","FEAT","RESCUE","FRIEND"] },
    { theme:"Pirates", words:["SHIP","MAP","TREASURE","ISLAND","SAIL","CAPTAIN","CHEST","ANCHOR","WHEEL"] },
    { theme:"Castle", words:["TOWER","WALL","GATE","KNIGHT","CROWN","THRONE","BRIDGE","FLAG","KEY"] },
    { theme:"Arctic", words:["ICE","SNOW","ICEBERG","POLE","FROST","NORTH","SLED","SEAL","AURORA"] },
    { theme:"Jungle", words:["LIANA","TIGER","PALM","BANANA","MONKEY","RIVER","HEAT","PATH","PARROT"] },
    { theme:"Volcano", words:["LAVA","CRATER","ASH","SMOKE","HEAT","STONE","FIRE","SLOPE","ERUPTION"] },
    { theme:"Minerals", words:["DIAMOND","RUBY","SAPPHIRE","QUARTZ","GRANITE","MARBLE","CRYSTAL","ORE","SAND"] },
    { theme:"Metals", words:["GOLD","SILVER","COPPER","IRON","STEEL","TIN","LEAD","NICKEL","TITANIUM"] },
    { theme:"Chemistry", words:["FLASK","REACTION","ACID","ALKALI","GAS","SALT","MOLECULE","TUBE","TEST"] },
    { theme:"Physics", words:["FORCE","MASS","LIGHT","SOUND","WAVE","CURRENT","FIELD","RAY","ENERGY"] },
    { theme:"Astronomy", words:["TELESCOPE","ORBIT","COMET","GALAXY","PLANET","SATELLITE","STAR","MOON","MARS"] },
    { theme:"Math", words:["SUM","NUMBER","ANGLE","GRAPH","FORMULA","FRACTION","ROOT","CIRCLE","RADIUS"] },
    { theme:"Language", words:["WORD","LETTER","SOUND","CASE","VERB","NOUN","EXAMPLE","PHRASE","TEXT"] },
    { theme:"World Map", words:["EUROPE","ASIA","AFRICA","OCEAN","COUNTRY","CITY","BORDER","CAPITAL","ISLAND"] },
    { theme:"London", words:["RIVER","BRIDGE","TOWER","MUSEUM","PARK","PALACE","STREET","CLOCK","SQUARE"] },
    { theme:"New York", words:["PARK","BRIDGE","TAXI","MUSEUM","AVENUE","SUBWAY","HARBOR","SKYLINE","ISLAND"] },
    { theme:"Autumn", words:["LEAF","RAIN","UMBRELLA","PUDDLE","WIND","HARVEST","MUSHROOM","MAPLE","SEPTEMBER"] },
    { theme:"Spring", words:["DROP","BUD","STREAM","GRASS","FLOWER","SUN","BIRD","WARMTH","APRIL"] },
    { theme:"New Year", words:["TREE","BALL","GARLAND","FROST","GIFT","SLED","SNOW","STAR","CARNIVAL"] },
    { theme:"Desert", words:["SAND","DUNE","OASIS","CACTUS","CAMEL","HEAT","WIND","MIRAGE","TRACK","STONE","SUNSET","SCORPION"] },
    { theme:"Mountain", words:["PEAK","CLIFF","VALLEY","TRAIL","SUMMIT","SNOW","ROCK","EAGLE","CAMP","ALTITUDE","GLACIER","ASCENT"] },
    { theme:"Cave", words:["ARCH","WALL","DARKNESS","TORCH","ECHO","STONE","CRYSTAL","PASSAGE","GROTTO","BAT","LIGHT","DESCENT"] },
    { theme:"Island", words:["SHORE","SAND","PALM","LAGOON","REEF","TIDE","FIRE","BAY","CANOE","CRAB","SAIL","WAVE"] },
    { theme:"Swamp", words:["MUD","REED","LILY","BOG","FROG","FOG","CRANBERRY","MOSS","WATER","PATH","SEDGE","BANK"] },
    { theme:"North", words:["BLIZZARD","TUNDRA","SLED","POLAR","AURORA","FROST","ICEFLOE","NORTH","STORM","DEER","TENT","WINTER"] },
    { theme:"Expedition", words:["BACKPACK","MAP","COMPASS","TENT","ROUTE","CAMP","SQUAD","SUPPLY","TRAIL","LANTERN","JOURNAL","HIKE"] },
    { theme:"Camp", words:["FIRE","TENT","KETTLE","SLEEPING","BACKPACK","REST","WOOD","LANTERN","MUG","TRIPOD","FOREST","NIGHT"] },
    { theme:"Robots", words:["MODULE","SCHEME","SENSOR","BODY","DRIVE","WHEEL","COMMAND","SIGNAL","BOARD","CHIP","ANTENNA","CHARGE"] },
    { theme:"Internet", words:["SITE","SEARCH","LINK","SERVER","DOMAIN","MAIL","BROWSER","PASSWORD","ACCOUNT","CHANNEL","NETWORK","FILE"] },
    { theme:"Spaceport", words:["ROCKET","START","HANGAR","FUEL","PANEL","ORBIT","CREW","MODULE","ENGINE","SIGNAL","FLIGHT","HELMET"] },
    { theme:"Maze", words:["ENTRY","EXIT","WALL","PATH","TURN","DEADEND","KEY","MAP","STEP","SIGN","CORRIDOR","SECRET"] },
    { theme:"Riddles", words:["QUESTION","ANSWER","SECRET","CLUE","LOGIC","SIGN","CIPHER","CODE","MEANING","TASK","REBUS","GAME"] },
    { theme:"Arena", words:["FIGHT","SHIELD","HELMET","SWORD","SPEAR","TRIBUNE","VICTORY","POWER","TACTIC","ROUND","CHALLENGE","TOURNEY"] },
    { theme:"Festival", words:["STAGE","LIGHT","MUSIC","SONG","CROWD","TICKET","FLAG","PARADE","TENT","GUEST","DANCE","FIREWORK"] },
    { theme:"Fair", words:["STALL","GOODS","MERCHANT","COIN","SWEET","TOY","SQUARE","WHEEL","PRIZE","COUPON","GONG","WINDOW"] },
    { theme:"Wonder Garden", words:["FOUNTAIN","ROSE","ARCH","PATH","FLOWERBED","POND","LILY","GAZEBO","GARDENER","STATUE","GREEN","SHADE"] },
    { theme:"Harbor", words:["PORT","PIER","ANCHOR","LIGHTHOUSE","BAY","ROPE","DECK","BOAT","SAIL","STORM","FISHER","CRANE"] },
    { theme:"Station", words:["PLATFORM","TRAIN","TICKET","BOARD","WAGON","RAIL","SIGNAL","CASHIER","CLOCK","PORTER","TRACK","PASSENGER"] },
    { theme:"Museum", words:["HALL","EXHIBIT","FRAME","CASE","PAINTING","SCULPTURE","GUIDE","TICKET","ARCHIVE","COLLECTION","STAND","PLAN"] },
    { theme:"Editorial", words:["TEXT","ARTICLE","HEADLINE","NEWS","AUTHOR","EDIT","LAYOUT","ISSUE","FONT","COLUMN","FACT","PRINT"] },
    { theme:"Studio", words:["MICROPHONE","CAMERA","LIGHT","PANEL","RECORD","EDITING","FRAME","STAGE","BROADCAST","SOUND","MODE","TAKE"] },
    { theme:"Esports", words:["MATCH","TEAM","ROUND","TOURNEY","RATING","KEYBOARD","MOUSE","ARENA","STREAM","TACTIC","VICTORY","PLAYER"] },
    { theme:"Quest", words:["MISSION","KEY","CHEST","MAP","DIALOG","TRACE","PATH","REWARD","CHARACTER","SECRET","CHOICE","FINALE"] },
    { theme:"Finale", words:["VICTORY","FINISH","RECORD","STAR","REWARD","SUCCESS","MASTER","LEAGUE","CHAMPION","GLORY","RESULT","TRIUMPH"] },
    { theme:"Legends", words:["MYTH","HERO","RELIC","SAGA","ORACLE","TEMPLE","RUNE","FATE","GLORY","QUEST","DRAGON","CROWN"] },
    { theme:"Treasure", words:["GOLD","CHEST","MAP","GEM","CROWN","LOCK","KEY","VAULT","JEWEL","COIN","SECRET","FORTUNE"] },
  ];

  function buildCampaignLevels(topics, extras) {
    return Array.from({ length: CAMPAIGN_LEVEL_COUNT }, (_, index) => {
      const topic = topics[index % topics.length];
      const levelNo = index + 1;
      const size = topic.size || (levelNo <= 25 ? 10 : levelNo <= 50 ? 11 : levelNo <= 75 ? 12 : 13);
      const count = topic.count || (levelNo <= 20 ? 8 : levelNo <= 40 ? 9 : levelNo <= 60 ? 10 : levelNo <= 80 ? 11 : 12);
      const words = wordsForLevel(topics, extras, topic, index, size, count);
      return { theme: topic.theme, size, words };
    });
  }

  function wordsForLevel(topics, extras, topic, index, size, count) {
    const pool = [];
    const addWords = (words) => words.forEach((word) => {
      if ([...word].length <= size && !pool.includes(word)) pool.push(word);
    });
    addWords(topic.words);
    for (let step = 1; pool.length < count && step < topics.length; step++) {
      addWords(topics[(index + step) % topics.length].words);
    }
    addWords(extras);
    return pool.slice(0, count);
  }

  const LEVELS_RU = buildCampaignLevels(LEVEL_TOPICS_RU, EXTRA_WORDS_RU);
  const LEVELS_EN = buildCampaignLevels(LEVEL_TOPICS_EN, EXTRA_WORDS_EN);

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const platform = {
    ysdk: null,
    player: null,
    sdkReady: false,
    lang: "ru",
    adOpen: false,
    payments: null,
    catalog: [],
  };
  const igronity = window.WordSearchIgronity || {
    connect: async () => null,
    ready: async () => null,
    gameplayStart: async () => null,
    gameplayStop: async () => null,
    complete: async () => null,
    submitScore: async () => null,
    unlock: async () => null,
  };

  let LEVELS = LEVELS_RU;
  let store = defaultStore();
  let G = null;
  let saveTimer = null;
  let toastT = null;
  let AC = null;
  const leaderboardMode = "total";
  const leaderboardCache = { total: null };
  const leaderboardPending = { total: false };

  function defaultCampaign() {
    return { current: 0, stars: {}, completed: 0 };
  }

  function levelCountForLang(lang) {
    return (normalizeLang(lang) === "en" ? LEVELS_EN : LEVELS_RU).length;
  }

  function clampCampaign(progress, lang) {
    const maxIdx = Math.max(0, levelCountForLang(lang) - 1);
    progress.current = Math.min(Math.max(0, Number.isFinite(+progress.current) ? +progress.current : 0), maxIdx);
    progress.completed = Math.min(Math.max(0, Number.isFinite(+progress.completed) ? +progress.completed : 0), maxIdx + 1);
    progress.stars = progress.stars && typeof progress.stars === "object" ? progress.stars : {};
    return progress;
  }

  function normalizeCampaign(raw, lang) {
    const base = defaultCampaign();
    if (raw && typeof raw === "object") {
      base.current = raw.current;
      base.stars = raw.stars;
      base.completed = raw.completed;
    }
    return clampCampaign(base, lang);
  }

  function legacyProgressLang(raw) {
    if (raw && (raw.lang === "ru" || raw.lang === "en")) return raw.lang;
    return normalizeLang(platform.lang);
  }

  function hasLegacyProgress(raw) {
    if (!raw || typeof raw !== "object") return false;
    return Number.isFinite(+raw.current) ||
      Number.isFinite(+raw.completed) && +raw.completed > 0 ||
      raw.stars && typeof raw.stars === "object" && Object.keys(raw.stars).length > 0;
  }

  function ensureCampaigns(state) {
    if (!state.campaigns || typeof state.campaigns !== "object") state.campaigns = {};
    state.campaigns.ru = normalizeCampaign(state.campaigns.ru, "ru");
    state.campaigns.en = normalizeCampaign(state.campaigns.en, "en");
    return state.campaigns;
  }

  function campaignFor(lang) {
    return ensureCampaigns(store)[normalizeLang(lang || platform.lang)];
  }

  function completedTotal(state) {
    const campaigns = ensureCampaigns(state || store);
    return (campaigns.ru.completed || 0) + (campaigns.en.completed || 0);
  }

  function totalCampaignStars(state) {
    const campaigns = ensureCampaigns(state || store);
    return ["ru", "en"].reduce((total, lang) => total + Object.values(campaigns[lang].stars)
      .reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0), 0);
  }

  function hasCampaignProgress(state) {
    const campaigns = ensureCampaigns(state);
    return ["ru", "en"].some((lang) => {
      const progress = campaigns[lang];
      return progress.current > 0 || progress.completed > 0 || Object.keys(progress.stars).length > 0;
    });
  }

  function defaultStore() {
    return {
      coins: 120,
      campaigns: { ru: defaultCampaign(), en: defaultCampaign() },
      daily: {},
      totalScore: 0,
      theme: "cream",
      lang: "",
      processedPurchases: {},
    };
  }

  function normalizeStore(raw) {
    const base = defaultStore();
    if (!raw || typeof raw !== "object") return base;
    base.coins = Number.isFinite(+raw.coins) ? Math.max(0, +raw.coins) : base.coins;
    if (raw.campaigns && typeof raw.campaigns === "object") {
      base.campaigns.ru = normalizeCampaign(raw.campaigns.ru, "ru");
      base.campaigns.en = normalizeCampaign(raw.campaigns.en, "en");
    } else if (hasLegacyProgress(raw)) {
      base.campaigns[legacyProgressLang(raw)] = normalizeCampaign({
        current: raw.current,
        stars: raw.stars,
        completed: raw.completed,
      }, legacyProgressLang(raw));
    }
    base.daily = raw.daily && typeof raw.daily === "object" ? raw.daily : {};
    base.totalScore = Number.isFinite(+raw.totalScore) ? Math.max(0, +raw.totalScore) : 0;
    const visualTheme = raw.theme || raw.style;
    base.theme = STYLE_THEMES[visualTheme] ? visualTheme : "cream";
    base.lang = raw.lang === "en" || raw.lang === "ru" ? raw.lang : "";
    base.processedPurchases = raw.processedPurchases && typeof raw.processedPurchases === "object" ? raw.processedPurchases : {};
    return base;
  }

  function loadLocal() {
    try { return normalizeStore(JSON.parse(localStorage.getItem(SAVE))); } catch (e) { return defaultStore(); }
  }

  function saveLocal() {
    try { localStorage.setItem(SAVE, JSON.stringify(store)); } catch (e) {}
  }

  async function saveCloud(flush) {
    if (!platform.player) return;
    try {
      const activeCampaign = campaignFor();
      await platform.player.setData({
        coins: store.coins,
        campaigns: store.campaigns,
        current: activeCampaign.current,
        stars: activeCampaign.stars,
        daily: store.daily,
        totalScore: store.totalScore,
        completed: completedTotal(),
        theme: store.theme,
        lang: store.lang,
        processedPurchases: store.processedPurchases,
      }, !!flush);
      if (platform.player.setStats) {
        await platform.player.setStats({ totalScore: store.totalScore, completed: completedTotal() });
      }
    } catch (e) {}
  }

  function save(flush) {
    saveLocal();
    clearTimeout(saveTimer);
    if (flush) {
      saveCloud(true);
    } else {
      saveTimer = setTimeout(() => saveCloud(false), 900);
    }
  }

  async function initYandex() {
    if (new URLSearchParams(location.search).get("mode") === "guest" || !window.YaGames) return;
    try {
      platform.ysdk = await window.YaGames.init();
      platform.sdkReady = true;
      const envLang = platform.ysdk.environment && platform.ysdk.environment.i18n && platform.ysdk.environment.i18n.lang;
      const sdkLang = envLang ? normalizeLang(envLang) : "";
      platform.lang = sdkLang || normalizeLang(navigator.language);
      try {
        platform.player = await platform.ysdk.getPlayer();
        const data = await platform.player.getData(["coins", "campaigns", "current", "stars", "daily", "totalScore", "completed", "theme", "style", "lang", "processedPurchases"]);
        store = mergeStores(loadLocal(), normalizeStore(data));
        if (sdkLang) {
          platform.lang = sdkLang;
          store.lang = sdkLang;
        } else if (store.lang) {
          platform.lang = store.lang;
        }
      } catch (e) {
        store = loadLocal();
        if (sdkLang) {
          platform.lang = sdkLang;
          store.lang = sdkLang;
        } else if (store.lang) {
          platform.lang = store.lang;
        }
      }
      wireYandexEvents();
      await initPayments();
      showStickyBanner();
    } catch (e) {
      platform.ysdk = null;
      platform.sdkReady = false;
    }
  }

  function mergeStores(local, cloud) {
    const defaults = defaultStore();
    const hasCloudProgress =
      hasCampaignProgress(cloud) ||
      Object.keys(cloud.daily).length > 0 ||
      Object.keys(cloud.processedPurchases).length > 0 ||
      cloud.totalScore > 0 ||
      cloud.coins !== defaults.coins ||
      cloud.theme !== defaults.theme ||
      !!cloud.lang;
    if (hasCloudProgress) return cloud;
    return local;
  }

  function wireYandexEvents() {
    const ysdk = platform.ysdk;
    if (!ysdk || !ysdk.on) return;
    try {
      ysdk.on("game_api_pause", () => pauseGame());
      ysdk.on("game_api_resume", () => resumeGame());
    } catch (e) {}
  }

  function markReady() {
    const loading = $("#loading");
    const app = $("#app") || $(".app");
    if (loading) loading.hidden = true;
    if (app) app.hidden = false;
    try { platform.ysdk && platform.ysdk.features.LoadingAPI && platform.ysdk.features.LoadingAPI.ready(); } catch (e) {}
    void igronity.ready();
  }

  function gameplayStart() {
    try { platform.ysdk && platform.ysdk.features.GameplayAPI && platform.ysdk.features.GameplayAPI.start(); } catch (e) {}
    void igronity.gameplayStart();
  }

  function gameplayStop() {
    try { platform.ysdk && platform.ysdk.features.GameplayAPI && platform.ysdk.features.GameplayAPI.stop(); } catch (e) {}
    void igronity.gameplayStop();
  }

  function normalizeLang(value) {
    return String(value || "").toLowerCase().startsWith("en") ? "en" : "ru";
  }

  function t(key) {
    return (I18N[platform.lang] && I18N[platform.lang][key]) || I18N.ru[key] || key;
  }

  function applyI18n() {
    document.documentElement.lang = platform.lang;
    document.title = t("appName");
    $$("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    LEVELS = platform.lang === "en" ? LEVELS_EN : LEVELS_RU;
    clampCampaign(campaignFor(), platform.lang);
    $$("#langSwitch button").forEach((btn) => btn.classList.toggle("active", btn.dataset.lang === platform.lang));
  }

  function applyVisualTheme(themeKey) {
    const key = STYLE_THEMES[themeKey] ? themeKey : "cream";
    const theme = STYLE_THEMES[key];
    Object.keys(theme.vars).forEach((name) => {
      document.documentElement.style.setProperty(name, theme.vars[name]);
    });
    document.documentElement.dataset.theme = key;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", key === "night" ? "#292b3a" : key === "sky" ? "#edf5ff" : "#f6efd9");
    $$(".theme-swatch").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.theme === key);
      btn.setAttribute("aria-pressed", btn.dataset.theme === key ? "true" : "false");
    });
  }

  function renderThemeOptions() {
    const box = $("#themeOptions");
    if (!box) return;
    box.innerHTML = "";
    Object.keys(STYLE_THEMES).forEach((key) => {
      const theme = STYLE_THEMES[key];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "theme-swatch";
      btn.dataset.theme = key;
      btn.setAttribute("aria-label", theme.label[platform.lang] || theme.label.ru);
      btn.title = theme.label[platform.lang] || theme.label.ru;
      btn.style.setProperty("--sw-paper", theme.vars["--paper"]);
      btn.style.setProperty("--sw-card", theme.vars["--card"]);
      btn.style.setProperty("--sw-line", theme.vars["--line"]);
      btn.innerHTML = "<i></i>";
      btn.addEventListener("click", () => {
        store.theme = key;
        applyVisualTheme(key);
        save(false);
      });
      box.appendChild(btn);
    });
    applyVisualTheme(store.theme);
  }

  function show(name) {
    const screens = { home: $("#home"), game: $("#game"), win: $("#win"), shop: $("#shop"), leaderboard: $("#leaderboard") };
    Object.values(screens).forEach((s) => s && s.classList.remove("active"));
    const el = screens[name];
    if (!el) return;
    el.classList.add("active");
    el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter");
    setTimeout(() => el.classList.remove("enter"), 700);
  }

  function rint(n, rng) {
    return Math.floor((rng ? rng() : Math.random()) * n);
  }

  function shuffle(arr, rng) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = rint(i + 1, rng);
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function lettersOf(words) {
    let s = "";
    words.forEach((w) => (s += w));
    return s;
  }

  function generate(level, rng) {
    const N = level.size;
    const words = level.words.slice().sort((a, b) => b.length - a.length);
    for (let attempt = 0; attempt < 160; attempt++) {
      const grid = Array.from({ length: N }, () => Array(N).fill(null));
      const placements = [];
      let ok = true;
      for (const w of words) {
        const chars = [...w];
        let placed = false;
        for (let t = 0; t < 320 && !placed; t++) {
          const [dr, dc] = DIRS[rint(DIRS.length, rng)];
          const r0 = rint(N, rng), c0 = rint(N, rng);
          const rEnd = r0 + dr * (chars.length - 1);
          const cEnd = c0 + dc * (chars.length - 1);
          if (rEnd < 0 || rEnd >= N || cEnd < 0 || cEnd >= N) continue;
          let fits = true;
          for (let i = 0; i < chars.length; i++) {
            const cur = grid[r0 + dr * i][c0 + dc * i];
            if (cur !== null && cur !== chars[i]) { fits = false; break; }
          }
          if (!fits) continue;
          const cells = [];
          for (let i = 0; i < chars.length; i++) {
            const r = r0 + dr * i, c = c0 + dc * i;
            grid[r][c] = chars[i];
            cells.push([r, c]);
          }
          placements.push({ word: w, cells });
          placed = true;
        }
        if (!placed) { ok = false; break; }
      }
      if (!ok) continue;
      const fillBase = platform.lang === "en" ? FILL_EN : FILL_RU;
      const pool = (fillBase + lettersOf(level.words)).split("");
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (grid[r][c] === null) grid[r][c] = pool[rint(pool.length, rng)];
        }
      }
      return { grid, placements };
    }
    return null;
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    return function () {
      let t = seed += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function activeDailyKey() {
    return platform.lang + ":" + todayKey();
  }

  function todayShort() {
    const d = new Date();
    return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0");
  }

  function makeDailyLevel() {
    const key = activeDailyKey();
    const seed = hashString(key);
    const rng = mulberry32(seed);
    const source = LEVELS;
    const base = source[seed % source.length];
    const next = source[(seed + 7) % source.length];
    const bag = shuffle(Array.from(new Set(base.words.concat(next.words))), rng);
    const size = Math.min(13, Math.max(9, 9 + (seed % 5)));
    const count = Math.min(bag.length, 7 + (seed % 3));
    const words = bag.filter((w) => w.length <= size).slice(0, count);
    return {
      theme: platform.lang === "en" ? "Today " + todayShort() : "Сегодня " + todayShort(),
      size,
      words,
      seed,
      dailyKey: key,
    };
  }

  function coinSVG() {
    return '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="11" fill="#e8a838"/>' +
      '<circle cx="12" cy="12" r="11" fill="none" stroke="#c98a1f" stroke-width="1.4"/>' +
      '<circle cx="12" cy="12" r="7.6" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/>' +
      '<path d="M12 7.5v9M9.4 9.6h3.4a1.9 1.9 0 010 3.8H9.6m0 0h3.6" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
  }

  function starSVG(cls) {
    return '<svg class="star ' + (cls || "") + '" viewBox="0 0 24 24"><path d="M12 2.6l2.7 5.9 6.4.7-4.8 4.3 1.3 6.3L12 16.9 6.4 19.8l1.3-6.3L2.9 9.2l6.4-.7z"/></svg>';
  }

  function paintStars(container, n, animate) {
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const wrap = document.createElement("div");
      wrap.innerHTML = starSVG(i < n ? "lit" : "");
      const svg = wrap.firstChild;
      const path = svg.querySelector("path");
      path.style.fill = i < n ? "#f0b73c" : "oklch(0.88 0.016 74)";
      if (animate && i < n) svg.style.animationDelay = (0.15 + i * 0.16) + "s";
      container.appendChild(svg);
    }
  }

  function difficultyKey(level) {
    const load = level.size * level.size + level.words.length * 18;
    if (load <= 160) return "diffEasy";
    if (load <= 255) return "diffNormal";
    if (load <= 355) return "diffHard";
    return "diffExpert";
  }

  function difficultyText(level) {
    return t("difficulty") + ": " + t(difficultyKey(level));
  }

  function startLevel(idx) {
    const safeIdx = Math.min(Math.max(idx, 0), LEVELS.length - 1);
    startGame(LEVELS[safeIdx], { mode: "campaign", idx: safeIdx, seed: Date.now(), lang: platform.lang });
  }

  function startDaily() {
    const level = makeDailyLevel();
    startGame(level, { mode: "daily", idx: -1, seed: level.seed, dailyKey: level.dailyKey, lang: platform.lang });
  }

  function startGame(level, meta) {
    const rng = mulberry32(meta.seed || Date.now());
    const gen = generate(level, rng);
    if (!gen) {
      toast(platform.lang === "en" ? "Could not build the grid" : "Не удалось собрать сетку");
      return;
    }
    stopTimer();
    G = {
      meta,
      level,
      grid: gen.grid,
      placements: gen.placements,
      found: new Set(),
      foundColors: {},
      colorIdx: 0,
      cells: [],
      capsules: [],
      score: 0,
      hintsUsed: 0,
      elapsedMs: 0,
      startedAt: 0,
      timer: null,
      selecting: false,
      startCell: null,
      path: [],
    };
    buildBoard();
    buildWords();
    updateStats(true);
    updateCoins();
    setText("#gameTheme", level.theme);
    startTimer();
    gameplayStart();
    show("game");
  }

  function buildBoard() {
    const grid = $("#grid"), cap = $("#capLayer");
    if (!grid || !cap) return;
    const N = G.level.size;
    const board = $("#board");
    if (board) board.dataset.size = N;
    grid.style.gridTemplateColumns = "repeat(" + N + ", 1fr)";
    grid.innerHTML = "";
    cap.innerHTML = "";
    G.cells = Array.from({ length: N }, () => Array(N));
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const d = document.createElement("div");
        d.className = "cell";
        d.dataset.r = r;
        d.dataset.c = c;
        d.textContent = G.grid[r][c];
        grid.appendChild(d);
        G.cells[r][c] = d;
      }
    }
    requestAnimationFrame(updateBoardMetrics);
  }

  function updateBoardMetrics() {
    if (!G) return;
    const board = $("#board"), grid = $("#grid");
    if (!board || !grid) return;
    const inner = Math.max(0, board.clientWidth - 16);
    const cell = inner / G.level.size;
    const font = Math.max(11, Math.min(22, cell * 0.60));
    grid.style.setProperty("--cell-font", font.toFixed(2) + "px");
  }

  function buildWords() {
    const box = $("#words");
    if (!box) return;
    box.innerHTML = "";
    G.level.words.forEach((w) => {
      const c = document.createElement("div");
      c.className = "chip";
      c.dataset.word = w;
      c.textContent = w;
      box.appendChild(c);
    });
  }

  function cellFromPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const cell = el.closest(".cell");
    if (!cell || !$("#grid").contains(cell)) return null;
    return { r: +cell.dataset.r, c: +cell.dataset.c, el: cell };
  }

  function lineCells(a, b) {
    const dr = b.r - a.r, dc = b.c - a.c;
    if (dr === 0 && dc === 0) return [a];
    if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return null;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    const sr = Math.sign(dr), sc = Math.sign(dc);
    const out = [];
    for (let i = 0; i <= steps; i++) {
      const r = a.r + sr * i, c = a.c + sc * i;
      out.push({ r, c, el: G.cells[r][c] });
    }
    return out;
  }

  function setActive(path) {
    G.cells.flat().forEach((el) => el.classList.remove("on"));
    path.forEach((p) => p.el.classList.add("on"));
    G.path = path;
    let cap = $(".capsule.active");
    if (!cap) {
      cap = document.createElement("div");
      cap.className = "capsule active";
      $("#capLayer").appendChild(cap);
    }
    placeCapsule(cap, path[0], path[path.length - 1]);
  }

  function clearActive() {
    if (!G) return;
    G.cells.flat().forEach((el) => el.classList.remove("on"));
    const cap = $(".capsule.active");
    if (cap) cap.remove();
    G.path = [];
  }

  function placeCapsule(el, a, b) {
    const layer = $("#capLayer");
    if (!layer || !a.el || !b.el) return;
    const br = layer.getBoundingClientRect();
    const ra = a.el.getBoundingClientRect(), rb = b.el.getBoundingClientRect();
    const x1 = ra.left - br.left + ra.width / 2, y1 = ra.top - br.top + ra.height / 2;
    const x2 = rb.left - br.left + rb.width / 2, y2 = rb.top - br.top + rb.height / 2;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    const h = ra.width * 0.82;
    el.style.setProperty("--cap-h", h + "px");
    el.style.setProperty("--ang", ang + "deg");
    el.style.height = h + "px";
    el.style.width = (len + h) + "px";
    el.style.left = (x1 - h / 2) + "px";
    el.style.top = (y1 - h / 2) + "px";
    el.style.transformOrigin = (h / 2) + "px " + (h / 2) + "px";
    el.style.transform = "rotate(" + ang + "deg)";
  }

  function sameCells(path, cells) {
    if (path.length !== cells.length) return false;
    const fwd = cells.every((c, i) => c[0] === path[i].r && c[1] === path[i].c);
    if (fwd) return true;
    return cells.every((c, i) => c[0] === path[path.length - 1 - i].r && c[1] === path[path.length - 1 - i].c);
  }

  function finishSelection() {
    const path = G.path;
    if (path.length < 2) { clearActive(); return; }
    const match = G.placements.find((p) => !G.found.has(p.word) && sameCells(path, p.cells));
    if (match) {
      markFound(match);
    } else {
      const cap = $(".capsule.active");
      if (cap) {
        cap.style.transition = "opacity .25s";
        cap.style.opacity = "0";
        setTimeout(() => cap.remove(), 250);
      }
      G.cells.flat().forEach((el) => el.classList.remove("on"));
      G.path = [];
    }
  }

  function colorVar(i) {
    return HLC[i % HLC.length];
  }

  function markFound(p) {
    G.found.add(p.word);
    const ci = G.colorIdx++;
    G.foundColors[p.word] = ci;
    const col = colorVar(ci);
    const cap = $(".capsule.active");
    if (cap) {
      cap.classList.remove("active");
      cap.classList.add("found", "draw");
      cap.style.setProperty("--cap-color", col);
      cap.style.background = col;
      cap.dataset.a = p.cells[0].join(",");
      cap.dataset.b = p.cells[p.cells.length - 1].join(",");
      setTimeout(() => cap.classList.remove("draw"), 380);
      G.capsules.push(cap);
    }
    p.cells.forEach((rc, i) => {
      const el = G.cells[rc[0]][rc[1]];
      el.classList.remove("on");
      el.classList.add("found", "pop");
      el.style.animationDelay = (i * 0.04) + "s";
      setTimeout(() => el.classList.remove("pop"), 460 + i * 40);
    });
    const chip = $('.chip[data-word="' + p.word + '"]');
    if (chip) {
      chip.classList.add("done", "just");
      chip.style.setProperty("--chip-color", col);
      chip.style.background = col;
      setTimeout(() => chip.classList.remove("just"), 460);
    }
    G.score += 100;
    if (G.found.size === 1) void igronity.unlock("word-search.first-word");
    save(false);
    updateStats();
    updateCoins(false);
    G.path = [];
    sfxPop();
    if (G.found.size === G.level.words.length) setTimeout(winLevel, 520);
  }

  function fmt(s) {
    const m = Math.floor(s / 60);
    const ss = s % 60;
    return m + ":" + String(ss).padStart(2, "0");
  }

  function elapsedSeconds() {
    if (!G) return 0;
    const ms = G.timer ? Date.now() - G.startedAt : G.elapsedMs;
    return Math.floor(ms / 1000);
  }

  function startTimer() {
    if (!G || G.timer) return;
    G.startedAt = Date.now() - G.elapsedMs;
    G.timer = setInterval(tick, 1000);
    tick();
  }

  function stopTimer() {
    if (!G || !G.timer) return;
    G.elapsedMs = Date.now() - G.startedAt;
    clearInterval(G.timer);
    G.timer = null;
    tick();
  }

  function tick() {
    setText("#timer", fmt(elapsedSeconds()));
  }

  function updateStats(silent) {
    setText("#timer", fmt(elapsedSeconds()));
    setText("#foundCount", G.found.size + "/" + G.level.words.length);
    const sc = $("#score");
    if (sc) {
      sc.textContent = G.score;
      if (!silent) { sc.classList.remove("flash"); void sc.offsetWidth; sc.classList.add("flash"); }
    }
  }

  function updateCoins(flash) {
    $$(".coins b").forEach((b) => (b.textContent = store.coins));
    if (flash) {
      $$("#gameCoins b").forEach((b) => {
        b.classList.remove("flash");
        void b.offsetWidth;
        b.classList.add("flash");
      });
    }
  }

  function useHint(free) {
    if (!G) return;
    const btn = $("#hintBtn");
    if (!free && store.coins < HINT_COST) {
      btn && btn.classList.remove("broke");
      if (btn) { void btn.offsetWidth; btn.classList.add("broke"); }
      toast(t("noCoins"));
      return;
    }
    const remaining = G.placements.filter((p) => !G.found.has(p.word));
    if (!remaining.length) return;
    if (!free) {
      store.coins -= HINT_COST;
      save(false);
      updateCoins(true);
    }
    G.hintsUsed += 1;
    revealRandomWord(true);
  }

  function revealRandomWord(showToast) {
    if (!G) return;
    const remaining = G.placements.filter((p) => !G.found.has(p.word));
    if (!remaining.length) return;
    revealWord(remaining[rint(remaining.length)], showToast !== false);
  }

  function revealWord(p, showToast) {
    clearActive();
    const cap = document.createElement("div");
    cap.className = "capsule active";
    $("#capLayer").appendChild(cap);
    placeCapsule(cap, { el: G.cells[p.cells[0][0]][p.cells[0][1]] },
                      { el: G.cells[p.cells[p.cells.length - 1][0]][p.cells[p.cells.length - 1][1]] });
    markFound(p);
    if (showToast) toast(t("freeHint"));
  }

  function starThresholds(level) {
    const base = 25 + level.size * 5 + level.words.length * 8;
    return { three: base, two: Math.round(base * 1.8) };
  }

  function calcStars(secs, level) {
    const th = starThresholds(level);
    return secs <= th.three ? 3 : secs <= th.two ? 2 : 1;
  }

  function winLevel() {
    if (!G) return;
    stopTimer();
    gameplayStop();
    const secs = elapsedSeconds();
    const stars = calcStars(secs, G.level);
    const isDaily = G.meta.mode === "daily";
    const dailyEntry = isDaily ? store.daily[G.meta.dailyKey] : null;
    const reward = isDaily && dailyEntry ? 0 : (LEVEL_REWARDS[stars] || 10);

    store.coins += reward;
    store.totalScore += G.score;
    if (isDaily) {
      store.daily[G.meta.dailyKey] = bestDaily(dailyEntry, { stars, score: G.score, time: secs });
    } else {
      const progress = campaignFor(G.meta.lang);
      progress.stars[G.meta.idx] = Math.max(progress.stars[G.meta.idx] || 0, stars);
      progress.completed = Math.max(progress.completed, G.meta.idx + 1);
      progress.current = Math.min(G.meta.idx + 1, levelCountForLang(G.meta.lang) - 1);
    }
    save(true);
    submitLeaderboards();
    reportIgronityCompletion(secs, stars, isDaily);

    setText("#winTime", fmt(secs));
    setText("#winScore", G.score);
    setText("#coinRewardVal", "+" + reward);
    setText("#winSubtitle", isDaily ? t("winDaily") : t("winLevel"));
    paintStars($("#winStars"), stars, true);
    updateCoins();
    spawnConfetti();
    show("win");
    sfxWin();
  }

  function reportIgronityCompletion(seconds, stars, isDaily) {
    const levelNumber = isDaily ? 0 : G.meta.idx + 1;
    const metrics = {
      wordsFound: G.found.size,
      stars,
      seconds,
      level: levelNumber,
      hintsUsed: G.hintsUsed,
      levelScore: G.score,
      mode: isDaily ? "daily" : "campaign",
      language: normalizeLang(G.meta.lang),
    };

    void igronity.complete({ score: store.totalScore, leaderboard: "all-time", metrics });
    void igronity.submitScore(store.totalScore, "all-time");

    const codes = new Set([isDaily ? "word-search.daily" : "word-search.first-level"]);
    const completedLevels = completedTotal(store);
    const earnedStars = totalCampaignStars(store);
    const dailyWins = Object.keys(store.daily).length;

    if (stars === 3) codes.add("word-search.three-stars");
    if (G.hintsUsed === 0) codes.add("word-search.no-hints");
    if (seconds <= 30) codes.add("word-search.speed-30");
    if (!isDaily && levelNumber >= 10) codes.add("word-search.level-10");
    if (campaignFor("ru").completed > 0 && campaignFor("en").completed > 0) codes.add("word-search.bilingual");

    [[5, "word-search.level-5"], [25, "word-search.level-25"], [50, "word-search.level-50"], [100, "word-search.level-100"]]
      .forEach(([target, code]) => { if (completedLevels >= target) codes.add(code); });
    [[15, "word-search.stars-15"], [50, "word-search.stars-50"], [100, "word-search.stars-100"]]
      .forEach(([target, code]) => { if (earnedStars >= target) codes.add(code); });
    [[5_000, "word-search.score-5000"], [25_000, "word-search.score-25000"], [100_000, "word-search.score-100000"]]
      .forEach(([target, code]) => { if (store.totalScore >= target) codes.add(code); });
    [[3, "word-search.daily-3"], [7, "word-search.daily-7"]]
      .forEach(([target, code]) => { if (dailyWins >= target) codes.add(code); });

    codes.forEach((code) => { void igronity.unlock(code); });
  }

  function bestDaily(oldEntry, nextEntry) {
    if (!oldEntry) return nextEntry;
    return {
      stars: Math.max(oldEntry.stars || 0, nextEntry.stars),
      score: Math.max(oldEntry.score || 0, nextEntry.score),
      time: oldEntry.time ? Math.min(oldEntry.time, nextEntry.time) : nextEntry.time,
    };
  }

  async function submitLeaderboards() {
    const ysdk = platform.ysdk;
    if (!ysdk || !ysdk.leaderboards || !ysdk.leaderboards.setScore) return;
    try {
      const ok = !ysdk.isAvailableMethod || await ysdk.isAvailableMethod("leaderboards.setScore");
      if (!ok) return;
      await ysdk.leaderboards.setScore(LEADERBOARD_TOTAL, Math.max(0, store.totalScore));
    } catch (e) {}
  }

  function spawnConfetti() {
    const box = $("#confetti");
    if (!box) return;
    box.innerHTML = "";
    const cols = ["--hl-0","--hl-1","--hl-2","--hl-3","--hl-4","--hl-5","--honey"];
    for (let i = 0; i < 70; i++) {
      const piece = document.createElement("i");
      piece.style.left = Math.random() * 100 + "%";
      piece.style.background = "var(" + cols[rint(cols.length)] + ")";
      piece.style.animationDuration = (2.4 + Math.random() * 2) + "s";
      piece.style.animationDelay = (Math.random() * 0.6) + "s";
      piece.style.width = (6 + Math.random() * 7) + "px";
      piece.style.height = (10 + Math.random() * 8) + "px";
      piece.style.transform = "rotate(" + rint(360) + "deg)";
      box.appendChild(piece);
    }
    setTimeout(() => (box.innerHTML = ""), 5200);
  }

  function renderHome() {
    const progress = campaignFor();
    const idx = Math.min(progress.current, LEVELS.length - 1);
    const lvl = LEVELS[idx];
    setText("#homeLevelNum", idx + 1);
    setText("#homeLevelTheme", lvl.theme);
    setText("#homeDifficulty", difficultyText(lvl));
    const key = activeDailyKey();
    setText("#dailyTitle", t("dailyTitle"));
    setText("#dailyStatus", store.daily[key] ? t("dailyDone") : t("dailyFresh"));
    updateCoins();
  }

  function setLanguage(lang) {
    platform.lang = normalizeLang(lang);
    store.lang = platform.lang;
    applyI18n();
    renderThemeOptions();
    renderHome();
    renderShop();
    if ($("#leaderboard") && $("#leaderboard").classList.contains("active")) renderLeaderboard(false);
    save(false);
  }

  function leaderboardId() {
    return LEADERBOARD_TOTAL;
  }

  function openLeaderboard() {
    updateCoins();
    show("leaderboard");
    renderLeaderboard(true);
  }

  function renderLeaderboardTabs() {
    return;
  }

  function localLeaderboardEntry() {
    const score = store.totalScore;
    return score > 0 ? [{ rank: "-", name: t("leaderboardPlayer"), score, you: true }] : [];
  }

  function cacheLeaderboard(mode, entries) {
    leaderboardCache[mode] = { at: Date.now(), entries };
  }

  function cachedLeaderboard(mode) {
    const cached = leaderboardCache[mode];
    if (!cached || Date.now() - cached.at > LEADERBOARD_CACHE_MS) return null;
    return cached.entries;
  }

  function normalizeLeaderboardEntries(entries) {
    return (Array.isArray(entries) ? entries : []).map((entry, index) => {
      const player = entry.player || {};
      return {
        rank: Number.isFinite(+entry.rank) ? +entry.rank : index + 1,
        name: player.publicName || player.uniqueID || player.id || t("leaderboardPlayer"),
        score: Number.isFinite(+entry.score) ? +entry.score : 0,
        you: !!entry.userRank || !!entry.isUser || !!entry.isPlayer,
      };
    });
  }

  function paintLeaderboardEntries(entries) {
    const list = $("#leaderboardList");
    if (!list) return;
    list.innerHTML = "";
    entries.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "leaderboard-row" + (entry.you ? " you" : "");
      row.innerHTML =
        '<span class="leaderboard-rank">' + escapeHTML(entry.rank) + '</span>' +
        '<span class="leaderboard-name">' + escapeHTML(entry.name) + '</span>' +
        '<span class="leaderboard-score">' + escapeHTML(entry.score) + '</span>';
      list.appendChild(row);
    });
  }

  async function renderLeaderboard(fetchRemote) {
    if (fetchRemote === undefined) fetchRemote = true;
    renderLeaderboardTabs();
    const status = $("#leaderboardStatus");
    const list = $("#leaderboardList");
    if (list) list.innerHTML = "";
    const mode = leaderboardMode;
    const cached = cachedLeaderboard(mode);
    if (cached) {
      if (status) status.textContent = cached.length ? "" : t("leaderboardEmpty");
      paintLeaderboardEntries(cached);
      return;
    }

    if (!fetchRemote || leaderboardPending[mode]) {
      const local = localLeaderboardEntry(mode);
      if (status) status.textContent = local.length ? t("leaderboardUnavailable") : t("leaderboardEmpty");
      paintLeaderboardEntries(local);
      return;
    }

    if (status) status.textContent = t("leaderboardLoading");

    const boards = platform.ysdk && platform.ysdk.leaderboards;
    if (!boards || !boards.getEntries) {
      const local = localLeaderboardEntry(mode);
      if (status) status.textContent = local.length ? t("leaderboardUnavailable") : t("leaderboardEmpty");
      paintLeaderboardEntries(local);
      return;
    }

    leaderboardPending[mode] = true;
    try {
      const data = await boards.getEntries(leaderboardId(mode), {
        quantityTop: 10,
        includeUser: true,
        quantityAround: 3,
      });
      const entries = normalizeLeaderboardEntries(data && data.entries);
      cacheLeaderboard(mode, entries);
      if (mode !== leaderboardMode) return;
      if (status) status.textContent = entries.length ? "" : t("leaderboardEmpty");
      paintLeaderboardEntries(entries);
    } catch (e) {
      const local = localLeaderboardEntry(mode);
      cacheLeaderboard(mode, local);
      if (status) status.textContent = local.length ? t("leaderboardUnavailable") : t("leaderboardEmpty");
      paintLeaderboardEntries(local);
    } finally {
      leaderboardPending[mode] = false;
    }
  }

  function toast(msg) {
    let node = $("#toast");
    if (!node) {
      node = document.createElement("div");
      node.id = "toast";
      node.className = "toast";
      ($(".app") || document.body).appendChild(node);
    }
    node.textContent = msg;
    node.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => node.classList.remove("show"), 1500);
  }

  function audio() {
    if (!AC) {
      try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    }
    if (AC && AC.state === "suspended") AC.resume();
    return AC;
  }

  function blip(freq, dur, type, vol) {
    const ac = audio();
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    g.gain.value = vol || 0.05;
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.stop(ac.currentTime + dur);
  }

  function sfxPop() {
    blip(660, 0.12, "triangle", 0.06);
    setTimeout(() => blip(880, 0.12, "triangle", 0.05), 70);
  }

  function sfxBlip() {
    blip(520, 0.1, "sine", 0.05);
  }

  function sfxWin() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, "triangle", 0.06), i * 130));
  }

  function pauseGame() {
    if (!G) return;
    stopTimer();
    gameplayStop();
  }

  function resumeGame() {
    if (!G || !$("#game") || !$("#game").classList.contains("active") || platform.adOpen) return;
    startTimer();
    gameplayStart();
  }

  function showRewardedHint() {
    const ysdk = platform.ysdk;
    if (!ysdk || !ysdk.adv || !ysdk.adv.showRewardedVideo) {
      toast(t("noAd"));
      return;
    }
    let rewarded = false;
    ysdk.adv.showRewardedVideo({
      callbacks: {
        onOpen: () => { platform.adOpen = true; pauseGame(); },
        onRewarded: () => { rewarded = true; },
        onClose: () => {
          platform.adOpen = false;
          if (rewarded) {
            G.hintsUsed += 1;
            revealRandomWord();
          }
          resumeGame();
        },
        onError: () => {
          platform.adOpen = false;
          toast(t("noAd"));
          resumeGame();
        },
      },
    });
  }

  function maybeShowFullscreen(next) {
    const ysdk = platform.ysdk;
    if (!ysdk || !ysdk.adv || !ysdk.adv.showFullscreenAdv) {
      next();
      return;
    }
    ysdk.adv.showFullscreenAdv({
      callbacks: {
        onOpen: () => { platform.adOpen = true; pauseGame(); },
        onClose: () => { platform.adOpen = false; next(); },
        onError: () => { platform.adOpen = false; next(); },
      },
    });
  }

  async function showStickyBanner() {
    const adv = platform.ysdk && platform.ysdk.adv;
    if (!adv || !adv.getBannerAdvStatus || !adv.showBannerAdv) return;
    try {
      const status = await adv.getBannerAdvStatus();
      if (!status.stickyAdvIsShowing && !status.reason) await adv.showBannerAdv();
    } catch (e) {}
  }

  async function initPayments() {
    const ysdk = platform.ysdk;
    if (!ysdk) return;
    try {
      platform.payments = ysdk.getPayments ? await ysdk.getPayments() : ysdk.payments;
      await refreshCatalog();
      await processPendingPurchases();
    } catch (e) {
      platform.payments = null;
      platform.catalog = [];
    }
  }

  async function refreshCatalog() {
    if (!platform.payments || !platform.payments.getCatalog) return;
    try {
      platform.catalog = await platform.payments.getCatalog();
    } catch (e) {
      platform.catalog = [];
    }
  }

  function productInfo(id) {
    return SHOP_PRODUCTS[id] || null;
  }

  async function processPendingPurchases() {
    const payments = platform.payments;
    if (!payments || !payments.getPurchases || !payments.consumePurchase) return;
    try {
      const purchases = await payments.getPurchases();
      if (!Array.isArray(purchases)) return;
      for (const purchase of purchases) {
        await grantPurchase(purchase, true);
      }
    } catch (e) {}
  }

  async function grantPurchase(purchase, silent) {
    const productID = purchase && (purchase.productID || purchase.productId || purchase.id);
    const info = productInfo(productID);
    if (!info || !purchase.purchaseToken) return false;
    if (store.processedPurchases[purchase.purchaseToken]) {
      try { await platform.payments.consumePurchase(purchase.purchaseToken); } catch (e) {}
      return false;
    }
    store.processedPurchases[purchase.purchaseToken] = productID;
    store.coins += info.coins;
    saveLocal();
    await saveCloud(true);
    try { await platform.payments.consumePurchase(purchase.purchaseToken); } catch (e) {}
    updateCoins(true);
    renderShop();
    if (!silent) toast(t("purchaseReady"));
    return true;
  }

  function catalogProduct(id) {
    return platform.catalog.find((item) => item.id === id);
  }

  function fallbackProducts() {
    return Object.keys(SHOP_PRODUCTS).map((id) => ({
      id,
      title: SHOP_PRODUCTS[id].fallbackTitle[platform.lang] || SHOP_PRODUCTS[id].fallbackTitle.ru,
      description: "+" + SHOP_PRODUCTS[id].coins + " " + t("coinWord"),
      price: platform.payments ? "..." : "SDK",
    }));
  }

  function renderShop() {
    const list = $("#shopList");
    if (!list) return;
    const products = Object.keys(SHOP_PRODUCTS).map((id) => catalogProduct(id)).filter(Boolean);
    const viewProducts = products.length ? products : fallbackProducts();
    list.innerHTML = "";
    viewProducts.forEach((product) => {
      const info = productInfo(product.id);
      const title = info.fallbackTitle[platform.lang] || info.fallbackTitle.ru;
      const item = document.createElement("div");
      item.className = "shop-item";
      item.innerHTML =
        '<div class="shop-icon">' + coinSVG() + '</div>' +
        '<div><strong>' + escapeHTML(title) + '</strong>' +
        '<small>+' + info.coins + ' ' + escapeHTML(t("coinWord")) + '</small></div>' +
        '<button class="shop-buy" type="button">' + escapeHTML(product.price || t("buy")) + '</button>';
      const btn = item.querySelector(".shop-buy");
      btn.disabled = !platform.payments;
      btn.addEventListener("click", () => buyProduct(product.id));
      list.appendChild(item);
    });
    if (!platform.payments) {
      const note = document.createElement("div");
      note.className = "shop-note";
      note.textContent = t("shopUnavailable");
      list.appendChild(note);
    }
  }

  async function buyProduct(productId) {
    const payments = platform.payments;
    if (!payments || !payments.purchase) {
      toast(t("shopUnavailable"));
      return;
    }
    try {
      platform.adOpen = true;
      pauseGame();
      const purchase = await payments.purchase({ id: productId, developerPayload: "coins:" + productId });
      await grantPurchase(purchase, false);
    } catch (e) {
      toast(t("purchaseFailed"));
    } finally {
      platform.adOpen = false;
      resumeGame();
    }
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function wireBoard() {
    const board = $("#board");
    if (!board) return;
    board.addEventListener("pointerdown", (e) => {
      if (!G) return;
      const cell = cellFromPoint(e.clientX, e.clientY);
      if (!cell) return;
      e.preventDefault();
      G.selecting = true;
      G.startCell = cell;
      board.setPointerCapture(e.pointerId);
      setActive([cell]);
    });
    board.addEventListener("pointermove", (e) => {
      if (!G || !G.selecting) return;
      const cell = cellFromPoint(e.clientX, e.clientY);
      if (!cell) return;
      const p = lineCells(G.startCell, cell);
      if (p) setActive(p);
    });
    const end = () => {
      if (!G || !G.selecting) return;
      G.selecting = false;
      finishSelection();
    };
    board.addEventListener("pointerup", end);
    board.addEventListener("pointercancel", end);
  }

  function repositionAll() {
    if (!G) return;
    updateBoardMetrics();
    G.capsules.forEach((cap) => {
      const a = cap.dataset.a.split(",").map(Number), b = cap.dataset.b.split(",").map(Number);
      placeCapsule(cap, { el: G.cells[a[0]][a[1]] }, { el: G.cells[b[0]][b[1]] });
    });
  }

  function setText(selector, value) {
    const el = $(selector);
    if (el) el.textContent = value;
  }

  function wireUi() {
    $$("#langSwitch button").forEach((btn) => btn.addEventListener("click", () => setLanguage(btn.dataset.lang)));
    $("#playBtn") && $("#playBtn").addEventListener("click", () => { audio(); startLevel(campaignFor().current); });
    $("#dailyBtn") && $("#dailyBtn").addEventListener("click", () => { audio(); startDaily(); });
    $("#shopBtn") && $("#shopBtn").addEventListener("click", () => { renderShop(); show("shop"); });
    $("#shopBackBtn") && $("#shopBackBtn").addEventListener("click", () => { renderHome(); show("home"); });
    $("#leaderboardBtn") && $("#leaderboardBtn").addEventListener("click", () => openLeaderboard());
    $("#leaderboardBackBtn") && $("#leaderboardBackBtn").addEventListener("click", () => { renderHome(); show("home"); });
    $("#backBtn") && $("#backBtn").addEventListener("click", () => {
      pauseGame();
      renderHome();
      show("home");
    });
    $("#hintBtn") && $("#hintBtn").addEventListener("click", () => useHint(false));
    $("#rewardBtn") && $("#rewardBtn").addEventListener("click", showRewardedHint);
    $("#nextBtn") && $("#nextBtn").addEventListener("click", () => {
      if (G && G.meta.mode === "daily") {
        renderHome();
        show("home");
      } else {
        const btn = $("#nextBtn");
        if (btn && btn.disabled) return;
        if (btn) btn.disabled = true;
        maybeShowFullscreen(() => {
          if (btn) btn.disabled = false;
          startLevel(campaignFor().current);
        });
      }
    });
    $("#menuBtn") && $("#menuBtn").addEventListener("click", () => {
      renderHome();
      show("home");
    });
  }

  async function boot() {
    platform.lang = normalizeLang(new URLSearchParams(location.search).get("lang") || navigator.language);
    store = loadLocal();
    if (store.lang) platform.lang = store.lang;
    await initYandex();
    void igronity.connect({
      onPause: pauseGame,
      onResume: resumeGame,
      onExitRequest: () => {
        save(true);
        pauseGame();
      },
    });
    applyI18n();
    renderThemeOptions();
    $$(".coins").forEach((c) => {
      if (!c.querySelector(".coin")) c.insertAdjacentHTML("afterbegin", coinSVG());
    });
    const hintCoin = $("#hintCoin");
    if (hintCoin) hintCoin.innerHTML = coinSVG();
    const rewardIcon = $("#coinRewardIcon");
    if (rewardIcon) rewardIcon.innerHTML = coinSVG();
    const rewardBtn = $("#rewardBtn");
    if (rewardBtn && !platform.ysdk) rewardBtn.hidden = true;
    wireBoard();
    wireUi();
    renderHome();
    const board = $("#board");
    if (board && window.ResizeObserver) new ResizeObserver(repositionAll).observe(board);
    show("home");
    markReady();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
