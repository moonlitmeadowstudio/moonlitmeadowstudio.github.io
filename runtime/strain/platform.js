/* ============================================================================
   ШТАММ — платформенный слой для CrazyGames (CrazyGames SDK v3 + локальный фолбэк)
   ----------------------------------------------------------------------------
   Реализует тот же публичный интерфейс window.Platform.*, что и яндексовая версия,
   поэтому index.html не меняется в части обращений к платформе. Отличия от Яндекса:
     • Сохранение      → CrazyGames SDK.data (синхронизируется в аккаунт игрока),
                          с зеркалом в localStorage для офлайна.
     • Реклама         → SDK.ad.requestAd('midgame' | 'rewarded', callbacks).
     • Покупки (IAP)   → НЕ поддерживаются на CrazyGames для большинства игр →
                          paymentsAvailable=false, платный магазин в игре скрыт.
     • Лидерборды      → у CrazyGames нет встроенного сервиса →
                          leaderboardAvailable=false, экраны рейтинга скрыты.
   Вне CrazyGames (двойной клик / локальный сервер) всё деградирует в localStorage / no-op.
   ============================================================================ */
(() => {
  'use strict';

  const SAVE_KEY = 'shtamm_save_v1';   // ключ и для localStorage, и для облака CrazyGames
  const FLUSH_DELAY = 1200;            // дебаунс облачной записи, мс

  let sdk = null;             // window.CrazyGames.SDK (null вне платформы)
  let igr = null;
  let isCrazy = false;
  let gameplayActive = false;
  let lastSavedJSON = null;
  let flushTimer = null;
  let pauseCbs = [];          // подписчики на паузу во время рекламы
  let muteCbs = [];           // подписчики на mute от плеера CrazyGames
  let platformMuted = false;  // текущее состояние mute, заданное платформой

  // --- утилиты ---
  const localLoad = () => {
    try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; }
    catch (e) { return null; }
  };
  const localSave = (obj) => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) {}
  };
  const firePause = (paused) => { for (const cb of pauseCbs) { try { cb(paused); } catch (e) {} } };
  const fireMute = (muted) => { platformMuted = !!muted; for (const cb of muteCbs) { try { cb(platformMuted); } catch (e) {} } };

  // Облачное чтение/запись через CrazyGames SDK.data (синхронные строковые операции).
  const cloudGet = () => {
    try { const s = sdk && sdk.data && sdk.data.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; }
    catch (e) { return null; }
  };
  const cloudSet = (obj) => {
    try { if (sdk && sdk.data) sdk.data.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) {}
  };

  // --- инициализация SDK ---
  const ready = new Promise((resolve) => {
    if (new URLSearchParams(window.location.search).get('mode') === 'guest') {
      return resolve();
    }
    if (window.IgronitySDK) {
      igr = window.IgronitySDK;
      if (igr.host) {
        igr.host.onPause(() => firePause(true));
        igr.host.onResume(() => firePause(false));
      }
      igr.ready.catch(() => {}).then(resolve, resolve);
      return;
    }
    const CG = (typeof window !== 'undefined') && window.CrazyGames;
    if (!CG || !CG.SDK) { resolve(); return; }   // SDK не подключён → локальный режим
    const s = CG.SDK;
    // ВАЖНО: на CrazyGames SDK v3 init() должен идти первым — любые другие вызовы
    // до его завершения дают ошибку «CrazySDK is not initialized yet».
    Promise.resolve()
      .then(() => (s.init ? s.init() : null))
      .then(() => {
        sdk = s; isCrazy = true; window.cgsdk = s;
        // сигнал «игра начала загрузку» (до его снятия CrazyGames не вставляет рекламу)
        try { s.game && s.game.loadingStart && s.game.loadingStart(); } catch (e) {}
        // mute от плеера CrazyGames: начальное состояние + подписка на изменения настроек
        try {
          if (s.game) {
            if (s.game.settings) fireMute(!!s.game.settings.muteAudio);
            if (s.game.addSettingsChangeListener) {
              s.game.addSettingsChangeListener((settings) => fireMute(!!(settings && settings.muteAudio)));
            }
          }
        } catch (e) {}
      })
      .catch((e) => { console.warn('[Platform] CrazyGames SDK init failed, fallback to local:', e); })
      .then(resolve, resolve);
  });

  // --- публичный API (зеркалит яндексовую версию) ---
  const Platform = {
    ready,
    get isYandex() { return false; },     // совместимость: игра проверяет это поле
    get isCrazyGames() { return isCrazy; },

    // Язык интерфейса: CrazyGames не навязывает язык игре — берём из браузера.
    // I18N.detect() сам приведёт к 'ru' / 'en'.
    get lang() {
      const lang = new URLSearchParams(window.location.search).get('lang');
      if (lang === 'ru' || lang === 'en') return lang;
      try { return (navigator.language || navigator.userLanguage || 'en'); } catch (e) { return 'en'; }
    },

    // Загрузка: облако CrazyGames (если есть) с фолбэком на localStorage.
    load() {
      return ready.then(() => {
        if (igr) return igr.cloud.load(SAVE_KEY).then((cloud) => { if (cloud) localSave(cloud); return cloud || localLoad(); }).catch(localLoad);
        if (sdk) {
          const cloud = cloudGet();
          if (cloud) { localSave(cloud); return cloud; }   // зеркалим в локал для офлайна
        }
        return localLoad();
      });
    },

    // Сохранение: моментально в localStorage, в облако — с дебаунсом.
    save(obj) {
      localSave(obj);
      if (igr) {
        const json = JSON.stringify(obj);
        if (json === lastSavedJSON) return;
        clearTimeout(flushTimer);
        flushTimer = setTimeout(() => { lastSavedJSON = json; igr.cloud.save(obj, SAVE_KEY).catch(() => { lastSavedJSON = null; }); }, FLUSH_DELAY);
        return;
      }
      if (!sdk) return;
      const json = JSON.stringify(obj);
      if (json === lastSavedJSON) return;
      clearTimeout(flushTimer);
      flushTimer = setTimeout(() => { lastSavedJSON = json; cloudSet(obj); }, FLUSH_DELAY);
    },

    // Принудительный сброс отложенной записи (перед уходом со страницы).
    flush(obj) {
      if (obj) localSave(obj);
      if (igr) {
        clearTimeout(flushTimer);
        const data = obj || (lastSavedJSON ? JSON.parse(lastSavedJSON) : null);
        return data ? igr.cloud.save(data, SAVE_KEY).catch(() => undefined) : Promise.resolve();
      }
      if (!sdk) return Promise.resolve();
      clearTimeout(flushTimer);
      const data = obj || (lastSavedJSON ? JSON.parse(lastSavedJSON) : null);
      if (data) { lastSavedJSON = JSON.stringify(data); cloudSet(data); }
      return Promise.resolve();
    },

    // Сигнал «игра загрузилась и готова» — снимает прелоадер CrazyGames.
    gameReady() {
      ready.then(() => {
        if (igr) igr.game.ready().catch(() => {});
        try { sdk && sdk.game && sdk.game.loadingStop && sdk.game.loadingStop(); } catch (e) {}
      });
    },

    // Маркеры активного геймплея — помогают SDK выбирать момент для рекламы.
    gameplayStart() {
      if (gameplayActive) return; gameplayActive = true;
      if (igr) igr.game.gameplayStart().catch(() => {});
      try { sdk && sdk.game && sdk.game.gameplayStart && sdk.game.gameplayStart(); } catch (e) {}
    },
    gameplayStop() {
      if (!gameplayActive) return; gameplayActive = false;
      if (igr) igr.game.gameplayStop().catch(() => {});
      try { sdk && sdk.game && sdk.game.gameplayStop && sdk.game.gameplayStop(); } catch (e) {}
    },

    // Полноэкранная реклама между уровнями. Резолвится ВСЕГДА — даже если SDK не вызвал
    // ни один колбэк (в basic launch / при ограничении частоты): иначе игра «зависает»
    // на переходе уровня. Пауза/mute — только когда ролик реально стартовал (adStarted).
    showInterstitial() {
      return ready.then(() => new Promise((resolve) => {
        if (!sdk || !sdk.ad) { resolve(false); return; }
        let done = false, started = false;
        const finish = (shown) => { if (done) return; done = true; clearTimeout(guard); firePause(false); resolve(!!shown); };
        // если ролик не стартовал за 5 сек — считаем, что рекламы нет, и продолжаем игру
        const guard = setTimeout(() => { if (!started) finish(false); }, 5000);
        try {
          sdk.ad.requestAd('midgame', {
            adStarted: () => { started = true; firePause(true); },
            adFinished: () => finish(true),
            adError: () => finish(false),
          });
        } catch (e) { finish(false); }
      }));
    },

    // Реклама за награду. Резолвится true, только если ролик досмотрен (adFinished).
    // Тоже со страховкой: не стартовал за 5 сек — резолвим без награды (без зависания кнопки).
    showRewarded() {
      return ready.then(() => new Promise((resolve) => {
        if (!sdk || !sdk.ad) { resolve(false); return; }   // вне CrazyGames награду не выдаём
        let done = false, started = false, rewarded = false;
        const finish = () => { if (done) return; done = true; clearTimeout(guard); firePause(false); resolve(rewarded); };
        const guard = setTimeout(() => { if (!started) finish(); }, 5000);
        try {
          sdk.ad.requestAd('rewarded', {
            adStarted: () => { started = true; firePause(true); },
            adFinished: () => { rewarded = true; finish(); },
            adError: () => { rewarded = false; finish(); },
          });
        } catch (e) { finish(); }
      }));
    },

    // Реклама доступна (для показа кнопок rewarded). Покупки/лидерборды — выключены.
    get adsAvailable() { return isCrazy; },
    get paymentsAvailable() { return false; },     // IAP на CrazyGames не используем
    get leaderboardAvailable() { return !!igr; },

    catalog: [],

    // Заглушки покупок/каталога — платный магазин в игре скрыт, но API безопасен.
    getCatalog() { return ready.then(() => null); },
    purchase(id) { return ready.then(() => ({ ok: false, item: { id }, unsupported: true })); },
    reconcilePurchases() { return ready.then(() => ({ dna: 0, entitlements: [] })); },

    // Подписка на паузу во время рекламы: cb(true) при открытии, cb(false) при закрытии.
    onPause(cb) { if (typeof cb === 'function') pauseCbs.push(cb); },

    // Подписка на mute от плеера CrazyGames: cb(true) — заглушить, cb(false) — вернуть звук.
    // Вызывается с текущим состоянием сразу, как только оно известно.
    onMute(cb) { if (typeof cb === 'function') { muteCbs.push(cb); try { cb(platformMuted); } catch (e) {} } },
    get muted() { return platformMuted; },

    // Лидерборды отсутствуют — все вызовы безопасные no-op.
    submitScore(value) { const score = Math.max(0, Math.floor(value || 0)); if (igr) igr.leaderboards.submit(score, 'all-time').catch(() => {}); return score; },
    setBoardScore(board, value) { const score = Math.max(0, Math.floor(value || 0)); if (igr) igr.leaderboards.submit(score, board || 'all-time').catch(() => {}); return score; },
    getLeaderboard(board) { return ready.then(() => igr ? igr.leaderboards.get(board || 'all-time', 20).catch(() => null) : null); },
    complete(score, board) { const value = Math.max(0, Math.floor(score || 0)); if (igr) igr.game.complete({ score: value, leaderboard: board || 'all-time' }).catch(() => {}); return value; },
    requestAuth() { return ready.then(() => false); },
  };

  window.Platform = Platform;
})();
