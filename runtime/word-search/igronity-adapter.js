/* Optional IGRONITY adapter. It stays inert on Yandex Games, CrazyGames and standalone hosts. */
(() => {
  "use strict";

  const enabled = new URLSearchParams(window.location.search).get("igronity") === "1";
  const attemptedAchievements = new Set();

  function loadSdk() {
    if (!enabled) return Promise.resolve(null);
    if (window.IgronitySDK) return Promise.resolve(window.IgronitySDK);

    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "/sdk/igronity-sdk.js?v=1.4";
      script.async = true;
      script.onload = () => resolve(window.IgronitySDK || null);
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });
  }

  const sdkPromise = loadSdk();

  async function sdkCall(namespace, method, args = []) {
    try {
      const sdk = await sdkPromise;
      if (!sdk) return null;
      const context = await sdk.ready;
      if (!context || context.gameSlug !== "word-search") return null;
      const fn = sdk[namespace] && sdk[namespace][method];
      return typeof fn === "function" ? await fn(...args) : null;
    } catch {
      return null;
    }
  }

  window.WordSearchIgronity = Object.freeze({
    enabled,
    async connect(handlers = {}) {
      try {
        const sdk = await sdkPromise;
        if (!sdk) return null;
        const context = await sdk.ready;
        if (!context || context.gameSlug !== "word-search") return null;
        if (typeof handlers.onPause === "function") sdk.host.onPause(handlers.onPause);
        if (typeof handlers.onResume === "function") sdk.host.onResume(handlers.onResume);
        if (typeof handlers.onExitRequest === "function") sdk.host.onExitRequest(handlers.onExitRequest);
        return context;
      } catch {
        return null;
      }
    },
    ready: () => sdkCall("game", "ready"),
    gameplayStart: () => sdkCall("game", "gameplayStart"),
    gameplayStop: () => sdkCall("game", "gameplayStop"),
    complete: (result) => sdkCall("game", "complete", [result]),
    submitScore: (value, board) => sdkCall("leaderboards", "submit", [value, board]),
    async unlock(code) {
      if (attemptedAchievements.has(code)) return null;
      const result = await sdkCall("achievements", "unlock", [code]);
      if (result) attemptedAchievements.add(code);
      return result;
    },
  });
})();
