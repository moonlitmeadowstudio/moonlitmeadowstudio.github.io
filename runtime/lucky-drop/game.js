/* ============================================================================
   LUCKY DROP — игровая логика (vanilla JS).
   Физика, слияния, экономика, ежедневка, скины перенесены 1:1 из дизайн-
   референса (там это уже чистый JS). React/dc-рантайм заменён на ручной DOM:
     • поле боя — постоянный <canvas>, свой RAF-цикл;
     • «хром» (лобби/магазин/попапы) — DOM, перерисовка по изменению состояния;
     • «живые» значения HUD обновляются по ссылкам каждый кадр (без перерисовки).
   Сохранения идут через localStorage (ключи luckydrop_*) + облачный снимок
   window.Platform. Реклама/звук/язык — через Platform / Sound / I18N.
   ============================================================================ */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  //  Хранилище: localStorage + дебаунс-синхронизация снимка в облако.
  // ---------------------------------------------------------------------------
  const PREFIX = 'luckydrop_';
  const SNAPSHOT_KEY = 'luckydrop_save_v1';
  let persistTimer = null;
  const snapshot = () => {
    const o = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k !== SNAPSHOT_KEY && k.indexOf(PREFIX) === 0) o[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return o;
  };
  const schedulePersist = () => {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => { try { window.Platform && Platform.save(snapshot()); } catch (e) {} }, 400);
  };
  const store = {
    get(k, d) { const v = localStorage.getItem(k); return v == null ? d : v; },
    num(k, d) { const v = localStorage.getItem(k); return v == null ? d : Number(v); },
    bool(k, d) { const v = localStorage.getItem(k); return v == null ? d : (v === '1' || v === 'true'); },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} schedulePersist(); },
  };

  // ---------------------------------------------------------------------------
  //  SVG-иконки (инлайн, как в референсе — без внешних ассетов).
  // ---------------------------------------------------------------------------
  const COIN = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#F7B500"/><circle cx="12" cy="12" r="9.1" fill="none" stroke="#C98A00" stroke-width="1.5"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#FFDD7A" stroke-width="1.8"/><path d="M11.3 8.3l.7-1.9.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7z" fill="#fff" opacity=".9"/></svg>`;
  const COIN_PLAIN = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#F7B500"/><circle cx="12" cy="12" r="9.1" fill="none" stroke="#C98A00" stroke-width="1.5"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#FFDD7A" stroke-width="1.8"/></svg>`;
  const PLUS = (s, w) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${w || 3.2}" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>`;
  const GEAR = `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  const GIFT = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="9.5" width="16" height="10.5" rx="1.6"/><path d="M3 9.5h18M12 9.5V20"/><path d="M12 9.5C12 6.7 10.2 4.8 8.7 5.9 7.3 7 9 9.5 12 9.5zM12 9.5c0-2.8 1.8-4.7 3.3-3.6C16.7 7 15 9.5 12 9.5z"/></svg>`;
  const CHECKLIST = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 12l2.5 2.5L16 9"/></svg>`;
  const BAG = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1 11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>`;
  const TROPHY = (col) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 5.5H4.6a2.4 2.4 0 0 0 3 2.3M17 5.5h2.4a2.4 2.4 0 0 1-3 2.3"/><path d="M12 13v3.5M8.5 20h7M9.5 20c0-1.6.7-2.4 2.5-2.4s2.5.8 2.5 2.4"/></svg>`;
  const TROPHY_S = (col, s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M12 13v3.5M8.5 20h7M9.5 20c0-1.6.7-2.4 2.5-2.4s2.5.8 2.5 2.4"/></svg>`;
  const PAUSE_ICON = `<svg width="17" height="17" viewBox="0 0 24 24" fill="#fff"><rect x="7" y="6" width="3.4" height="12" rx="1.5"/><rect x="13.6" y="6" width="3.4" height="12" rx="1.5"/></svg>`;
  const PLAY_TRI = `<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>`;
  const CHECK = (s, col, w) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${col || '#fff'}" stroke-width="${w || 3}" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>`;
  const CHEVRON_L = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>`;
  const CLOSE_X = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  const SHARE_ICON = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>`;
  const ARROWS = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7FD8FF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4"/></svg>`;
  const STAR = (fill, stroke, sw) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"><path d="M12 2.5 L14.35 9.26 L21.5 9.4 L15.8 13.74 L17.9 20.6 L12 16.5 L6.1 20.6 L8.2 13.74 L2.5 9.4 L9.65 9.26 Z"/></svg>`;
  const BOMB_ICON = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="15" r="6.7" fill="#2C2C3A"/><circle cx="8.6" cy="12.6" r="2.1" fill="rgba(255,255,255,.28)"/><path d="M15 9l2-2.2" stroke="#FFE08A" stroke-width="2.2" stroke-linecap="round"/><circle cx="18.6" cy="4.8" r="1.9" fill="#FF7A3D"/></svg>`;
  const BOMB_SMALL = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="15" r="6.4" fill="#2C2C3A"/><circle cx="8.9" cy="12.9" r="1.9" fill="rgba(255,255,255,.22)"/><path d="M15 9l1.8-2" stroke="#C9A14A" stroke-width="2" stroke-linecap="round"/><circle cx="18.3" cy="5.1" r="1.5" fill="#FF7A3D"/></svg>`;
  const HAMMER_ICON = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><g transform="rotate(42 12 12)"><rect x="4" y="7" width="14.5" height="5.6" rx="1.7" fill="#E6EBF2"/><rect x="4" y="7" width="4.6" height="5.6" rx="1.7" fill="#B6BFCF"/><rect x="11" y="12" width="2.5" height="9.2" rx="1.2" fill="#D9A86A"/></g></svg>`;
  const HAMMER_SHOP = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none"><g transform="rotate(42 12 12)"><rect x="4" y="7" width="14" height="5.4" rx="1.6" fill="#B9C0CC"/><rect x="4" y="7" width="4.4" height="5.4" rx="1.6" fill="#878F9F"/><rect x="10.8" y="12" width="2.4" height="9" rx="1.1" fill="#B07B4F"/></g></svg>`;
  const HAMMER_WHITE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><g transform="rotate(42 12 12)"><rect x="4" y="7" width="14" height="5.4" rx="1.6" fill="#fff"/><rect x="10.8" y="12" width="2.4" height="9" rx="1.1" fill="#fff"/></g></svg>`;

  function avatarSVG(av, size) {
    const d = '#5A3A1A';
    const eye = (cx) => `<circle cx="${cx}" cy="17.5" r="2.4" fill="${d}"/>`;
    let f = '';
    if (av.face === 'smile') f = eye(14.5) + eye(25.5) + `<path d="M13.5 24 q6.5 6 13 0" stroke="${d}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    else if (av.face === 'grin') f = eye(14.5) + eye(25.5) + `<path d="M13 23 q7 7 14 0 z" fill="${d}"/>`;
    else if (av.face === 'cool') f = `<rect x="9" y="14" width="9" height="5.5" rx="2.2" fill="#2b2b38"/><rect x="22" y="14" width="9" height="5.5" rx="2.2" fill="#2b2b38"/><path d="M18 16.5h4" stroke="#2b2b38" stroke-width="1.6"/><path d="M14 25 q6 4 12 0" stroke="${d}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    else if (av.face === 'happy') f = `<path d="M11.5 18.5 q3 -3.5 6 0" stroke="${d}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M22.5 18.5 q3 -3.5 6 0" stroke="${d}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M13 24 q7 6 14 0" stroke="${d}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    else if (av.face === 'wink') f = eye(14.5) + `<path d="M23 17.5 q2.5 -2.4 5 0" stroke="${d}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M13.5 24 q6.5 6 13 0" stroke="${d}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    else f = eye(14.5) + eye(25.5) + `<circle cx="20" cy="25" r="2.6" fill="${d}"/>`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 40 40">${f}</svg>`;
  }

  // ---------------------------------------------------------------------------
  //  Игра.
  // ---------------------------------------------------------------------------
  class LuckyDrop {
    constructor(root) {
      this.root = root;            // #app
      this.boldPegs = true;

      // --- статические данные (из референса) ---
      // Real-money coin packs (IAP) removed for the CrazyGames build — coins are earned
      // via gameplay / daily / rewarded ads and spent on boosters & skins only.
      // Экономика (баланс «не слишком щедро»):
      //  монеты капают РОВНО, без прогрессии: 1 за любое слияние (не зависит от значения
      //  плитки и комбо — иначе на больших плитках доход разлетается). Счёт растёт от
      //  значения, монеты — флэт. Level-up монет не даёт, кроме «вех» (каждый 5-й = +20).
      //  Основной доход — ежедневка, цели и rewarded-ад (×2 забег, кап 150). Старт 25 монет.
      //  Синки: расходники ≈ хороший забег; скины аспирационные (паки IAP: 500≈candy).
      this.SHOP = [
        {id:'b1',kind:'bomb',n:1,cost:60,bombs:1},
        {id:'b5',kind:'bomb',n:5,cost:260,bombs:5},
        {id:'h1',kind:'hammer',n:1,cost:45,hammers:1},
        {id:'h5',kind:'hammer',n:5,cost:200,hammers:5},
      ];
      this.AVATARS = [
        {c1:'#FFD37A',c2:'#F0973E',face:'smile'},
        {c1:'#9CE57F',c2:'#4FB85B',face:'grin'},
        {c1:'#7FC5FF',c2:'#3D86E8',face:'cool'},
        {c1:'#C99CFF',c2:'#8A5BE0',face:'happy'},
        {c1:'#FF9FC4',c2:'#E85B9A',face:'wink'},
        {c1:'#7FE6E0',c2:'#2BB6AE',face:'surprise'},
      ];
      this.DAILY = [
        {coins:15},{coins:25},{coins:40,hammers:1},{coins:60},
        {coins:90,bombs:1},{coins:120},{coins:220,bombs:2},
      ];
      // Цели — 4 типа с БЕСКОНЕЧНОЙ прогрессией вверх. Текущая ступень каждого типа
      // хранится в luckydrop_gtier_<type>; выполнил→забрал→появляется следующая.
      this.GOAL_TYPES = ['tile','combo','merges','score'];
      this.SKINS = [
        {id:'classic', nameRu:'Классика', nameEn:'Classic'},
        {id:'neon', nameRu:'Неон', nameEn:'Neon', unlock:{level:3},
          field:{field0:'#1c1140',field1:'#0a0518',peg:'#6a3aa0',pegHi:'rgba(255,255,255,.45)',line:'#a05cf0',frame:'#FF4FD8',grid:'rgba(255,255,255,.05)'},
          pal:['#ff4fd8','#7CFF4F','#4FE0FF','#FFE14F','#FF7A4F','#B14FFF','#4F8CFF','#FF4F7A','#4FFFC0','#FF9F4F','#E0FF4F']},
        {id:'candy', nameRu:'Конфетки', nameEn:'Candy', price:500,
          field:{field0:'#ffd9ec',field1:'#f6a3cf',peg:'#e87ab0',pegHi:'rgba(255,255,255,.9)',line:'#e06aa0',frame:'#FF6FB0',grid:'rgba(255,255,255,.22)'},
          pal:['#FF7AB0','#7BD0A0','#7AC8E8','#FFC24A','#FF9A6A','#C79AE8','#6FA8E8','#FF6F9A','#5FD0C0','#FFB07A','#F0C84A']},
        {id:'forest', nameRu:'Лес', nameEn:'Forest', unlock:{level:6},
          field:{field0:'#1d3c26',field1:'#0b1d13',peg:'#3f7a4f',pegHi:'rgba(255,255,255,.32)',line:'#5aa06a',frame:'#7CD86A',grid:'rgba(255,255,255,.04)'},
          pal:['#E8B84F','#7BC24B','#4FB0A0','#D98A52','#C85E3C','#A0C84F','#5C9E6B','#E0A050','#3FA08A','#C8A04F','#8FD04F']},
        {id:'sunset', nameRu:'Закат', nameEn:'Sunset', price:1200,
          field:{field0:'#5a2a6e',field1:'#b0453a',peg:'#d0703a',pegHi:'rgba(255,255,255,.45)',line:'#ff9a5c',frame:'#FFC24A',grid:'rgba(255,255,255,.06)'},
          pal:['#FF6F61','#FFB14A','#FFE14A','#FF8F50','#E85B6A','#FFA04F','#FF7A4F','#F0606A','#FFC24A','#FF905C','#FFD66A']},
        {id:'ocean', nameRu:'Океан', nameEn:'Ocean', price:800,
          field:{field0:'#0e4d62',field1:'#06212e',peg:'#2f7d92',pegHi:'rgba(255,255,255,.45)',line:'#4fc0d6',frame:'#34D8E0',grid:'rgba(255,255,255,.05)'},
          pal:['#FF7A6A','#5FD8C4','#FFD24A','#4FB4EC','#FF9F6A','#7FE8D4','#FFB14A','#5FC4E8','#FF6F9A','#9FECCC','#FFC86A']},
      ];
      // Достижения (бывш. «Награды») — статичные вехи, много, со скроллом.
      this.ACH = [
        {type:'merges',target:1},{type:'merges',target:50},{type:'merges',target:200},{type:'merges',target:500},{type:'merges',target:1000},{type:'merges',target:2500},
        {type:'tile',target:128},{type:'tile',target:256},{type:'tile',target:512},{type:'tile',target:1024},{type:'tile',target:2048},
        {type:'combo',target:3},{type:'combo',target:5},{type:'combo',target:8},{type:'combo',target:12},{type:'combo',target:16},
        {type:'score',target:500},{type:'score',target:1000},{type:'score',target:5000},{type:'score',target:10000},{type:'score',target:50000},
        {type:'level',target:5},{type:'level',target:10},{type:'level',target:20},
      ];

      this.W = 392; this.H = 600; this.dropY = 42; this.gameOverLine = 80; this.M = 6;
      this.PAL = ['#E94FA0','#7BC24B','#34C3CE','#3D7BD4','#F0903E','#E94B3C','#A45EC8','#5C6BD6','#27A69A','#E8568F','#F5B301'];
      this.THEMES = {
        dark:  { glow:true, field0:'#15295f', field1:'#091436', peg:'#3a548f', pegHi:'rgba(255,255,255,.28)', line:'#4a6cb0', frame:'#37C6F0', grid:'rgba(255,255,255,.045)' },
        light: { glow:true, field0:'#bfe0ff', field1:'#7db0ee', peg:'#7da3d6', pegHi:'rgba(255,255,255,.85)', line:'#5b8fd6', frame:'#2E8FD8', grid:'rgba(0,0,0,.05)' },
      };
      this.UI = {
        dark: {
          screenBg:'radial-gradient(120% 80% at 50% -5%, #2b62cf 0%, rgba(43,98,207,0) 55%), repeating-linear-gradient(45deg, rgba(255,255,255,.03) 0 13px, transparent 13px 26px), repeating-linear-gradient(-45deg, rgba(255,255,255,.03) 0 13px, transparent 13px 26px), linear-gradient(180deg,#163f93 0%,#0a1f54 100%)',
          pill:'linear-gradient(180deg,#0e306f,#0a2456)', pillBorder:'2px solid rgba(140,180,255,.3)', pillShadow:'inset 0 1px 0 rgba(255,255,255,.2),0 3px 6px rgba(0,0,0,.3)',
          panel:'linear-gradient(180deg,#15388a,#0e2868)', panelBorder:'2px solid rgba(120,170,255,.32)', panelShadow:'inset 0 2px 0 rgba(255,255,255,.12),0 8px 20px rgba(0,0,0,.35)', panel2:'#16306e', panelEdge:'rgba(120,170,255,.4)',
          card:'linear-gradient(180deg,#16398c,#0e2868)', cardBorder:'2px solid rgba(120,170,255,.28)', cardShadow:'inset 0 2px 0 rgba(255,255,255,.1),0 5px 12px rgba(0,0,0,.3)',
          socket:'rgba(0,0,0,.4)',
        },
        light: {
          screenBg:'radial-gradient(120% 80% at 50% -5%, #aee0ff 0%, rgba(174,224,255,0) 55%), repeating-linear-gradient(45deg, rgba(255,255,255,.16) 0 13px, transparent 13px 26px), repeating-linear-gradient(-45deg, rgba(255,255,255,.16) 0 13px, transparent 13px 26px), linear-gradient(180deg,#5aa6f5 0%,#3f7fe0 100%)',
          pill:'linear-gradient(180deg,#2e7fe0,#2168cf)', pillBorder:'2px solid rgba(255,255,255,.4)', pillShadow:'inset 0 1px 0 rgba(255,255,255,.4),0 3px 6px rgba(0,0,0,.2)',
          panel:'linear-gradient(180deg,#4f97f0,#357fde)', panelBorder:'2px solid rgba(255,255,255,.5)', panelShadow:'inset 0 2px 0 rgba(255,255,255,.4),0 8px 20px rgba(0,0,0,.22)', panel2:'#3f86e6', panelEdge:'rgba(255,255,255,.6)',
          card:'linear-gradient(180deg,#4f97f0,#357fde)', cardBorder:'2px solid rgba(255,255,255,.45)', cardShadow:'inset 0 2px 0 rgba(255,255,255,.4),0 5px 12px rgba(0,0,0,.2)',
          socket:'rgba(0,0,0,.18)',
        },
      };

      // --- состояние (как в референсе) ---
      this.state = {
        screen: 'menu',
        theme: store.get('luckydrop_theme', 'dark'),
        // English-only build — language is fixed.
        lang: new URLSearchParams(location.search).get('lang') === 'ru' ? 'ru' : 'en',
        sound: store.bool('luckydrop_sound', true),
        music: store.bool('luckydrop_music', true),
        popup: null,
        score: 0,
        best: store.num('luckydrop_best', 0),
        coins: store.num('luckydrop_coins', 25),
        bombs: store.num('luckydrop_bombs', 3),
        hammers: store.num('luckydrop_hammers', 2),
        avatar: store.num('luckydrop_avatar', 0),
        nick: localStorage.getItem('luckydrop_nick') || '',
        nextValue: 2,
        gameOver: false,
        started: false,
        toast: '',
        statTile: store.num('luckydrop_stat_tile', 0),
        statCombo: store.num('luckydrop_stat_combo', 0),
        statMerges: store.num('luckydrop_stat_merges', 0),
        combo: 0, comboKey: 0,
        level: store.num('luckydrop_level', 1),
        xp: store.num('luckydrop_xp', 0),
        levelUpShow: false, levelUpLvl: 1, levelUpReward: 0,
        adCoins: false, adBomb: false,
        skin: localStorage.getItem('luckydrop_skin') || 'classic',
        goalsTab: 'goals',
      };
      // Аудио: эффективное вкл/выкл = настройка игры И НЕ пауза/реклама И НЕ mute от
      // CrazyGames SDK. muteAudio платформы имеет приоритет над тумблерами в игре.
      this.paused = false;
      this._sdkMuted = !!(window.Platform && Platform.muted);
      this._applyAudio();   // стартует на первом жесте (контекст «жив»)

      // --- физика (вне «состояния») ---
      this.balls = []; this.newBalls = []; this.pegs = []; this.particles = [];
      this.aimX = 196; this.cooldown = 0; this.overflowT = 0; this.bombArmed = false; this.hammerArmed = false;
      this.hammerX = null; this.hammerY = null; this.hammerFx = null;   // курсор-молоток и анимация удара
      this.combo = 0; this.comboExpire = 0; this.runCoins = 0; this.runMerges = 0; this.runBestCombo = 0;
      this.flashT = 0; this.flashColor = '255,255,255';
      this.level = 0; this.maxReached = 0; this.ctx = null; this.canvasEl = null;
      this.pointerActive = false; this.lastT = 0; this.tick = 0;
      this.refillKind = 'bomb';
      this.BOMB_R = 24;            // фикс. размер шара-бомбы (не зависит от текущего значения)
      this._dirty = false; this._lastComboKey = -1; this._lastToast = null; this._lastLevelUp = false;
      this._wasAvail = null;

      this.buildSkeleton();
      this.mount();
      // отладочный хендл — только в dev-режиме (см. _debugOn): скрытый флаг, не «debug».
      try { if (this._debugOn()) window.__ld = this; } catch (e) {}
    }

    // ===== вспомогательные (из референса) =====
    T() { return window.I18N.t(this.state.lang); }
    tier(v) { return Math.max(0, Math.round(Math.log2(v)) - 1); }
    radiusFor(v) { return Math.min(40, 14 + this.tier(v) * 4.6); }   // потолок r=40 (d~80): 128+ одного размера
    activeSkin() { return this.SKINS.find(s => s.id === this.state.skin) || this.SKINS[0]; }
    activePal() { const s = this.activeSkin(); return s.pal || this.PAL; }
    activeTheme() { const base = this.THEMES[this.state.theme] || this.THEMES.dark; const s = this.activeSkin(); return s.field ? {...base, ...s.field} : base; }
    colorFor(v) { const P = this.activePal(); return P[Math.min(this.tier(v), P.length - 1)]; }
    // Бесконечная прогрессия: минимальный спавн a=2^(L+1), пул [a×4, 2a×3, 4a×1].
    // L0:2–8, L1:4–16, L2:8–32, L3:16–64, L4:32–128, L5:64–256, …
    spawnPool() { const a = 2 * Math.pow(2, this.level||0); return [a,a,a,a, 2*a,2*a,2*a, 4*a]; }
    randSpawn() { if (Math.random() < 0.07) return { value:4, special:'rainbow' }; const p = this.spawnPool(); return { value:p[(Math.random()*p.length)|0] }; }
    nextDisp() { return this.next && this.next.special ? '★' : (this.next ? this.next.value : 2); }
    hexA(h, a) { h = (h||'#000').replace('#',''); const n = parseInt(h,16); return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`; }
    mix(hex, tr, tg, tb, a) { hex=(hex||'#000').replace('#',''); const n=parseInt(hex,16); const r=(n>>16)&255,g=(n>>8)&255,b=n&255; return `rgb(${Math.round(r+(tr-r)*a)},${Math.round(g+(tg-g)*a)},${Math.round(b+(tb-b)*a)})`; }
    rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
    xpNeed(lvl) { return 80 + (lvl||1)*50; }

    // setState: поддерживает функциональную форму setState(s=>({...})).
    setState(patch) {
      const p = typeof patch === 'function' ? patch(this.state) : patch;
      Object.assign(this.state, p);
      if (('sound' in p || 'music' in p)) this._applyAudio();
      this.markDirty();
    }
    // Перерисовка хрома НЕ завязана на RAF (иначе ломается в фоне/headless):
    // коалесцируем несколько setState за тик в один applyRender через микротаск.
    markDirty() {
      if (this._renderScheduled) return;
      this._renderScheduled = true;
      Promise.resolve().then(() => {
        this._renderScheduled = false;
        try { this.applyRender(); } catch (e) { console.error('LD render error:', e && e.message, e && e.stack); }
      });
    }

    // ===== пеги / поле =====
    setupPegs(lvl) {
      this.pegs = [];
      // Шаг считаем от САМОГО КРУПНОГО спавна уровня (4·a), чтобы он пролазил между
      // пегами с небольшим запасом. Радиус шара capается на 256 → и шаг перестаёт расти.
      const biggest = 8 * Math.pow(2, lvl||0);          // 8,16,32,64,128,256,…
      const reach = this.radiusFor(biggest) + 7;        // «радиус захвата» крайнего пега
      const stepX = Math.round(2*reach + 5);            // желаемый горизонтальный шаг (крупный спавн пролазит)
      const top = 100, bottom = this.H - 165;
      const edgeX = this.M + 14;
      this.edgeX = edgeX;
      const cols = Math.max(3, Math.floor((this.W - 2*edgeX) / stepX) + 1);
      const sx = (this.W - 2*edgeX) / (cols - 1);       // фактический горизонтальный шаг
      // РАВНОСТОРОННЯЯ решётка: вертикальный шаг = sx·√3/2 — тогда расстояние до диагональных
      // соседей тоже равно sx. Все расстояния (по горизонтали, по диагонали и до зубцов
      // стены) одинаковы = sx.
      const stepY = Math.round(sx * 0.866);
      const L = [], R = [];
      for (let y=top, row=0; y<=bottom; y+=stepY, row++) {
        const off = (row%2) ? sx/2 : 0;
        const n   = (row%2) ? cols-1 : cols;
        for (let i=1; i<n-1; i++) this.pegs.push({x: edgeX + off + i*sx, y});
        // Боковые стены проходят через КРАЙНИЕ узлы решётки (i=0 и i=n-1): рёбра стены
        // получаются длиной sx — ровно как между пегами. Зубцы внутрь на смещённых рядах
        // (равносторонние треугольники), без точек — это и есть «стенка-уголки».
        L.push({ x: edgeX + off, y });
        R.push({ x: edgeX + off + (n-1)*sx, y });
      }
      this.leftWall  = L;
      this.rightWall = R;
    }

    // Коллизия шара с боковой ломаной-стенкой (side:+1 левая, −1 правая). Стенку считаем
    // тонким барьером: шар всегда внутри поля, поэтому выталкиваем его строго внутрь
    // (по +x для левой, −x для правой) и гасим нормальную компоненту скорости.
    collideWall(b, wall, side) {
      for (let i=0; i<wall.length-1; i++) {
        const a=wall[i], c=wall[i+1];
        const ex=c.x-a.x, ey=c.y-a.y, L2=ex*ex+ey*ey||1;
        const t=Math.max(0, Math.min(1, ((b.x-a.x)*ex+(b.y-a.y)*ey)/L2));
        const px=a.x+ex*t, py=a.y+ey*t;
        const dx=b.x-px, dy=b.y-py, d=Math.hypot(dx,dy)||0.001;
        if (d>=b.r) continue;
        let ux=dx/d, uy=dy/d;
        if (side>0 ? ux<0 : ux>0) { ux=-ux; uy=-uy; }
        b.x+=ux*(b.r-d); b.y+=uy*(b.r-d);
        const rel=b.vx*ux+b.vy*uy;
        if (rel<0) { b.vx-=1.3*rel*ux; b.vy-=1.3*rel*uy; }
      }
    }

    setCanvas(el) {
      this.canvasEl = el;
      const dpr = Math.min(window.devicePixelRatio||1, 2);
      el.width = this.W*dpr; el.height = this.H*dpr;
      this.ctx = el.getContext('2d'); this.ctx.scale(dpr,dpr);
      el.addEventListener('pointerdown', (e) => this.onDown(e));
    }
    mapX(e) { const r=this.canvasEl.getBoundingClientRect(); return (e.clientX-r.left)*(this.W/r.width); }
    mapY(e) { const r=this.canvasEl.getBoundingClientRect(); return (e.clientY-r.top)*(this.H/r.height); }
    inCanvas(e) { const r=this.canvasEl.getBoundingClientRect(); return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom; }
    setAim(e) { const rad=this.radiusFor(this.current.value), m=(this.edgeX||this.M); this.aimX=Math.max(m+rad, Math.min(this.W-m-rad, this.mapX(e))); }

    onDown(e) {
      window.Sound && Sound.unlock && Sound.unlock();   // разблокировка аудио по жесту (iframe Яндекса)
      window.Music && Music.kick && Music.kick();
      if (this.state.screen!=='game'||this.state.gameOver||this.state.popup||!this.canvasEl) return;
      e.preventDefault();
      if (this.hammerArmed) {
        const x=this.mapX(e), y=this.mapY(e);
        if (this.smashAt(x,y)) { this.hammerArmed=false; this.consumeHammer(); }
        else { this.hammerArmed=false; this.markDirty(); }
        return;
      }
      this.pointerActive=true; this.setAim(e);
    }
    onMove(e) {
      if (!this.canvasEl||this.state.screen!=='game'||this.state.popup) return;
      if (this.hammerArmed) { if (this.inCanvas(e)) { this.hammerX=this.mapX(e); this.hammerY=this.mapY(e); } return; }
      if (this.pointerActive||this.inCanvas(e)) this.setAim(e);
    }
    onUp() { if (this.pointerActive) { this.pointerActive=false; this.drop(); } }

    smashAt(x, y) {
      for (let i=this.balls.length-1; i>=0; i--) {
        const b=this.balls[i];
        if (!b.dead && Math.hypot(b.x-x,b.y-y)<=b.r+6) { b.dead=true; this.hammerStrike(b.x,b.y,b.r,b.value); return true; }
      }
      return false;
    }
    // Удар молотком: анимация замаха+удара (hammerFx) и «раскол» шара — кольцо, осколки,
    // искры цвета шара + белые, вспышка и тряска.
    hammerStrike(x, y, r, v) {
      this.hammerFx = { x, y, r, t: 0, dur: 0.42 };
      this.ring(x, y, r*1.7, '#FFF1C4');
      this.boom(x, y, r*1.25, '#FFE08A');
      this.burst(x, y, this.colorFor(v), 16, 150);
      this.burst(x, y, '#FFFFFF', 12, 210);
      this.flashT = 0.3; this.flashColor = '255,240,180';
      this.addShake(11);
      window.Sound && Sound.play('smash');
    }
    // Рисуем молоток так, что бьёт ГОЛОВКОЙ: ударная головка в начале координат (точка
    // контакта с шаром), её нижняя грань — ударная; ручка идёт ВВЕРХ. Угол даёт
    // диагональный замах. Поворот вокруг головки (она остаётся на шаре).
    drawHammerCanvas(x, y, s, angle) {
      const ctx=this.ctx, glow=(this.activeTheme()||{}).glow;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(angle); ctx.scale(s, s);
      if (glow) { ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=8; ctx.shadowOffsetY=3; }
      ctx.fillStyle='#C68A4E'; this.rr(ctx, -3.5, -44, 7, 36, 3.5); ctx.fill();           // ручка (вверх от головки)
      ctx.shadowBlur=0; ctx.shadowOffsetY=0;
      ctx.fillStyle='#D7DEE8'; this.rr(ctx, -19, -9, 38, 17, 5); ctx.fill();              // головка (низ = ударная грань)
      ctx.fillStyle='#AEB8C6'; this.rr(ctx, -19, -9, 12, 17, 5); ctx.fill();             // тёмный «нос»
      ctx.fillStyle='rgba(255,255,255,.5)'; this.rr(ctx, -16, -7, 30, 3.5, 2); ctx.fill(); // блик
      ctx.restore();
    }
    consumeHammer() { const h=Math.max(0,this.state.hammers-1); store.set('luckydrop_hammers',h); this.setState({hammers:h}); }
    recordMerge(nv) {
      const previousMerges=this.state.statMerges||0, previousTile=this.state.statTile||0, previousCombo=this.state.statCombo||0;
      const statMerges=previousMerges+1;
      const statTile=Math.max(previousTile,nv);
      const statCombo=Math.max(previousCombo,this.combo||1);
      store.set('luckydrop_stat_merges',statMerges);
      store.set('luckydrop_stat_tile',statTile);
      store.set('luckydrop_stat_combo',statCombo);
      this.setState({statMerges,statTile,statCombo});
      if (previousMerges < 1 && statMerges >= 1) this.unlockPlatformAchievement('lucky-drop.first-merge');
      if (previousCombo < 5 && statCombo >= 5) this.unlockPlatformAchievement('lucky-drop.combo-5');
      if (previousTile < 128 && statTile >= 128) this.unlockPlatformAchievement('lucky-drop.tile-128');
    }

    unlockPlatformAchievement(code) {
      if (!window.Platform || !Platform.unlockAchievement) return;
      try { Platform.unlockAchievement(code); } catch(e) {}
    }

    syncPlatformAchievements() {
      if ((this.state.statMerges||0) >= 1) this.unlockPlatformAchievement('lucky-drop.first-merge');
      if ((this.state.statCombo||0) >= 5) this.unlockPlatformAchievement('lucky-drop.combo-5');
      if ((this.state.statTile||0) >= 128) this.unlockPlatformAchievement('lucky-drop.tile-128');
      if ((this.state.best||0) >= 1000) this.unlockPlatformAchievement('lucky-drop.score-1000');
      if ((this.state.best||0) >= 5000) this.unlockPlatformAchievement('lucky-drop.score-5000');
    }

    drop() {
      if (this.state.gameOver||this.cooldown>0||this.state.popup) return;
      const v=this.current.value, bomb=this.bombArmed, r=bomb?this.BOMB_R:this.radiusFor(v);
      const sp=bomb?null:(this.current.special||null);
      const dm=(this.edgeX||this.M);
      this.balls.push({ x:Math.max(dm+r,Math.min(this.W-dm-r,this.aimX)), y:this.dropY, vx:0, vy:30, value:v, r, age:0, pop:.5, dead:false, bomb, special:sp });
      if (bomb) { this.bombArmed=false; const b=Math.max(0,this.state.bombs-1); store.set('luckydrop_bombs',b); this.setState({bombs:b}); }
      this.current=this.next; this.next=this.randSpawn();
      this.cooldown=.36;
      if (!this.state.started) { window.Platform && Platform.gameplayStart(); this.setState({ started:true, nextValue:this.nextDisp() }); }
      else this.setState({ nextValue:this.nextDisp() });
    }

    // ===== бустеры =====
    armBomb() { if (this.state.gameOver) return; if (this.state.bombs<=0) { this.refillKind='bomb'; this.setState({popup:'refill'}); return; } this.bombArmed=!this.bombArmed; this.hammerArmed=false; this.markDirty(); }
    armHammer() { if (this.state.gameOver) return; if (this.state.hammers<=0) { this.refillKind='hammer'; this.setState({popup:'refill'}); return; } this.hammerArmed=!this.hammerArmed; this.bombArmed=false; this.markDirty(); }
    watchAdRefill() {
      const grant = () => {
        const k=this.refillKind, T=this.T();
        if (k==='hammer') { const h=this.state.hammers+1; store.set('luckydrop_hammers',h); this.setState({hammers:h, popup:null}); this.showToast('+1 '+T.hammerT); }
        else { const b=this.state.bombs+1; store.set('luckydrop_bombs',b); this.setState({bombs:b, popup:null}); this.showToast('+1 '+T.bombT); }
      };
      if (window.Platform && Platform.adsAvailable) Platform.showRewarded().then(ok => { if (ok) grant(); else this.setState({popup:null}); });
      else grant();
    }
    refillToShop() { this.setState({screen:'shop',popup:null}); }

    // ===== настройки =====
    setSnd(v) { store.set('luckydrop_sound', v?1:0); this.setState({sound:v}); }
    setMusic(v) { store.set('luckydrop_music', v?1:0); this.setState({music:v}); }
    setTheme(v) { store.set('luckydrop_theme', v); this.setState({theme:v}); }

    // ===== навигация =====
    goMenu() {
      const fromGame = this.state.screen==='game';
      window.Platform && Platform.gameplayStop();
      this.setState({screen:'menu',popup:null});
      if (fromGame) this.tryInterstitial();   // межстраничка при выходе в меню из игры
    }
    goShop() { this.setState({screen:'shop',popup:null}); }
    play() { if (this.state.started && !this.state.gameOver) { window.Platform && Platform.gameplayStart(); window.Platform && Platform.hideSticky && Platform.hideSticky(); this.setState({screen:'game',popup:null}); } else this.newGame(); }
    newGame() {
      // Полноэкранная реклама (CrazyGames midgame) при перезапуске — не на самой первой
      // игре за сессию (естественная пауза между партиями).
      if (this._playedOnce) this.tryInterstitial();
      this._playedOnce = true;
      window.Platform && Platform.hideSticky && Platform.hideSticky();
      this.balls=[]; this.newBalls=[]; this.particles=[]; this.overflowT=0; this.shake=0;
      this.bombArmed=false; this.hammerArmed=false; this.cooldown=0;
      this.combo=0; this.comboExpire=0; this.runCoins=0; this.runMerges=0; this.runBestCombo=0; this.flashT=0; this._coinMergeCount=0;
      this.level=0; this.maxReached=0; this.setupPegs(0);
      this.current=this.randSpawn(); this.next=this.randSpawn();
      this.setState({ score:0, gameOver:false, started:false, screen:'game', popup:null, toast:'', nextValue:this.nextDisp(), combo:0, adCoins:false, adBomb:false });
    }
    // Межстраничка (CrazyGames midgame) на естественных паузах: рестарт партии,
    // выход в меню из игры, получение награды за цель. Без отсчёта — SDK сам решает,
    // показывать ли (частоту троттлит CrazyGames).
    tryInterstitial() {
      if (window.Platform && Platform.adsAvailable && Platform.showInterstitial) {
        try { Platform.showInterstitial(); } catch(e){}
      }
    }

    // ===== ежедневка =====
    dailyAvail() { return Date.now()-Number(localStorage.getItem('luckydrop_daily')||0) >= 12*3600*1000; }
    fmtTimer(ms) { const p2=n=>String(n).padStart(2,'0'); return `${p2(Math.floor(ms/3600000))}:${p2(Math.floor(ms%3600000/60000))}:${p2(Math.floor(ms%60000/1000))}`; }
    setAvatar(i) { store.set('luckydrop_avatar',i); this.setState({avatar:i}); }
    streakInfo() {
      const last=Number(localStorage.getItem('luckydrop_daily')||0);
      let s=Number(localStorage.getItem('luckydrop_streak')||0);
      const since=Date.now()-last;
      if (last>0 && since>48*3600*1000) s=0;
      const avail = last===0 || since>=12*3600*1000;
      let claimedThrough, claimDay;
      if (s>=7 && avail) { claimedThrough=0; claimDay=1; }
      else if (s>=7) { claimedThrough=7; claimDay=7; }
      else { claimedThrough=s; claimDay=Math.min(s+1,7); }
      return { avail, claimedThrough, claimDay };
    }
    claimDaily() {
      const info=this.streakInfo(); if (!info.avail) return;
      const day=info.claimDay, r=this.DAILY[day-1];
      store.set('luckydrop_daily', Date.now());
      store.set('luckydrop_streak', day);
      const coins=this.state.coins+r.coins; const patch={coins};
      if (r.bombs) { patch.bombs=this.state.bombs+r.bombs; store.set('luckydrop_bombs',patch.bombs); }
      if (r.hammers) { patch.hammers=this.state.hammers+r.hammers; store.set('luckydrop_hammers',patch.hammers); }
      store.set('luckydrop_coins',coins);
      this.setState(patch);
      this.showToast('+'+r.coins+' '+this.T().coinsWord);
      window.Sound && Sound.play('coin');
      this._wasAvail=false;
    }
    watchAdCoins() {
      if (this.state.adCoins) return;
      const grant = () => {
        const bonus=Math.min(300, Math.round(this.runCoins||0));   // удвоение заработанного за раунд (кап 300)
        this.gainCoins(bonus);
        this.runCoins=(this.runCoins||0)+bonus;                    // «За раунд» обновляется (удвоилось)
        this.setState({adCoins:true});
        this.showToast('+'+bonus+' '+this.T().coinsWord);
      };
      if (window.Platform && Platform.adsAvailable) Platform.showRewarded().then(ok => { if (ok) grant(); });
      else grant();
    }
    watchAdBomb() {
      if (this.state.adBomb) return;
      const grant = () => {
        const b=this.state.bombs+1; store.set('luckydrop_bombs',b);
        this.setState({bombs:b, adBomb:true}); this.showToast('+1 '+this.T().bombT);
      };
      if (window.Platform && Platform.adsAvailable) Platform.showRewarded().then(ok => { if (ok) grant(); });
      else grant();
    }

    addXp(n) {
      let lvl=this.state.level||1, xp=(this.state.xp||0)+n, leveled=0, need=this.xpNeed(lvl);
      while (xp>=need) { xp-=need; lvl++; leveled=lvl; need=this.xpNeed(lvl); }
      store.set('luckydrop_level',lvl); store.set('luckydrop_xp',xp);
      this.setState({level:lvl, xp});
      // Без баннера «Новый уровень». Уровень растёт молча; за каждый 5-й — +20 монет
      // маленьким тостом (как обычная награда).
      if (leveled && leveled%5===0) { this.gainCoins(20); this.showToast('+20 '+this.T().coinsWord); }
    }

    // ===== скины =====
    ownedSkin(s) { if (s.id==='classic') return true; if (s.unlock && (this.state.level||1)>=s.unlock.level) return true; return (localStorage.getItem('luckydrop_skins')||'').split(',').indexOf(s.id)>=0; }
    selectSkin(id) { const s=this.SKINS.find(k=>k.id===id); if (!s||!this.ownedSkin(s)) return; store.set('luckydrop_skin',id); this.setState({skin:id}); }
    buySkin(s) {
      if (this.ownedSkin(s)) { this.selectSkin(s.id); return; }
      if (!s.price || this.state.coins<s.price) return;
      const coins=this.state.coins-s.price; store.set('luckydrop_coins',coins);
      const owned=(localStorage.getItem('luckydrop_skins')||'').split(',').filter(Boolean); owned.push(s.id);
      store.set('luckydrop_skins',owned.join(',')); store.set('luckydrop_skin',s.id);
      this.setState({coins, skin:s.id}); this.showToast(this.T().skinOn);
    }

    // ===== цели =====
    // ===== цели: бесконечная прогрессия по 4 типам =====
    goalTarget(type,n) {
      if (type==='tile')   return 128 * Math.pow(2,n);                       // 128,256,512,1024,… (без 32-бит overflow)
      if (type==='combo')  return n<2 ? [3,5][n] : 5*n;                       // 3,5,10,15,20,…
      if (type==='merges') return n<4 ? [50,100,250,500][n] : 500*Math.pow(2,n-3); // 50,100,250,500,1000,…
      return (n%2===0?5:10) * Math.pow(10, 2+Math.floor(n/2));               // 500,1000,5000,10000,50000,…
    }
    goalReward(type,n) { const base={tile:35,combo:45,merges:30,score:40}[type]||30; return Math.min(200, base + n*20); }
    goalTier(type) { return store.num('luckydrop_gtier_'+type, 0); }
    goalStat(type) { return type==='tile'?this.state.statTile : type==='combo'?this.state.statCombo : type==='merges'?this.state.statMerges : this.state.best; }
    activeGoals() {
      return this.GOAL_TYPES.map(type=>{
        const tier=this.goalTier(type), target=this.goalTarget(type,tier);
        return { type, tier, target, reward:this.goalReward(type,tier), stat:this.goalStat(type) };
      });
    }
    goalsReady() { return this.activeGoals().some(g=>g.stat>=g.target); }
    goalLabel(g) {
      const ru=this.state.lang==='ru';
      if (g.type==='tile')   return ru?('Собери '+g.target):('Reach '+g.target);
      if (g.type==='combo')  return ru?('Комбо ×'+g.target):(g.target+'× combo');
      if (g.type==='merges') return ru?(g.target+' слияний'):(g.target+' merges');
      return ru?(g.target+' очков за игру'):('Score '+g.target);
    }
    claimGoal(type) {
      const tier=this.goalTier(type), target=this.goalTarget(type,tier);
      if (this.goalStat(type) < target) return;
      const reward=this.goalReward(type,tier);
      this.gainCoins(reward); this.showToast('+'+reward+' '+this.T().coinsWord);
      window.Sound && Sound.play('coin');
      store.set('luckydrop_gtier_'+type, tier+1);   // следующая ступень того же типа
      this.markDirty();
      this.tryInterstitial();   // межстраничка после получения награды за цель
    }
    // ===== достижения: статус по вехам =====
    achDone(a) {
      const v = a.type==='tile'?this.state.statTile : a.type==='combo'?this.state.statCombo : a.type==='merges'?this.state.statMerges : a.type==='score'?this.state.best : a.type==='level'?(this.state.level||1) : 0;
      return v >= a.target;
    }
    achLabel(a) {
      const ru=this.state.lang==='ru';
      if (a.type==='tile')   return [ru?('Шар '+a.target):('Ball '+a.target), ru?('Собери шар '+a.target):('Build a '+a.target+' ball')];
      if (a.type==='combo')  return [ru?('Комбо ×'+a.target):('Combo ×'+a.target), ru?('Сделай комбо ×'+a.target):('Hit a ×'+a.target+' combo')];
      if (a.type==='merges') return [ru?(a.target+' слияний'):(a.target+' merges'), ru?('Сделай '+a.target+' слияний всего'):('Make '+a.target+' total merges')];
      if (a.type==='score')  return [ru?(a.target+' очков'):(a.target+' points'), ru?('Набери '+a.target+' за игру'):('Score '+a.target+' in a run')];
      return [ru?('Уровень '+a.target):('Level '+a.target), ru?('Достигни '+a.target+' уровня'):('Reach level '+a.target)];
    }

    // ===== магазин =====
    buyItem(it) {
      if (this.state.coins<it.cost) return;
      const coins=this.state.coins-it.cost; const patch={coins};
      if (it.bombs) patch.bombs=this.state.bombs+it.bombs;
      if (it.hammers) patch.hammers=this.state.hammers+it.hammers;
      store.set('luckydrop_coins',coins);
      if (patch.bombs!=null) store.set('luckydrop_bombs',patch.bombs);
      if (patch.hammers!=null) store.set('luckydrop_hammers',patch.hammers);
      this.setState(patch);
    }
    addScore(n) {
      const previous=this.state.score, s=previous+n, best=Math.max(this.state.best,s);
      if (best>this.state.best) { store.set('luckydrop_best',best); this.submitLeaderboard(best); this._newRecordRun=true; }
      this.setState({score:s,best});
      if (previous < 1000 && s >= 1000) this.unlockPlatformAchievement('lucky-drop.score-1000');
      if (previous < 5000 && s >= 5000) this.unlockPlatformAchievement('lucky-drop.score-5000');
    }
    gainCoins(n) { const coins=this.state.coins+n; store.set('luckydrop_coins',coins); this.setState({coins}); }
    showToast(m) { this.setState({toast:m}); clearTimeout(this._tt); this._tt=setTimeout(()=>this.setState({toast:''}),2600); }
    levelFor(m) { let lvl=0, t=512; while (m>=t) { lvl++; t*=4; } return lvl; }   // 512→1, 2048→2, 8192→3, …
    checkLevel() {
      const lvl = this.levelFor(this.maxReached);
      if (lvl!==this.level) {
        this.level=lvl; this.setupPegs(lvl); this.flashT=0.6;
        this.flashColor = lvl>=3 ? '90,200,120' : lvl>=2 ? '255,150,70' : '150,100,235';
        this.addShake(9); window.Sound&&Sound.play('levelup');
        window.Platform && Platform.happytime && Platform.happytime();   // «счастливый момент» для тайминга рекламы CG
      }
    }

    ring(x,y,r,c) { this.particles.push({x,y,r:r*.55,maxR:r*1.9,life:0,dur:.45,color:c}); }
    boom(x,y,r,c) { this.particles.push({x,y,r:r*.5,maxR:r*2.6,life:0,dur:.55,color:c}); }
    // Брызги-искры (filled, с физикой) и тряска экрана — для «сочности».
    burst(x,y,c,n,spd) { for (let i=0;i<n;i++){ const a=Math.random()*6.283, v=spd*(0.45+Math.random()); this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-spd*0.35,r:1.8+Math.random()*2.4,life:0,dur:0.34+Math.random()*0.34,color:c,spark:true}); } }
    addShake(m) { this.shake=Math.min(16, Math.max(this.shake||0, m)); }

    mergePair(a,b) {
      a.dead=b.dead=true; const nv=a.value*2;
      const ma=a.r*a.r, mb=b.r*b.r, m=ma+mb;
      this.newBalls.push({ x:(a.x*ma+b.x*mb)/m, y:(a.y*ma+b.y*mb)/m, vx:(a.vx+b.vx)/2, vy:(a.vy+b.vy)/2-45, value:nv, r:this.radiusFor(nv), age:0, pop:1, dead:false, bomb:false });
      const now=performance.now();
      this.combo = now < this.comboExpire ? (this.combo||0)+1 : 1;
      this.comboExpire = now + 1100;
      const mult=this.combo;                // 1 монета за каждые 5 слияний (общий счётчик)
      this._coinMergeCount = (this._coinMergeCount||0) + 1;
      const coinAmt = (this._coinMergeCount % 5 === 0) ? 1 : 0;
      this.addScore(nv*mult); this.gainCoins(coinAmt); this.runCoins=(this.runCoins||0)+coinAmt;
      window.Sound&&Sound.play(nv>=128?'big':'merge', this.combo);
      this.addXp(nv); this.recordMerge(nv);
      this.runMerges=(this.runMerges||0)+1; this.runBestCombo=Math.max(this.runBestCombo||0,this.combo);
      if (this.combo>=2) this.setState(s=>({combo:this.combo, comboKey:(s.comboKey||0)+1}));
      const mx=(a.x+b.x)/2, my=(a.y+b.y)/2, ti=this.tier(nv);
      this.ring(mx,my,this.radiusFor(nv),this.colorFor(nv));
      this.burst(mx,my,this.colorFor(nv), Math.min(20, 5+ti*2+this.combo), 90+ti*18);
      this.addShake(Math.min(12, 1.5+ti*1.2+this.combo*0.6));
      if (nv>this.maxReached) { this.maxReached=nv; this.checkLevel(); }
    }
    rainbowMerge(a,b) {
      const both = a.special==='rainbow' && b.special==='rainbow';
      const other = a.special==='rainbow' ? b : a;
      a.dead=b.dead=true;
      const nv = both ? 8 : other.value*2;
      const ma=a.r*a.r, mb=b.r*b.r, m=ma+mb;
      this.newBalls.push({ x:(a.x*ma+b.x*mb)/m, y:(a.y*ma+b.y*mb)/m, vx:(a.vx+b.vx)/2, vy:(a.vy+b.vy)/2-45, value:nv, r:this.radiusFor(nv), age:0, pop:1, dead:false, bomb:false, special:null });
      const now=performance.now();
      this.combo = now < this.comboExpire ? (this.combo||0)+1 : 1;
      this.comboExpire = now + 1100;
      const mult=this.combo;                // 1 монета за каждые 5 слияний (общий счётчик)
      this._coinMergeCount = (this._coinMergeCount||0) + 1;
      const coinAmt = (this._coinMergeCount % 5 === 0) ? 1 : 0;
      this.addScore(nv*mult); this.gainCoins(coinAmt); this.runCoins=(this.runCoins||0)+coinAmt;
      window.Sound&&Sound.play('big', this.combo); this.addXp(nv); this.recordMerge(nv);
      this.runMerges=(this.runMerges||0)+1; this.runBestCombo=Math.max(this.runBestCombo||0,this.combo);
      if (this.combo>=2) this.setState(s=>({combo:this.combo, comboKey:(s.comboKey||0)+1}));
      const mx=(a.x+b.x)/2, my=(a.y+b.y)/2;
      this.boom(mx,my,this.radiusFor(nv)*1.2,'#fff');
      this.ring(mx,my,this.radiusFor(nv),'#FFD24A');
      this.burst(mx,my,'#FFE08A', Math.min(24, 10+this.combo), 140);
      this.addShake(Math.min(13, 5+this.combo*0.7));
      if (nv>this.maxReached) { this.maxReached=nv; this.checkLevel(); }
    }
    bomb(a,b) {
      // Эпицентр — позиция бомбы. Уничтожаем бомбу и до 3 БЛИЖАЙШИХ обычных шаров
      // в радиусе поражения (взрыв «по площади», а не одного шара).
      const bm = a.bomb ? a : b;
      const mx = bm.x, my = bm.y, R = 82;
      bm.dead = true;
      if (a.bomb && b.bomb) b.dead = true;   // вторая бомба — тоже детонирует
      const victims = [];
      for (const o of this.balls) {
        if (o.dead || o.bomb) continue;
        const d = Math.hypot(o.x-mx, o.y-my);
        if (d <= R + o.r) victims.push({o, d});
      }
      victims.sort((p,q)=>p.d-q.d);
      for (const {o} of victims.slice(0,3)) { o.dead = true; this.addScore(o.value); this.burst(o.x,o.y,this.colorFor(o.value),8,150); }
      // Крупный красочный взрыв: двойная вспышка-шар, кольцо, разноцветные искры, флэш.
      this.boom(mx,my,R*1.05,'#FF7A2E');
      this.boom(mx,my,R*0.7,'#FFE08A');
      this.ring(mx,my,R*1.15,'#FFB14A');
      this.ring(mx,my,R*0.8,'#FFF1C4');
      this.burst(mx,my,'#FF9A4F', 26, 240);
      this.burst(mx,my,'#FFE08A', 18, 170);
      this.burst(mx,my,'#FF5D5D', 14, 280);
      this.flashT = 0.45; this.flashColor = '255,150,70';
      this.addShake(15);
      window.Sound&&Sound.play('bomb');
    }
    sep(a,b,nx,ny,pen) {
      const ma=a.r*a.r, mb=b.r*b.r, inv=1/ma+1/mb;
      const corr=(Math.max(pen-1.0,0)/inv)*0.5;   // мягче + больше slop → меньше дрожания в стопке
      a.x-=nx*corr/ma; a.y-=ny*corr/ma; b.x+=nx*corr/mb; b.y+=ny*corr/mb;
      const rel=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
      if (rel<0) { const j=-(1.08)*rel/inv; a.vx-=j*nx/ma; a.vy-=j*ny/ma; b.vx+=j*nx/mb; b.vy+=j*ny/mb; }
    }

    step(dt) {
      this.tick+=dt;
      if (this.hammerFx) { this.hammerFx.t+=dt; if (this.hammerFx.t>=this.hammerFx.dur) this.hammerFx=null; }
      for (const p of this.particles) { p.life+=dt; if (p.spark) { p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=820*dt; p.vx*=0.94; } }
      this.particles=this.particles.filter(p=>p.life<p.dur);
      if (this.shake>0) this.shake=Math.max(0, this.shake - dt*52);
      if (this.combo>0 && performance.now()>this.comboExpire) { this.combo=0; this.setState({combo:0}); }
      if (this.state.screen!=='game'||this.state.gameOver||this.state.popup) return;
      this.cooldown=Math.max(0,this.cooldown-dt);
      if (this.flashT>0) this.flashT=Math.max(0,this.flashT-dt);
      const sub=8, sdt=dt/sub, W=this.W, H=this.H, g=1500, M=this.M;
      for (let s=0;s<sub;s++) {
        const B=this.balls;
        for (const b of B) {
          if (b.dead) continue;
          b.vy+=g*sdt; b.vx*=0.992; b.x+=b.vx*sdt; b.y+=b.vy*sdt;
          // Стенки отбивают шар И мягко толкают его внутрь, пока он падает: так шар не
          // «стекает» вертикально вдоль стены и не копится в углу (жёлоб исчезает).
          // У покоящегося/медленного шара (малый vy) — обычный затухающий отскок, без крипа.
          if (b.x<M+b.r) { b.x=M+b.r; b.vx=-b.vx*0.4; if (b.vy>60 && b.vx<24) b.vx=24; }
          else if (b.x>W-M-b.r) { b.x=W-M-b.r; b.vx=-b.vx*0.4; if (b.vy>60 && b.vx>-24) b.vx=-24; }
          // Боковые ломаные-стенки по крайним пегам: заворачивают шар внутрь, закрывают
          // треугольные «карманы» у стен (шар туда не лезет и не застревает).
          if (this.leftWall) { this.collideWall(b, this.leftWall, 1); this.collideWall(b, this.rightWall, -1); }
          // пол: быстрый удар отскакивает, медленный — «залипает» (без микро-дребезга стопки)
          if (b.y>H-M-b.r) { b.y=H-M-b.r; b.vy = b.vy>40 ? -b.vy*0.3 : 0; b.vx*=0.82; }
          if (b.vx>-1.5 && b.vx<1.5) b.vx=0;   // гасим горизонтальное микро-дрожание
          for (const p of this.pegs) {
            const dx=b.x-p.x, dy=b.y-p.y, rs=b.r+7, d2=dx*dx+dy*dy;
            if (d2>=rs*rs) continue;
            if (b.vx*b.vx+b.vy*b.vy<18000) continue;  // медленные/стопка проходят сквозь пеги — иначе застревают
            const d=Math.sqrt(d2)||0.001;
            let nx=dx/d, ny=dy/d;
            // Шар на «макушке» пега → нормаль делаем ДИАГОНАЛЬНОЙ: соскальзывает вбок и
            // катится дальше, а не отскакивает вертикально на месте (это и есть дребезг/баланс).
            if (ny<-0.5) { const s = nx>=0 ? 1 : -1; nx = s*0.72; ny = -0.69; }
            const rel=b.vx*nx+b.vy*ny;
            if (rel<0) {
              b.vx-=1.4*rel*nx; b.vy-=1.4*rel*ny; b.x+=nx*4; b.y+=ny*4;
              // звук удара об пег — с тротлингом (отскоков много, иначе «трещит»)
              if (this.tick - (this._lastPegSnd||0) > 0.05) { this._lastPegSnd=this.tick; window.Sound && Sound.play('peg'); }
            }
          }
        }
        for (let i=0;i<B.length;i++) {
          const a=B[i]; if (a.dead) continue;
          for (let j=i+1;j<B.length;j++) {
            const b=B[j]; if (b.dead) continue;
            const dx=b.x-a.x, dy=b.y-a.y, rs=a.r+b.r, d2=dx*dx+dy*dy;
            if (d2>=rs*rs) continue;
            const d=Math.sqrt(d2)||0.001, nx=dx/d, ny=dy/d;
            if (a.bomb||b.bomb) { this.bomb(a,b); continue; }
            if (a.special==='rainbow'||b.special==='rainbow') { this.rainbowMerge(a,b); continue; }
            if (a.value===b.value) { this.mergePair(a,b); continue; }
            this.sep(a,b,nx,ny,rs-d);
          }
        }
      }
      let changed=this.newBalls.length>0;
      for (const b of this.balls) { if (b.dead) { changed=true; } else { b.age+=dt; if (b.pop>0) b.pop=Math.max(0,b.pop-dt*3); } }
      if (changed) { this.balls=this.balls.filter(b=>!b.dead).concat(this.newBalls); this.newBalls=[]; }
      let over=false;
      for (const b of this.balls) { if (b.age>0.8 && Math.hypot(b.vx,b.vy)<16 && (b.y-b.r)<this.gameOverLine) { over=true; break; } }
      this.overflowT = over ? this.overflowT+dt : Math.max(0,this.overflowT-dt*2);
      if (this.overflowT>1.5 && !this.state.gameOver) {
        window.Platform && Platform.gameplayStop();
        window.Platform && Platform.complete && Platform.complete(this.state.score, 'all-time', { merges:this.runMerges||0, bestCombo:this.runBestCombo||0, maxTile:this.maxReached||0 });
        this.setState({gameOver:true});
      }
    }

    ballGfx(x,y,r,v,bomb,t,special) {
      const ctx=this.ctx;
      if (special==='rainbow') {
        ctx.save();
        if (t.glow) { ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=10; ctx.shadowOffsetY=4; }
        let grad;
        if (ctx.createConicGradient) {
          grad=ctx.createConicGradient(this.tick*1.4,x,y);
          const cs=['#ff5d5d','#ffb14a','#ffe14a','#5fd06a','#34c3ce','#5c8df0','#b98bff','#ff5d5d'];
          cs.forEach((c,i)=>grad.addColorStop(i/(cs.length-1),c));
        } else {
          grad=ctx.createRadialGradient(x-r*0.3,y-r*0.3,r*0.1,x,y,r);
          grad.addColorStop(0,'#ffe14a'); grad.addColorStop(0.5,'#5fd06a'); grad.addColorStop(1,'#5c8df0');
        }
        ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fillStyle=grad; ctx.fill();
        ctx.shadowBlur=0; ctx.shadowOffsetY=0;
        ctx.beginPath(); ctx.ellipse(x-r*0.26,y-r*0.36,r*0.4,r*0.25,-0.5,0,7); ctx.fillStyle='rgba(255,255,255,.5)'; ctx.fill();
        ctx.fillStyle='#fff'; ctx.font=`800 ${r*1.05}px 'Baloo 2','Nunito',sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.shadowColor='rgba(0,0,0,.3)'; ctx.shadowBlur=4; ctx.fillText('★',x,y+r*0.08);
        ctx.restore(); return;
      }
      if (bomb) {
        ctx.save();
        if (t.glow) { ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=12; ctx.shadowOffsetY=4; }
        ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fillStyle='#2b2b38'; ctx.fill();
        ctx.shadowBlur=0; ctx.shadowOffsetY=0;
        ctx.beginPath(); ctx.arc(x-r*0.28,y-r*0.32,r*0.34,0,7); ctx.fillStyle='rgba(255,255,255,.22)'; ctx.fill();
        ctx.strokeStyle='#c9a14a'; ctx.lineWidth=Math.max(2,r*0.12); ctx.lineCap='round';
        ctx.beginPath(); ctx.moveTo(x,y-r); ctx.quadraticCurveTo(x+r*0.4,y-r*1.35,x+r*0.62,y-r*1.18); ctx.stroke();
        ctx.beginPath(); ctx.arc(x+r*0.66,y-r*1.14,r*0.16+Math.sin(this.tick*14)*r*0.05,0,7); ctx.fillStyle='#ff7a3d'; ctx.fill();
        ctx.restore(); return;
      }
      const col=this.colorFor(v);
      const light=this.mix(col,255,255,255,.5), dark=this.mix(col,0,0,0,.22);
      ctx.save();
      if (t.glow) { ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=10; ctx.shadowOffsetY=4; }
      const g=ctx.createRadialGradient(x-r*0.32,y-r*0.42,r*0.15,x,y+r*0.12,r*1.18);
      g.addColorStop(0,light); g.addColorStop(0.45,col); g.addColorStop(1,dark);
      ctx.beginPath(); ctx.arc(x,y,r,0,7); ctx.fillStyle=g; ctx.fill();
      ctx.shadowBlur=0; ctx.shadowOffsetY=0;
      ctx.lineWidth=Math.max(1.5,r*0.1); ctx.strokeStyle=this.mix(col,0,0,0,0.32); ctx.globalAlpha=0.5;
      ctx.beginPath(); ctx.arc(x,y,r-ctx.lineWidth*0.5,Math.PI*0.15,Math.PI*0.85); ctx.stroke(); ctx.globalAlpha=1;
      ctx.beginPath(); ctx.ellipse(x-r*0.26,y-r*0.36,r*0.42,r*0.27,-0.5,0,7); ctx.fillStyle='rgba(255,255,255,.55)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x+r*0.32,y-r*0.26,r*0.1,0,7); ctx.fillStyle='rgba(255,255,255,.6)'; ctx.fill();
      const fs=Math.max(11, r*(v<10?0.95:v<100?0.8:v<1000?0.62:0.5));
      ctx.font=`800 ${fs}px 'Baloo 2','Nunito',sans-serif`; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.lineWidth=Math.max(2,fs*0.18); ctx.strokeStyle='rgba(0,0,0,.22)'; ctx.lineJoin='round'; ctx.strokeText(v,x,y+r*0.04);
      ctx.fillStyle='#fff'; ctx.fillText(v,x,y+r*0.04);
      ctx.restore();
    }

    predictPath(x,r) {
      const pts=[{x,y:this.dropY}]; let best=null; const reach=r+7;
      for (const p of this.pegs) {
        if (p.y<=this.dropY+r) continue;
        const dx=x-p.x; if (Math.abs(dx)>=reach) continue;
        const cy=p.y-Math.sqrt(reach*reach-dx*dx);
        if (cy<=this.dropY+r) continue;
        if (!best||cy<best.cy) best={cy,dx};
      }
      if (!best) { pts.push({x,y:this.H-this.M}); return pts; }
      pts.push({x,y:best.cy});
      const dir=best.dx>0?1:best.dx<0?-1:1, ang=Math.PI/4.4, len=80;
      pts.push({x:x+dir*Math.sin(ang)*len,y:best.cy+Math.cos(ang)*len});
      pts.bounced=true; return pts;
    }

    draw() {
      const ctx=this.ctx; if (!ctx||this.state.screen!=='game') return;
      const t=this.activeTheme();
      const W=this.W, H=this.H;
      ctx.clearRect(0,0,W,H);
      ctx.save(); this.rr(ctx,5,5,W-10,H-10,20); ctx.clip();
      if (this.shake>0.3) ctx.translate((Math.random()*2-1)*this.shake, (Math.random()*2-1)*this.shake);
      const bg=ctx.createLinearGradient(0,0,0,H); bg.addColorStop(0,t.field0); bg.addColorStop(1,t.field1); ctx.fillStyle=bg;
      ctx.fillRect(-20,-20,W+40,H+40);
      const lvlTint = this.level>=2 ? 'rgba(230,120,40,0.16)' : this.level>=1 ? 'rgba(130,80,225,0.16)' : '';
      if (lvlTint) { ctx.fillStyle=lvlTint; ctx.fillRect(0,0,W,H); }
      ctx.save(); ctx.strokeStyle=t.grid; ctx.lineWidth=1;
      for (let gx=39; gx<W; gx+=39) { ctx.beginPath(); ctx.moveTo(gx,0); ctx.lineTo(gx,H); ctx.stroke(); }
      for (let gy=39; gy<H; gy+=39) { ctx.beginPath(); ctx.moveTo(0,gy); ctx.lineTo(W,gy); ctx.stroke(); }
      ctx.restore();
      ctx.save(); ctx.setLineDash([6,9]); ctx.lineWidth=2; ctx.globalAlpha=0.55; ctx.strokeStyle=t.line;
      ctx.beginPath(); ctx.moveTo(this.M,this.gameOverLine); ctx.lineTo(W-this.M,this.gameOverLine); ctx.stroke(); ctx.restore();
      // Боковые «стены» из матового стекла: заполняют карманы между рамкой и зигзагом
      // по крайним пегам — это часть стены, а не тонкая линия. Полупрозрачное молочное
      // тело + оттенок рамки + светящаяся внутренняя кромка (лип стекла).
      if (this.leftWall) {
        const glass = (wall, fx) => {
          // Контур стекла — «пила»: впадины уже на рамке (fx), остриями внутрь, поэтому
          // заливка распадается на отдельные треугольные зубцы (как в классическом Plinko).
          const yTop=wall[0].y, yBot=wall[wall.length-1].y;
          ctx.save();
          ctx.beginPath(); ctx.moveTo(fx, yTop);
          for (const p of wall) ctx.lineTo(p.x, p.y);
          ctx.lineTo(fx, yBot); ctx.closePath(); ctx.clip();
          // молочное тело — мягкий вертикальный градиент
          const gb=ctx.createLinearGradient(0,yTop,0,yBot);
          gb.addColorStop(0,'rgba(255,255,255,0.16)'); gb.addColorStop(1,'rgba(255,255,255,0.07)');
          ctx.fillStyle=gb; ctx.fillRect(0,0,W,H);
          // оттенок рамки (матовая «дымка»)
          ctx.fillStyle=this.hexA(t.frame,0.10); ctx.fillRect(0,0,W,H);
          // блик у рамки — горизонтальный градиент от стенки внутрь
          const dir = fx<W/2 ? 1 : -1;
          const gh=ctx.createLinearGradient(fx,0,fx+dir*46,0);
          gh.addColorStop(0,'rgba(255,255,255,0.22)'); gh.addColorStop(1,'rgba(255,255,255,0)');
          ctx.fillStyle=gh; ctx.fillRect(0,0,W,H);
          ctx.restore();
          // внутренняя кромка-лип (светящаяся) — по всему контуру, вкл. верхний/нижний слант
          ctx.save();
          ctx.beginPath(); ctx.moveTo(fx, yTop);
          for (const p of wall) ctx.lineTo(p.x, p.y);
          ctx.lineTo(fx, yBot);
          ctx.lineJoin='miter'; ctx.miterLimit=4; ctx.lineCap='round';
          ctx.lineWidth=2.5; ctx.strokeStyle=this.hexA(t.frame,0.8);
          if (t.glow){ctx.shadowColor=this.hexA(t.frame,0.6); ctx.shadowBlur=8;}
          ctx.stroke();
          ctx.restore();
        };
        glass(this.leftWall, this.M);
        glass(this.rightWall, W-this.M);
      }
      const pr=this.boldPegs===false?5.5:7;
      for (const p of this.pegs) {
        ctx.save();
        if (t.glow) { ctx.shadowColor='rgba(0,0,0,.5)'; ctx.shadowBlur=5; ctx.shadowOffsetY=2; }
        ctx.beginPath(); ctx.arc(p.x,p.y,pr,0,7); ctx.fillStyle=t.peg; ctx.fill();
        ctx.shadowBlur=0; ctx.shadowOffsetY=0;
        ctx.beginPath(); ctx.arc(p.x-pr*0.28,p.y-pr*0.3,pr*0.42,0,7); ctx.fillStyle=t.pegHi; ctx.fill();
        ctx.restore();
      }
      for (const p of this.particles) {
        const k=p.life/p.dur;
        if (p.spark) {
          ctx.save(); ctx.globalAlpha=Math.max(0,1-k); ctx.fillStyle=p.color;
          ctx.beginPath(); ctx.arc(p.x,p.y,Math.max(0.5,p.r*(1-k*0.55)),0,7); ctx.fill(); ctx.restore();
        } else {
          const rr=p.r+(p.maxR-p.r)*k;
          ctx.save(); ctx.globalAlpha=(1-k)*0.7; ctx.strokeStyle=p.color; ctx.lineWidth=Math.max(1,(1-k)*4);
          ctx.beginPath(); ctx.arc(p.x,p.y,rr,0,7); ctx.stroke(); ctx.restore();
        }
      }
      for (const b of this.balls) this.ballGfx(b.x,b.y,b.r*(1+0.22*(b.pop||0)),b.value,b.bomb,t,b.special);
      // Анимация удара: головка молотка садится на ВЕРХ шара, диагональный замах с отскоком.
      if (this.hammerFx) {
        const fx=this.hammerFx, k=fx.t/fx.dur;
        const drop = k<0.4 ? (1-k/0.4) : 0;                          // 1→0: опускается на шар
        const bounce = k>=0.4 ? Math.sin((k-0.4)/0.6*Math.PI)*6 : 0;  // лёгкий отскок после удара
        const cy = fx.y - fx.r - 4 - 30*drop - bounce;               // головка на верх шара
        this.drawHammerCanvas(fx.x, cy, 1.2, 0.42 + 0.5*drop);       // замах справа-сверху → удар
      }
      // Курсор-молоток у указателя, пока молоток выбран (десктоп-ховер).
      if (this.hammerArmed && !this.hammerFx && this.hammerX!=null && !this.state.gameOver && !this.state.popup) {
        this.drawHammerCanvas(this.hammerX, this.hammerY - 4, 1, 0.42 + Math.sin(this.tick*4)*0.05);
      }
      if (!this.state.gameOver && !this.state.popup) {
        const am=(this.edgeX||this.M), v=this.current.value, r=this.bombArmed?this.BOMB_R:this.radiusFor(v), x=Math.max(am+r,Math.min(W-am-r,this.aimX));
        if (t.glow && !this.hammerArmed) {
          const c=this.colorFor(v); const gg=ctx.createRadialGradient(x,this.dropY,2,x,this.dropY,r*2.6);
          gg.addColorStop(0,this.hexA(c,0.5)); gg.addColorStop(1,this.hexA(c,0));
          ctx.fillStyle=gg; ctx.beginPath(); ctx.arc(x,this.dropY,r*2.6,0,7); ctx.fill();
        }
        if (!this.hammerArmed) {
          const path=this.predictPath(x,r);
          ctx.save(); ctx.setLineDash([3,9]); ctx.lineWidth=2; ctx.lineCap='round'; ctx.strokeStyle=this.hexA(this.colorFor(v),0.5);
          ctx.beginPath(); ctx.moveTo(path[0].x,path[0].y+r);
          for (let i=1;i<path.length;i++) ctx.lineTo(path[i].x,path[i].y);
          ctx.stroke();
          if (path.bounced) { ctx.setLineDash([]); ctx.globalAlpha=0.55; ctx.fillStyle=this.colorFor(v); ctx.beginPath(); ctx.arc(path[1].x,path[1].y,3.4,0,7); ctx.fill(); }
          ctx.restore();
          const pulse=1+Math.sin(this.tick*4)*0.03;
          this.ballGfx(x,this.dropY,r*pulse,v,this.bombArmed,t,this.current.special);
        }
      }
      if (this.flashT>0) { const k=this.flashT/0.6; ctx.fillStyle=`rgba(${this.flashColor},${k*0.5})`; ctx.fillRect(0,0,W,H); }
      if (this.overflowT>0.2) { ctx.fillStyle=`rgba(255,70,70,${0.05+0.12*Math.min(1,this.overflowT)})`; ctx.fillRect(0,0,W,this.gameOverLine+30); }
      ctx.restore();
      ctx.save(); ctx.lineWidth=5; ctx.strokeStyle=t.frame; if (t.glow) { ctx.shadowColor=t.frame; ctx.shadowBlur=14; }
      this.rr(ctx,3,3,W-6,H-6,22); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.lineWidth=1.5; ctx.strokeStyle='rgba(255,255,255,.4)'; this.rr(ctx,5.5,5.5,W-11,H-11,19); ctx.stroke(); ctx.restore();
      // Маска по форме поля: всё, что вышло за рамку (ореол свечения рамки в цвете
      // скина, субпиксельные слайверы), делаем прозрачным — в углах остаётся только
      // общий фон экрана. rr(0.5..) включает рамку целиком, срезается лишь внешнее свечение.
      ctx.save(); ctx.globalCompositeOperation='destination-in';
      this.rr(ctx,0.5,0.5,W-1,H-1,24.5); ctx.fillStyle='#000'; ctx.fill(); ctx.restore();
    }

    loop(now) {
      const dt=Math.min((now-this.lastT)/1000,0.033); this.lastT=now;
      // Во время рекламы / скрытой вкладки физику не двигаем (lastT при этом обновляется,
      // поэтому на возобновлении нет скачка dt). Последний кадр остаётся на экране.
      if (!this.paused) {
        try {
          this.step(dt); this.draw();
          this.syncLive();
        } catch (e) { console.error('LD loop error:', e&&e.message, e&&e.stack); }
      }
      this.raf=requestAnimationFrame((n)=>this.loop(n));
    }

    // Единая точка применения аудио. Глушим, если игра на паузе (реклама/скрытая вкладка)
    // ИЛИ если CrazyGames SDK выставил muteAudio (его приоритет над тумблерами в игре).
    _applyAudio() {
      const muted = this.paused || this._sdkMuted;
      if (window.Sound && Sound.setEnabled) Sound.setEnabled(muted ? false : this.state.sound);
      if (window.Music && Music.setEnabled) Music.setEnabled(muted ? false : this.state.music);
      if (!muted) { window.Sound && Sound.unlock && Sound.unlock(); window.Music && Music.kick && Music.kick(); }
    }
    // Реакция на смену mute-настройки CrazyGames (site chrome). Перетекает в _applyAudio.
    _applyMute(m) { this._sdkMuted = !!m; this._applyAudio(); }

    // Применяет паузу из двух источников (реклама / скрытая вкладка). Глушит звук на паузе.
    _applyPause() {
      const p = !!(this._adPaused || this._visHidden);
      if (p !== this.paused) {
        this.paused = p;
        // Маркеры геймплея для платформы: стоп на паузе/рекламе/скрытии,
        // старт при возврате в активную партию.
        if (window.Platform) {
          if (p) Platform.gameplayStop && Platform.gameplayStop();
          else if (this.state.screen==='game' && this.state.started && !this.state.gameOver) Platform.gameplayStart && Platform.gameplayStart();
        }
      }
      this._applyAudio();
    }


    // Имя для подписи в общем лидерборде (Firestore). Яндекс берёт имя из аккаунта сам.
    // Имя: с платформы (Яндекс) → иначе авто «Игрок-XXXX». Один раз фиксируется в nick.
    genNick() {
      const py = (window.Platform && Platform.playerName) || '';
      if (py) return py.slice(0,16);
      const pid=localStorage.getItem('luckydrop_pid')||'';
      const suffix = pid ? pid.replace(/[^a-z0-9]/gi,'').slice(-4).toUpperCase() : String(1000+Math.floor(Math.random()*9000));
      return (this.state.lang==='ru'?'Игрок-':'Player-')+suffix;
    }
    ensureNick() { if (!this.state.nick) { const n=this.genNick(); store.set('luckydrop_nick',n); this.setState({nick:n}); } }
    setNick(v) { v=(v||'').trim().replace(/\s+/g,' ').slice(0,16); if (!v) return; store.set('luckydrop_nick',v); this.setState({nick:v}); }
    playerSubmitName() { return this.state.nick || this.genNick(); }

    // Отправка рекорда в лидерборд (дебаунс, чтобы не слать на каждом слиянии комбо).
    submitLeaderboard(best) {
      if (!window.Platform || !Platform.leaderboardSubmit) return;
      clearTimeout(this._lbT);
      this._lbT=setTimeout(()=>{ try { Platform.leaderboardSubmit(best, this.playerSubmitName()); } catch(e){} }, 2500);
    }

    // =========================================================================
    //  DOM: каркас (строится один раз) + перерисовка хрома.
    // =========================================================================
    buildSkeleton() {
      this.root.innerHTML = `
        <div id="hud"></div>
        <div id="screen-menu" class="screen"></div>
        <div id="screen-shop" class="screen"></div>
        <div id="screen-game" class="screen">
          <div id="game-hud"></div>
          <div id="field">
            <canvas id="cv" width="392" height="600" style="display:block;max-width:100%;max-height:100%;touch-action:none;cursor:pointer;"></canvas>
            <div id="combo-layer" style="position:absolute;left:50%;top:2px;transform:translateX(-50%);z-index:20;pointer-events:none;display:flex;justify-content:center;"></div>
            <div id="hint-layer"></div>
            <div id="gameover-layer"></div>
          </div>
          <div id="actionbar"></div>
        </div>
        <div id="popup-layer"></div>
        <div id="levelup-layer"></div>
        <div id="toast-layer"></div>`;
      this.el = {
        hud: this.root.querySelector('#hud'),
        menu: this.root.querySelector('#screen-menu'),
        shop: this.root.querySelector('#screen-shop'),
        game: this.root.querySelector('#screen-game'),
        gameHud: this.root.querySelector('#game-hud'),
        field: this.root.querySelector('#field'),
        cv: this.root.querySelector('#cv'),
        combo: this.root.querySelector('#combo-layer'),
        hint: this.root.querySelector('#hint-layer'),
        gameover: this.root.querySelector('#gameover-layer'),
        actionbar: this.root.querySelector('#actionbar'),
        popup: this.root.querySelector('#popup-layer'),
        levelup: this.root.querySelector('#levelup-layer'),
        toast: this.root.querySelector('#toast-layer'),
      };
      // статические стили экранов
      this.el.menu.style.cssText = this.el.shop.style.cssText = 'flex:1 1 auto;display:none;flex-direction:column;min-height:0;';
      this.el.game.style.cssText = 'flex:1 1 auto;display:none;flex-direction:column;min-height:0;';
      this.el.field.style.cssText = 'position:relative;flex:1 1 auto;min-height:0;display:flex;align-items:flex-end;justify-content:center;';
      this.setCanvas(this.el.cv);
      this.buildGameHud();
      this.buildActionBar();

      // делегирование кликов
      this.root.addEventListener('click', (e) => this.onClick(e));
      // ввод имени в профиле: запоминаем черновик, чтобы не терялся при перерисовке попапа
      this.root.addEventListener('input', (e) => { if (e.target && e.target.id==='nick-input') this._nickDraft = e.target.value; });
    }

    onClick(e) {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.getAttribute('data-act');
      const arg = btn.getAttribute('data-arg');
      window.Sound && Sound.unlock && Sound.unlock();   // разблокировка аудио по жесту (iframe Яндекса)
      window.Music && Music.kick && Music.kick();
      window.Sound && Sound.play('click');
      this.dispatch(act, arg);
    }
    dispatch(act, arg) {
      switch (act) {
        case 'goShop': return this.goShop();
        case 'goMenu': return this.goMenu();
        case 'play': return this.play();
        case 'newGame': return this.newGame();
        case 'openSettings': this._settingsBack = this.state.popup==='pause' ? 'pause' : null; return this.setState({popup:'settings'});
        case 'closeSettings': { const b=this._settingsBack; this._settingsBack=null; return this.setState({popup: b==='pause' ? 'pause' : null}); }
        case 'openProfile': this._nickDraft=null; return this.setState({popup:'profile'});
        case 'saveNick': { const el=this.root.querySelector('#nick-input'); if (el) this.setNick(el.value); this._nickDraft=null; return this.setState({popup:null}); }
        case 'openPause': window.Platform && Platform.gameplayStop && Platform.gameplayStop(); return this.setState({popup:'pause'});
        case 'openDaily': return this.setState({popup:'daily'});
        case 'openGoals': return this.setState({popup:'goals'});
        case 'closePopup': return this.setState({popup:null});
        case 'resume': if (this.state.started && !this.state.gameOver) window.Platform && Platform.gameplayStart && Platform.gameplayStart(); return this.setState({popup:null});
        case 'armBomb': return this.armBomb();
        case 'armHammer': return this.armHammer();
        case 'themeLight': return this.setTheme('light');
        case 'themeDark': return this.setTheme('dark');
        case 'soundOn': return this.setSnd(true);
        case 'soundOff': return this.setSnd(false);
        case 'musicOn': return this.setMusic(true);
        case 'musicOff': return this.setMusic(false);
        case 'claimDaily': return this.claimDaily();
        case 'watchAdCoins': return this.watchAdCoins();
        case 'watchAdBomb': return this.watchAdBomb();
        case 'watchAdRefill': return this.watchAdRefill();
        case 'refillToShop': return this.refillToShop();
        case 'share': return this.shareResult();
        case 'setAvatar': return this.setAvatar(Number(arg));
        case 'buyItem': return this.buyItem(this.SHOP[Number(arg)]);
        case 'pickSkin': { const s=this.SKINS.find(k=>k.id===arg); if (s) { if (this.ownedSkin(s)) this.selectSkin(s.id); else this.buySkin(s); } return; }
        case 'claimGoal': return this.claimGoal(arg);
        case 'goalsTabGoals': return this.setState({goalsTab:'goals'});
        case 'goalsTabAch': return this.setState({goalsTab:'ach'});
      }
    }

    mount() {
      window.addEventListener('pointermove', (e)=>this.onMove(e));
      window.addEventListener('pointerup', ()=>this.onUp());
      window.addEventListener('resize', ()=>this.fit());
      window.addEventListener('pagehide', ()=>{ try { Platform && Platform.flush(snapshot()); } catch(e){} });
      // Запрет контекстного меню/выделения над игрой (требование Яндекса 1.6/1.8).
      window.addEventListener('contextmenu', (e)=>e.preventDefault());
      // Пауза игры на время рекламы (платформа дёргает onPause) и при скрытии вкладки.
      // Два независимых источника сводим через флаги, итог — их ИЛИ.
      window.Platform && Platform.onPause && Platform.onPause((p)=>{ this._adPaused=!!p; this._applyPause(); });
      window.Platform && Platform.onExit && Platform.onExit(()=>Platform.flush(snapshot()));
      document.addEventListener('visibilitychange', ()=>{ this._visHidden=document.hidden; this._applyPause(); });
      // CrazyGames mute-audio (site chrome): подписка + начальное значение после init SDK.
      // muteAudio имеет приоритет над тумблерами Sound/Music в настройках игры.
      window.Platform && Platform.onMute && Platform.onMute((m)=>this._applyMute(m));
      window.Platform && Platform.ready && Platform.ready.then(()=>this._applyMute(Platform.muted));
      this.level=0; this.maxReached=0; this.setupPegs(0);
      this.current=this.randSpawn(); this.next=this.randSpawn();
      this.fit();
      const upd={ nextValue:this.nextDisp() };
      // Самый первый запуск — сразу открываем игровое ПОЛЕ (без меню и попапа ежедневки):
      // поле уже собрано, started=false → видна подсказка «веди и отпусти», первый тап = бросок.
      // Со следующих запусков стартуем в меню и (если доступна) показываем ежедневку.
      const firstLaunch = !store.bool('luckydrop_seen', false);
      if (firstLaunch) { store.set('luckydrop_seen', 1); upd.screen='game'; upd.popup='tip'; }   // поле + подсказка про слияние
      else if (this.dailyAvail()) upd.popup='daily';
      this.setState(upd);
      this.applyRender();
      this.timer=setInterval(()=>this.tickClock(),1000);
      this.lastT=performance.now();
      this.raf=requestAnimationFrame((n)=>this.loop(n));
      window.Platform && Platform.gameReady();
      this.syncPlatformAchievements();
      if (this.state.screen==='menu') window.Platform && Platform.showSticky && Platform.showSticky();
      this.ensureNick();
      if (this._debugOn()) this.buildDebugPanel();
    }

    // ===== DEV-панель — только по СКРЫТОМУ триггеру (чтобы игрок не включил «+монеты»):
    // флаг localStorage luckydrop_dev=1 ИЛИ неочевидный параметр ?lddev=1. Слово «debug»
    // не используется. В обычной игре и в сборке панель скрыта. =====
    _debugOn() { try { return location.search.indexOf('lddev=1')>=0 || localStorage.getItem('luckydrop_dev')==='1'; } catch(e){ return false; } }
    buildDebugPanel() {
      const p=document.createElement('div');
      p.style.cssText='position:fixed;left:6px;top:6px;z-index:9999;display:flex;flex-direction:column;gap:4px;font:700 11px sans-serif;';
      const mk=(label,fn)=>{ const b=document.createElement('button'); b.textContent=label; b.style.cssText='cursor:pointer;padding:5px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.27);background:rgba(20,26,58,.92);color:#fff;text-align:left;'; b.addEventListener('click',(e)=>{ e.stopPropagation(); fn(); }); p.appendChild(b); };
      mk('▲ След. уровень', ()=>this.dbgNextLevel());
      mk('⚑ Завершить игру', ()=>this.dbgEndGame());
      mk('● Бросить 256', ()=>this.dbgDropBig(256));
      mk('+500 монет', ()=>this.gainCoins(500));
      mk('+1 бомба', ()=>this.dbgGive('bombs'));
      mk('+1 молоток', ()=>this.dbgGive('hammers'));
      mk('↻ Новая игра', ()=>this.newGame());
      mk('🆕 Первый запуск', ()=>this.dbgFirstLaunch());
      // Аудио-диагностика (читается прямо на платформе): состояние контекста, загрузка
      // сэмплов, статус музыки, среда SDK. Помогает понять, почему нет звука.
      const audio=document.createElement('div');
      audio.style.cssText='margin-top:4px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,210,74,.5);background:rgba(20,26,58,.95);color:#FFE08A;max-width:200px;white-space:pre-wrap;line-height:1.4;';
      p.appendChild(audio);
      const upd=()=>{ try {
        const s=window.Sound&&Sound.diag?Sound.diag():{}; const m=window.Music&&Music.diag?Music.diag():{};
        const env=(window.Platform&&Platform.env)||'?';
        audio.textContent='AUDIO  env:'+env
          +'\nctx:'+s.ctx+'  sfx:'+s.sfx+'  on:'+s.on
          +'\nmus:'+m.mus+' net:'+m.net+' rdy:'+m.rdy+' err:'+m.err+' on:'+m.on
          +'\nsnd/mus state:'+this.state.sound+'/'+this.state.music;
      } catch(e){ audio.textContent='diag err: '+(e&&e.message); } };
      upd(); clearInterval(this._diagT); this._diagT=setInterval(upd, 500);
      document.body.appendChild(p);
    }
    // Сброс «первого запуска» — снимает флаг и сразу показывает поле + подсказку (как у нового игрока).
    dbgFirstLaunch() {
      try { localStorage.removeItem('luckydrop_seen'); } catch (e) {}
      this.newGame();
      this.setState({ screen:'game', popup:'tip' });
    }
    dbgNextLevel() {
      this.level=Math.min((this.level||0)+1, 8);
      this.maxReached=Math.max(this.maxReached||0, 512*Math.pow(4, this.level-1));   // чтобы checkLevel не сбросил
      this.setupPegs(this.level);
      this.current=this.randSpawn(); this.next=this.randSpawn();
      this.flashT=0.6; this.flashColor='90,200,120';
      this.setState({nextValue:this.nextDisp()});
    }
    dbgEndGame() { window.Platform && Platform.gameplayStop(); this.setState({gameOver:true}); }
    dbgDropBig(v) {
      if (this.state.screen!=='game'||this.state.gameOver) return;
      this.balls.push({x:this.W/2, y:this.dropY, vx:0, vy:30, value:v, r:this.radiusFor(v), age:0, pop:.5, dead:false, bomb:false, special:null});
      if (v>this.maxReached) { this.maxReached=v; this.checkLevel(); }
      if (!this.state.started) { window.Platform && Platform.gameplayStart(); this.setState({started:true}); }
    }
    dbgGive(kind) { const v=(this.state[kind]||0)+1; store.set('luckydrop_'+kind, v); this.setState({[kind]:v}); }

    fit() {
      const w=window.innerWidth, h=window.innerHeight;
      // Широкий вьюпорт → десктоп: вписываем рамку с полем, вокруг анимированный фон.
      // Узкий портретный → телефон: масштабируем во весь экран (без лимита ×1).
      const desktop = (w/h) >= 0.75;
      let s;
      if (desktop) {
        // Десктоп: рамка во всю высоту (без полей сверху/снизу), по бокам — анимир. фон.
        s = Math.min(w/392, h/852);
      } else {
        // Телефон: при близком соотношении заполняем ЭКРАН ЦЕЛИКОМ (cover, лёгкая
        // обрезка по краю), при сильно «широком» телефоне — вписываем (чтобы не срезать
        // HUD/кнопки).
        const cover = Math.max(w/392, h/852), contain = Math.min(w/392, h/852);
        const crop = Math.max((cover*392 - w)/w, (cover*852 - h)/h);
        s = crop <= 0.08 ? cover : contain;
      }
      s = Math.max(0.1, s);
      const frame=document.getElementById('frame');
      if (frame) frame.style.transform='scale('+s+')';
      const b=document.body;
      if (b) { b.classList.toggle('is-desktop', desktop); b.classList.toggle('is-mobile', !desktop); }
    }

    tickClock() {
      const sInfo=this.streakInfo();
      if (sInfo.avail!==this._wasAvail) { this._wasAvail=sInfo.avail; this.markDirty(); return; }
      const remain=Math.max(0, 12*3600*1000-(Date.now()-Number(localStorage.getItem('luckydrop_daily')||0)));
      const s=this.fmtTimer(remain);
      const badge=this.root.querySelector('#daily-badge');
      if (badge && !sInfo.avail) badge.textContent=s;
      const tmr=this.root.querySelector('#daily-timer');
      if (tmr) tmr.textContent=s;
    }

    // ===== полная перерисовка хрома (по изменению структуры/экрана) =====
    applyRender() {
      const u = this.UI[this.state.theme] || this.UI.dark;
      this.root.style.background = u.screenBg; // #app фон (тема)
      const isMenu=this.state.screen==='menu', isShop=this.state.screen==='shop', isGame=this.state.screen==='game';
      window.Music && Music.setScreen && Music.setScreen(this.state.screen);   // меню↔игра трек
      this.el.hud.style.display = (isMenu||isShop) ? 'block' : 'none';
      this.el.menu.style.display = isMenu ? 'flex' : 'none';
      this.el.shop.style.display = isShop ? 'flex' : 'none';
      this.el.game.style.display = isGame ? 'flex' : 'none';

      if (isMenu||isShop) this.renderHud(u);
      if (isMenu) this.renderMenu(u);
      if (isShop) this.renderShop(u);
      if (isGame) this.renderGameChrome(u);
      this.renderPopup(u);
      this.renderLevelup();
      this.renderToast();
    }

    // ---- верхний HUD (лобби + магазин) ----
    renderHud(u) {
      const A=this.AVATARS[this.state.avatar||0]||this.AVATARS[0];
      const T=this.T();
      const xpPct=Math.min(100,Math.round(((this.state.xp||0)/this.xpNeed(this.state.level||1))*100))+'%';
      this.el.hud.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px 6px;">
          <button data-act="openProfile" class="tap" style="display:flex;align-items:center;gap:9px;border:none;background:none;cursor:pointer;padding:0;">
            <div style="position:relative;width:42px;height:42px;border-radius:50%;background:linear-gradient(180deg,${A.c1},${A.c2});border:2.5px solid #fff;box-shadow:0 3px 7px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;">
              ${avatarSVG(A,30)}
              <span style="position:absolute;left:-7px;bottom:-7px;min-width:22px;height:22px;padding:0 4px;border-radius:999px;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#FFD86A,#F0961A);border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,.4);font-family:'Baloo 2',sans-serif;font-weight:800;font-size:12px;color:#fff;text-shadow:0 1px 0 rgba(150,70,0,.45);">${this.state.level}</span>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-start;gap:3px;">
              <span style="font-size:12px;font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.3);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${(this.state.nick||T.player)}</span>
              <div style="width:96px;height:8px;border-radius:6px;background:rgba(0,0,0,.32);box-shadow:inset 0 1px 2px rgba(0,0,0,.4);overflow:hidden;">
                <div style="width:${xpPct};height:100%;border-radius:6px;background:linear-gradient(90deg,#FFD24A,#FF9E2A);box-shadow:inset 0 1px 0 rgba(255,255,255,.6);transition:width .35s ease;"></div>
              </div>
            </div>
          </button>
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="display:flex;align-items:center;gap:6px;padding:5px 6px 5px 11px;border-radius:999px;background:${u.pill};border:${u.pillBorder};box-shadow:${u.pillShadow};">
              ${COIN(18)}
              <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;">${this.state.coins}</span>
              <button data-act="goShop" class="tap" style="width:25px;height:25px;border-radius:50%;border:2px solid #BFF0B0;cursor:pointer;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#5FD06A,#33A94B);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 2px 0 #1E8A37;">${PLUS(13)}</button>
            </div>
            <button data-act="openSettings" class="press" style="width:38px;height:38px;border-radius:13px;border:2.5px solid #8FC0FF;cursor:pointer;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.45),0 4px 0 #1B4FB0,0 7px 10px rgba(0,0,0,.3);">${GEAR}</button>
          </div>
        </div>`;
    }

    // ---- ЛОББИ ----
    renderMenu(u) {
      const T=this.T();
      const sInfo=this.streakInfo(), avail=sInfo.avail;
      const remain=Math.max(0, 12*3600*1000-(Date.now()-Number(localStorage.getItem('luckydrop_daily')||0)));
      const dailyTimer=this.fmtTimer(remain);
      const dailyCircleBg = avail ? 'linear-gradient(180deg,#FFD24A,#F0961A)' : 'linear-gradient(180deg,#3a5a92,#27406e)';
      const dailyBorder = avail ? '3px solid #FFE7A3' : '3px solid rgba(255,255,255,.2)';
      const dailyAnim = avail ? 'animation:ld-glow 1.8s ease-in-out infinite;' : 'box-shadow:0 5px 12px rgba(0,0,0,.3);';
      const dailyBadge = avail ? T.ready : dailyTimer;
      const inProgress=this.state.started && !this.state.gameOver;

      // цели: есть ли готовая к получению
      const goalsDot=this.goalsReady();

      // Цели на главном экране (заменяют убранную панель рейтинга). Каждая строка —
      // прогресс-бар + награда, при выполнении — кнопка «Claim» (claimGoal).
      const goalRows=this.activeGoals().map(g=>{
        const ready=g.stat>=g.target;
        const pct=Math.min(100,Math.round(g.stat/g.target*100))+'%';
        const right = ready
          ? `<button data-act="claimGoal" data-arg="${g.type}" class="press-sm" style="flex:0 0 auto;cursor:pointer;border:2px solid #BFF0B0;padding:6px 12px;border-radius:11px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;color:#fff;background:linear-gradient(180deg,#5FD06A,#33A94B);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 3px 0 #1E8A37;">${T.claim}</button>`
          : `<span style="flex:0 0 auto;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:10px;color:rgba(255,255,255,.55);white-space:nowrap;">${Math.min(g.stat,g.target)} / ${g.target}</span>`;
        const border=ready?'2px solid #FFD24A':u.cardBorder;
        return `<div style="display:flex;align-items:center;gap:10px;padding:11px 13px;border-radius:15px;background:${u.card};border:${border};box-shadow:${u.cardShadow};">
          <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-weight:800;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.goalLabel(g)}</span>
              <span style="display:flex;align-items:center;gap:3px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;color:#FFD24A;white-space:nowrap;">${COIN_PLAIN(11)}+${g.reward}</span>
            </div>
            <div style="position:relative;height:7px;border-radius:5px;background:rgba(0,0,0,.3);box-shadow:inset 0 1px 2px rgba(0,0,0,.4);overflow:hidden;"><div style="position:absolute;left:0;top:0;bottom:0;width:${pct};border-radius:5px;background:linear-gradient(90deg,#FFD24A,#FF9E2A);box-shadow:inset 0 1px 0 rgba(255,255,255,.5);"></div></div>
          </div>${right}
        </div>`;
      }).join('');

      const logoLetters = (word, colors) => word.split('').map((ch,i)=>`<span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:50px;-webkit-text-stroke:3.5px #12317a;paint-order:stroke fill;text-shadow:0 4px 0 #12317a,0 8px 10px rgba(0,0,0,.4);color:${colors[i]};">${ch}</span>`).join('');

      this.el.menu.innerHTML = `
        <div class="ld-scroll" style="flex:1 1 auto;display:flex;flex-direction:column;align-items:center;justify-content:safe center;overflow-y:auto;padding:10px 20px calc(14px + env(safe-area-inset-bottom));min-height:0;">
          <div style="display:flex;align-items:flex-end;gap:11px;height:46px;margin-top:4px;">
            <span style="width:33px;height:33px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#ffb4d9,#E94FA0 72%);display:flex;align-items:center;justify-content:center;color:#fff;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;box-shadow:inset 0 2px 3px rgba(255,255,255,.5),0 6px 12px rgba(0,0,0,.3);animation:ld-float 4s ease-in-out infinite;">2</span>
            <span style="width:43px;height:43px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#bdef96,#7BC24B 72%);display:flex;align-items:center;justify-content:center;color:#fff;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:18px;box-shadow:inset 0 2px 4px rgba(255,255,255,.5),0 7px 14px rgba(0,0,0,.3);animation:ld-float2 4.4s ease-in-out infinite;">4</span>
            <span style="width:33px;height:33px;border-radius:50%;background:radial-gradient(circle at 34% 30%,#9ee9f0,#34C3CE 72%);display:flex;align-items:center;justify-content:center;color:#fff;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;box-shadow:inset 0 2px 3px rgba(255,255,255,.5),0 6px 12px rgba(0,0,0,.3);animation:ld-float 4.8s ease-in-out infinite;">8</span>
          </div>
          <div style="margin-top:8px;text-align:center;animation:ld-bob 5s ease-in-out infinite;">
            <div style="line-height:.86;">${logoLetters('LUCKY',['#36C6F0','#5C8DF0','#6FD15A','#FFC23A','#FF8F3A'])}</div>
            <div style="line-height:.86;margin-top:2px;">${logoLetters('DROP',['#FF6FA3','#B98BFF','#36C6F0','#6FD15A'])}</div>
          </div>
          <div style="display:flex;gap:20px;margin-top:14px;">
            <button data-act="openDaily" style="cursor:pointer;border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:5px;">
              <div style="width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:${dailyBorder};background:${dailyCircleBg};${dailyAnim}">${GIFT}</div>
              <span id="daily-badge" style="font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35);min-width:60px;text-align:center;">${dailyBadge}</span>
            </button>
            <button data-act="openGoals" style="position:relative;cursor:pointer;border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:5px;">
              <div style="width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:3px solid #C6A6FF;background:linear-gradient(180deg,#A66BFF,#7B3FE0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 5px 12px rgba(0,0,0,.32);${goalsDot?'animation:ld-goalglow 1.3s ease-in-out infinite;':''}">${CHECKLIST}</div>
              <span style="font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35);">${T.goals}</span>
              ${goalsDot?`<span style="position:absolute;top:-2px;right:8px;width:17px;height:17px;border-radius:50%;background:linear-gradient(180deg,#FF6FA3,#D63E7D);border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.35);animation:ld-badgepulse 1.1s ease-in-out infinite;"></span>`:''}
            </button>
            <button data-act="goShop" style="cursor:pointer;border:none;background:none;display:flex;flex-direction:column;align-items:center;gap:5px;">
              <div style="width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:3px solid #8FC0FF;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 5px 12px rgba(0,0,0,.32);">${BAG(28)}</div>
              <span style="font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35);">${T.shop}</span>
            </button>
          </div>
          <button data-act="play" class="press-lg" style="margin-top:16px;width:100%;border:3.5px solid #FFE7A3;cursor:pointer;padding:16px;border-radius:26px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:23px;letter-spacing:.5px;color:#fff;background:linear-gradient(180deg,#FFD24A 0%,#F7A81E 55%,#F0961A 100%);box-shadow:inset 0 3px 0 rgba(255,255,255,.7),inset 0 -5px 0 rgba(176,88,10,.5),0 8px 0 #B96810,0 15px 22px rgba(0,0,0,.4);text-shadow:0 2px 0 rgba(150,70,0,.5);">${inProgress?T.resumeP:T.play}</button>
          <div style="margin-top:16px;width:100%;display:flex;flex-direction:column;padding:14px 15px 15px;border-radius:22px;background:${u.panel};border:${u.panelBorder};box-shadow:${u.panelShadow};">
            <button data-act="openGoals" style="display:flex;align-items:center;justify-content:space-between;width:100%;background:none;border:none;cursor:pointer;padding:0 1px;margin-bottom:12px;">
              <span style="display:flex;align-items:center;gap:7px;font-size:12px;font-weight:800;letter-spacing:1px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.3);">${TROPHY_S('#FFD24A',15)}${T.goalsTitle}</span>
              <span style="display:flex;align-items:center;gap:3px;font-size:11px;font-weight:800;color:rgba(255,255,255,.5);">${T.tabAch}<span style="font-size:15px;line-height:1;">›</span></span>
            </button>
            <div style="display:flex;flex-direction:column;gap:11px;">${goalRows}</div>
          </div>
        </div>`;
    }

    // ---- МАГАЗИН ----
    renderShop(u) {
      const T=this.T();
      const items=this.SHOP.map((it,i)=>{
        const aff=this.state.coins>=it.cost;
        const icon = it.kind==='bomb'?BOMB_SMALL(26):HAMMER_SHOP(26);
        const label=(it.kind==='bomb'?T.bombT:T.hammerT)+' ×'+it.n;
        const btnBg=aff?'linear-gradient(180deg,#5FD06A,#33A94B)':'rgba(255,255,255,.12)';
        const btnTx=aff?'#fff':'rgba(255,255,255,.55)';
        const btnBorder=aff?'2.5px solid #BFF0B0':'2px solid rgba(255,255,255,.15)';
        const btnShadow=aff?'inset 0 1px 0 rgba(255,255,255,.5),0 3px 0 #1E8A37':'none';
        return `<div style="display:flex;align-items:center;gap:11px;padding:12px;border-radius:18px;background:${u.card};border:${u.cardBorder};box-shadow:${u.cardShadow};">
          <div style="width:42px;height:42px;flex:0 0 42px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.22);box-shadow:inset 0 2px 4px rgba(0,0,0,.3);">${icon}</div>
          <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0;">
            <span style="font-weight:800;font-size:13px;white-space:nowrap;color:#fff;">${label}</span>
            <button data-act="buyItem" data-arg="${i}" class="press-sm" style="display:flex;align-items:center;justify-content:center;gap:5px;cursor:pointer;border:${btnBorder};padding:7px 0;border-radius:11px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:13px;color:${btnTx};background:${btnBg};box-shadow:${btnShadow};">${COIN_PLAIN(14)}${it.cost}</button>
          </div>
        </div>`;
      }).join('');

      const skins=this.SKINS.map(s=>{
        const owned=this.ownedSkin(s), selected=s.id===this.state.skin;
        const lvlLock = s.unlock && (this.state.level||1)<s.unlock.level;
        const f=s.field||(this.THEMES[this.state.theme]||this.THEMES.dark);
        const pal=s.pal||this.PAL;
        const name=this.state.lang==='ru'?s.nameRu:s.nameEn;
        const showCoin = !owned && !lvlLock;
        const btnLabel = selected?T.selectedW : (owned?T.selectW : (lvlLock?('Lv.'+s.unlock.level):(''+(s.price||0))));
        const cardBorder = selected?'2.5px solid #FFD24A':u.cardBorder;
        const btnBg = selected?'rgba(255,210,74,.22)' : (lvlLock?'rgba(255,255,255,.08)' : (owned?'linear-gradient(180deg,#3D8BFF,#2768E0)':'linear-gradient(180deg,#5FD06A,#33A94B)'));
        const btnBorder = selected?'2px solid #FFD24A' : (lvlLock?'2px solid rgba(255,255,255,.15)':'2px solid rgba(255,255,255,.4)');
        const btnTx = lvlLock?'rgba(255,255,255,.6)':'#fff';
        return `<div style="display:flex;align-items:center;gap:11px;padding:11px;border-radius:18px;background:${u.card};border:${cardBorder};box-shadow:${u.cardShadow};">
          <div style="position:relative;width:46px;height:46px;flex:0 0 46px;border-radius:12px;overflow:hidden;background:linear-gradient(180deg,${f.field0},${f.field1});box-shadow:inset 0 2px 5px rgba(0,0,0,.35);">
            <span style="position:absolute;left:6px;bottom:7px;width:10px;height:10px;border-radius:50%;background:${pal[1]};box-shadow:0 1px 2px rgba(0,0,0,.3);"></span>
            <span style="position:absolute;left:18px;bottom:9px;width:13px;height:13px;border-radius:50%;background:${pal[3]};box-shadow:0 1px 2px rgba(0,0,0,.3);"></span>
            <span style="position:absolute;left:31px;bottom:7px;width:9px;height:9px;border-radius:50%;background:${pal[5]};box-shadow:0 1px 2px rgba(0,0,0,.3);"></span>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0;">
            <span style="font-weight:800;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${name}</span>
            <button data-act="pickSkin" data-arg="${s.id}" class="press-sm" style="display:flex;align-items:center;justify-content:center;gap:4px;cursor:pointer;border:${btnBorder};padding:7px 0;border-radius:11px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:12px;color:${btnTx};background:${btnBg};">${showCoin?`<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#F7B500"/><circle cx="12" cy="12" r="9.1" fill="none" stroke="#C98A00" stroke-width="1.5"/></svg>`:''}${btnLabel}</button>
          </div>
        </div>`;
      }).join('');

      this.el.shop.innerHTML = `
        <div style="flex:1 1 auto;display:flex;flex-direction:column;padding:6px 18px 14px;min-height:0;overflow:hidden;">
          <div style="display:flex;align-items:center;gap:12px;margin:4px 0 14px;">
            <button data-act="goMenu" class="press-sm" style="width:38px;height:38px;cursor:pointer;border:none;border-radius:13px;display:flex;align-items:center;justify-content:center;color:#fff;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 4px 0 #1B4FB0;">${CHEVRON_L}</button>
            <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:21px;color:#fff;text-shadow:0 2px 3px rgba(0,0,0,.3);">${T.shop}</span>
          </div>
          <span style="font-size:11px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.65);margin-bottom:9px;">${T.boosts}</span>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">${items}</div>
          <span style="font-size:11px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.65);margin:18px 0 9px;">${T.skinsSec}</span>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">${skins}</div>
        </div>`;
    }

    // ---- ИГРА: HUD и нижняя панель строятся один раз; значения — через syncLive ----
    buildGameHud() {
      this.el.gameHud.style.cssText='flex:0 0 auto;padding:12px 14px 6px;display:flex;flex-direction:column;gap:7px;';
      const u=this.UI[this.state.theme]||this.UI.dark;
      this.el.gameHud.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:7px;">
            <div id="gh-coinpill" style="display:flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;">${COIN_PLAIN(15)}<span id="gh-coins" style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;color:#fff;">0</span></div>
          </div>
          <button data-act="openPause" class="press" style="width:40px;height:40px;cursor:pointer;border-radius:13px;border:2.5px solid #8FC0FF;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.45),0 4px 0 #1B4FB0,0 7px 10px rgba(0,0,0,.3);">${PAUSE_ICON}</button>
        </div>
        <div style="display:flex;align-items:flex-end;justify-content:space-between;">
          <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
            <span id="gh-nextlabel" style="font-size:8px;font-weight:800;letter-spacing:1.5px;color:rgba(255,255,255,.7);">NEXT</span>
            <div id="gh-socket" style="width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;">
              <div id="gh-next" style="width:27px;height:27px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;color:#fff;box-shadow:inset 0 -2px 3px rgba(0,0,0,.2),0 1px 3px rgba(0,0,0,.3);">2</div>
            </div>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;line-height:1;">
            <span id="gh-scorelabel" style="font-size:11px;font-weight:800;letter-spacing:2px;color:#7FD8FF;text-shadow:0 0 8px rgba(80,200,255,.6);">SCORE</span>
            <span id="gh-score" style="font-size:38px;font-weight:800;font-family:'Baloo 2',sans-serif;color:#fff;text-shadow:0 0 18px rgba(90,200,255,.7),0 2px 2px rgba(0,0,0,.3);">0</span>
          </div>
          <div id="gh-bestpill" style="display:flex;flex-direction:column;align-items:center;line-height:1.05;padding:4px 10px;border-radius:11px;">
            <span id="gh-bestlabel" style="font-size:8px;font-weight:800;letter-spacing:1.5px;color:#FFD24A;">BEST</span>
            <span id="gh-best" style="font-size:16px;font-weight:800;font-family:'Baloo 2',sans-serif;color:#fff;">0</span>
          </div>
        </div>`;
      this.ghx = {
        coinpill:this.el.gameHud.querySelector('#gh-coinpill'),
        coins:this.el.gameHud.querySelector('#gh-coins'),
        socket:this.el.gameHud.querySelector('#gh-socket'), next:this.el.gameHud.querySelector('#gh-next'),
        score:this.el.gameHud.querySelector('#gh-score'), best:this.el.gameHud.querySelector('#gh-best'),
        bestpill:this.el.gameHud.querySelector('#gh-bestpill'),
        nextlabel:this.el.gameHud.querySelector('#gh-nextlabel'), scorelabel:this.el.gameHud.querySelector('#gh-scorelabel'), bestlabel:this.el.gameHud.querySelector('#gh-bestlabel'),
      };
    }

    buildActionBar() {
      this.el.actionbar.style.cssText='flex:0 0 auto;padding:3px 14px calc(26px + env(safe-area-inset-bottom));display:flex;justify-content:center;';
      this.el.actionbar.innerHTML = `
        <div style="display:inline-flex;align-items:stretch;gap:8px;padding:6px;border-radius:18px;background:rgba(0,0,0,.26);box-shadow:inset 0 2px 7px rgba(0,0,0,.45),inset 0 -1px 0 rgba(255,255,255,.05);">
          <button id="ab-bomb" data-act="armBomb" style="flex:0 0 138px;position:relative;cursor:pointer;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;padding:12px 10px;border-radius:15px;border:2.5px solid #A7EBA0;background:linear-gradient(180deg,#64D870 0%,#3EB052 58%,#33A148 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),inset 0 -3px 0 rgba(18,108,38,.5),0 4px 0 #1E8A37,0 7px 10px rgba(0,0,0,.28);">
            <span id="ab-bombcount" style="position:absolute;top:-7px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:linear-gradient(180deg,#7E5CE6,#5B3CC2);border:2px solid #fff;color:#fff;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,.4);">0</span>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="15" r="6.7" fill="#2C2C3A"/><circle cx="8.6" cy="12.6" r="2.1" fill="rgba(255,255,255,.28)"/><path d="M15 9l2-2.2" stroke="#FFE08A" stroke-width="2.2" stroke-linecap="round"/><circle cx="18.6" cy="4.8" r="1.9" fill="#FF7A3D"/></svg>
            <span id="ab-bomblabel" style="color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 2px rgba(0,0,0,.35);">Bomb</span>
          </button>
          <button id="ab-hammer" data-act="armHammer" style="flex:0 0 138px;position:relative;cursor:pointer;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;padding:12px 10px;border-radius:15px;border:2.5px solid #A7C8FF;background:linear-gradient(180deg,#4E97FF 0%,#2E72E8 58%,#2768E0 100%);box-shadow:inset 0 2px 0 rgba(255,255,255,.45),inset 0 -3px 0 rgba(18,58,138,.5),0 4px 0 #1B4FB0,0 7px 10px rgba(0,0,0,.28);">
            <span id="ab-hammercount" style="position:absolute;top:-7px;right:-5px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:linear-gradient(180deg,#B98BFF,#8A5BE0);border:2px solid #fff;color:#fff;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 5px rgba(0,0,0,.4);">0</span>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><g transform="rotate(42 12 12)"><rect x="4" y="7" width="14.5" height="5.6" rx="1.7" fill="#E6EBF2"/><rect x="4" y="7" width="4.6" height="5.6" rx="1.7" fill="#B6BFCF"/><rect x="11" y="12" width="2.5" height="9.2" rx="1.2" fill="#D9A86A"/></g></svg>
            <span id="ab-hammerlabel" style="color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 2px rgba(0,0,0,.35);">Hammer</span>
          </button>
        </div>`;
      this.abx = {
        bomb:this.el.actionbar.querySelector('#ab-bomb'), hammer:this.el.actionbar.querySelector('#ab-hammer'),
        bombcount:this.el.actionbar.querySelector('#ab-bombcount'), hammercount:this.el.actionbar.querySelector('#ab-hammercount'),
        bomblabel:this.el.actionbar.querySelector('#ab-bomblabel'), hammerlabel:this.el.actionbar.querySelector('#ab-hammerlabel'),
      };
    }

    // ---- структурные части игрового экрана (фон поля, надписи, overlay'и) ----
    renderGameChrome(u) {
      const T=this.T();
      // лейблы (язык)
      this.ghx.nextlabel.textContent=T.next; this.ghx.scorelabel.textContent=T.score; this.ghx.bestlabel.textContent=T.best;
      this.ghx.coinpill.style.cssText=`display:flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;background:${u.pill};border:${u.pillBorder};box-shadow:${u.pillShadow};`;
      this.ghx.bestpill.style.cssText=`display:flex;flex-direction:column;align-items:center;line-height:1.05;padding:4px 10px;border-radius:11px;background:${u.pill};border:${u.pillBorder};`;
      this.ghx.socket.style.background=u.socket;
      this.abx.bomblabel.textContent=T.bombT; this.abx.hammerlabel.textContent=T.hammerT;
      // Фон контейнера поля — прозрачный: само скруглённое поле рисует canvas, а углы
      // за скруглением и зазоры показывают общий фон экрана (screenBg), а не цвет скина.
      this.el.field.style.background='transparent';
      // hint / hammer-hint
      this.renderHint(u);
      // game over overlay
      this.renderGameOver(u);
    }

    renderHint(u) {
      const T=this.T();
      let html='';
      if (!this.state.started && !this.state.gameOver) {
        html += `<div style="position:absolute;left:50%;top:120px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;padding:8px 16px;border-radius:999px;background:${u.pill};border:${u.pillBorder};box-shadow:${u.pillShadow};color:#fff;font-size:12px;font-weight:700;white-space:nowrap;animation:ld-hint 1.6s ease-in-out infinite;pointer-events:none;">${ARROWS}${T.hintDrop}</div>`;
      }
      if (this.hammerArmed) {
        html += `<div style="position:absolute;left:50%;bottom:8px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;padding:9px 18px;border-radius:999px;background:linear-gradient(180deg,#3D8BFF,#2768E0);border:2px solid #8FC0FF;color:#fff;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 6px 16px rgba(0,0,0,.35);pointer-events:none;">${HAMMER_WHITE}${T.hintHammer}</div>`;
      }
      this.el.hint.innerHTML=html;
    }

    renderGameOver(u) {
      if (!this.state.gameOver) { this.el.gameover.innerHTML=''; return; }
      const T=this.T();
      const adGold={ bg:'linear-gradient(180deg,#FFD24A,#F0961A)', border:'2.5px solid #FFE7A3', sh:'inset 0 2px 0 rgba(255,255,255,.5),0 4px 0 #B96810' };
      const adDim={ bg:'rgba(255,255,255,.1)', border:'2px solid rgba(255,255,255,.18)', sh:'none' };
      const ac=this.state.adCoins?adDim:adGold;
      const bonus=Math.min(300, Math.round(this.runCoins||0));   // удвоение заработанного за раунд (кап 300)
      const coinsBtn = this.state.adCoins
        ? `${CHECK(15,'#fff',3)}${T.got}`
        : `<span style="position:absolute;top:-7px;left:10px;padding:1px 5px;border-radius:6px;font-size:8px;letter-spacing:.5px;color:#7a4a10;background:#FFE08A;box-shadow:0 1px 3px rgba(0,0,0,.3);">AD</span>${PLAY_TRI}×2 ${COIN_PLAIN(20)}+${bonus}`;
      this.el.gameover.innerHTML = `
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(6,16,52,.66);">
          <div style="display:flex;flex-direction:column;align-items:center;gap:11px;padding:28px 34px;border-radius:28px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 64px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
            <span style="font-size:12px;font-weight:800;letter-spacing:2px;color:rgba(255,255,255,.7);">${T.gameOver}</span>
            <span style="font-size:56px;font-weight:800;font-family:'Baloo 2',sans-serif;color:#fff;line-height:1;text-shadow:0 0 18px rgba(90,200,255,.6);">${this.state.score}</span>
            <span style="font-size:11px;font-weight:700;color:rgba(255,255,255,.6);">${T.best}&nbsp;&nbsp;${this.state.best}</span>
            <div style="display:flex;align-items:center;gap:5px;font-size:11px;font-weight:800;color:rgba(255,255,255,.72);">${this.state.lang==='ru'?'За раунд':'This round'} ${COIN_PLAIN(13)}<span style="color:#FFD24A;">+${this.runCoins||0}</span></div>
            <div style="width:100%;margin-top:4px;">
              <button data-act="watchAdCoins" class="press-sm" style="width:100%;position:relative;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:12px 6px;border-radius:14px;border:${ac.border};font-family:'Baloo 2',sans-serif;font-weight:800;font-size:13px;color:#fff;background:${ac.bg};box-shadow:${ac.sh};">${coinsBtn}</button>
            </div>
            <div style="display:flex;gap:10px;margin-top:8px;">
              <button data-act="goMenu" class="press" style="cursor:pointer;border:2.5px solid #8FC0FF;padding:13px 20px;border-radius:16px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 5px 0 #1B4FB0,0 9px 13px rgba(0,0,0,.3);">${T.toMenu}</button>
              <button data-act="newGame" class="press" style="cursor:pointer;border:3px solid #FFE7A3;padding:13px 26px;border-radius:16px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(180deg,#FFD24A,#F0961A);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #B96810,0 9px 13px rgba(0,0,0,.32);text-shadow:0 1px 0 rgba(150,70,0,.5);">${T.again}</button>
            </div>
            <button data-act="share" class="press-sm" style="margin-top:2px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;border:2px solid rgba(255,255,255,.3);padding:10px 18px;border-radius:14px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:13px;color:#fff;background:rgba(255,255,255,.12);">${SHARE_ICON}${T.share}</button>
          </div>
        </div>`;
    }

    // ===== живые значения HUD (каждый кадр, без перерисовки) =====
    syncLive() {
      if (this.state.screen!=='game') { this.syncCombo(); return; }
      this.ghx.coins.textContent=this.state.coins;
      this.ghx.score.textContent=this.state.score;
      this.ghx.best.textContent=this.state.best;
      // следующий шар
      const nextRainbow=this.next && this.next.special==='rainbow';
      const nextBg=nextRainbow ? 'conic-gradient(from 0deg,#ff5d5d,#ffb14a,#ffe14a,#5fd06a,#34c3ce,#5c8df0,#b98bff,#ff5d5d)' : `radial-gradient(circle at 35% 32%, rgba(255,255,255,.5), rgba(255,255,255,0) 46%), ${this.colorFor(this.next?this.next.value:2)}`;
      this.ghx.next.style.background=nextBg;
      this.ghx.next.textContent=nextRainbow?'★':(this.next?this.next.value:2);
      // счётчики бустеров
      this.abx.bombcount.textContent=this.state.bombs;
      this.abx.hammercount.textContent=this.state.hammers;
      // ободки/свечение armed
      this.abx.bomb.style.borderColor=this.bombArmed?'#FFE36A':'#A7EBA0';
      this.abx.bomb.style.boxShadow='inset 0 2px 0 rgba(255,255,255,.5),inset 0 -3px 0 rgba(18,108,38,.5),0 4px 0 #1E8A37,0 7px 10px rgba(0,0,0,.28)'+(this.bombArmed?',0 0 0 3px rgba(255,210,74,.55),0 0 14px rgba(255,210,74,.6)':'');
      this.abx.hammer.style.borderColor=this.hammerArmed?'#FFE36A':'#A7C8FF';
      this.abx.hammer.style.boxShadow='inset 0 2px 0 rgba(255,255,255,.45),inset 0 -3px 0 rgba(18,58,138,.5),0 4px 0 #1B4FB0,0 7px 10px rgba(0,0,0,.28)'+(this.hammerArmed?',0 0 0 3px rgba(255,210,74,.55),0 0 14px rgba(255,210,74,.6)':'');
      this.syncCombo();
    }

    syncCombo() {
      if (this.state.combo>=2 && this.state.comboKey!==this._lastComboKey) {
        this._lastComboKey=this.state.comboKey;
        const T=this.T();
        const pair = this.state.combo>=6?['#FF6FA3','#D63E7D'] : this.state.combo>=4?['#FFB14A','#F0691A'] : ['#FFD24A','#F0961A'];
        this.el.combo.innerHTML = `<div style="display:flex;align-items:center;padding:3px 11px;border-radius:999px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:12px;color:#fff;background:linear-gradient(180deg,${pair[0]},${pair[1]});border:1.5px solid rgba(255,255,255,.4);box-shadow:0 2px 6px rgba(0,0,0,.28);text-shadow:0 1px 0 rgba(150,70,0,.3);white-space:nowrap;opacity:.9;animation:ld-combo .42s cubic-bezier(.2,1.3,.4,1) both;">×${this.state.combo} ${T.combo}</div>`;
      } else if (this.state.combo<2 && this._lastComboKey!==-1) {
        this._lastComboKey=-1; this.el.combo.innerHTML='';
      }
    }

    renderLevelup() {
      if (this.state.levelUpShow===this._lastLevelUp) return;
      this._lastLevelUp=this.state.levelUpShow;
      if (!this.state.levelUpShow) { this.el.levelup.innerHTML=''; return; }
      const T=this.T();
      this.el.levelup.innerHTML = `
        <div style="position:absolute;top:96px;left:0;right:0;z-index:45;display:flex;justify-content:center;pointer-events:none;">
          <div style="display:flex;align-items:center;gap:9px;padding:7px 9px 7px 14px;border-radius:999px;background:linear-gradient(180deg,#FFD24A,#F0961A);border:2.5px solid #FFE7A3;box-shadow:0 8px 22px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.55);animation:ld-lvlbanner 2.4s ease-in-out both;">
            ${STAR('#fff','#B96810',1.2)}
            <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;color:#fff;text-shadow:0 1px 0 rgba(150,70,0,.4);white-space:nowrap;">${T.levelUp} ${this.state.levelUpLvl}</span>
            ${this.state.levelUpReward>0 ? `<span style="display:flex;align-items:center;gap:3px;padding:3px 10px;border-radius:999px;background:rgba(255,255,255,.28);font-family:'Baloo 2',sans-serif;font-weight:800;font-size:12px;color:#7a4a10;white-space:nowrap;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#fff"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#F0961A" stroke-width="1.8"/></svg>+${this.state.levelUpReward}</span>` : ''}
          </div>
        </div>`;
    }

    renderToast() {
      if (this.state.toast===this._lastToast) return;
      this._lastToast=this.state.toast;
      if (!this.state.toast) { this.el.toast.innerHTML=''; return; }
      this.el.toast.innerHTML = `<div style="position:absolute;left:50%;top:74px;z-index:50;display:flex;align-items:center;gap:7px;padding:9px 18px;border-radius:999px;background:linear-gradient(135deg,#FFD24A,#F0961A);border:2px solid #FFE7A3;color:#7a4a10;font-size:12px;font-weight:800;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.35);animation:ld-toast 2.6s ease-out forwards;pointer-events:none;">${this.state.toast}</div>`;
    }

    // ===== попапы (строятся при открытии) =====
    renderPopup(u) {
      const p=this.state.popup;
      if (!p) { this.el.popup.innerHTML=''; return; }
      const T=this.T();
      const scrim = (inner) => `<div style="position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(6,16,52,.62);">${inner}</div>`;
      const closeBtn = `<button data-act="closePopup" class="tap" style="position:absolute;top:12px;right:12px;width:28px;height:28px;border:none;border-radius:50%;cursor:pointer;background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;">${CLOSE_X}</button>`;
      if (p==='pause') this.el.popup.innerHTML=scrim(this.popupPause(u,T));
      else if (p==='daily') this.el.popup.innerHTML=scrim(this.popupDaily(u,T,closeBtn));
      else if (p==='settings') this.el.popup.innerHTML=scrim(this.popupSettings(u,T));
      else if (p==='profile') this.el.popup.innerHTML=scrim(this.popupProfile(u,T,closeBtn));
      else if (p==='goals') this.el.popup.innerHTML=scrim(this.popupGoals(u,T,closeBtn));
      else if (p==='refill') this.el.popup.innerHTML=scrim(this.popupRefill(u,T,closeBtn));
      else if (p==='tip') this.el.popup.innerHTML=scrim(this.popupTip(u,T));
      else this.el.popup.innerHTML='';
    }

    // Одноразовая подсказка на первом запуске: «Соединяй одинаковые шары» + «Понятно».
    popupTip(u,T) {
      const ball=(v,x)=>`<div style="width:42px;height:42px;border-radius:50%;background:${this.colorFor(v)};display:flex;align-items:center;justify-content:center;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:16px;color:#fff;box-shadow:inset 0 -3px 4px rgba(0,0,0,.25),0 3px 6px rgba(0,0,0,.35);">${v}</div>`;
      return `<div style="width:288px;display:flex;flex-direction:column;align-items:center;gap:15px;padding:26px 24px 22px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        <div style="display:flex;align-items:center;gap:8px;">
          ${ball(4)}
          <span style="font-size:20px;font-weight:800;color:rgba(255,255,255,.8);">+</span>
          ${ball(4)}
          <span style="font-size:22px;color:rgba(255,255,255,.8);">→</span>
          <div style="width:50px;height:50px;border-radius:50%;background:${this.colorFor(8)};display:flex;align-items:center;justify-content:center;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:18px;color:#fff;box-shadow:inset 0 -3px 5px rgba(0,0,0,.25),0 4px 8px rgba(0,0,0,.4);">8</div>
        </div>
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:19px;color:#fff;text-align:center;line-height:1.2;">${T.tipMerge}</span>
        <span style="font-size:13px;font-weight:700;color:rgba(255,255,255,.72);text-align:center;line-height:1.35;">${T.tipSub}</span>
        <button data-act="closePopup" class="press" style="margin-top:2px;width:100%;cursor:pointer;border:3px solid #FFE7A3;padding:13px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(180deg,#FFD24A,#F0961A);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #B96810,0 9px 13px rgba(0,0,0,.3);text-shadow:0 1px 0 rgba(150,70,0,.5);">${T.tipOk}</button>
      </div>`;
    }

    popupPause(u,T) {
      const stat=(label,val,col)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:1px;padding:8px 4px;border-radius:11px;background:rgba(255,255,255,.06);"><span style="font-size:9px;font-weight:800;letter-spacing:.5px;color:rgba(255,255,255,.55);">${label}</span><span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:18px;color:${col||'#fff'};">${val}</span></div>`;
      return `<div style="position:relative;width:286px;display:flex;flex-direction:column;align-items:center;gap:12px;padding:24px 22px 22px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        <button data-act="openSettings" class="tap" title="${T.settings}" style="position:absolute;top:14px;right:14px;width:34px;height:34px;border:2px solid #8FC0FF;border-radius:11px;cursor:pointer;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 3px 0 #1B4FB0;">${GEAR}</button>
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:22px;color:#fff;">${T.pause}</span>
        <div style="width:100%;display:flex;flex-direction:column;gap:7px;padding:11px;border-radius:16px;background:rgba(0,0,0,.2);">
          <span style="font-size:9px;font-weight:800;letter-spacing:1.5px;color:rgba(255,255,255,.5);text-align:center;">${T.pauseStats}</span>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
            ${stat(T.score,this.state.score)}
            ${stat(T.mergesW,this.runMerges||0)}
            ${stat(T.bestComboW,'×'+(this.runBestCombo||0),'#7FD8FF')}
            ${stat(T.earnedW,`<span style="display:inline-flex;align-items:center;gap:3px;">${COIN_PLAIN(16)}+${Math.round(this.runCoins||0)}</span>`,'#FFD24A')}
          </div>
        </div>
        <button data-act="resume" class="press" style="width:100%;cursor:pointer;border:3px solid #FFE7A3;padding:13px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(180deg,#FFD24A,#F0961A);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #B96810,0 9px 13px rgba(0,0,0,.3);text-shadow:0 1px 0 rgba(150,70,0,.5);">${T.resume}</button>
        <button data-act="newGame" class="press" style="width:100%;cursor:pointer;border:2.5px solid #8FC0FF;padding:12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 5px 0 #1B4FB0,0 8px 12px rgba(0,0,0,.28);">${T.restart}</button>
        <button data-act="goMenu" class="press-sm" style="width:100%;cursor:pointer;border:2px solid rgba(255,255,255,.25);padding:12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;background:rgba(255,255,255,.1);">${T.toMenu}</button>
      </div>`;
    }

    popupDaily(u,T,closeBtn) {
      const sInfo=this.streakInfo(), avail=sInfo.avail;
      const remain=Math.max(0, 12*3600*1000-(Date.now()-Number(localStorage.getItem('luckydrop_daily')||0)));
      const dailyTimer=this.fmtTimer(remain);
      const cells=this.DAILY.map((r,idx)=>{
        const day=idx+1, last7=day===7;
        const claimed=day<=sInfo.claimedThrough;
        const today=avail && day===sInfo.claimDay;
        const bg=today?'linear-gradient(180deg,#2a64d0,#1c4aa0)':(last7?'linear-gradient(180deg,#6b3fc0,#4a2a92)':'rgba(0,0,0,.22)');
        const border=today?'2px solid #FFE7A3':(last7?'2px solid rgba(220,180,255,.5)':'1.5px solid rgba(255,255,255,.1)');
        const glow=today?'box-shadow:0 0 0 2px rgba(255,210,74,.4),0 4px 12px rgba(0,0,0,.3);animation:ld-glow 1.8s ease-in-out infinite;':'';
        const dayTx=today?'#FFE7A3':'rgba(255,255,255,.65)';
        const dayLabel=(this.state.lang==='ru'?'Дн ':'D')+day;
        let extra='';
        if (r.bombs) extra=`<span style="display:flex;align-items:center;gap:1px;font-size:8px;font-weight:800;color:#FFC7A3;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="15" r="6.4" fill="#2C2C3A"/><circle cx="18.3" cy="5.1" r="1.5" fill="#FF7A3D"/></svg>×${r.bombs}</span>`;
        if (r.hammers) extra=`<span style="display:flex;align-items:center;gap:1px;font-size:8px;font-weight:800;color:#C7D8F0;"><svg width="11" height="11" viewBox="0 0 24 24" fill="none"><g transform="rotate(42 12 12)"><rect x="4" y="7" width="14" height="5.4" rx="1.6" fill="#B9C0CC"/><rect x="10.8" y="12" width="2.4" height="9" rx="1.1" fill="#B07B4F"/></g></svg>×${r.hammers}</span>`;
        const cover=claimed?`<span style="position:absolute;inset:0;border-radius:13px;background:rgba(12,30,16,.62);display:flex;align-items:center;justify-content:center;">${CHECK(20,'#7FE89A',3)}</span>`:'';
        return `<div style="position:relative;grid-column:${last7?'span 2':'span 1'};display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 2px 7px;border-radius:13px;background:${bg};border:${border};${glow}">
          <span style="font-size:8px;font-weight:800;letter-spacing:.3px;color:${dayTx};white-space:nowrap;">${dayLabel}</span>
          ${COIN_PLAIN(19)}
          <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;color:#fff;">${r.coins}</span>
          ${extra}${cover}
        </div>`;
      }).join('');
      const claimCoins=this.DAILY[sInfo.claimDay-1].coins;
      const action = avail
        ? `<button data-act="claimDaily" class="press" style="margin-top:2px;width:100%;cursor:pointer;border:3px solid #BFF0B0;padding:13px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(180deg,#5FD06A,#33A94B);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 5px 0 #1E8A37,0 9px 13px rgba(0,0,0,.3);">${T.claim} +${claimCoins}</button>`
        : `<span style="font-size:12px;font-weight:700;color:rgba(255,255,255,.7);text-align:center;">${T.nextBonus}</span>
           <span id="daily-timer" style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:24px;color:#fff;letter-spacing:1px;">${dailyTimer}</span>
           <button data-act="closePopup" class="press-sm" style="margin-top:2px;width:100%;cursor:pointer;border:2.5px solid #8FC0FF;padding:12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 5px 0 #1B4FB0;">${T.close}</button>`;
      return `<div style="position:relative;width:306px;display:flex;flex-direction:column;align-items:center;gap:13px;padding:26px 20px 20px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        ${closeBtn}
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:20px;color:#fff;">${T.daily}</span>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;width:100%;">${cells}</div>
        ${action}
      </div>`;
    }

    popupProfile(u,T,closeBtn) {
      const avatars=this.AVATARS.map((x,i)=>`<button data-act="setAvatar" data-arg="${i}" class="tap" style="width:42px;height:42px;border-radius:50%;cursor:pointer;border:${i===(this.state.avatar||0)?'3px solid #FFD24A':'2px solid rgba(255,255,255,.35)'};background:linear-gradient(180deg,${x.c1},${x.c2});display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 2px 5px rgba(0,0,0,.3);">${avatarSVG(x,28)}</button>`).join('');
      const nick=(this._nickDraft!=null?this._nickDraft:(this.state.nick||'')).replace(/"/g,'&quot;');
      return `<div style="position:relative;width:296px;display:flex;flex-direction:column;gap:16px;padding:26px 24px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        ${closeBtn}
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:21px;color:#fff;text-align:center;">${T.profile}</span>
        <div style="display:flex;flex-direction:column;gap:7px;">
          <span style="font-size:12px;font-weight:800;letter-spacing:1px;color:rgba(255,255,255,.62);">${T.name}</span>
          <input id="nick-input" type="text" maxlength="16" value="${nick}" placeholder="${T.player}" style="width:100%;box-sizing:border-box;padding:11px 14px;border-radius:14px;border:2px solid rgba(255,255,255,.25);background:rgba(0,0,0,.28);color:#fff;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;outline:none;user-select:text;-webkit-user-select:text;">
        </div>
        <div style="display:flex;flex-direction:column;gap:9px;">
          <span style="font-size:12px;font-weight:800;letter-spacing:1px;color:rgba(255,255,255,.62);">${T.icon}</span>
          <div style="display:flex;flex-wrap:wrap;gap:9px;justify-content:center;">${avatars}</div>
        </div>
        <button data-act="saveNick" class="press" style="margin-top:2px;width:100%;cursor:pointer;border:3px solid #FFE7A3;padding:12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(180deg,#FFD24A,#F0961A);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #B96810,0 8px 12px rgba(0,0,0,.3);text-shadow:0 1px 0 rgba(150,70,0,.5);">${T.save}</button>
      </div>`;
    }

    popupSettings(u,T) {
      const lt=this.state.theme==='light';
      const seg=(on)=>`background:${on?'linear-gradient(180deg,#FFD24A,#F0961A)':'transparent'};color:${on?'#fff':'rgba(255,255,255,.7)'};box-shadow:${on?'inset 0 1px 0 rgba(255,255,255,.5),0 2px 4px rgba(0,0,0,.25)':'none'};`;
      const segBtn=(act,on,label,pad)=>`<button data-act="${act}" style="cursor:pointer;border:none;border-radius:10px;padding:8px ${pad}px;font-weight:800;font-size:13px;${seg(on)}">${label}</button>`;
      return `<div style="position:relative;width:296px;display:flex;flex-direction:column;gap:16px;padding:26px 24px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:21px;color:#fff;text-align:center;">${T.settings}</span>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;"><span style="font-size:14px;font-weight:800;color:#fff;">${T.theme}</span><div style="display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(0,0,0,.25);">${segBtn('themeLight',lt,T.light,13)}${segBtn('themeDark',!lt,T.dark,13)}</div></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;"><span style="font-size:14px;font-weight:800;color:#fff;">${T.sound}</span><div style="display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(0,0,0,.25);">${segBtn('soundOn',this.state.sound,T.on,15)}${segBtn('soundOff',!this.state.sound,T.off,15)}</div></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;"><span style="font-size:14px;font-weight:800;color:#fff;">${T.music}</span><div style="display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(0,0,0,.25);">${segBtn('musicOn',this.state.music,T.on,15)}${segBtn('musicOff',!this.state.music,T.off,15)}</div></div>
        <button data-act="closeSettings" class="press" style="margin-top:2px;width:100%;cursor:pointer;border:3px solid #FFE7A3;padding:12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(180deg,#FFD24A,#F0961A);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #B96810,0 8px 12px rgba(0,0,0,.3);text-shadow:0 1px 0 rgba(150,70,0,.5);">${T.close}</button>
      </div>`;
    }

    popupGoals(u,T,closeBtn) {
      const tabIsGoals=this.state.goalsTab!=='ach';
      const gtab=(on)=>`background:${on?'linear-gradient(180deg,#FFD24A,#F0961A)':'transparent'};color:${on?'#fff':'rgba(255,255,255,.7)'};box-shadow:${on?'inset 0 1px 0 rgba(255,255,255,.5),0 2px 4px rgba(0,0,0,.25)':'none'};`;
      let body='';
      if (tabIsGoals) {
        const rows=this.activeGoals().map(g=>{
          const ready=g.stat>=g.target;
          const border=ready?'2px solid #FFD24A':u.cardBorder;
          const pct=Math.min(100,Math.round(g.stat/g.target*100))+'%';
          const right = ready
            ? `<button data-act="claimGoal" data-arg="${g.type}" class="press-sm" style="flex:0 0 auto;cursor:pointer;border:2.5px solid #BFF0B0;padding:8px 13px;border-radius:12px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:12px;color:#fff;background:linear-gradient(180deg,#5FD06A,#33A94B);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 3px 0 #1E8A37;">${T.claim}</button>`
            : `<span style="flex:0 0 auto;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:11px;color:rgba(255,255,255,.6);white-space:nowrap;">${Math.min(g.stat,g.target)} / ${g.target}</span>`;
          return `<div style="display:flex;align-items:center;gap:11px;padding:11px 12px;border-radius:16px;background:${u.card};border:${border};box-shadow:${u.cardShadow};">
            <div style="display:flex;flex-direction:column;gap:7px;flex:1;min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span style="font-weight:800;font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.goalLabel(g)}</span>
                <span style="display:flex;align-items:center;gap:3px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:12px;color:#FFD24A;white-space:nowrap;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#F7B500"/><circle cx="12" cy="12" r="9.1" fill="none" stroke="#C98A00" stroke-width="1.5"/></svg>+${g.reward}</span>
              </div>
              <div style="position:relative;height:9px;border-radius:6px;background:rgba(0,0,0,.3);box-shadow:inset 0 1px 2px rgba(0,0,0,.4);overflow:hidden;"><div style="position:absolute;left:0;top:0;bottom:0;width:${pct};border-radius:6px;background:linear-gradient(90deg,#FFD24A,#FF9E2A);box-shadow:inset 0 1px 0 rgba(255,255,255,.5);"></div></div>
            </div>${right}
          </div>`;
        }).join('');
        body=`<div style="display:flex;flex-direction:column;gap:9px;width:100%;">${rows}</div>`;
      } else {
        const rows=this.ACH.map(a=>{
          const un=this.achDone(a), inf=this.achLabel(a);
          const bg=un?'linear-gradient(135deg,#FFD24A,#F0961A)':'rgba(0,0,0,.25)';
          const border=un?'2px solid #FFE7A3':'1.5px solid rgba(255,255,255,.12)';
          const iconColor=un?'#fff':'rgba(255,255,255,.3)';
          const nameColor=un?'#fff':'rgba(255,255,255,.5)';
          const descColor=un?'rgba(255,255,255,.85)':'rgba(255,255,255,.35)';
          return `<div style="display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:14px;background:${u.card};border:${border};">
            <div style="width:38px;height:38px;flex:0 0 38px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:${bg};box-shadow:inset 0 1px 0 rgba(255,255,255,.2);">${STAR(iconColor,'rgba(0,0,0,.22)',0.8)}</div>
            <div style="display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;"><span style="font-weight:800;font-size:13px;color:${nameColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${inf[0]}</span><span style="font-size:11px;font-weight:700;color:${descColor};">${inf[1]}</span></div>
            ${un?CHECK(18,'#7FE89A',3):''}
          </div>`;
        }).join('');
        body=`<div style="display:flex;flex-direction:column;gap:8px;width:100%;">${rows}</div>`;
      }
      return `<div style="position:relative;width:312px;display:flex;flex-direction:column;gap:14px;padding:26px 22px 22px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        ${closeBtn}
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:21px;color:#fff;text-align:center;">${T.goalsTitle}</span>
        <div style="display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(0,0,0,.25);width:100%;">
          <button data-act="goalsTabGoals" style="flex:1;cursor:pointer;border:none;border-radius:10px;padding:8px;font-weight:800;font-size:13px;${gtab(tabIsGoals)}">${T.tabGoals}</button>
          <button data-act="goalsTabAch" style="flex:1;cursor:pointer;border:none;border-radius:10px;padding:8px;font-weight:800;font-size:13px;${gtab(!tabIsGoals)}">${T.tabAch}</button>
        </div>
        <div class="ld-scroll" style="width:100%;height:300px;overflow-y:auto;-webkit-overflow-scrolling:touch;">${body}</div>
        <button data-act="closePopup" class="press" style="width:100%;cursor:pointer;border:3px solid #FFE7A3;padding:12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:15px;color:#fff;background:linear-gradient(180deg,#FFD24A,#F0961A);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #B96810,0 8px 12px rgba(0,0,0,.3);text-shadow:0 1px 0 rgba(150,70,0,.5);">${T.close}</button>
      </div>`;
    }

    popupRefill(u,T,closeBtn) {
      const isBomb=this.refillKind==='bomb';
      const icon = isBomb?BOMB_ICON(38):HAMMER_ICON(38);
      const title = isBomb?T.noBombs:T.noHammers;
      const reward = isBomb?BOMB_SMALL(18):HAMMER_SHOP(18);
      const onPlatform = window.Platform && Platform.adsAvailable;
      const inGame = this.state.started && !this.state.gameOver;   // во время партии — только реклама
      const VIDEO = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="2.5" y="5.5" width="19" height="13" rx="3.5" fill="rgba(255,255,255,.28)"/><path d="M10 9.2l5.4 2.8-5.4 2.8z" fill="#fff"/></svg>`;
      const adBtn = `<button data-act="watchAdRefill" class="press" style="position:relative;margin-top:2px;width:100%;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;border:3px solid #BFF0B0;padding:13px 12px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(180deg,#5FD06A,#33A94B);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 5px 0 #1E8A37,0 9px 13px rgba(0,0,0,.3);">${onPlatform?`<span style="position:absolute;top:-8px;left:12px;padding:1px 6px;border-radius:6px;font-size:9px;letter-spacing:.5px;color:#7a4a10;background:#FFE08A;box-shadow:0 1px 3px rgba(0,0,0,.3);">AD</span>`:''}${VIDEO}<span style="white-space:nowrap;">${T.getForAd}</span><span style="display:flex;align-items:center;gap:2px;background:rgba(255,255,255,.22);padding:3px 9px;border-radius:999px;white-space:nowrap;">+1${reward}</span></button>`;
      const shopBtn = inGame ? '' : `<button data-act="refillToShop" class="press-sm" style="width:100%;cursor:pointer;border:2.5px solid #8FC0FF;padding:11px;border-radius:18px;font-family:'Baloo 2',sans-serif;font-weight:800;font-size:14px;color:#fff;background:linear-gradient(180deg,#3D8BFF,#2768E0);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 4px 0 #1B4FB0;">${T.toShopW}</button>`;
      return `<div style="position:relative;width:282px;display:flex;flex-direction:column;align-items:center;gap:12px;padding:28px 24px 22px;border-radius:26px;background:${u.panel2};border:3px solid ${u.panelEdge};box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.15);">
        ${closeBtn}
        <div style="width:64px;height:64px;border-radius:18px;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.28);box-shadow:inset 0 2px 5px rgba(0,0,0,.4);">${icon}</div>
        <span style="font-family:'Baloo 2',sans-serif;font-weight:800;font-size:19px;color:#fff;text-align:center;">${title}</span>
        <span style="font-size:12px;font-weight:700;color:rgba(255,255,255,.65);text-align:center;line-height:1.3;">${T.refillSub}</span>
        ${adBtn}
        ${shopBtn}
      </div>`;
    }

    // ===== шеринг результата =====
    shareResult() {
      const W=720,H=900,c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
      const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#163f93'); g.addColorStop(1,'#0a1f54'); x.fillStyle=g; x.fillRect(0,0,W,H);
      x.textAlign='center';
      x.fillStyle='#FFD24A'; x.font="800 68px 'Baloo 2',sans-serif"; x.fillText('LUCKY DROP', W/2, 128);
      x.fillStyle='rgba(255,255,255,.7)'; x.font="800 32px 'Nunito',sans-serif"; x.fillText((this.state.lang==='ru'?'МОЙ РЕЗУЛЬТАТ':'MY SCORE'), W/2, 214);
      x.fillStyle='#fff'; x.font="800 200px 'Baloo 2',sans-serif"; x.fillText(String(this.state.score), W/2, 430);
      x.fillStyle='rgba(255,255,255,.7)'; x.font="700 34px 'Nunito',sans-serif"; x.fillText((this.state.lang==='ru'?'Рекорд ':'Best ')+this.state.best+'  ·  '+(this.state.lang==='ru'?'Уровень ':'Level ')+this.state.level, W/2, 540);
      const pal=this.activePal(), vals=[8,32,128];
      vals.forEach((v,i)=>{ const cx=W/2+(i-1)*160, cy=720, r=60; x.fillStyle=pal[Math.min(this.tier(v),pal.length-1)]; x.beginPath(); x.arc(cx,cy,r,0,7); x.fill(); x.fillStyle='#fff'; x.font="800 42px 'Baloo 2',sans-serif"; x.fillText(String(v),cx,cy+15); });
      x.fillStyle='rgba(255,255,255,.45)'; x.font="700 26px 'Nunito',sans-serif"; x.fillText((this.state.lang==='ru'?'Сможешь побить?':'Can you beat it?'), W/2, 850);
      const T=this.T();
      const done=(blob)=>{
        if (!blob) return;
        const file=new File([blob],'luckydrop-score.png',{type:'image/png'});
        try { if (navigator.canShare && navigator.canShare({files:[file]})) { navigator.share({files:[file], title:'Lucky Drop'}).catch(()=>{}); this.showToast(T.shareToast); return; } } catch(e){}
        const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='luckydrop-score.png'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
        this.showToast(T.shareToast);
      };
      c.toBlob(done,'image/png');
    }
  }

  // --- загрузка облачного снимка → localStorage → старт игры ---
  function boot() {
    const root=document.getElementById('app');
    // Сигнал «загрузка началась» (CrazyGames). Парный loadingStop идёт через gameReady() в mount().
    window.Platform && Platform.loadingStart && Platform.loadingStart();
    const start=()=>{ try { new LuckyDrop(root); } catch(e){ console.error('LD boot error:', e); } };
    if (window.Platform && Platform.load) {
      Platform.load().then((snap)=>{
        if (snap && typeof snap==='object') {
          try { for (const k in snap) { if (k.indexOf(PREFIX)===0) localStorage.setItem(k, snap[k]); } } catch(e){}
        }
        start();
      }).catch(start);
    } else start();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
