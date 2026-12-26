const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/sdk/yandex.js','utf8');
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const drain=async()=>{for(let i=0;i<60;i++)await Promise.resolve()};
function harness({init,player,data,pending=[]}={}){
 const h={ready:0,restore:0,grant:0,consume:0,timers:new Map()};
 let seq=0;
 const actualPlayer={getData:()=>data?.promise||Promise.resolve({}),setData:()=>new Promise(()=>{})};
 const sdk={environment:{i18n:{lang:'ru'}},on(){},features:{LoadingAPI:{ready(){h.ready++}}},getPlayer:()=>player?.promise||Promise.resolve(actualPlayer),getPayments:async()=>({getPurchases:async()=>pending,consumePurchase:async()=>h.consume++})};
 const window={YaGames:{init:()=>init?.promise||Promise.resolve(sdk)},BerriesCampaign:{read:()=>({purchaseTokens:[]}),restore(){h.restore++;return {purchaseTokens:[]}},ROYAL_PRODUCTS:{coins_1000:{}},grantPurchase(){h.grant++;return {ok:true}}},BerriesLifecycle:{set(){},paused:false},addEventListener(){}};
 vm.runInNewContext(source,{window,document:{documentElement:{},addEventListener(){}},console:{warn(){}},setTimeout:(fn,ms)=>{h.timers.set(++seq,{fn,ms});return seq},clearTimeout:id=>h.timers.delete(id),Promise});
 h.api=window.BerriesYandex;
 h.fire=async ms=>{const entry=[...h.timers].find(([,x])=>x.ms===ms);assert(entry,'timer '+ms);h.timers.delete(entry[0]);entry[1].fn();await drain()};
 return h;
}
const watchdog=setTimeout(()=>{console.error('STARTUP TEST TIMEOUT');process.exit(1)},4000);
(async()=>{
 const never=deferred(),a=harness({init:never});const lang=a.api.languageReady();await drain();await a.fire(8000);await lang;
 const nextInit=a.api.init();await drain();await a.fire(8000);assert.equal(await nextInit,null);
 const noCloud=a.api.restoreCampaign();await drain();await a.fire(8000);assert.equal(await noCloud,false);never.resolve({});await drain();assert.equal(a.api.sdk,null,'late init ignored');
 const slowPlayer=deferred(),b=harness({player:slowPlayer});await b.api.languageReady();await b.api.loadingReady();assert.equal(b.ready,1,'GameReady independent of pending getPlayer');
 const restore=b.api.restoreCampaign();await drain();await b.fire(5000);assert.equal(await restore,false,'failed player read cannot block map forever');
 slowPlayer.resolve({});await drain();assert.equal(b.api.player,null,'late player ignored');
 const slowData=deferred(),c=harness({data:slowData});const restoreData=c.api.restoreCampaign();await drain();await c.fire(5000);assert.equal(await restoreData,false);
 slowData.resolve({berries:{purchaseTokens:['late']}});await drain();assert.equal(c.restore,0,'late cloud read cannot overwrite running local game');
 // No timeout can consume a token whose network write remains pending.
 const d=harness({pending:[{productID:'coins_1000',purchaseToken:'pending'}]});const boot=d.api.restoreCampaign();await drain();assert.equal(d.grant,1);await d.fire(6000);assert.equal(await boot,true);assert.equal(d.consume,0);
 console.log('PASS bounded startup: hung init, GameReady before player, hung read, late data ignored, pending write does not block map or consume');
})().then(()=>clearTimeout(watchdog)).catch(err=>{clearTimeout(watchdog);console.error(err);process.exitCode=1});
