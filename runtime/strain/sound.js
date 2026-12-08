/* ============================================================================
   ШТАММ — звук (синтез через WebAudio, без ассетов)
   ----------------------------------------------------------------------------
   SFX на события + процедурный фоновый эмбиент. Общая громкость + отдельные
   тумблеры «Звук» (SFX) и «Музыка». AudioContext стартует по первому жесту.
   ============================================================================ */
(() => {
  'use strict';

  let ctx = null, master = null;
  let vol = 0.7;
  let sfxMuted = false;     // тумблер «Звук»
  let musicWanted = false;  // тумблер «Музыка»
  let music = null;         // узлы процедурного эмбиента (legacy, не используется)
  let scene = 'menu';       // 'menu' → трек меню, 'game' → боевой трек
  const MENU_TRACK = 'audio/bioluminescent_fault.mp3';
  const BATTLE_TRACKS = ['audio/abyss_pulse.mp3', 'audio/cell_drift.mp3'];   // плейлист боя — крутятся по очереди
  const THEME_VOL = 0.5;
  let menuEl = null, battleEls = [], battleIdx = 0;   // элементы <audio>
  const SAMPLE_URLS = { click:'audio/ui_click.mp3', capture:'audio/capture.mp3' };
  let samples = {};         // имя → AudioBuffer

  function ensure() {
    if (ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = vol;
      master.connect(ctx.destination);
      loadSfx();
    } catch (e) { ctx = null; }
  }
  function loadSfx() {
    if (!ctx) return;
    for (const name in SAMPLE_URLS) {
      if (samples[name]) continue;
      fetch(SAMPLE_URLS[name]).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(b => { samples[name] = b; }).catch(() => {});
    }
  }
  function playSample(name, g) {
    if (!ctx || !samples[name]) return false;
    const s = ctx.createBufferSource(); s.buffer = samples[name];
    const gn = ctx.createGain(); gn.gain.value = (g == null ? 1 : g);
    s.connect(gn); gn.connect(master); s.start(); return true;
  }

  function tone(freq, t0, dur, type, peak, slideTo, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(t0, dur, peak) {
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.setValueAtTime(peak, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ---- процедурный эмбиент ----
  const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];  // A-минор пентатоника-ish
  function startMusic() {
    ensure(); if (!ctx || music) return;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 3); g.connect(master);
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 520; filt.Q.value = 2; filt.connect(g);
    // пад из трёх детюненных осцилляторов
    const oscs = [110, 164.81, 220].map((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 1 ? 'sine' : 'triangle'; o.frequency.value = f * (1 + (i - 1) * 0.003);
      const og = ctx.createGain(); og.gain.value = 0.5 / (i + 1); o.connect(og); og.connect(filt); o.start(); return o;
    });
    // медленный LFO по частоте фильтра — «дыхание»
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05;
    const lfoG = ctx.createGain(); lfoG.gain.value = 240; lfo.connect(lfoG); lfoG.connect(filt.frequency); lfo.start();
    music = { g, filt, oscs, lfo, lfoG, timer: null };
    scheduleNote();
  }
  function scheduleNote() {
    if (!music) return;
    if (!sfxMuted || true) {  // музыка не зависит от SFX-мьюта
      const t = ctx.currentTime + 0.05;
      if (Math.random() < 0.8) {
        const f = SCALE[(Math.random() * SCALE.length) | 0];
        tone(f, t, 2.2, 'sine', 0.05, null, music.g);
        if (Math.random() < 0.4) tone(f * 1.5, t + 0.4, 1.8, 'sine', 0.03, null, music.g);
      }
    }
    music.timer = setTimeout(scheduleNote, 2600 + Math.random() * 3200);
  }
  function stopMusic() {
    if (!music) return;
    const m = music; music = null;
    try {
      clearTimeout(m.timer);
      m.g.gain.cancelScheduledValues(ctx.currentTime);
      m.g.gain.setValueAtTime(m.g.gain.value, ctx.currentTime);
      m.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
      setTimeout(() => { try { m.oscs.forEach(o => o.stop()); m.lfo.stop(); } catch (e) {} }, 1400);
    } catch (e) {}
  }

  // ---- MP3-треки (обычные <audio>, своя громкость — не зависят от WebAudio-контекста) ----
  const themeTarget = () => Math.max(0, Math.min(1, vol * THEME_VOL));
  function mkEl(url, loop, role) {
    const el = new Audio(url); el.loop = loop; el.preload = 'auto'; el.volume = 0;
    el.setAttribute('data-role', role);
    try { document.body.appendChild(el); } catch (e) {}
    return el;
  }
  function getMenuEl() { if (!menuEl) menuEl = mkEl(MENU_TRACK, true, 'theme-menu'); return menuEl; }
  function getBattleEls() {
    if (!battleEls.length) {
      battleEls = BATTLE_TRACKS.map((u, i) => {
        const el = mkEl(u, false, 'theme-battle-' + i);   // не зацикливаем по одному — крутим плейлист
        el.addEventListener('ended', () => { if (musicWanted && scene === 'game') { battleIdx = (battleIdx + 1) % battleEls.length; playBattle(); } });
        return el;
      });
    }
    return battleEls;
  }
  function fadeEl(el, to, ms) {
    if (!el) return;
    if (el._fade) { clearInterval(el._fade); el._fade = null; }
    const from = el.volume, t0 = performance.now();
    el._fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(el._fade); el._fade = null; if (to <= 0) { try { el.pause(); } catch (e) {} } }
    }, 40);
  }
  function playBattle() {
    const els = getBattleEls();
    els.forEach((el, i) => { if (i !== battleIdx) fadeEl(el, 0, 500); });
    const el = els[battleIdx]; const p = el.play(); if (p && p.catch) p.catch(() => {});
    fadeEl(el, themeTarget(), 900);
  }
  function applyMusic() {
    stopMusic();   // процедурный эмбиент больше не используется
    if (!musicWanted) { fadeEl(menuEl, 0, 500); battleEls.forEach(el => fadeEl(el, 0, 500)); return; }
    if (scene === 'game') { fadeEl(menuEl, 0, 500); playBattle(); }
    else { battleEls.forEach(el => fadeEl(el, 0, 500)); const el = getMenuEl(); const p = el.play(); if (p && p.catch) p.catch(() => {}); fadeEl(el, themeTarget(), 900); }
  }

  const Sound = {
    init() { ensure(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.value = vol; const all = [menuEl, ...battleEls]; for (const el of all) { if (el && !el._fade && !el.paused) el.volume = themeTarget(); } },
    setMuted(m) { sfxMuted = !!m; },                 // «Звук» (SFX)
    setMusic(on) { musicWanted = !!on; applyMusic(); },
    setScene(s) { const n = (s === 'game') ? 'game' : 'menu'; if (n === scene) return; scene = n; if (musicWanted) applyMusic(); },
    get volume() { return vol; },
    get muted() { return sfxMuted; },
    get music() { return musicWanted; },

    play(name) {
      if (sfxMuted) return;
      ensure(); if (!ctx) return; this.resume();
      const t = ctx.currentTime;
      switch (name) {
        case 'click':   if (!playSample('click', 0.85)) tone(520, t, 0.06, 'square', 0.16); break;
        case 'send':    tone(300, t, 0.14, 'triangle', 0.20, 540); break;
        case 'capture': if (!playSample('capture', 0.85)) { tone(520, t, 0.10, 'square', 0.18); tone(780, t + 0.06, 0.12, 'square', 0.16); } break;
        case 'clash':   noise(t, 0.14, 0.22); tone(130, t, 0.13, 'sawtooth', 0.12, 70); break;
        case 'pulse':   tone(660, t, 0.10, 'sine', 0.12, 880); break;
        case 'win':     [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.09, 0.18, 'triangle', 0.2)); break;
        case 'lose':    [392, 311, 233].forEach((f, i) => tone(f, t + i * 0.12, 0.22, 'triangle', 0.18)); break;
        case 'reward':  [784, 1046, 1318].forEach((f, i) => tone(f, t + i * 0.07, 0.16, 'sine', 0.18)); break;
        default: break;
      }
    },
  };

  const kick = () => { ensure(); Sound.resume(); if (musicWanted) applyMusic(); };
  window.addEventListener('pointerdown', kick);
  window.addEventListener('keydown', kick);
  window.addEventListener('touchstart', kick);

  window.Sound = Sound;
})();
