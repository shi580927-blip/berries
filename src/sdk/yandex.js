(() => {
'use strict';
const REWARDED_COOLDOWN_MS=2*60*1000,REWARDED_AT_KEY='berries_rewarded_last_at';
const state={ysdk:null,player:null,payments:null,ready:false,gameplayActive:false,initPromise:null,paymentsPromise:null,purchasePromise:null,cloudLoaded:false,adPromise:null,rewardedBlock:{reason:null,remainingMs:0},language:{detected:null,supported:['ru'],current:'ru'}};
let queued=null,saveTimer=null,saving=false,cloudRead=null,purchaseRestore=null,pendingRetry=null;
const savedTokens=new Set();
let playerChanged=false,loadedPlayerID=null;
// Bound SDK discovery/read requests, never a payment dialog, write or consume.
const NETWORK_MS=5000,SDK_INIT_MS=8000,STARTUP_PENDING_MS=6000;
function bounded(promise,ms=NETWORK_MS){
 let timer;
 return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(new Error('SDK network timeout')),ms);
 })]).finally(()=>clearTimeout(timer));
}
let playerPromise=null,readyRequested=false;
function signalReady(){
 if(!readyRequested||state.ready||typeof state.ysdk?.features?.LoadingAPI?.ready!=='function')return;
 try{state.ysdk.features.LoadingAPI.ready();state.ready=true}catch(e){console.warn(e)}
}
function getPlayer(){
 if(state.player)return Promise.resolve(state.player);
 if(!state.ysdk||typeof state.ysdk.getPlayer!=='function')return Promise.resolve(null);
 if(!playerPromise)playerPromise=bounded(state.ysdk.getPlayer()).then(player=>(state.player=player)).catch(e=>{
  console.warn('[Yandex] local save mode',e);return null;
 }).finally(()=>{playerPromise=null});
 return playerPromise;
}
let languageReadyResolve;
const languageReadyPromise=new Promise(resolve=>{languageReadyResolve=resolve});
function languageReady(){init();return languageReadyPromise}
function rewardedCooldownRemaining(){
 let last=0;try{last=Number(localStorage.getItem(REWARDED_AT_KEY)||0)}catch{}
 return Math.max(0,REWARDED_COOLDOWN_MS-(Date.now()-last));
}
function rewardedCooldownLabel(){
 const ms=rewardedCooldownRemaining();if(ms<=0)return '';
 const sec=Math.ceil(ms/1000),min=Math.floor(sec/60),rest=String(sec%60).padStart(2,'0');
 return `${min}:${rest}`;
}
function markRewardedShown(){try{localStorage.setItem(REWARDED_AT_KEY,String(Date.now()))}catch{}}
function rewardedOfferEligible(){
 const campaign=window.BerriesCampaign?.read?.();
 const game=window.__berriesGame,play=game?.scene?.keys?.Play,map=game?.scene?.keys?.Map;
 if(play?.scene?.isActive?.()){
  const attempt=play.attemptId;
  if(campaign?.lastWin?.id===attempt)return !campaign.lastWin.doubled&&!play.winRewardDoubled;
  if(campaign?.active?.id===attempt&&campaign.active.lost)return !play.continueUsed;
  return false;
 }
 if(map?.scene?.isActive?.())return campaign?.lives===0;
 return false;
}
async function init(){
 if(state.initPromise)return state.initPromise;
 state.initPromise=(async()=>{
  if(!window.YaGames?.init){languageReadyResolve();return null}
  try{
   state.ysdk=await bounded(window.YaGames.init(),SDK_INIT_MS);
   // Read the portal language during launch, before the first playable scene.
   // The current release contains RU assets only; unsupported languages fall back to RU.
   const detected=String(state.ysdk.environment?.i18n?.lang||'ru').toLowerCase().split('-')[0];
   state.language.detected=detected;
   state.language.current=state.language.supported.includes(detected)?detected:'ru';
   if(document.documentElement)document.documentElement.lang=state.language.current;
   languageReadyResolve();
   state.ysdk.on?.('game_api_pause',()=>window.BerriesLifecycle.set('platform',true));
   state.ysdk.on?.('game_api_resume',()=>window.BerriesLifecycle.set('platform',false));
   // Start player discovery, but do not delay language, GameReady or gameplay signals.
   getPlayer();signalReady();
   return state.ysdk;
  }catch(e){languageReadyResolve();console.warn('[Yandex] standalone mode',e);return null}
 })().then(value=>{if(!value)state.initPromise=null;return value});return state.initPromise;
}
async function loadingReady(){readyRequested=true;await init();signalReady()}
async function gameplayStart(){await init();if(!state.ysdk||state.gameplayActive||window.BerriesLifecycle.paused||!window.__berriesGameplayShouldRun)return;state.gameplayActive=true;(()=>{try{state.ysdk?.features?.GameplayAPI?.start()}catch(e){console.warn(e)}})()}
async function gameplayStop(){await init();if(!state.gameplayActive)return;state.gameplayActive=false;(()=>{try{state.ysdk?.features?.GameplayAPI?.stop()}catch(e){console.warn(e)}})()}
function ensureCloud(){
 if(playerChanged)return Promise.resolve(false);
 if(state.cloudLoaded)return Promise.resolve(true);
 if(cloudRead)return cloudRead;
 cloudRead=(async()=>{
  await init();
  try{
   if(!state.player&&state.ysdk)await getPlayer();
   if(!state.player)return false;
   loadedPlayerID=state.player.getUniqueID?.()||null;
   const data=await bounded(state.player.getData(['berries']));
   if(!await samePlayer())return false;
   const remote=data?.berries;
   // Do not merge a newer local snapshot over a cloud purchase ledger it lacks.
   const local=window.BerriesCampaign.restore(remote);
   const remoteTokens=Array.isArray(remote?.purchaseTokens)?remote.purchaseTokens:[];
   if(remoteTokens.some(token=>!local.purchaseTokens?.includes(token))){
    console.warn('[Yandex] conflicting purchase ledgers; cloud write protected');return false;
   }
   remoteTokens.forEach(token=>savedTokens.add(token));
   state.cloudLoaded=true;
   saveCloudData(local);return true;
  }catch(e){console.warn('[Yandex] cloud read failed; remote save protected',e);return false}
 })().finally(()=>{cloudRead=null});return cloudRead;
}
async function restoreCampaign(){
 const loaded=await ensureCloud();
 if(!loaded){window.BerriesCampaign.read();return false}
 // Restore pending payments before gameplay when quick; if slow, allow play.
 // The original operation stays serialized in purchaseRestore: never cancel or
 // start another write/consume while it is in flight.
 try{await bounded(restorePurchases(),STARTUP_PENDING_MS)}catch(e){console.warn('[Yandex] pending restore continues in background',e)}
 return true;
}
function saveCloudData(data){
 if(!state.cloudLoaded||!state.player)return false;
 queued=JSON.parse(JSON.stringify(data));
 if(!saveTimer&&!saving)saveTimer=setTimeout(flushCloud,3000);
 return true;
}
async function flushCloud(){
 clearTimeout(saveTimer);saveTimer=null;
 if(saving)return false;
 if(!queued)return true;
 if(!state.cloudLoaded||!state.player)return false;
 saving=true;const data=queued;queued=null;
 let ok=false;
 try{await state.player.setData({berries:data},true);savedTokens.clear();for(const token of (data.purchaseTokens||[]))savedTokens.add(token);ok=true}
 catch(e){if(!queued)queued=data;console.warn('[Yandex] cloud write queued for retry',e)}
 finally{saving=false;if(queued&&!saveTimer)saveTimer=setTimeout(flushCloud,5000)}
 return ok;
}
async function getPayments(){
 await init();if(!state.ysdk||typeof state.ysdk.getPayments!=='function')return null;if(state.payments)return state.payments;
 if(!state.paymentsPromise)state.paymentsPromise=Promise.resolve().then(()=>bounded(state.ysdk.getPayments())).then(value=>(state.payments=value)).catch(e=>{console.warn('[Yandex] purchases unavailable',e);return null}).finally(()=>{state.paymentsPromise=null});
 return state.paymentsPromise;
}
async function getPurchaseCatalog(){const payments=await getPayments();if(!payments)return [];try{return await bounded(payments.getCatalog())}catch(e){console.warn('[Yandex] catalog unavailable',e);return []}}
async function samePlayer(){
 if(playerChanged||!state.player)return false;
 const identity=loadedPlayerID;
 if(!identity)return true; // Older SDK/test doubles: keep the original player object.
 try{
  const fresh=await bounded(state.ysdk.getPlayer());
  if(fresh?.getUniqueID?.()===identity)return true;
  // Authentication/account changed during payment. Retain the platform token;
  // never bind its grant or consume to a different player's loaded cloud state.
  playerChanged=true;state.cloudLoaded=false;queued=null;
  clearTimeout(saveTimer);saveTimer=null;savedTokens.clear();
  return false;
 }catch(e){console.warn('[Yandex] player identity unavailable',e);return false}
}
function retryPending(){
 if(pendingRetry)return;
 pendingRetry=setTimeout(()=>{pendingRetry=null;restorePurchases();},5000);
}
async function creditPurchase(purchase,payments){
 const productID=purchase?.productID,purchaseToken=purchase?.purchaseToken;
 if(typeof purchaseToken!=='string'||!purchaseToken||!window.BerriesCampaign?.ROYAL_PRODUCTS?.[productID])return {ok:false,reason:'unknown_product'};
 if(!state.cloudLoaded||!state.player||!await samePlayer())return {ok:false,reason:'save_pending'};
 const result=window.BerriesCampaign.grantPurchase(productID,purchaseToken);
 if(!result?.ok)return {ok:false,reason:'unknown_product'};
 // Consume only after this exact token is present in an acknowledged cloud snapshot.
 if(!savedTokens.has(purchaseToken)){
  if(!saveCloudData(window.BerriesCampaign.read())||!await flushCloud()||!savedTokens.has(purchaseToken)){
   retryPending();return {ok:false,reason:'save_pending'};
  }
 }
 if(!await samePlayer())return {ok:false,reason:'save_pending'};
 try{await payments.consumePurchase(purchaseToken)}
 catch(e){console.warn('[Yandex] consume pending',e);retryPending();return {ok:false,reason:'confirm_pending'}}
 return {ok:true,duplicate:result.duplicate,productID};
}
async function restorePending(payments){
 if(!await samePlayer())return {restored:[],complete:false};
 const list=Array.from(await bounded(payments.getPurchases())),restored=[];let complete=true;
 for(const purchase of list){
  const result=await creditPurchase(purchase,payments);
  if(result.ok)restored.push(result.productID);
  else complete=false;
 }
 return {restored,complete};
}
function restorePurchases(){
 if(state.purchasePromise)return Promise.resolve([]);
 if(purchaseRestore)return purchaseRestore;
 purchaseRestore=(async()=>{
  const payments=await getPayments();
  if(!payments||!await ensureCloud())return [];
  try{return (await restorePending(payments)).restored}
  catch(e){console.warn('[Yandex] pending purchases check failed',e);return []}
 })().finally(()=>{purchaseRestore=null});return purchaseRestore;
}
function purchaseProduct(productID){
 if(state.purchasePromise)return state.purchasePromise;
 state.purchasePromise=(async()=>{
  if(!window.BerriesCampaign?.ROYAL_PRODUCTS?.[productID])return {ok:false,reason:'unknown_product'};
  if(purchaseRestore)await purchaseRestore;
  const payments=await getPayments();if(!payments||!await ensureCloud()||!await samePlayer())return {ok:false,reason:'unavailable'};
  window.BerriesLifecycle.set('purchase',true);await gameplayStop();
  try{
   // Recover pending payments before opening another payment dialog.
   if(!(await restorePending(payments)).complete)return {ok:false,reason:'save_pending'};
   const purchase=await payments.purchase({id:productID});
   return await creditPurchase(purchase,payments);
  }catch(e){console.warn('[Yandex] purchase cancelled or failed',e);return {ok:false,reason:'cancelled'}}
  finally{window.BerriesLifecycle.set('purchase',false);if(window.__berriesGameplayShouldRun)gameplayStart()}
 })().finally(()=>{state.purchasePromise=null});return state.purchasePromise;
}
function showRewardedVideo(){
 if(state.adPromise)return state.adPromise;
 if(!rewardedOfferEligible()){state.rewardedBlock={reason:'already_claimed',remainingMs:0};return Promise.resolve(false)}
 const remaining=rewardedCooldownRemaining();
 if(remaining>0){state.rewardedBlock={reason:'cooldown',remainingMs:remaining};return Promise.resolve(false)}
 state.rewardedBlock={reason:null,remainingMs:0};
 state.adPromise=(async()=>{
  await init();if(!state.ysdk?.adv?.showRewardedVideo){state.rewardedBlock={reason:'unavailable',remainingMs:0};return false}
  window.BerriesLifecycle.set('advertisement',true);await gameplayStop();
  return new Promise(resolve=>{
   let rewarded=false,finished=false;
   const finish=ok=>{
    if(finished)return;finished=true;
    if(ok){markRewardedShown();state.rewardedBlock={reason:null,remainingMs:0}}
    else state.rewardedBlock={reason:'not_rewarded',remainingMs:0};
    window.BerriesLifecycle.set('advertisement',false);resolve(ok)
   };
   try{state.ysdk.adv.showRewardedVideo({callbacks:{
    onOpen:()=>window.BerriesLifecycle.set('advertisement',true),
    onRewarded:()=>{if(!finished)rewarded=true},
    onClose:()=>finish(rewarded),onError:()=>finish(false)
   }})}catch(e){console.warn('[Yandex] ad unavailable',e);state.rewardedBlock={reason:'unavailable',remainingMs:0};finish(false)}
  });
 })().finally(()=>{state.adPromise=null});return state.adPromise;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushCloud()});
window.addEventListener('pagehide',flushCloud);
window.addEventListener('online',()=>restorePurchases());
window.BerriesYandex={init,languageReady,loadingReady,gameplayStart,gameplayStop,restoreCampaign,saveCloudData,flushCloud,showRewardedVideo,getPurchaseCatalog,purchaseProduct,restorePurchases,rewardedCooldownRemaining,rewardedCooldownLabel,rewardedOfferEligible,REWARDED_COOLDOWN_MS,
 get rewardedBlock(){const remaining=rewardedCooldownRemaining();return remaining>0?{reason:'cooldown',remainingMs:remaining}:{...state.rewardedBlock,remainingMs:0}},
 get language(){return {...state.language,supported:[...state.language.supported]}},
 get sdk(){return state.ysdk},get player(){return state.player}};
})();

