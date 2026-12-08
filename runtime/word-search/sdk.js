window.YaGames = {
  init: function () {
    const products = [
      { id: "coins_100", title: "100 монет", description: "Пакет монет", price: "Тест", priceValue: "0", priceCurrencyCode: "YAN" },
      { id: "coins_300", title: "300 монет", description: "Пакет монет", price: "Тест", priceValue: "0", priceCurrencyCode: "YAN" },
      { id: "coins_1000", title: "1000 монет", description: "Пакет монет", price: "Тест", priceValue: "0", priceCurrencyCode: "YAN" },
      { id: "coins_2000", title: "2000 монет", description: "Пакет монет", price: "Тест", priceValue: "0", priceCurrencyCode: "YAN" },
      { id: "coins_5000", title: "5000 монет", description: "Пакет монет", price: "Тест", priceValue: "0", priceCurrencyCode: "YAN" },
      { id: "coins_10000", title: "10000 монет", description: "Пакет монет", price: "Тест", priceValue: "0", priceCurrencyCode: "YAN" },
    ];
    const purchases = [];
    const scores = {};
    return Promise.resolve({
      environment: { i18n: { lang: "ru" } },
      features: {
        LoadingAPI: { ready: function () {} },
        GameplayAPI: { start: function () {}, stop: function () {} },
      },
      getPlayer: function () {
        return Promise.resolve({
          getData: function () { return Promise.resolve({}); },
          setData: function () { return Promise.resolve(); },
          setStats: function () { return Promise.resolve(); },
        });
      },
      getPayments: function () {
        return Promise.resolve({
          getCatalog: function () { return Promise.resolve(products); },
          getPurchases: function () { return Promise.resolve(purchases.splice(0)); },
          purchase: function (data) {
            return Promise.resolve({
              productID: data.id,
              purchaseToken: "dev-token-" + data.id + "-" + Date.now(),
              developerPayload: data.developerPayload || "",
            });
          },
          consumePurchase: function () { return Promise.resolve(); },
        });
      },
      adv: {
        showFullscreenAdv: function (options) {
          options.callbacks && options.callbacks.onOpen && options.callbacks.onOpen();
          setTimeout(function () {
            options.callbacks && options.callbacks.onClose && options.callbacks.onClose(true);
          }, 250);
        },
        showRewardedVideo: function (options) {
          options.callbacks && options.callbacks.onOpen && options.callbacks.onOpen();
          options.callbacks && options.callbacks.onRewarded && options.callbacks.onRewarded();
          setTimeout(function () {
            options.callbacks && options.callbacks.onClose && options.callbacks.onClose(true);
          }, 250);
        },
        getBannerAdvStatus: function () { return Promise.resolve({ stickyAdvIsShowing: false }); },
        showBannerAdv: function () { return Promise.resolve({ stickyAdvIsShowing: true }); },
      },
      leaderboards: {
        setScore: function (name, score) {
          scores[name] = Math.max(scores[name] || 0, Number(score) || 0);
          return Promise.resolve();
        },
        getEntries: function (name) {
          const own = scores[name] || 0;
          const base = [["Мастер слов", 3200], ["Буквоискатель", 2500], ["Вы", own]];
          return Promise.resolve({
            entries: base
              .filter(function (item) { return item[1] > 0; })
              .sort(function (a, b) { return b[1] - a[1]; })
              .map(function (item, index) {
                return { rank: index + 1, score: item[1], player: { publicName: item[0] }, isUser: item[0] === "Вы" };
              }),
          });
        },
      },
      isAvailableMethod: function (method) {
        return Promise.resolve(method === "leaderboards.setScore" || method === "leaderboards.getEntries");
      },
      on: function () {},
    });
  },
};
