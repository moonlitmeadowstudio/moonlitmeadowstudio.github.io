# ШТАММ — сборка для CrazyGames (landscape, мобайл + десктоп)

Порт яндексовой версии под **CrazyGames SDK v3**. Игровой код (`index.html`) общий,
вся разница вынесена в `platform.js`. Вне платформы (двойной клик / локальный сервер)
SDK тихо падает в локальный режим (`localStorage`), игра работает.

## Что отличается от Яндекс-сборки
- **SDK:** подключён `https://sdk.crazygames.com/crazygames-sdk-v3.js` (внешний, бандлить нельзя).
- **Сохранение:** `CrazyGames.SDK.data` (синхронизируется в аккаунт игрока) + зеркало в `localStorage`.
- **Реклама:** `SDK.ad.requestAd('midgame')` между уровнями и `requestAd('rewarded')` за награду
  (+15 🧬 в магазине/банке, доп. реролл в драфте).
- **Покупки (IAP) отключены.** У CrazyGames нет публичного платёжного API — платный «Банк ДНК»
  и кнопка «Пополнить ДНК» скрыты. ДНК добывается прохождением + rewarded-видео.
- **Лидерборды скрыты.** У CrazyGames нет встроенного сервиса — кнопка рейтинга 🏆 и
  «⚡ Вызов дня» убраны. Ежедневная награда 🎁 (логин-стрик) оставлена — это ретеншн, не лидерборд.
- **Язык по умолчанию — английский** (аудитория CrazyGames англоязычная); RU включается
  автоматически для ru-браузеров и вручную переключателем.

Гейтинг управляется флагами `Platform.paymentsAvailable` / `Platform.leaderboardAvailable`
(оба `false`) — функция `applyPlatformCaps()` в `index.html` прячет соответствующий UI.

## Публикация
1. Заархивируй **содержимое папки `build_crazygames/`** так, чтобы `index.html` был в корне zip
   (готовый архив: `../shtamm_crazygames.zip`).
2. CrazyGames Developer Portal → *Submit a game* → загрузить zip.
3. **Orientation:** Landscape.
4. **Платформы:** Desktop + Mobile.
5. **Языки:** English (основной) + Russian.
6. Жанр: Strategy / .io-подобные. Пройти автоматический + ручной QA-ревью.

## Требования CrazyGames, которые уже соблюдены
- Один `index.html` в корне, без сборщика, без внешних запросов кроме их SDK.
- Самохост шрифтов (`fonts/`), нет своей рекламы/аналитики.
- Корректный ресайз, landscape, работа в iframe.
- `SDK.init()` вызывается первым; `sdkGameLoadingStart/Stop` обрамляют загрузку;
  `gameplayStart/Stop` помечают активный геймплей; пауза симуляции на время рекламы.
- **Сохранение прогресса — через Data-модуль** (`SDK.data.getItem/setItem`): облачная
  синхронизация для залогиненных, перенос гостевого прогресса в аккаунт при входе.
- **Mute через SDK** — слушаем `SDK.game.settings.muteAudio` (`addSettingsChangeListener`)
  и глушим звук игры, когда игрок выключает его в плеере CrazyGames.

В форме сабмита: «Saves progress via Data module» — **Yes**; «Supports CrazyGames muting» — **Yes**.

## Локальная проверка
```
npx http-server build_crazygames -p 8124 -c-1
```
Открой `http://localhost:8124`. Вне iframe CrazyGames SDK печатает свои debug-логи и
падает в локальный режим — это нормально (реклама в локали недоступна, прогресс на `localStorage`).
