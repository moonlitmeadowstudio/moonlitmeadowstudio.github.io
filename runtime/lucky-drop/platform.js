/* ============================================================================
   LUCKY DROP — platform layer (CrazyGames).
   Single facade window.Platform.* over two environments:
     • CrazyGames (HTML5 SDK v3) — cloud data, midgame/rewarded ads, user, leaderboard;
     • standalone / web          — plain localStorage, ads are no-ops.
   The game NEVER calls the SDK directly — only Platform.* . Any SDK failure
   degrades to local mode so index.html still opens with a double-click.
   ----------------------------------------------------------------------------
   Storage: the game logically writes luckydrop_* keys to localStorage (as in the
   reference). Platform syncs a SNAPSHOT of those keys (one JSON object) to the
   cloud with debounce. On startup load() returns the cloud snapshot (or null).
   ============================================================================ */
(() => {
  'use strict';

  const SAVE_KEY    = 'luckydrop_save_v1';   // cloud snapshot key
  const FLUSH_DELAY = 1200;                   // cloud-write debounce, ms
  const SCORE_DELAY = 1500;                   // score-submit debounce, ms

  // CrazyGames Leaderboards MVP: paste the 32-byte base64 encryption key issued by
  // the CrazyGames team here to enable native score submission. While empty, scores
  // are not submitted to CrazyGames (the in-game ranking table uses the local stub).
  // See README — leaderboard read-back is NOT part of the MVP, so display stays local.
  const CG_LEADERBOARD_KEY = '';

  let env = 'standalone';      // 'igronity' | 'crazygames' | 'standalone'
  let cg = null;               // window.CrazyGames.SDK
  let igr = null;              // window.IgronitySDK
  let cgUsername = '';         // CrazyGames player name (for the local ranking signature)
  let gameplayActive = false;
  let flushTimer = null, lastSavedJSON = null;
  let scoreTimer = null, lastScore = null;
  let pauseCbs = [];
  let exitCbs = [];
  let cgMuted = false;         // CrazyGames "mute audio" site setting (required to honor)
  let muteCbs = [];

  const firePause = (p) => { for (const cb of pauseCbs) { try { cb(p); } catch (e) {} } };
  const fireMute  = (m) => { for (const cb of muteCbs)  { try { cb(m); } catch (e) {} } };

  // Platforms (CrazyGames) always run the game inside an embedded iframe. At the top
  // level (double-click / dev server) the SDK must NOT be initialized — otherwise it
  // loops postMessage to a non-existent parent and spams the console. This is the
  // "silent degradation to standalone" promised in the README.
  const embedded = (() => { try { return window.parent !== window || window.top !== window.self; } catch (e) { return true; } })();
  const guestMode = new URLSearchParams(window.location.search).get('mode') === 'guest';

  // ---- init: try CrazyGames, otherwise standalone ----
  const ready = new Promise((resolve) => {
    if (guestMode) {
      resolve();
    } else if (window.IgronitySDK && embedded) {
      igr = window.IgronitySDK;
      igr.ready.then((context) => {
        env = 'igronity';
        cgUsername = (context.player && context.player.displayName) || '';
        if (igr.host) {
          igr.host.onPause(() => firePause(true));
          igr.host.onResume(() => firePause(false));
          igr.host.onExitRequest(() => {
            for (const cb of exitCbs) { try { cb(); } catch (e) {} }
          });
        }
      }).catch(() => {}).then(resolve, resolve);
    } else if (window.CrazyGames && window.CrazyGames.SDK && embedded) {
      window.CrazyGames.SDK.init()
        .then(() => {
          cg = window.CrazyGames.SDK; env = 'crazygames';
          try {
            if (cg.user && cg.user.getUser) {
              cg.user.getUser().then((u) => { cgUsername = (u && u.username) || ''; }).catch(() => {});
            }
          } catch (e) {}
          // CrazyGames "mute audio" setting (site chrome has a mute toggle). Required:
          // muteAudio must take priority over the in-game audio toggles. Read initial
          // value + subscribe to changes; the game force-mutes while it's true.
          try {
            if (cg.game && cg.game.settings) cgMuted = !!cg.game.settings.muteAudio;
            if (cg.game && cg.game.addSettingsChangeListener) {
              cg.game.addSettingsChangeListener((s) => {
                const m = !!(s && s.muteAudio);
                if (m !== cgMuted) { cgMuted = m; fireMute(m); }
              });
            }
          } catch (e) {}
          resolve();
        })
        .catch((e) => { console.warn('[Platform] CrazyGames init failed:', e); resolve(); });
    } else {
      resolve();
    }
  });

  // ---- local snapshot storage ----
  const localLoad = () => {
    try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; }
    catch (e) { return null; }
  };
  const localSave = (obj) => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(obj)); } catch (e) {}
  };

  // AES-GCM score encryption required by the CrazyGames Leaderboards MVP.
  // (random 12-byte IV prepended to the ciphertext, all base64-encoded).
  const encryptScore = (score, b64key) => {
    try {
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const algorithm = { name: 'AES-GCM', iv };
      const keyBytes = new Uint8Array(atob(b64key).split('').map((c) => c.charCodeAt(0)));
      return window.crypto.subtle.importKey('raw', keyBytes, algorithm, false, ['encrypt'])
        .then((cryptoKey) => window.crypto.subtle.encrypt(algorithm, cryptoKey, new TextEncoder().encode(String(score))))
        .then((buf) => {
          const combined = new Uint8Array(iv.length + buf.byteLength);
          combined.set(iv); combined.set(new Uint8Array(buf), iv.length);
          return btoa(String.fromCharCode(...combined));
        });
    } catch (e) { return Promise.reject(e); }
  };

  const Platform = {
    ready,
    get env() { return env; },
    get isCrazyGames() { return env === 'crazygames'; },

    // Public player name from the platform (CrazyGames account), else ''.
    get playerName() { return ((env === 'crazygames' || env === 'igronity') && cgUsername) ? cgUsername : ''; },

    // English-only build.
    get lang() { return 'en'; },

    // Load snapshot: cloud (if any) → localStorage. Returns an object or null.
    load() {
      // Guest writes go directly to per-game keys. A delayed snapshot can be older than those writes.
      if (guestMode) return Promise.resolve(null);
      return ready.then(() => {
        if (env === 'igronity' && igr) {
          return igr.cloud.load(SAVE_KEY).then((o) => { if (o) localSave(o); return o || localLoad(); }).catch(localLoad);
        }
        if (env === 'crazygames' && cg && cg.data) {
          try {
            const raw = cg.data.getItem(SAVE_KEY);
            if (raw) { const o = JSON.parse(raw); localSave(o); return o; }
          } catch (e) {}
        }
        return localLoad();
      });
    },

    // Save snapshot: immediately to localStorage, to the cloud with debounce.
    save(obj) {
      localSave(obj);
      const json = JSON.stringify(obj);
      if (json === lastSavedJSON) return;
      clearTimeout(flushTimer);
      flushTimer = setTimeout(() => {
        lastSavedJSON = json;
        if (env === 'igronity' && igr) {
          igr.cloud.save(obj, SAVE_KEY).catch(() => { lastSavedJSON = null; });
          return;
        }
        if (env === 'crazygames' && cg && cg.data) {
          try { cg.data.setItem(SAVE_KEY, json); } catch (e) { lastSavedJSON = null; }
        }
      }, FLUSH_DELAY);
    },

    // Force-flush the pending write (before leaving the page).
    flush(obj) {
      if (obj) localSave(obj);
      clearTimeout(flushTimer);
      const data = obj || (lastSavedJSON ? JSON.parse(lastSavedJSON) : null);
      if (!data) return Promise.resolve();
      lastSavedJSON = JSON.stringify(data);
      if (env === 'igronity' && igr) return igr.cloud.save(data, SAVE_KEY).catch(() => undefined);
      if (env === 'crazygames' && cg && cg.data) { try { cg.data.setItem(SAVE_KEY, lastSavedJSON); } catch (e) {} }
      return Promise.resolve();
    },

    // "Content ready" signal — removes the platform preloader.
    gameReady() {
      ready.then(() => {
        if (env === 'igronity' && igr) igr.game.ready().catch(() => {});
        try { if (env === 'crazygames') cg && cg.game && cg.game.loadingStop && cg.game.loadingStop(); } catch (e) {}
      });
    },
    loadingStart() {
      ready.then(() => {
        try { if (env === 'crazygames') cg && cg.game && cg.game.loadingStart && cg.game.loadingStart(); } catch (e) {}
      });
    },

    // Active-gameplay markers — help the SDK pick a moment for ads.
    gameplayStart() {
      if (gameplayActive) return; gameplayActive = true;
      if (env === 'igronity' && igr) igr.game.gameplayStart().catch(() => {});
      try { if (env === 'crazygames') cg && cg.game && cg.game.gameplayStart && cg.game.gameplayStart(); } catch (e) {}
    },
    gameplayStop() {
      if (!gameplayActive) return; gameplayActive = false;
      if (env === 'igronity' && igr) igr.game.gameplayStop().catch(() => {});
      try { if (env === 'crazygames') cg && cg.game && cg.game.gameplayStop && cg.game.gameplayStop(); } catch (e) {}
    },

    get adsAvailable() { return env === 'crazygames'; },

    // "Happy moment" hint (level-up / big win) — helps the SDK time ads well. No-op off-platform.
    happytime() {
      ready.then(() => { try { if (env === 'crazygames') cg && cg.game && cg.game.happytime && cg.game.happytime(); } catch (e) {} });
    },

    // Fullscreen (midgame) ad. Always resolves (true if shown).
    showInterstitial() {
      return ready.then(() => new Promise((resolve) => {
        if (env === 'crazygames' && cg && cg.ad) {
          try {
            cg.ad.requestAd('midgame', {
              adStarted: () => { firePause(true); },
              adFinished: () => { firePause(false); resolve(true); },
              adError: () => { firePause(false); resolve(false); },
            });
          } catch (e) { firePause(false); resolve(false); }
        } else { resolve(false); }
      }));
    },

    // Rewarded ad. true only if the reward was actually granted.
    showRewarded() {
      return ready.then(() => new Promise((resolve) => {
        if (env === 'crazygames' && cg && cg.ad) {
          try {
            cg.ad.requestAd('rewarded', {
              adStarted: () => { firePause(true); },
              adFinished: () => { firePause(false); resolve(true); },
              adError: () => { firePause(false); resolve(false); },
            });
          } catch (e) { firePause(false); resolve(false); }
        } else { resolve(false); }
      }));
    },

    // Sticky banner — not used in this build (the centered phone-frame layout has no
    // dedicated banner container). Kept as no-ops so the game's guarded calls are safe.
    showSticky() {},
    hideSticky() {},

    onPause(cb) { if (typeof cb === 'function') pauseCbs.push(cb); },
    onExit(cb) { if (typeof cb === 'function') exitCbs.push(cb); },

    // CrazyGames "mute audio" site setting. `muted` is the current value; onMute(cb)
    // fires with the new boolean whenever the player toggles it on the CrazyGames chrome.
    get muted() { return cgMuted; },
    onMute(cb) { if (typeof cb === 'function') muteCbs.push(cb); },

    // ---- Leaderboard ----
    // Display read-back is not part of the CrazyGames Leaderboards MVP → return null,
    // so the game shows its local stub ranking table.
    leaderboardLoad() { return ready.then(() => env === 'igronity' && igr ? igr.leaderboards.get('all-time', 20).catch(() => null) : null); },

    // Submit the player's best score to the CrazyGames weekly leaderboard.
    // Encrypted client-side; no-op until CG_LEADERBOARD_KEY is set. Safe everywhere.
    leaderboardSubmit(score /*, name */) {
      const v = Math.max(0, Math.floor(score || 0));
      ready.then(() => {
        if (env === 'igronity' && igr) {
          if (v !== lastScore) { lastScore = v; igr.leaderboards.submit(v, 'all-time').catch(() => { lastScore = null; }); }
          return;
        }
        if (env !== 'crazygames' || !cg || !cg.user || !cg.user.submitScore || !CG_LEADERBOARD_KEY) return;
        if (v === lastScore) return;
        clearTimeout(scoreTimer);
        scoreTimer = setTimeout(() => {
          lastScore = v;
          encryptScore(v, CG_LEADERBOARD_KEY)
            .then((enc) => { try { cg.user.submitScore({ encryptedScore: enc }); } catch (e) { lastScore = null; } })
            .catch(() => { lastScore = null; });
        }, SCORE_DELAY);
      });
      return v;
    },

    unlockAchievement(code) {
      return ready.then(() => {
        if (env === 'igronity' && igr) return igr.achievements.unlock(String(code || '')).catch(() => null);
        return null;
      });
    },

    complete(score, board, metrics) {
      const value = Math.max(0, Math.floor(score || 0));
      if (env === 'igronity' && igr) igr.game.complete({ score: value, leaderboard: board || 'all-time', metrics: metrics || {} }).catch(() => {});
      return value;
    },
  };

  window.Platform = Platform;
})();
