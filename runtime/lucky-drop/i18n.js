/* ============================================================================
   LUCKY DROP — strings (English-only build).
   The game reads strings via window.I18N.t(). Achievements/goals are localized
   in game.js (achLabel/goalLabel).
   ============================================================================ */
(() => {
  'use strict';

  const L = {
    en: { player:'Player', icon:'Avatar', play:'Play', resumeP:'Continue', rating:'RANKING', shop:'Shop', shopTitle:'Coin shop', coinsSec:'COINS', boosts:'BOOSTERS', daily:'Daily bonus', claim:'Claim', nextBonus:'Next bonus in', bombT:'Bomb', hammerT:'Hammer', score:'SCORE', best:'BEST', next:'NEXT', pause:'Paused', resume:'Resume', restart:'Restart', toMenu:'Menu', settings:'Settings', profile:'Profile', name:'Name', save:'Save', theme:'Theme', sound:'Sound', music:'Music', language:'Language', light:'Light', dark:'Dark', on:'On', off:'Off', close:'Close', gameOver:'GAME OVER', again:'Again', hintDrop:'Drag and release to drop', hintHammer:'Tap a ball to smash', ready:'Bonus!', lvl2:'Level 2 · no more «2»', lvl3:'Level 3 · now drops 8–32', coinsWord:'coins', tagValue:'Value', tagHot:'Hot', combo:'Combo', goals:'Goals', goalsTitle:'Goals', levelUp:'LEVEL UP', got:'Claimed', skinsSec:'SKINS', tabGoals:'Goals', tabAch:'Achievements', selectW:'Select', selectedW:'Active', skinOn:'Skin equipped!', share:'Share', shareToast:'Image saved!', pauseStats:'This run', mergesW:'Merges', bestComboW:'Best combo', earnedW:'Earned', noBombs:'Out of bombs', noHammers:'Out of hammers', refillSub:'Get one more for watching an ad', getForAd:'Watch ad', toShopW:'To shop', tipMerge:'Same balls merge into a bigger ball', tipSub:'Drag and release to drop', tipOk:'Got it' },
  };

  window.I18N = {
    table: L,
    t() { return L.en; },
    // English-only build — always 'en'.
    pickDefault() { return 'en'; },
  };
})();
