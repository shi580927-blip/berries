const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {create,ROYAL_PRODUCTS}=require('../src/campaign.js');
const source=fs.readFileSync('src/sdk/yandex.js','utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
const payment=(token,productID='coins_1000')=>({purchaseToken:token,productID});
function harness({pending=[],remote=null,local=null}={}){
 const h={pending:copy(pending),remote:copy(remote),readFails:false,writeFails:false,consumeFails:false,identity:'A',switchOnPurchase:false,orders:0,consume:[],writes:[],timers:[]};
 const storage={};
 if(local)storage.berries_campaign_v1=JSON.stringify(local);
 const ls={getItem:k=>storage[k]??null,setItem:(k,v)=>storage[k]=v};
 const campaign=create(ls,()=>1000,s=>sdk?.saveCloudData(s));
 const payments={
  async getPurchases(){return h.pending},
  async purchase({id}){const p=payment('new-'+ ++h.orders,id);h.pending.push(p);if(h.switchOnPurchase)h.identity='B';return p},
  async consumePurchase(token){if(h.consumeFails)throw Error('offline');assert(h.remote.purchaseTokens.includes(token));h.consume.push(token);h.pending=h.pending.filter(p=>p.purchaseToken!==token)}
 };
 const makePlayer=()=>{const id=h.identity;return {getUniqueID:()=>id,async getData(){if(h.readFails)throw Error('offline');return {berries:copy(h.remote)}},async setData(data,force){assert.equal(force,true);if(h.writeFails)throw Error('offline');h.writes.push(copy(data.berries));h.remote=copy(data.berries)}}};
 const window={YaGames:{init:async()=>({environment:{i18n:{lang:'ru'}},getPlayer:async()=>makePlayer(),getPayments:async()=>payments,on(){}})},BerriesCampaign:{...campaign,ROYAL_PRODUCTS},BerriesLifecycle:{set(){},paused:false},addEventListener(){}};
 vm.runInNewContext(source,{window,document:{documentElement:{},addEventListener(){}},console:{warn(){}},setTimeout:(fn,ms)=>{h.timers.push({fn,ms});return h.timers.length},clearTimeout(){},Promise});
 const sdk=window.BerriesYandex;
 return Object.assign(h,{sdk,campaign});
}
(async()=>{
 // A direct public pending-restore call after failed startup used to consume without cloud data.
 const a=harness({pending:[payment('old')]});a.readFails=true;
 assert.equal(await a.sdk.restoreCampaign(),false);await a.sdk.restorePurchases();
 assert.equal(a.campaign.read().coins,0);assert.equal(a.consume.length,0);assert.equal(a.pending.length,1);
 a.readFails=false;await a.sdk.restorePurchases();assert.equal(a.campaign.read().coins,1000);assert.deepEqual(a.consume,['old']);
 // Two pending payments from the SDK are processed even if its list is mutated by consumption.
 const b=harness({pending:[payment('first'),payment('second')]});await b.sdk.restoreCampaign();
 assert.equal(b.campaign.read().coins,2000);assert.deepEqual(b.consume,['first','second']);
 // SDK write fails after a local grant; preserve token and grant just once when retried.
 const c=harness();await c.sdk.restoreCampaign();c.writeFails=true;
 assert.equal((await c.sdk.purchaseProduct('coins_1000')).reason,'save_pending');assert.equal(c.consume.length,0);assert.equal(c.pending.length,1);
 c.writeFails=false;await c.sdk.restorePurchases();assert.equal(c.campaign.read().coins,1000);assert.deepEqual(c.consume,['new-1']);
 // Failed consume after saved cloud grant, then reload with remote token, never grants a second time.
 const d=harness({pending:[payment('persisted')]});d.consumeFails=true;await d.sdk.restoreCampaign();assert.equal(d.campaign.read().coins,1000);
 const e=harness({pending:[payment('persisted')],remote:d.remote});await e.sdk.restoreCampaign();assert.equal(e.campaign.read().coins,1000);assert.deepEqual(e.consume,['persisted']);
 // Account switches during payment: do not apply or consume a token against loaded account A.
 const f=harness();await f.sdk.restoreCampaign();f.switchOnPurchase=true;
 assert.equal((await f.sdk.purchaseProduct('coins_1000')).reason,'save_pending');assert.equal(f.campaign.read().coins,0);assert.equal(f.pending.length,1);assert.equal(f.consume.length,0);
 assert.equal((await f.sdk.purchaseProduct('coins_1000')).reason,'unavailable');
 // Two concurrent click events cannot open two payment dialogs.
 const g=harness();await g.sdk.restoreCampaign();
 const both=await Promise.all([g.sdk.purchaseProduct('coins_1000'),g.sdk.purchaseProduct('coins_1000')]);
 assert(both.every(r=>r.ok));assert.equal(g.orders,1);assert.equal(g.campaign.read().coins,1000);
 // A local snapshot with newer progress but missing a remote purchase must not overwrite remote purchases.
 const stale={...d.remote,updatedAt:99999,coins:42,purchaseTokens:[]};
 const i=harness({remote:d.remote,local:stale,pending:[payment('persisted')]});assert.equal(await i.sdk.restoreCampaign(),false);await i.sdk.restorePurchases();assert.equal(i.consume.length,0);assert.equal(i.writes.length,0);
 console.log('PASS pending safety: read/retry, multi pending, write/retry, cross-device dedup, account change, double click, ledger conflict');
})().catch(err=>{console.error(err);process.exitCode=1});

