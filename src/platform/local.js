// Offline adapter: no external SDK, requests, mock ads, purchases or cloud writes.
(() => {
'use strict';
window.BerriesPlatform.register('local', () => ({
  capabilities: { cloud: false, rewarded: false, purchases: false },
  async init() {},
  getLanguage: () => window.navigator?.language || 'ru',
  async restoreProgress() { window.BerriesCampaign?.read(); return false; },
  saveProgress() { return false; },
  async flushProgress() { return true; },
  async getPurchaseCatalog() { return []; },
  async purchaseProduct() { return { ok: false, reason: 'unavailable' }; },
  async restorePurchases() { return []; },
  async showRewardedVideo() { return false; }
}));
// Explicit closed-preview fixture only. It never uses the production or ordinary preview save.
if(window.BERRIES_PREVIEW===true&&window.BERRIES_REWARDED_MOCK===true&&(window.BerriesPlatformConfig?.platform||'local')==='local'){
 window.BerriesPlatform.register('local-rewarded-mock',()=>({
  capabilities:{cloud:false,rewarded:false,rewardedLife:true,purchases:false},
  async init(){},getLanguage:()=>window.navigator?.language||'ru',async restoreProgress(){return false},
  saveProgress(){return false},async flushProgress(){return true},
  async showRewardedVideo(purpose){return purpose==='map_life'&&window.confirm?.('ТЕСТОВАЯ ИМИТАЦИЯ: подтвердить полный просмотр и получить +1 жизнь только в тестовом сохранении? Отмена не выдаёт жизнь.')===true}
 }));
}
})();
