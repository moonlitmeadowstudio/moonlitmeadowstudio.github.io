# IGRONITY SDK 1.4

Add the SDK before the game bundle:

```html
<script src="/sdk/igronity-sdk.js"></script>
```

Wait for the platform, restore progress, and report that the game is ready:

```js
const context = await window.IgronitySDK.ready;
const progress = await window.IgronitySDK.cloud.load("progress-v1");
await window.IgronitySDK.game.ready();
```

Mark only active gameplay. Menus, loading screens, and pauses should not be included:

```js
await window.IgronitySDK.game.gameplayStart();
await window.IgronitySDK.game.gameplayStop();
```

Save JSON-compatible data. One save slot is limited to 256 KB:

```js
await window.IgronitySDK.cloud.save({ level: 7, coins: 320 }, "progress-v1", 1);
```

Complete a run and optionally submit its score with the session:

```js
await window.IgronitySDK.game.complete({
  score: 18420,
  leaderboard: "all-time",
  metrics: { wordsFound: 8, stars: 3, seconds: 64, mode: "campaign" },
});
```

The standalone fallback resolves `ready` without a player. Cloud and social calls are available only inside the IGRONITY player. Completion metrics are allowlisted and bounded by the host; v1.4 adds Word Search counters without changing the wire protocol. TypeScript declarations are published at `/sdk/igronity-sdk.d.ts`.

Listen for platform pause, resume and exit requests through `IgronitySDK.host`. Advertising must be requested through `IgronitySDK.ads`; game builds must not bundle a third-party advertising SDK.

The integration guide is available at `/developers/sdk`.
