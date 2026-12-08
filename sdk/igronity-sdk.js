/* IGRONITY SDK v1.4 - dependency-free iframe client. */
(() => {
  "use strict";
  if (window.IgronitySDK || new URLSearchParams(window.location.search).get("mode") === "guest") return;

  const CHANNEL = "igronity-sdk";
  const EMBEDDED = window.parent !== window;
  const PLATFORM_ORIGIN = (() => {
    try { return document.referrer ? new URL(document.referrer).origin : window.location.origin; }
    catch { return window.location.origin; }
  })();
  const pending = new Map();
  const hostListeners = new Map();
  let sequence = 0;

  function request(method, params, timeoutMs = 10000) {
    if (!EMBEDDED) return Promise.reject(new Error("igronity_sdk_not_embedded"));
    if (pending.size >= 100) return Promise.reject(new Error("igronity_sdk_queue_full"));
    const requestId = `${Date.now().toString(36)}-${(++sequence).toString(36)}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(requestId);
        reject(new Error("igronity_sdk_timeout"));
      }, timeoutMs);
      pending.set(requestId, { resolve, reject, timer });
      window.parent.postMessage({ channel: CHANNEL, version: 1, type: "request", requestId, method, params: params || {} }, PLATFORM_ORIGIN);
    });
  }

  function onHostEvent(eventName, listener) {
    if (typeof listener !== "function") throw new TypeError("igronity_sdk_listener_required");
    const listeners = hostListeners.get(eventName) || new Set();
    listeners.add(listener);
    hostListeners.set(eventName, listeners);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) hostListeners.delete(eventName);
    };
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== PLATFORM_ORIGIN) return;
    const message = event.data;
    if (!message || message.channel !== CHANNEL || message.version !== 1) return;
    if (message.type === "event" && typeof message.event === "string") {
      const listeners = hostListeners.get(message.event);
      if (listeners) for (const listener of [...listeners]) {
        try { listener(message.payload || {}); } catch (error) { setTimeout(() => { throw error; }); }
      }
      return;
    }
    if (message.type !== "response") return;
    const task = pending.get(message.requestId);
    if (!task) return;
    clearTimeout(task.timer);
    pending.delete(message.requestId);
    if (message.error) task.reject(new Error(message.error));
    else task.resolve(message.result);
  });

  const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const standaloneContext = { gameSlug: null, player: null, capabilities: [] };
  const ready = EMBEDDED
    ? request("init", {}, 1500).catch(() => delay(250).then(() => request("init", {}, 1500))).catch(() => standaloneContext)
    : Promise.resolve(standaloneContext);

  window.IgronitySDK = Object.freeze({
    version: "1.4.0",
    ready,
    cloud: Object.freeze({
      load: (slot = "default") => request("cloud.load", { slot }).then((result) => result.data),
      save: (data, slot = "default", version = 1) => request("cloud.save", { slot, data, version }),
    }),
    leaderboards: Object.freeze({
      submit: (value, board = "all-time") => request("leaderboards.submit", { board, value }),
      get: (board = "all-time", limit = 20) => request("leaderboards.get", { board, limit }).then((result) => result.items),
    }),
    achievements: Object.freeze({ unlock: (code) => request("achievements.unlock", { code }) }),
    ads: Object.freeze({
      isAvailable: (format = "interstitial") => request("ads.isAvailable", { format }).then((result) => Boolean(result.available)),
      showInterstitial: (placement = "default") => request("ads.showInterstitial", { placement }),
      showRewarded: (placement = "default") => request("ads.showRewarded", { placement }),
    }),
    game: Object.freeze({
      ready: () => request("game.ready"),
      gameplayStart: () => request("gameplay.start"),
      gameplayStop: () => request("gameplay.stop"),
      complete: (result = {}) => request("game.complete", result),
      error: (message) => request("game.error", { message: String(message || "") }),
    }),
    host: Object.freeze({
      on: onHostEvent,
      onPause: (listener) => onHostEvent("pause", listener),
      onResume: (listener) => onHostEvent("resume", listener),
      onExitRequest: (listener) => onHostEvent("exitRequest", listener),
    }),
  });
})();
