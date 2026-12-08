/* ============================================================================
   LUCKY DROP — звук (готовые SFX из sfx/*.mp3 через WebAudio).
   Файлы префетчатся сразу, декодируются как только появится AudioContext
   (создаётся по первому жесту — политика автоплея). Воспроизведение через
   BufferSource → перекрытие звуков без задержек, питч/громкость по событию.
   Игра обращается только к window.Sound.*.
   ============================================================================ */
(() => {
  'use strict';

  let ctx = null;
  let enabled = true;

  // Событие → файл. Часть файлов переиспользуется для близких событий.
  const SFX = {
    drop:    'sfx/tick.mp3',    // бросок шара (мягкий деревянный тик)
    peg:     'sfx/tick.mp3',    // отскок от пега (тот же тик, тише + рандом питч)
    merge:   'sfx/pop.mp3',     // слияние (новый сочный «поп»)
    smash:   'sfx/merge.mp3',   // удар молотком (прежний «поп», ниже тоном)
    big:     'sfx/pop.mp3',     // крупное слияние (тот же новый «поп», ниже/громче)
    bomb:    'sfx/bomb.mp3',    // бомба / удар молотком (мультяшный «пуф»)
    levelup: 'sfx/reward.mp3',  // новый уровень (праздничный динь)
    coin:    'sfx/reward.mp3',  // награда/монеты
    click:   'sfx/click.mp3',   // клик по кнопке UI
  };

  const urls = [...new Set(Object.values(SFX))];
  const raw = {};       // url -> ArrayBuffer (до создания контекста)
  const buffers = {};   // url -> AudioBuffer (после декода)

  // Префетч файлов сразу (fetch не требует AudioContext).
  urls.forEach((u) => {
    fetch(u).then((r) => r.arrayBuffer()).then((b) => { raw[u] = b; tryDecode(u); }).catch(() => {});
  });

  function tryDecode(u) {
    if (!ctx || buffers[u] || !raw[u]) return;
    const data = raw[u]; raw[u] = null;
    try { ctx.decodeAudioData(data.slice(0), (buf) => { buffers[u] = buf; }, () => {}); } catch (e) {}
  }

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) { ctx = null; }
    if (ctx) urls.forEach(tryDecode);   // декодируем всё, что уже скачалось
    return ctx;
  }

  // Разблокировка аудио по жесту (политика автоплея, особенно в кросс-доменном iframe
  // Яндекс.Игр и на iOS): создаём/возобновляем контекст и проигрываем «тихий буфер».
  function unlockAudio() {
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    try {
      const b = c.createBuffer(1, 1, 22050);
      const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
    } catch (e) {}
  }
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach((ev) =>
    window.addEventListener(ev, unlockAudio, { passive: true }));
  // Возврат вкладки/после рекламы — будим контекст заново.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (e) {} } });
  // Пробуем создать контекст СРАЗУ — тогда сэмплы декодируются заранее (до жеста),
  // и по первому касанию остаётся только resume(). Если браузер не даёт — упадёт в lazy.
  try { ensure(); } catch (e) {}

  function playBuf(u, vol, rate) {
    const c = ensure(); if (!c) return;
    const buf = buffers[u]; if (!buf) return;   // ещё не декодировался — тихо пропускаем
    try {
      if (c.state === 'suspended') c.resume();
      const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate || 1;
      const g = c.createGain(); g.gain.value = vol == null ? 1 : vol;
      s.connect(g); g.connect(c.destination); s.start();
    } catch (e) {}
  }

  const Sound = {
    setEnabled(v) { enabled = !!v; },
    get enabled() { return enabled; },
    unlock() { unlockAudio(); },
    // Диагностика (для dev-оверлея): состояние контекста и сколько сэмплов декодировано.
    diag() {
      let loaded = 0; for (const u of urls) if (buffers[u]) loaded++;
      return { ctx: ctx ? ctx.state : 'none', sfx: loaded + '/' + urls.length, on: enabled };
    },

    // type: 'merge'/'big' (питч растёт с combo n), 'levelup', 'bomb', 'coin', 'click', 'drop'.
    play(type, n) {
      if (!enabled) return;
      const k = Math.min(Math.max((n || 1) - 1, 0), 8);   // комбо-ступень 0..8
      if (type === 'merge')        playBuf(SFX.merge, 0.55, 1 + k * 0.035);
      else if (type === 'peg')     playBuf(SFX.peg, 0.16, 0.9 + Math.random() * 0.22);
      else if (type === 'smash')   playBuf(SFX.smash, 0.62, 0.82);
      else if (type === 'big')     playBuf(SFX.big, 0.72, 0.9 + k * 0.03);
      else if (type === 'bomb')    playBuf(SFX.bomb, 0.75, 1);
      else if (type === 'levelup') playBuf(SFX.levelup, 0.8, 1);
      else if (type === 'coin')    playBuf(SFX.coin, 0.6, 1.06);
      else if (type === 'click')   playBuf(SFX.click, 0.5, 1);
      else                         playBuf(SFX.drop, 0.5, 1);   // 'drop' / 'pop'
    },
  };

  window.Sound = Sound;

  // ---- Фоновая музыка: реальные лупы (HTMLAudio-стриминг — длинные треки не грузим
  // целиком в память). Два контекста: меню и игра, с мягким кроссфейдом. ----
  const Music = {
    enabled: false,
    _want: 'menu',                 // 'menu' | 'game'
    _els: {},                      // src -> HTMLAudioElement
    _gi: -1,                       // индекс текущего игрового трека (чередуются по партиям)
    MENU: 'sfx/music-menu.mp3',
    GAME: ['sfx/music-game.mp3', 'sfx/music-game2.mp3'],
    VOL: { menu: 0.22, game: 0.20 },   // тише, чтобы не перебивать SFX
    _el(src) {
      if (this._els[src]) return this._els[src];
      const a = new Audio(src);
      a.loop = true; a.preload = 'auto'; a.volume = 0;
      this._els[src] = a; return a;
    },
    _targetSrc() {
      if (this._want === 'game') { if (this._gi < 0) this._gi = 0; return this.GAME[this._gi]; }
      return this.MENU;
    },
    setEnabled(v) {
      v = !!v;
      if (v === this.enabled) return;
      this.enabled = v;
      if (v) this._apply(); else this._stopAll();
    },
    // Диагностика музыки: загрузился ли файл и играет ли элемент.
    diag() {
      const a = this._els[this._targetSrc()];
      if (!a) return { mus: 'no-el', on: this.enabled };
      return { mus: a.paused ? 'paused' : 'playing', net: a.networkState, rdy: a.readyState, err: a.error ? a.error.code : 0, on: this.enabled };
    },
    // Экран → трек ('game' в партии, иначе 'menu'). Каждый новый вход в игру берёт
    // следующий игровой трек (чередование). Вызывается из игры.
    setScreen(screen) {
      const want = screen === 'game' ? 'game' : 'menu';
      if (want === this._want) return;
      if (want === 'game') this._gi = (this._gi + 1) % this.GAME.length;
      this._want = want;
      if (this.enabled) this._apply();
    },
    // (пере)запуск нужного трека — вызываем и по первому жесту (автоплей).
    kick() { if (this.enabled) this._apply(); },
    _apply() {
      const tgt = this._targetSrc();
      const vol = this.VOL[this._want] || 0.2;
      for (const src of [this.MENU, ...this.GAME]) {
        const a = this._el(src);
        if (src === tgt) {
          const p = a.play(); if (p && p.catch) p.catch(() => {});   // до жеста play() отклоняется — ок
          this._fade(a, vol);
        } else {
          this._fade(a, 0, () => { try { a.pause(); } catch (e) {} });
        }
      }
    },
    _stopAll() {
      for (const src in this._els) {
        const a = this._els[src];
        this._fade(a, 0, () => { try { a.pause(); } catch (e) {} });
      }
    },
    _fade(a, to, done) {
      clearInterval(a._fi);
      const from = a.volume, steps = 14; let i = 0;
      a._fi = setInterval(() => {
        i++; a.volume = Math.max(0, Math.min(1, from + (to - from) * (i / steps)));
        if (i >= steps) { clearInterval(a._fi); a._fi = null; if (done) done(); }
      }, 28);
    },
  };

  window.Music = Music;

  // По первому жесту запускаем музыку (HTMLAudio тоже требует жеста для автоплея).
  ['pointerdown', 'touchstart', 'keydown'].forEach((ev) =>
    window.addEventListener(ev, () => { try { Music.kick(); } catch (e) {} }, { passive: true }));
})();
